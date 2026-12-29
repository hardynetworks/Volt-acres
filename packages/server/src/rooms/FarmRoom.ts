import { Room, updateLobby, type AuthContext, type Client, type Delayed } from '@colyseus/core';
import { VA, type Farm } from '@volt/rules';
import { randomUUID } from 'node:crypto';
import { verifyPlayerToken, type Player } from '../auth.js';
import { catchUp, cleanLook, cleanName, cleanPerm, cleanSettings, loadFarm, loadPlayer, newSave, saveFarm, savePlayer, type FarmSettings, type PlayerFile, type SaveFile } from '../farms.js';
import { config } from '../config.js';
import { outbox } from '../outbox.js';
import { seatRegistry } from '../registry.js';
import { buildResult, type Worker } from '../results.js';
import { diffFarm, syncShadow } from '../sync.js';

export const MAX_FARMERS = 6;
const TICK_MS = 250;
const AUTOSAVE_MS = 60_000;
const RECONNECT_SECONDS = 60;
const EMOTES = ['wave', 'cheer', 'dance', 'clap', 'spin', 'sit'];

/** Farms that are open right now, "<ownerId>/<farmId>" -> roomId, so a farm only runs in one room at a time. */
export const liveFarms = new Map<string, string>();

interface Pos { x: number; z: number; a: number; tr: boolean }
interface Seat { id: string; name: string; sessionId: string; connected: boolean; file: PlayerFile; pos: Pos | null; ack: number; budget: number }
interface ChatLine { at: number; id: string; name: string; text: string; sys?: boolean }

export interface FarmOptions {
  /** Open one of your saved farms (host only). */
  farmId?: string;
  /** Or start a new one. */
  create?: { name?: string; settings?: Partial<FarmSettings> };
}

const num = (v: unknown, lo: number, hi: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : 0; };

/**
 * One open farm. The server owns it: it runs the clock and every action. Pages predict growth between
 * messages, so the room only sends what they could not have predicted (sync.ts): a few hundred bytes per
 * action instead of the whole farm.
 */
export class FarmRoom extends Room {
  maxClients = MAX_FARMERS + 2; // room for a second tab while the first one drops
  save: SaveFile | null = null;
  seats: Seat[] = [];
  chat: ChatLine[] = [];
  workers = new Map<string, Worker>();
  startedAt = Date.now();
  private opts: FarmOptions = {};
  private loading: Promise<void> | null = null;
  /** What every page has worked out by itself by now. */
  private shadow: Farm = null;
  private events: { by: string | null; tr?: boolean; ev: any[] }[] = [];
  private soonT: Delayed | null = null;
  private last = Date.now();
  private lastPos = '';
  private lastMeta = '';
  private lastChat = new Map<string, number>();

  get st(): Farm { return this.save!.state; }
  get key() { return this.save ? `${this.save.ownerId}/${this.save.id}` : ''; }

  onCreate(options: FarmOptions) {
    this.opts = { farmId: options?.farmId ? String(options.farmId).slice(0, 40) : undefined, create: options?.create };
    this.autoDispose = true;
    this.onMessage('act', (c, m) => this.act(c, m));
    this.onMessage('op', (c, m) => this.op(c, m));
    this.onMessage('pos', (c, m) => this.pos(c, m));
    this.onMessage('settings', (c, m) => this.settings(c, m));
    this.onMessage('perm', (c, m) => this.setPerm(c, m));
    this.onMessage('look', (c, m) => this.setLook(c, m));
    this.onMessage('emote', (c, m) => { const s = this.seatOf(c); if (s && EMOTES.includes(m?.k)) this.broadcast('emote', { id: s.id, k: m.k }, { except: c }); });
    this.onMessage('chat', (c, m) => this.say(c, m?.text));
    this.onMessage('kick', (c, m) => this.kick(c, m?.playerId));
    this.onMessage('hello', c => this.sendFull(c));
    this.clock.setInterval(() => this.tick(), TICK_MS);
    this.clock.setInterval(() => this.broadcastPositions(), 100);
    this.clock.setInterval(() => void this.persist(), AUTOSAVE_MS);
  }

  async onAuth(_client: Client, _options: unknown, context: AuthContext): Promise<Player> {
    return verifyPlayerToken(context.token);
  }

