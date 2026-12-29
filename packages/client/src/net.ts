import { Client, type Room } from 'colyseus.js';
import { getToken, type Me } from './auth.js';
import { SERVER_HTTP, SERVER_WS } from './config.js';
import { av } from './launcher-av.js';
import { bridge } from './launcher-bridge.js';
import { voice } from './voice.js';

/**
 * The game page talks to the game server through this one object. The server owns the farm: it runs the
 * clock and every action. The page predicts growth and its own actions, and the server sends the rest.
 */
export interface Look { color: string; tractor: string; skin: number; hair: number; hat: number; pet: number; long: number }
export interface SeatInfo { id: string; name: string; look: Look; perm: number; connected: boolean; host: boolean }
export interface FarmInfo {
  roomId: string; farmId: string; name: string; hostId: string; hostName: string; max: number;
  settings: { voice: 'all' | 'near'; listed: boolean; guestPerm: number }; seats: SeatInfo[];
}
export interface FarmSummary { id: string; name: string; savedAt: number; crew: string[]; level: number; crops: number; animals: number; fields: number; roomId: string | null }
export interface OpenFarm { roomId: string; farmId: string; name: string; host: string; hostId: string; crew: string[]; max: number; level: number; perm: number }

type Handler = (data: any) => void;
const RKEY = 'volt-acres-reconnect';
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

export function createNet(me: Me) {
  const client = new Client(SERVER_WS);
  const authed = () => { client.auth.token = getToken(); return client; };
  const handlers = new Map<string, Set<Handler>>();
  const emit = (t: string, d?: any) => handlers.get(t)?.forEach(f => { try { f(d); } catch (err) { console.error(err); } });
  const open = new Map<string, OpenFarm>();
  let room: Room | null = null, info: FarmInfo | null = null, playing = false, back = false, leaving = false;

  const api = async (p: string, init: RequestInit = {}) => {
    const r = await fetch(`${SERVER_HTTP}${p}`, { ...init, headers: { authorization: `Bearer ${getToken()}`, 'content-type': 'application/json' } });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || `HTTP ${r.status}`);
    return body;
  };

  function wire(r: Room) {
    room = r;
    sessionStorage.setItem(RKEY, r.reconnectionToken);
    r.onMessage('info', (i: FarmInfo) => { info = i; report(); emit('info', i); });
    r.onMessage('full', (m: any) => { info = m.info; report(); emit('info', m.info); emit('full', m); });
    for (const t of ['p', 'fix', 'pos', 'emote', 'chat', 'opr', 'boost', 'error']) r.onMessage(t, (m: any) => emit(t, m));
    r.onMessage('chatHistory', (l: any[]) => emit('chatHistory', l));
    r.onLeave(code => {
      if (room !== r) return;
      const was = info;
      room = null;
      // 4021 = sent home, 4022 = opened in another window. Anything else we didn't ask for (a dropped line, a server update) is worth coming back from.
      if (leaving || code === 4021 || code === 4022 || !was) return closed(code);
      void comeBack(was);
    });
    void joinVoice();
    return r;
  }
  function closed(code: number) {
    info = null; playing = false; sessionStorage.removeItem(RKEY);
    bridge.setTable(null); void voice.leave();
    emit('left', code);
  }
  /** The connection dropped (weak signal, or the server restarted for an update): keep trying for a minute. */
  async function comeBack(was: FarmInfo) {
    if (back) return;
    back = true; emit('dropped');
    const token = sessionStorage.getItem(RKEY);
    for (let n = 0; n < 14 && back; n++) {
      await wait(n ? 4000 : 600);
      try { if (token) { wire(await authed().reconnect(token)); break; } } catch { /* the room may be gone */ }
      const again = [...open.values()].find(f => f.farmId === was.farmId && f.hostId === was.hostId);
      try { if (again) { wire(await authed().joinById(again.roomId)); break; } } catch { /* an old entry */ }
      try { if (was.hostId === me.id) { wire(await authed().create('farm', { farmId: was.farmId })); break; }
      } catch { /* not up yet */ }
    }
    back = false;
    if (room) emit('back'); else closed(4100);
  }
  const joinVoice = async () => {
    if (!room) return;
    try { await voice.join(`table:${room.roomId}`, { mic: !bridge.quiet, cam: !bridge.quiet }); emit('voice'); }
    catch (err: any) { emit('voiceError', String(err?.message || err)); }
  };
  function report() {
    if (room && info) bridge.setTable({ id: room.roomId, name: info.name, status: playing ? 'playing' : 'waiting', openSeats: Math.max(0, info.max - info.seats.length), host: info.hostId === me.id });
  }

  const net = {
    me, voice, av, bridge, joinVoice,
    on(t: string, f: Handler) { if (!handlers.has(t)) handlers.set(t, new Set()); handlers.get(t)!.add(f); return () => handlers.get(t)!.delete(f); },
    live: () => !!room,
    info: () => info,
    isHost: () => !!info && info.hostId === me.id,
    /** You pressed Start farming (or went back to the farm lobby). */
    setPlaying(on: boolean) { playing = on; report(); },

    /* ---------------- farms */
    listFarms: (): Promise<{ max: number; farms: FarmSummary[] }> => api('/api/farms'),
    deleteFarm: (id: string) => api(`/api/farms/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    getMe: (): Promise<{ look: Look; boost: number }> => api('/api/me'),
    putLook: (look: Look) => api('/api/me/look', { method: 'PUT', body: JSON.stringify(look) }),
    openFarms: () => [...open.values()],
    async open(farmId: string) { return wire(await authed().create('farm', { farmId })); },
    async create(o: { name?: string }) { return wire(await authed().create('farm', { create: o })); },
    async join(roomId: string) { return wire(await authed().joinById(roomId)); },
    async resume() {
      const t = sessionStorage.getItem(RKEY);
      if (!t) return null;
      try { return wire(await authed().reconnect(t)); } catch { sessionStorage.removeItem(RKEY); return null; }
    },
    async leave() { back = false; const r = room; if (!r) return; leaving = true; await r.leave(true).catch(() => {}); leaving = false; if (room === r) { room = null; closed(1000); } },

    /* ---------------- on the farm */
    send(t: string, m?: unknown) { room?.send(t, m as any); },
  };

  // The lobby room lists farms that are open to the family right now.
  async function connectLobby() {
    try {
      const l = await authed().joinOrCreate('lobby');
      l.onMessage('rooms', (list: any[]) => { open.clear(); list.forEach(add); emit('rooms'); });
      l.onMessage('+', ([id, r]: [string, any]) => { open.delete(id); add({ ...r, roomId: id }); emit('rooms'); });
      l.onMessage('-', (id: string) => { open.delete(id); emit('rooms'); });
      ['chat', 'chatHistory', 'online', 'me'].forEach(t => l.onMessage(t, () => {}));
      l.onLeave(() => { open.clear(); emit('rooms'); setTimeout(() => void connectLobby(), 3000); });
    } catch { setTimeout(() => void connectLobby(), 5000); }
  }
  function add(r: any) {
    const m = r.metadata;
    if (m && r.name === 'farm') open.set(r.roomId, { roomId: r.roomId, farmId: m.farmId, name: m.name, host: m.host, hostId: m.hostId, crew: m.crew ?? [], max: m.max ?? 6, level: m.level, perm: m.perm });
  }
  void connectLobby();
  return net;
}

export type Net = ReturnType<typeof createNet>;
