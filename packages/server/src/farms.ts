import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { VA, type Farm } from '@volt/rules';
import { config } from './config.js';

/** A saved farm on disk: DATA_DIR/farms/<ownerId>/<farmId>.json. Only its owner (the host) can open it. */
export interface SaveFile {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  createdAt: number;
  savedAt: number;
  /** People who have farmed here (names only, for the farm list). */
  crew: string[];
  /** What each helper may do, player id -> 0..5 (index into VA.PERMS). Anyone new gets settings.guestPerm. */
  perms: Record<string, number>;
  settings: FarmSettings;
  state: Farm;
}

export interface FarmSettings {
  /** 'all' = everyone on the farm hears everyone, 'near' = closer is louder. */
  voice: 'all' | 'near';
  /** Listed for the family to join. false = invite only. */
  listed: boolean;
  /** Permission for people the host hasn't set yet: 0..5. */
  guestPerm: number;
}

export const DEFAULT_SETTINGS: FarmSettings = { voice: 'all', listed: true, guestPerm: 3 };
export const MAX_FARMS = 6;
/** Longest time a farm catches up on after nobody opened it. */
const MAX_AWAY_MIN = 60 * 24 * 60;

const safe = (s: string) => String(s).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
const dirFor = (ownerId: string) => path.join(config.dataDir, 'farms', safe(ownerId));
const fileFor = (ownerId: string, id: string) => path.join(dirFor(ownerId), `${safe(id)}.json`);
export const cleanName = (s: unknown, fallback: string) => String(s ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 28) || fallback;
export const cleanPerm = (v: unknown, fallback: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 5 ? (v as number) : fallback);

export function newSave(owner: { id: string; name: string }, opts: { name?: string; settings?: Partial<FarmSettings> } = {}): SaveFile {
  const name = cleanName(opts.name, cleanName(`${owner.name}'s farm`, 'My farm')), seed = Math.floor(Math.random() * 1e9);
  const state = config.demoFarm ? VA.showFarm(name, seed) : VA.newFarm(name, seed);
  return { id: randomUUID().slice(0, 12), name, ownerId: owner.id, ownerName: owner.name, createdAt: Date.now(), savedAt: Date.now(), crew: [owner.name], perms: {}, settings: cleanSettings(opts.settings), state };
}

export function cleanSettings(s: Partial<FarmSettings> = {}, base: FarmSettings = DEFAULT_SETTINGS): FarmSettings {
  return {
    voice: s?.voice === 'near' || s?.voice === 'all' ? s.voice : base.voice,
    listed: typeof s?.listed === 'boolean' ? s.listed : base.listed,
    guestPerm: cleanPerm(s?.guestPerm, base.guestPerm),
  };
}

async function writeJson(file: string, data: string) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${randomUUID().slice(0, 8)}.tmp`;
  await fs.writeFile(tmp, data);
  await fs.rename(tmp, file);
}

export async function saveFarm(f: SaveFile) {
  f.savedAt = Date.now();
  await writeJson(fileFor(f.ownerId, f.id), JSON.stringify(f));
}

export async function loadFarm(ownerId: string, id: string): Promise<SaveFile | null> {
  try {
    const f: SaveFile = JSON.parse(await fs.readFile(fileFor(ownerId, id), 'utf8'));
    if (!f?.state?.tiles) return null;
    VA.migrate(f.state);
    f.perms ??= {};
    f.settings = cleanSettings(f.settings);
    return f;
  } catch { return null; }
}

/** Crops keep growing in real time while nobody is on the farm. Returns the minutes that passed. */
export function catchUp(f: SaveFile, now = Date.now()) {
  const min = Math.min(MAX_AWAY_MIN, Math.max(0, (now - f.savedAt) / 60_000) * config.timeScale);
  if (min > 0) VA.advance(f.state, min, true);
  return min;
}

export async function deleteFarm(ownerId: string, id: string) {
  await fs.rm(fileFor(ownerId, id), { force: true });
}

/** Short summaries of a player's own farms, newest first. */
export async function listFarms(ownerId: string) {
  let files: string[] = [];
  try { files = (await fs.readdir(dirFor(ownerId))).filter(f => f.endsWith('.json')); } catch { return []; }
  const out = [];
  for (const f of files) {
    try {
      const s: SaveFile = JSON.parse(await fs.readFile(path.join(dirFor(ownerId), f), 'utf8'));
      const st = VA.farmStats(s.state);
      out.push({ id: s.id, name: s.name, savedAt: s.savedAt, createdAt: s.createdAt, crew: s.crew, level: st.farmLevel, crops: st.crops, animals: st.animals, fields: st.fields });
    } catch { /* skip a broken file */ }
  }
  return out.sort((a, b) => b.savedAt - a.savedAt);
}

/* ---------------- what belongs to a player rather than a farm */

export interface PlayerFile {
  /** Outfit, hat, pet and tractor paint. */
  look: Look;
  /** 0..100, filled by harvesting on other people's farms and spent on your own farm. */
  boost: number;
}
export interface Look { color: string; tractor: string; skin: number; hair: number; hat: number; pet: number; long: number }

const COLORS = ['#ff5a1c', '#e8478b', '#2f8fe0', '#8a5ae0', '#1fa37a', '#e0b21f', '#d92f3f', '#33463d'];
const pick = (v: unknown, n: number, fallback: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < n ? (v as number) : fallback);
export function cleanLook(l: any, id: string): Look {
  let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const base = { color: COLORS[h % 8], tractor: COLORS[h % 8], skin: h % 4, hair: (h >> 3) % 4, hat: (h >> 5) % 4, pet: (h >> 7) % 4, long: (h >> 9) % 2 };
  return {
    color: COLORS.includes(l?.color) ? l.color : base.color, tractor: COLORS.includes(l?.tractor) ? l.tractor : base.tractor,
    skin: pick(l?.skin, 4, base.skin), hair: pick(l?.hair, 4, base.hair), hat: pick(l?.hat, 4, base.hat), pet: pick(l?.pet, 4, base.pet), long: pick(l?.long, 2, base.long),
  };
}
const playerFile = (id: string) => path.join(config.dataDir, 'players', `${safe(id)}.json`);
export async function loadPlayer(id: string): Promise<PlayerFile> {
  let p: any = {};
  try { p = JSON.parse(await fs.readFile(playerFile(id), 'utf8')); } catch { /* first visit */ }
  return { look: cleanLook(p.look, id), boost: Math.max(0, Math.min(100, Number(p.boost) || 0)) };
}
export async function savePlayer(id: string, p: PlayerFile) { await writeJson(playerFile(id), JSON.stringify(p)); }