  async onJoin(client: Client, _options: unknown, player: Player) {
    if (!this.save) {
      this.loading ??= this.open(player);
      await this.loading;
    }
    const file = await loadPlayer(player.id);
    const back = this.seats.find(s => s.id === player.id);
    if (back) {
      const old = this.clients.find(c => c.sessionId === back.sessionId && c !== client);
      back.sessionId = client.sessionId; back.connected = true; back.ack = 0;
      old?.leave(4022, 'You opened this farm in another window');
    } else {
      if (this.seats.length >= MAX_FARMERS) throw new Error(`This farm already has ${MAX_FARMERS} farmers`);
      this.seats.push({ id: player.id, name: this.uniqueName(player.name), sessionId: client.sessionId, connected: true, file, pos: null, ack: 0, budget: 40 });
      if (player.id === this.save!.ownerId && file.boost > 0) {
        // Harvesting on other farms filled this; it runs out here.
        this.st.boostOn = Math.max(0, this.st.boostOn) + Math.round(file.boost * .3);
        file.boost = 0; void savePlayer(player.id, file).catch(() => {});
      }
      this.system(`${player.name} came to the farm.`);
    }
    const w = this.workers.get(player.id);
    if (w) w.joinedAt ||= Date.now(); else this.workers.set(player.id, { id: player.id, name: player.name, joinedAt: Date.now(), ms: 0, harvests: 0, coins: 0 });
    if (!this.save!.crew.includes(player.name)) this.save!.crew = [...this.save!.crew, player.name].slice(-20);
    seatRegistry.set(this.roomId, this.seats.map(s => s.id));
    client.send('chatHistory', this.chat.slice(-60));
    this.sendFull(client);
    this.sendInfo();
  }

  async onLeave(client: Client, consented: boolean) {
    const seat = this.seats.find(s => s.sessionId === client.sessionId);
    if (!seat) return;
    seat.connected = false; seat.pos = null;
    this.sendInfo();
    if (!consented) {
      try {
        const c = await this.allowReconnection(client, RECONNECT_SECONDS);
        if (!this.seats.includes(seat)) return void c.leave(4000);
        seat.sessionId = c.sessionId; seat.connected = true; seat.ack = 0;
        this.sendFull(c); this.sendInfo();
        return;
      } catch { /* gone */ }
      if (seat.sessionId !== client.sessionId || seat.connected) return; // came back in another window
    }
    this.seats = this.seats.filter(s => s !== seat);
    const w = this.workers.get(seat.id);
    if (w?.joinedAt) { w.ms += Date.now() - w.joinedAt; w.joinedAt = 0; }
    seatRegistry.set(this.roomId, this.seats.map(s => s.id));
    await savePlayer(seat.id, seat.file).catch(() => {});
    this.system(`${seat.name} went home.`);
    this.sendInfo();
    if (seat.id === this.save?.ownerId) { await this.persist(); this.report(); }
  }

  async onDispose() {
    seatRegistry.remove(this.roomId);
    if (!this.save) return;
    await this.persist();
    this.report();
    if (liveFarms.get(this.key) === this.roomId) liveFarms.delete(this.key);
  }

  /* ------------------------------------------------------------ loading and saving */

  private async open(player: Player) {
    let save: SaveFile | null;
    if (this.opts.farmId) {
      // Only the owner can open a farm: the file lives under their own player id.
      const k = `${player.id}/${this.opts.farmId}`;
      if (liveFarms.has(k)) throw new Error('That farm is already open. Join it from the list.');
      liveFarms.set(k, this.roomId);
      save = await loadFarm(player.id, this.opts.farmId);
      if (!save) { liveFarms.delete(k); throw new Error('That farm was not found. Only the farmer who started it can open it.'); }
      const min = catchUp(save);
      if (min > 1) this.events.push({ by: null, ev: [{ e: 'welcome', min }] });
    } else {
      save = newSave(player, this.opts.create ?? {});
      await saveFarm(save);
    }
    this.save = save;
    this.shadow = structuredClone(save.state);
    this.last = Date.now();
    liveFarms.set(this.key, this.roomId);
  }

  private saving: Promise<void> = Promise.resolve();
  /** Saves run one after another, so an older copy never lands on top of a newer one. */
  persist() {
    if (!this.save) return this.saving;
    const save = this.save;
    this.saving = this.saving.then(() => saveFarm(save)).catch(err => console.error('[farm] save failed', err));
    return this.saving;
  }

  /** Tell the launcher who farmed and what they did: when the owner leaves and when the farm closes. */
  private report() {
    if (!this.save) return;
    const now = Date.now(), done = [...this.workers.values()].map(w => ({ ...w, ms: w.ms + (w.joinedAt ? now - w.joinedAt : 0) })).filter(w => w.ms >= config.minSessionMs);
    const startedAt = this.startedAt;
    this.startedAt = now;
    this.workers = new Map(this.seats.map(s => [s.id, { id: s.id, name: s.name, joinedAt: now, ms: 0, harvests: 0, coins: 0 }]));
    if (!done.length) return;
    void outbox.enqueue(buildResult({ matchId: randomUUID(), game: config.gameId, farmId: this.save.id, ownerId: this.save.ownerId, name: this.save.name, state: this.st, startedAt, workers: done })).catch(err => console.error('[outbox] enqueue failed', err));
  }

  /* ------------------------------------------------------------ the clock */

