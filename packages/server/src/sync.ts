import type { Farm } from '@volt/rules';

/** What a page could not have predicted: changed tiles and changed farm values. */
export interface FarmDiff { T?: [number, any][]; s?: Record<string, any> }

/** Minutes (or units) a timer may be off before it counts as changed. */
const SLACK = 0.3;
/** Moves with the clock on its own, so it never counts as a change. */
const CLOCK = new Set(['t', 'wxT', 'seed', 'tiles']);

function same(a: any, b: any): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  for (const k in a) if (k !== 'job' && !close(a[k], b[k])) return false;
  for (const k in b) if (k !== 'job' && a[k] === undefined && b[k] !== undefined) return false;
  return true;
}
const close = (x: any, y: any) => x === y || (typeof x === 'number' && typeof y === 'number' && !(Number.isInteger(x) && Number.isInteger(y)) && Math.abs(x - y) < SLACK);

function value(a: any, b: any, k: string) {
  if (k === 'boostOn') return Math.abs(a - b) < SLACK;
  if (k === 'jobs' && a?.cur && b?.cur) return a.cur.id === b.cur.id && Math.abs(a.cur.left - b.cur.left) < SLACK && JSON.stringify({ ...a, cur: 0 }) === JSON.stringify({ ...b, cur: 0 });
  return a === b || (typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b));
}

/** st = the real farm, shadow = what every page has worked out by itself. null when they agree. */
export function diffFarm(st: Farm, shadow: Farm): FarmDiff | null {
  const T: [number, any][] = [], s: Record<string, any> = {};
  for (let i = 0; i < st.tiles.length; i++) if (!same(st.tiles[i], shadow.tiles[i])) T.push([i, st.tiles[i]]);
  for (const k in st) if (!CLOCK.has(k) && !value(st[k], shadow[k], k)) s[k] = st[k];
  const any = Object.keys(s).length;
  if (!T.length && !any) return null;
  return { ...(T.length ? { T } : {}), ...(any ? { s } : {}) };
}

export function syncShadow(st: Farm, shadow: Farm, d: FarmDiff) {
  for (const [i, t] of d.T ?? []) shadow.tiles[i] = t && { ...t };
  for (const k in d.s) shadow[k] = structuredClone(d.s[k]);
  shadow.t = st.t;
}
