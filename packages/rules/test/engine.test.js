import { describe, expect, it } from 'vitest';
import { VA as V } from '../src/index.js';

const lettuce = { kind: 'crop', id: 'lettuce' }, mid = V.at(20, 20);
const fresh = () => { const S = V.newFarm('t', 5); S.wx = 'sun'; S.wxT = 1e9; return S; };

describe('working the land', () => {
  it('plows, plants, waters and harvests with the original numbers', () => {
    const S = fresh(), go = () => V.act(S, mid, lettuce);
    expect(go().A.a).toBe('plow'); expect(S.c).toBe(490);
    expect(go().A.a).toBe('plant'); expect(S.c).toBe(475);
    V.advance(S, 5); expect(S.tiles[mid].g).toBeCloseTo(5);
    expect(go().A.a).toBe('water');
    V.advance(S, 2.5); // wet crops grow twice as fast
    expect(go().A.a).toBe('harvest'); expect(S.c).toBe(505); expect(S.res.veg).toBe(1); expect(S.tiles[mid]).toBeNull();
  });
  it('respects seasons, levels and permissions', () => {
    const S = fresh();
    expect(V.actionFor(S, mid, { kind: 'crop', id: 'tomato' }).no).toBe(1);
    expect(V.actionFor(S, mid, { kind: 'crop', id: 'peanut' }).label).toMatch(/season/);
    expect(V.actionFor(S, mid, lettuce, 1).no).toBe(1);
    expect(V.op(S, 'plot', [1], 4).ok).toBe(false);
  });
  it('skips a tile whose next step someone else already did', () => {
    const S = fresh();
    expect(V.actTiles(S, [[mid, 'plow']], lettuce, 5, 'a').ok).toBe(true);
    const r = V.actTiles(S, [[mid, 'plow']], lettuce, 5, 'b');
    expect(r.ok).toBe(false); expect(r.missed).toEqual([mid]); expect(S.tiles[mid].k).toBe('soil');
  });
  it('drains only the driver\'s own tractor', () => {
    const S = fresh(), l = [0, 1, 2].map(k => [mid + k, 'plow']);
    expect(V.actTiles(S, l, lettuce, 5, 'a', true).done).toHaveLength(3);
    expect(V.charge(S, 'a')).toBeLessThan(100); expect(V.charge(S, 'b')).toBe(100);
  });
});

describe('bad input from a page', () => {
  it('never throws, never pays and never leaves the farm half changed', () => {
    const S = V.showFarm('x'), before = JSON.stringify(S);
    for (const h of [{ kind: 'build', id: 'constructor' }, { kind: 'crop', id: '__proto__' }, { kind: 'x', id: 'y' }, null]) for (const i of [-1, 5e9, 1.5, NaN]) expect(V.actTiles(S, [[i, 'place']], h, 5, 'a').ok).toBe(false);
    for (const [n, a] of [['use', [0, 'trade', 9]], ['use', ['x', 'hire', 1]], ['use', [1, 'constructor', 0]], ['toString', []], ['job', ['nope']], ['plot', [99]], ['claim', [12345]], ['use', [S.tiles.findIndex(t => t?.id === 'drone'), 'hire', -5]]]) expect(V.op(S, n, a, 5).ok, n + a).toBe(false);
    expect(JSON.stringify(S)).toBe(before);
  });
});

describe('time', () => {
  it('a page predicts growth without the server', () => {
    const S = V.showFarm('x'); S.wxT = 1e9; const P = structuredClone(S);
    for (let k = 0; k < 200; k++) V.advance(S, .05); V.view(P, 10);
    S.tiles.forEach((t, i) => { if (t && t.k === 'crop') expect(Math.abs(t.g - P.tiles[i].g)).toBeLessThan(.2); });
  });
  it('a long solo game never goes broke and keeps leveling', () => {
    const S = V.newFarm('b', 9); let n = 0;
    for (let m = 0; m < 2500; m++) {
      V.advance(S, 1);
      for (let k = 0; k < 12; k++) { const s = V.season(S), c = V.LIST.crop.filter(id => { const it = V.item('crop', id); return it.l <= S.lvl && it.seas.includes(s) && it.time <= 60 && it.c * 4 < S.c + 60; }).pop() || 'lettuce'; V.act(S, V.at(14 + (n * 7) % 14, 14 + ((n * 7 / 14) | 0) % 14), { kind: 'crop', id: c }); n++; }
      for (const q of [...S.quests]) V.claimQuest(S, q.id);
      for (const k of ['c', 'd', 'm', 'tk']) expect(S[k] >= 0 && Number.isFinite(S[k])).toBe(true);
    }
    expect(S.lvl).toBeGreaterThan(5);
  });
});
