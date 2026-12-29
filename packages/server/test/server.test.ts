import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, type Room } from 'colyseus.js';
import { VA as V } from '@volt/rules';
import { createServer } from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { config } from '../src/config.js';

let port = 0, dir = '';
let shutdown: () => Promise<void>;
const hits: any[] = [];
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'volt-acres-'));
  // A fake launcher that records results.
  const fake = createServer((req, res) => {
    let body = '';
    req.on('data', c => (body += c));
    req.on('end', () => { hits.push({ url: req.url, headers: req.headers, body: JSON.parse(body || '{}') }); res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"ratings":[]}'); });
  });
  await new Promise<void>(r => fake.listen(0, r));
  Object.assign(config, { devAuth: true, dataDir: dir, minSessionMs: 0 });
  Object.assign(config.launcher, { apiUrl: `http://127.0.0.1:${(fake.address() as any).port}`, resultSecret: 'test-secret' });
  const ob = await import('../src/outbox.js');
  Object.assign((ob.outbox as any).opts, { dataDir: dir, apiUrl: config.launcher.apiUrl, secret: 'test-secret' });
  (ob.outbox as any).dir = path.join(dir, 'outbox');
  await ob.outbox.start(200);
  const { createApp } = await import('../src/app.js');
  const { gameServer } = createApp();
  port = 30000 + Math.floor(Math.random() * 20000);
  await gameServer.listen(port);
  shutdown = async () => { ob.outbox.stop(); await gameServer.gracefullyShutdown(false); fake.close(); };
});
afterAll(async () => { await shutdown?.(); });

const client = (name: string) => { const c = new Client(`ws://127.0.0.1:${port}`); c.auth.token = `dev:${name}`; return c; };
const api = async (p: string, name: string, init: RequestInit = {}) => (await fetch(`http://127.0.0.1:${port}${p}`, { ...init, headers: { authorization: `Bearer dev:${name}`, 'content-type': 'application/json' } })).json();

/** Keeps a copy of the farm the way the page does: the full farm once, then predictions plus patches. */
function page(room: Room) {
  const pg: any = { S: null, info: null, events: [], fixes: 0, boost: 0, errors: [], n: 0 };
  room.onMessage('full', m => { pg.S = m.S; pg.info = m.info; pg.boost = m.boost; });
  room.onMessage('p', m => { pg.events.push(...(m.ev ?? [])); if (!pg.S) return; if (m.t > pg.S.t) V.view(pg.S, m.t - pg.S.t); for (const [i, t] of m.T ?? []) pg.S.tiles[i] = t; Object.assign(pg.S, m.s); });
  room.onMessage('fix', m => { pg.fixes++; for (const [i, t] of m.T) pg.S.tiles[i] = t; Object.assign(pg.S, m.s); });
  room.onMessage('info', m => (pg.info = m));
  room.onMessage('boost', m => (pg.boost = m));
  room.onMessage('error', m => pg.errors.push(m));
  room.onMessage('opr', m => m.err && pg.errors.push(m.err));
  ['pos', 'emote', 'chat', 'chatHistory'].forEach(t => room.onMessage(t, () => {}));
  pg.act = (l: any, h: any = { kind: 'crop', id: 'lettuce' }, tr = false) => room.send('act', { n: ++pg.n, l, h, tr });
  pg.until = async (f: () => unknown, what = String(f)) => { for (let k = 0; k < 200; k++) { if (f()) return; await wait(25); } throw new Error('timed out: ' + what); };
  return pg;
}
const mid = V.at(20, 20);