  private tick() {
    if (!this.save) return;
    const now = Date.now(), sec = Math.min(30, (now - this.last) / 1000), min = sec / 60 * config.timeScale;
    this.last = now;
    if (min <= 0) return;
    const ev = VA.advance(this.st, min);
    VA.view(this.shadow, min);
    if (ev.length) this.events.push({ by: null, ev });
    for (const s of this.seats) {
      s.budget = Math.min(40, s.budget + 6);
      if (!s.pos?.tr || VA.charge(this.st, s.id) >= 100) continue;
      const x = Math.floor(s.pos.x + VA.W / 2), z = Math.floor(s.pos.z + VA.W / 2), i = VA.at(x, z), t = i >= 0 ? this.st.tiles[VA.root0(this.st, i)] : null;
      if (t && (t.id === 'charger' || t.id === 'hub')) VA.addCharge(this.st, s.id, sec * 22);
    }
    this.flush();
  }

  /** Send everyone what changed that their page could not know. */
  private flush() {
    this.soonT?.clear(); this.soonT = null;
    if (!this.save) return;
    const d = diffFarm(this.st, this.shadow), ev = this.events;
    if (!d && !ev.length) return;
    this.events = [];
    if (d) syncShadow(this.st, this.shadow, d);
    for (const c of this.clients) {
      const s = this.seatOf(c);
      if (s) c.send('p', { t: this.st.t, ack: s.ack, ...(d ?? {}), ev: ev.length ? ev : undefined });
    }
    this.publishMeta();
  }
  private soon() { this.soonT ??= this.clock.setTimeout(() => this.flush(), 30); }

  private sendFull(client: Client) {
    const s = this.seatOf(client);
    if (!this.save || !s) return;
    this.flush();
    client.send('full', { S: this.st, scale: config.timeScale, ack: s.ack, boost: s.file.boost, info: this.info() });
  }

  /* ------------------------------------------------------------ who is here */

  private permOf(id: string) { return id === this.save!.ownerId ? 5 : this.save!.perms[id] ?? this.save!.settings.guestPerm; }

  private info() {
    const s = this.save!;
    return {
      roomId: this.roomId, farmId: s.id, name: s.name, hostId: s.ownerId, hostName: s.ownerName, settings: s.settings, max: MAX_FARMERS,
      seats: this.seats.map(p => ({ id: p.id, name: p.name, look: p.file.look, perm: this.permOf(p.id), connected: p.connected, host: p.id === s.ownerId })),
    };
  }
  private sendInfo() { if (this.save) { this.broadcast('info', this.info()); this.publishMeta(); } }

  private publishMeta() {
    if (!this.save) return;
    const meta = { name: this.save.name, farmId: this.save.id, hostId: this.save.ownerId, host: this.save.ownerName, crew: this.seats.map(s => s.name), max: MAX_FARMERS, level: this.st.lvl, listed: this.save.settings.listed, perm: this.save.settings.guestPerm };
    const key = JSON.stringify(meta);
    if (key === this.lastMeta) return;
    this.lastMeta = key;
    void (async () => { await this.setMetadata(meta); await this.setPrivate(!meta.listed); updateLobby(this); })().catch(() => {});
  }

  private seatOf(client: Client) { return this.seats.find(s => s.sessionId === client.sessionId); }
  private isHost(client: Client) {
    if (this.save && this.seatOf(client)?.id === this.save.ownerId) return true;
    client.send('error', 'Only the host can do that');
    return false;
  }

  /* ------------------------------------------------------------ farming */

  /** m = { n: counter, l: [[tile, action], ...], h: { kind, id } | null, tr: on the tractor } */
  private act(client: Client, m: any) {
    const s = this.seatOf(client);
    if (!s || !this.save) return;
    s.ack = num(m?.n, 0, 1e15);
    const list = Array.isArray(m?.l) ? m.l.filter((q: any) => Array.isArray(q) && Number.isInteger(q[0]) && typeof q[1] === 'string') : [];
    if (!list.length || s.budget < 1) return this.refuse(client, list);
    s.budget -= 1;
    const h = m.h && typeof m.h === 'object' ? { kind: String(m.h.kind), id: m.h.id === undefined ? undefined : String(m.h.id) } : null;
    const tr = !!m.tr;
    let r: any;
    try { r = VA.actTiles(this.st, list, h, this.permOf(s.id), s.id, tr); } catch (err) { console.warn(`[farm ${this.roomId}] act failed`, err); return this.refuse(client, list); }
    if (r.missed.length) this.refuse(client, r.missed.map((i: number) => [i]));
    if (!r.ok) return this.soon();
    this.events.push({ by: s.id, tr, ev: r.ev });
    this.count(s, r.ev);
    this.soon();
  }