describe('farm room', () => {
  it('rejects players without a token', async () => {
    await expect(new Client(`ws://127.0.0.1:${port}`).create('farm', { create: {} })).rejects.toBeTruthy();
  });

  let farmId = '';
  it('shares one farm: work, permissions, the visit boost, saving and the launcher result', async () => {
    const ra = await client('Ana').create('farm', { create: { name: 'Test Acres' } }), a = page(ra);
    await a.until(() => a.S);
    farmId = a.info.farmId;
    expect(a.S.c).toBe(500);
    expect(a.info.seats[0]).toMatchObject({ name: 'Ana', host: true, perm: 5 });
    const rb = await client('Ben').joinById(ra.roomId), b = page(rb);
    await b.until(() => b.S && a.info.seats.length === 2);

    a.act([[mid, 'plow']]);
    await b.until(() => b.S.tiles[mid]?.k === 'soil');
    expect(b.S.c).toBe(490);
    expect(b.events.some((e: any) => e.by === 'dev-ana' && e.ev[0].e === 'plow')).toBe(true);

    // Two people press the same tile: one plants, the other is told what is really there.
    a.act([[mid, 'plant']]); b.act([[mid, 'plant']]);
    await b.until(() => b.fixes === 1 || a.fixes === 1);
    expect(b.S.tiles[mid].k).toBe('crop'); expect(b.S.c).toBe(475);

    // Only the host changes permissions, and the server enforces them.
    rb.send('perm', { playerId: 'dev-ben', perm: 5 });
    await b.until(() => b.errors.length === 1);
    ra.send('perm', { playerId: 'dev-ben', perm: 1 });
    await b.until(() => b.info.seats[1].perm === 1);
    b.act([[mid + 1, 'plow']]);
    await b.until(() => b.fixes >= 1);
    expect(a.S.tiles[mid + 1]).toBeNull();

    // Ben harvests on Ana's farm: she gets the coins, he gets the boost.
    const { matchMaker } = await import('@colyseus/core');
    const room: any = matchMaker.getLocalRoomById(ra.roomId);
    room.st.tiles[mid].g = 99;
    await b.until(() => V.ready(b.S, b.S.tiles[mid]));
    b.act([[mid, 'harvest']], null);
    await a.until(() => a.S.c === 505 && !a.S.tiles[mid]);
    await b.until(() => b.boost === 4);

    // Every page agrees with the server.
    for (const pg of [a, b]) { await wait(300); expect(pg.S.tiles.filter(Boolean)).toEqual(room.st.tiles.filter(Boolean)); expect(pg.S.quests).toEqual(room.st.quests); expect(pg.S.lvl).toBe(room.st.lvl); }

    await rb.leave(); await ra.leave(); await wait(900);
    const mine = await api('/api/farms', 'Ana');
    expect(mine.farms).toHaveLength(1);
    expect(mine.farms[0]).toMatchObject({ id: farmId, name: 'Test Acres', level: 1, roomId: null });
    expect((await api('/api/farms', 'Ben')).farms).toHaveLength(0);
    expect((await api('/api/me', 'Ben')).boost).toBe(4);

    const hit = hits.find(h => h.url === '/v1/matches');
    expect(hit.headers['x-game-signature']).toMatch(/^t=\d+,v1=[0-9a-f]{64}$/);
    expect(hit.body).toMatchObject({ game: 'volt-acres', ranked: false, ladder: null, tableName: 'Test Acres' });
    const seat = (n: string) => hit.body.seats.find((s: any) => s.displayName === n).stats;
    expect(seat('Ana')).toMatchObject({ farmLevel: 1, harvests: 0 });
    expect(seat('Ben')).toMatchObject({ harvests: 1, coinsEarned: 30, helped: 1 });
    expect(seat('Ben').farmLevel).toBeUndefined();
  });

  it('grows while everyone is away, and only the owner can open it', async () => {
    await expect(client('Ben').create('farm', { farmId })).rejects.toBeTruthy();
    const file = path.join(dir, 'farms', 'dev-ana', `${farmId}.json`), save = JSON.parse(await fs.readFile(file, 'utf8'));
    save.state.tiles[mid] = { k: 'crop', id: 'lettuce', g: 0, w: 0 }; save.savedAt = Date.now() - 2 * 3600 * 1000;
    await fs.writeFile(file, JSON.stringify(save));
    const ra = await client('Ana').create('farm', { farmId }), a = page(ra);
    await a.until(() => a.S && a.events.length);
    expect(V.ready(a.S, a.S.tiles[mid])).toBe(true);
    expect(Math.round(a.events[0].ev[0].min)).toBe(120);
    await expect(client('Ana').create('farm', { farmId })).rejects.toBeTruthy(); // already open
    // A second window takes over the seat instead of taking another one.
    const r2 = await client('Ana').joinById(ra.roomId), a2 = page(r2);
    await a2.until(() => a2.S);
    expect(a2.info.seats).toHaveLength(1);
    await wait(200); expect(a2.info.seats).toHaveLength(1);
    r2.send('op', { op: 'plot', a: [1] }); // costs 25 diamonds, she has 10
    await wait(200); expect(a2.S.open[1]).toBe(0);
    r2.send('act', { n: 1, l: 'junk', h: 7 }); r2.send('act', null); r2.send('op', { op: 'use', a: [{}, []] }); r2.send('settings', null); r2.send('pos', { x: 'a' });
    await wait(200); expect(r2.connection.isOpen).toBe(true);
    await r2.leave();
  });

  it('seats six, and hands out voice tokens only to people on the farm', async () => {
    const host = await client('P0').create('farm', { create: {} }); page(host);
    const rest = []; for (let k = 1; k < 6; k++) { const r = await client('P' + k).joinById(host.roomId); page(r); rest.push(r); }
    await expect(client('P6').joinById(host.roomId)).rejects.toBeTruthy();
    const r = await fetch(`http://127.0.0.1:${port}/api/voice-token`, { method: 'POST', headers: { authorization: 'Bearer dev:Cy', 'content-type': 'application/json' }, body: JSON.stringify({ room: `table:${host.roomId}` }) });
    expect([403, 503]).toContain(r.status);
    for (const x of [...rest, host]) await x.leave();
  });
});