  /** The page already showed this step, so give it the real tiles back. */
  private refuse(client: Client, list: [number][]) {
    const T: [number, any][] = [];
    for (const [i] of list.slice(0, 9)) if (i >= 0 && i < VA.W * VA.W) { const r = VA.root0(this.st, i); T.push([i, this.st.tiles[i]]); if (r !== i) T.push([r, this.st.tiles[r]]); }
    const { tiles, ...s } = this.st;
    client.send('fix', { ack: this.seatOf(client)?.ack ?? 0, T, s });
  }

  private count(s: Seat, ev: any[]) {
    const w = this.workers.get(s.id);
    let n = 0;
    for (const e of ev) { if (e.e === 'harvest') { n++; if (w) w.harvests++; } if (e.e === 'pay' && e.c && w) w.coins += e.c; }
    if (n && s.id !== this.save!.ownerId && s.file.boost < 100) {
      s.file.boost = Math.min(100, s.file.boost + 4 * n);
      this.clients.find(c => c.sessionId === s.sessionId)?.send('boost', s.file.boost);
    }
  }

  private op(client: Client, m: any) {
    const s = this.seatOf(client);
    if (!s || !this.save || s.budget < 1) return;
    s.budget -= 1;
    const args = Array.isArray(m?.a) ? m.a.slice(0, 3).filter((v: unknown) => typeof v === 'number' || typeof v === 'string') : [];
    let r: any;
    try { r = VA.op(this.st, String(m?.op ?? ''), args, this.permOf(s.id)); } catch { r = { ok: false }; }
    client.send('opr', { op: m?.op, a: args, ok: !!r.ok, err: r.err });
    if (r.ok) { this.events.push({ by: s.id, ev: [{ e: 'op', op: m.op, a: args }, ...(r.ev ?? [])] }); this.soon(); }
  }

  /* ------------------------------------------------------------ host settings */

  private settings(client: Client, m: any) {
    if (!this.isHost(client) || !m || typeof m !== 'object') return;
    const s = this.save!;
    s.settings = cleanSettings(m, s.settings);
    if (typeof m.name === 'string') { s.name = cleanName(m.name, s.name); this.st.name = s.name; }
    this.sendInfo(); this.soon();
  }
  private setPerm(client: Client, m: any) {
    if (!this.isHost(client)) return;
    const seat = this.seats.find(s => s.id === m?.playerId);
    if (!seat || seat.id === this.save!.ownerId) return;
    this.save!.perms[seat.id] = cleanPerm(m.perm, this.permOf(seat.id));
    this.sendInfo();
  }
  private setLook(client: Client, m: any) {
    const s = this.seatOf(client);
    if (!s) return;
    s.file.look = cleanLook({ ...s.file.look, ...(m && typeof m === 'object' ? m : {}) }, s.id);
    void savePlayer(s.id, s.file).catch(() => {});
    this.sendInfo();
  }
  private kick(client: Client, playerId: unknown) {
    if (!this.isHost(client)) return;
    const seat = this.seats.find(s => s.id === playerId);
    if (!seat || seat.id === this.save!.ownerId) return;
    this.clients.find(c => c.sessionId === seat.sessionId)?.leave(4021, 'The host sent you home');
    if (!seat.connected) { this.seats = this.seats.filter(s => s !== seat); this.sendInfo(); }
  }

  /* ------------------------------------------------------------ positions and chat */

  private pos(client: Client, m: any) {
    const s = this.seatOf(client), half = VA.W / 2;
    if (s && m) s.pos = { x: Math.round(num(m.x, -half, half) * 100) / 100, z: Math.round(num(m.z, -half, half) * 100) / 100, a: Math.round(num(m.a, -100, 100) * 100) / 100, tr: !!m.tr };
  }
  private broadcastPositions() {
    const list = this.seats.filter(s => s.connected && s.pos).map(s => [s.id, s.pos!.x, s.pos!.z, s.pos!.a, s.pos!.tr ? 1 : 0]);
    const key = JSON.stringify(list);
    if (key === this.lastPos) return;
    this.lastPos = key;
    this.broadcast('pos', list);
  }
  private uniqueName(name: string) {
    let n = name, k = 2;
    while (this.seats.some(s => s.name === n)) n = `${name} ${k++}`;
    return n;
  }
  private line(l: ChatLine) { this.chat.push(l); if (this.chat.length > 200) this.chat.shift(); this.broadcast('chat', l); }
  private system(text: string) { this.line({ at: Date.now(), id: '', name: '', text, sys: true }); }
  private say(client: Client, raw: unknown) {
    const text = String(raw ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200), seat = this.seatOf(client), now = Date.now();
    if (!text || !seat || now - (this.lastChat.get(seat.id) ?? 0) < 700) return;
    this.lastChat.set(seat.id, now);
    this.line({ at: now, id: seat.id, name: seat.name, text });
  }
}
