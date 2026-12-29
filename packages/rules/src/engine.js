/* Volt Acres rules engine. No drawing here, so the game server runs it and the page uses it for instant feedback.
   All times are game minutes. In real-time mode one game minute is one real minute, like the original. */
const PLOT = 14, W = PLOT * 3, SEASON = 17, SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'];
const ALL = [0, 1, 2, 3], WATER_CAP = 180, PLOW = 10, H = 60, DAY = 1440;
const BASE_STORE = 20;

// name, level, plant cost, harvest coins, grow minutes, seasons, resource
const CROPS = {
  lettuce: ['Lettuce', 1, 15, 30, 10, ALL, 'veg'],
  carrot: ['Carrot', 1, 35, 60, 20, [0, 2, 3], 'veg'],
  peanut: ['Peanut', 1, 40, 65, 30, [1, 3], 'grain'],
  potato: ['Potato', 2, 60, 120, 180, ALL, 'veg'],
  grape: ['Grape', 2, 50, 100, 360, [2, 3], 'fruit'],
  eggplant: ['Eggplant', 2, 80, 240, DAY, ALL, 'veg'],
  onion: ['Onion', 3, 80, 150, 210, [0, 1, 2], 'veg'],
  cabbage: ['Cabbage', 3, 100, 145, 45, [0, 1], 'veg'],
  pumpkin: ['Pumpkin', 3, 100, 400, 2 * DAY, [1, 2], 'veg'],
  squash: ['Squash', 3, 120, 150, 15, [0, 3], 'veg'],
  cotton: ['Cotton', 4, 100, 190, 720, ALL, 'fiber'],
  tomato: ['Tomato', 4, 120, 165, 120, [0], 'fruit'],
  paprika: ['Yellow paprika', 4, 125, 180, 90, [0, 2], 'veg'],
  aloe: ['Aloe vera', 4, 150, 220, 240, [1, 3], 'spice'],
  pea: ['Pea', 5, 180, 280, 480, [0, 2], 'veg'],
  blackberry: ['Blackberry', 5, 220, 280, 240, [1, 3], 'fruit'],
  turnip: ['Turnip', 6, 200, 225, 10, [2, 3], 'veg'],
  watermelon: ['Watermelon', 6, 250, 800, 2 * DAY, ALL, 'fruit'],
  bean: ['Bean', 7, 200, 240, 30, [2, 3], 'grain'],
  cauliflower: ['Cauliflower', 7, 260, 310, 45, [2], 'veg'],
  pepper: ['Black pepper', 8, 500, 0, 720, ALL, 'spice', 1],
  strawberry: ['Strawberry', 14, 800, 1500, 600, [0, 1], 'fruit'],
  corn: ['Corn', 18, 2000, 3000, 480, [1, 2], 'grain'],
};
// trees stay forever and fruit in their seasons, at most once every 51 minutes
const TREES = {
  apple: ['Apple tree', 1, 100, 8, ALL, 'fruit'],
  lemon: ['Lemon tree', 2, 200, 30, [2], 'fruit'],
  pear: ['Pear tree', 3, 300, 15, [0, 1, 2], 'fruit'],
  almond: ['Almond tree', 4, 350, 20, [1, 2], 'grain'],
  banana: ['Banana tree', 5, 400, 50, [1], 'fruit'],
  peach: ['Peach tree', 5, 420, 25, [0, 2], 'fruit'],
  bamboo: ['Bamboo', 6, 600, 30, [0, 1], 'wood'],
  coconut: ['Coconut palm', 7, 800, 60, [1], 'fruit'],
  orange: ['Orange tree', 8, 1000, 80, [0], 'fruit'],
  cypress: ['Cypress', 9, 1250, 50, [2, 3], 'wood'],
  apricot: ['Apricot tree', 10, 1500, 60, [1, 2], 'fruit'],
  cherry: ['Cherry tree', 11, 1750, 110, [1], 'fruit'],
  money: ['Money tree', 16, 5000, 0, [3], 'none', 1],
};
// flowers stay planted; time is fixed, but a dry bed loses up to 60% of its value
const FLOWERS = {
  daisy: ['Daisy', 1, 60, 24, 60, ALL],
  tulip: ['Tulip', 3, 150, 46, 90, [0, 3]],
  lavender: ['Lavender', 5, 320, 90, 180, [1, 2]],
  sunflower: ['Sunflower', 8, 700, 190, 300, [1, 2]],
  rose: ['Rose', 11, 1200, 330, 480, ALL],
};
// name, level, price, feed coins, feeds needed, minutes per feed, harvest coins, resource
const ANIMALS = {
  chicken: ['Leghorn hen', 2, 200, 12, 4, 15, 66, 'egg'],
  duck: ['Duck', 4, 450, 24, 3, 20, 108, 'egg'],
  sheep: ['Sheep', 6, 900, 45, 3, 40, 215, 'wool'],
  cow: ['Jersey cow', 8, 1600, 80, 3, 30, 370, 'milk'],
  alpaca: ['Alpaca', 10, 2400, 110, 3, 60, 560, 'wool'],
  redhen: ['New Hampshire hen', 12, 2600, 130, 4, 15, 584, 'egg'],
};
// name, level, price per tile, minutes, coins
const FISH = {
  carp: ['Carp pond', 3, 180, 60, 34],
  trout: ['Trout pond', 6, 420, 120, 92],
  koi: ['Koi pond', 9, 900, 240, 230],
};
const RES = { veg: 'Vegetables', fruit: 'Fruit', grain: 'Grain', flower: 'Flowers', egg: 'Eggs', milk: 'Milk', wool: 'Wool', fish: 'Fish', fiber: 'Fiber', wood: 'Wood', spice: 'Spices', honey: 'Honey', jam: 'Jam', cheese: 'Cheese', nugget: 'Gold nuggets' };
// c coins, d diamonds, m medals, t tickets; s = [width, depth]
const BUILDS = {
  well: { n: 'Solar well', l: 1, s: [1, 1], d: 4, info: '25 coins every 2 minutes' },
  vegstand: { n: 'Veggie stand', l: 2, s: [2, 2], c: 400, store: { veg: 40 }, trade: [[{ veg: 10 }, { d: 2 }]], info: '10 vegetables for 2 diamonds. Holds 40 more' },
  fruitstand: { n: 'Fruit stand', l: 2, s: [2, 2], c: 600, store: { fruit: 40 }, trade: [[{ fruit: 10 }, { d: 2 }]], info: '10 fruit for 2 diamonds. Holds 40 more' },
  charger: { n: 'Charge pad', l: 2, s: [2, 2], m: 2, info: 'Park the tractor here to recharge it' },
  flowerstand: { n: 'Flower stand', l: 3, s: [2, 2], c: 900, store: { flower: 40 }, trade: [[{ flower: 10 }, { d: 3 }]], info: '10 flowers for 3 diamonds. Holds 40 more' },
  coldstore: { n: 'Cold store', l: 3, s: [2, 3], c: 2500, all: 10, info: 'Room for 10 more of everything' },
  market: { n: 'Market hall', l: 4, s: [3, 2], c: 3000, trade: [[{ egg: 10 }, { d: 3 }], [{ milk: 10 }, { d: 5 }], [{ wool: 10 }, { d: 5 }], [{ fish: 10 }, { d: 4 }], [{ fiber: 10 }, { d: 4 }], [{ wood: 10 }, { d: 3 }], [{ grain: 10 }, { d: 3 }], [{ spice: 10 }, { d: 5 }]], info: 'Trades eggs, milk, wool, fish and more for diamonds' },
  sprinkler: { n: 'Smart sprinkler', l: 5, s: [1, 1], m: 1, r: 2, info: 'Keeps every bed within 2 tiles wet. Freezes in snow' },
  pawn: { n: 'Gold exchange', l: 5, s: [2, 2], m: 5, trade: [[{ nugget: 10 }, { m: 1 }], [{ nugget: 5 }, { t: 10 }]], info: 'Gold nuggets for medals or tickets' },
  house: { n: 'Pod house', l: 5, s: [4, 3], c: 15000, stages: 4, one: 1, info: 'Built in 4 paid stages. Cook, paint and play music inside' },
  silo: { n: 'Grain silo', l: 6, s: [2, 2], c: 4000, store: { grain: 40 }, info: 'Room for 40 more grain' },
  beacon: { n: 'Drone beacon', l: 6, s: [1, 1], m: 4, info: 'Fast travel point on the map' },
  hive: { n: 'Beehive', l: 7, s: [1, 1], d: 10, info: '1 honey and 5 diamonds every 23 hours' },
  feeder: { n: 'Auto feeder', l: 12, s: [1, 1], m: 4, r: 3, info: 'Loads 2 extra feeds into 12 animals, every 15 minutes' },
  honeystand: { n: 'Honey stand', l: 12, s: [2, 2], m: 10, store: { honey: 40 }, trade: [[{ honey: 20 }, { m: 1 }]], info: '20 honey for 1 medal' },
  press: { n: 'Fruit press', l: 13, s: [2, 2], c: 9000, make: [{ fruit: 10 }, 'jam', 5], info: '10 fruit into 1 jam, 5 minutes' },
  jamstall: { n: 'Jam stall', l: 15, s: [2, 2], m: 10, store: { jam: 20 }, trade: [[{ jam: 10 }, { m: 1 }]], info: '10 jam for 1 medal' },
  bigbarn: { n: 'Red barn', l: 15, s: [4, 3], m: 15, all: 100, info: 'Room for 100 more of everything' },
  dairy: { n: 'Dairy', l: 16, s: [2, 2], c: 12000, make: [{ milk: 10 }, 'cheese', 5], info: '10 milk into 1 cheese, 5 minutes' },
  cheesestand: { n: 'Cheese stand', l: 18, s: [2, 2], m: 10, store: { cheese: 20 }, trade: [[{ cheese: 10 }, { m: 1 }]], info: '10 cheese for 1 medal' },
  hub: { n: 'Fast charge hub', l: 14, s: [3, 3], m: 25, info: 'The tractor never runs out while this stands' },
  drone: { n: 'Farmhand drone', l: 20, s: [1, 1], m: 20, r: 6, info: 'Works a 13 by 13 area. 2 tickets an hour, up to 4 hours' },
  gift: { n: 'Gift shop', l: 22, s: [2, 2], m: 5, trade: [[{ c: 250000 }, { m: 1 }]], info: '250,000 coins for 1 medal' },
  agency: { n: 'Ad agency', l: 24, s: [3, 2], m: 20, one: 1, info: 'Adds 3 more quests, 1 medal each' },
  croplab: { n: 'Crop lab', l: 24, s: [2, 2], m: 80, one: 1, buff: 'crop', info: 'Each level: crops pay 2% more' },
  orchardlab: { n: 'Orchard lab', l: 25, s: [2, 2], m: 80, one: 1, buff: 'tree', info: 'Each level: trees pay 2% more' },
  barnlab: { n: 'Animal lab', l: 26, s: [2, 2], m: 80, one: 1, buff: 'animal', info: 'Each level: animals pay 2% more' },
  bloomlab: { n: 'Bloom lab', l: 27, s: [2, 2], m: 80, one: 1, buff: 'flower', info: 'Each level: flowers pay 2% more' },
  aqualab: { n: 'Aqua lab', l: 28, s: [2, 2], m: 80, one: 1, buff: 'pond', info: 'Each level: ponds pay 2% more' },
};
const DECOR = {
  path: { n: 'Smooth path', l: 1, s: [1, 1], c: 10, flat: 1, info: 'Walk and drive faster' },
  fence: { n: 'Steel fence', l: 1, s: [1, 1], c: 20, info: 'Joins up with its neighbors' },
  lamp: { n: 'Solar lamp', l: 2, s: [1, 1], d: 8, info: 'Lights up at night' },
  bench: { n: 'Bench', l: 2, s: [1, 1], d: 6, info: 'A place to sit' },
  solar: { n: 'Solar array', l: 4, s: [2, 2], d: 20, info: 'Tilts with the sun' },
  turbine: { n: 'Mini turbine', l: 7, s: [1, 1], d: 25, info: 'Spins in the wind' },
  fountain: { n: 'Fountain', l: 10, s: [3, 3], d: 60, info: 'Runs day and night' },
};
const JOBS = [
  { id: 'soup', at: 'Stove', n: 'Garden soup', use: { veg: 8, spice: 1 }, get: { t: 6 }, min: 10 },
  { id: 'sushi', at: 'Stove', n: 'Sushi platter', use: { fish: 10, grain: 5 }, get: { t: 20 }, min: 20 },
  { id: 'mush', at: 'Easel', n: 'Orchard still life', use: { fruit: 10, d: 5 }, get: { t: 15 }, min: 20, need: 30 },
  { id: 'sun', at: 'Easel', n: 'Sunflower painting', use: { flower: 15, d: 10 }, get: { m: 1 }, min: 45, need: 30 },
  { id: 'seren', at: 'Piano', n: 'Little serenade', use: { d: 20 }, get: { t: 15, m: 1 }, min: 30, need: 60 },
  { id: 'ode', at: 'Piano', n: 'Ode to the harvest', use: { d: 35 }, get: { m: 2 }, min: 60, need: 60 },
];
const PERMS = ['None', 'Harvest', 'Quests', 'Plant', 'Build', 'Full'];
const PLOT_PRICE = [100, 25, 75, 25, 0, 50, 100, 50, 75];

const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k) ? o[k] : undefined;
const item = (kind, id) => {
  if (kind === 'crop') { const a = own(CROPS, id); return a && { kind, id, n: a[0], l: a[1], c: a[2], pay: a[3], time: a[4], seas: a[5], res: a[6], dia: a[7] || 0 }; }
  if (kind === 'tree') { const a = own(TREES, id); return a && { kind, id, n: a[0], l: a[1], c: a[2], pay: a[3], time: 51, seas: a[4], res: a[5], dia: a[6] || 0 }; }
  if (kind === 'flower') { const a = own(FLOWERS, id); return a && { kind, id, n: a[0], l: a[1], c: a[2], pay: a[3], time: a[4], seas: a[5], res: 'flower' }; }
  if (kind === 'animal') { const a = own(ANIMALS, id); return a && { kind, id, n: a[0], l: a[1], c: a[2], feed: a[3], feeds: a[4], time: a[5], pay: a[6], res: a[7], seas: ALL }; }
  if (kind === 'pond') { const a = own(FISH, id); return a && { kind, id, n: a[0], l: a[1], c: a[2], time: a[3], pay: a[4], res: 'fish', seas: ALL }; }
  const b = kind === 'build' ? own(BUILDS, id) : kind === 'decor' ? own(DECOR, id) : undefined;
  return b && Object.assign({ kind, id, seas: ALL }, b);
};
const LIST = { crop: Object.keys(CROPS), tree: Object.keys(TREES), flower: Object.keys(FLOWERS), animal: Object.keys(ANIMALS), pond: Object.keys(FISH), build: Object.keys(BUILDS).sort((a, b) => BUILDS[a].l - BUILDS[b].l), decor: Object.keys(DECOR) };
const xpFor = min => Math.max(1, Math.round(2.2 * Math.pow(min / 10, 0.6)));
const levelXp = l => Math.round(30 * Math.pow(l, 1.65));       // to go from l to l+1
const itemXp = l => 8 + l * 6;                                   // harvests of one item to its next level

const rnd = S => { S.seed = (S.seed * 1664525 + 1013904223) >>> 0; return S.seed / 4294967296; };
const X = i => i % W, Z = i => (i / W) | 0, at = (x, z) => (x < 0 || z < 0 || x >= W || z >= W) ? -1 : z * W + x;
const plotOf = i => ((Z(i) / PLOT) | 0) * 3 + ((X(i) / PLOT) | 0);
const season = S => Math.floor(S.t / SEASON) % 4;

function rollWeather(S) {
  const s = season(S), r = rnd(S);
  S.wx = s === 0 || s === 2 ? (r < .25 ? 'rain' : 'sun') : s === 1 ? (r < .031 ? 'rain' : r < .25 ? 'drought' : 'sun') : (r < .031 ? 'rain' : r < .25 ? 'snow' : 'sun');
}
function newFarm(name, seed) {
  const S = { v: 1, name, seed: seed || 7, t: 2, wx: 'sun', wxT: 8.5, tiles: Array(W * W).fill(null), open: [0, 0, 0, 0, 1, 0, 0, 0, 0],
    c: 500, d: 10, m: 3, tk: 0, res: {}, lvl: 1, xp: 0, il: {}, ih: {}, quests: [], qn: 0, gold: 0, tr: {}, boostOn: 0, jobs: {}, buffs: {}, stat: { harv: 0, coin: 0, quest: 0, plow: 0 }, log: [] };
  refillQuests(S);
  return S;
}
const cap = (S, r) => {
  let n = BASE_STORE;
  for (const t of S.tiles) if (t && t.k === 'build') { const b = BUILDS[t.id]; if (b.all) n += b.all; if (b.store && b.store[r]) n += b.store[r]; }
  return n;
};
const has = (S, k, id) => S.tiles.some(t => t && t.k === k && t.id === id);
const wallet = { c: 'c', d: 'd', m: 'm', t: 'tk' };
const canPay = (S, cost) => Object.entries(cost).every(([k, v]) => (wallet[k] ? S[wallet[k]] : S.res[k] || 0) >= v);
const pay = (S, cost) => { for (const [k, v] of Object.entries(cost)) if (wallet[k]) S[wallet[k]] -= v; else S.res[k] -= v; };
const gain = (S, g) => { for (const [k, v] of Object.entries(g)) if (wallet[k]) S[wallet[k]] += v; else S.res[k] = Math.min(cap(S, k), (S.res[k] || 0) + v); };
const priceOf = it => { const p = {}; for (const k of ['c', 'd', 'm']) if (it[k]) p[k] = it[k]; return p; };
function addXp(S, n, ev) {
  if (S.boostOn > 0) n *= 2;
  S.xp += n;
  while (S.xp >= levelXp(S.lvl)) { S.xp -= levelXp(S.lvl); S.lvl++; const d = 2 + Math.floor(S.lvl / 4); S.d += d; ev && ev.push({ e: 'level', lvl: S.lvl, d }); }
}

/* ---------- quests ---------- */
function makeQuest(S, ad) {
  const s = season(S), opts = [];
  for (const k of ['crop', 'crop', 'crop', 'flower', 'animal']) {
    const ids = LIST[k].filter(id => { const it = item(k, id); return it.l <= S.lvl && it.l >= S.lvl - 12 && it.seas.includes(s) && (k !== 'crop' || it.time <= 60 + S.lvl * 30); });
    if (ids.length) opts.push([k, ids[Math.floor(rnd(S) * ids.length)]]);
  }
  const [k, id] = opts[Math.floor(rnd(S) * opts.length)], it = item(k, id);
  const base = k === 'crop' ? (it.time > 200 ? 8 : 16) : 8, need = base + Math.floor(rnd(S) * 3) * 4;
  return { id: ++S.qn, k, it: id, need, got: 0, ad: !!ad, get: ad ? { d: 14 + Math.floor(rnd(S) * 12), c: 800 } : { m: need > 12 ? 2 : 1, c: need * 10 } };
}
function refillQuests(S) {
  while (S.quests.filter(q => !q.ad).length < 3) S.quests.push(makeQuest(S));
}
function questHit(S, k, id, n, ev) {
  for (const q of S.quests) if (q.k === k && q.it === id && q.got < q.need) { q.got = Math.min(q.need, q.got + n); if (q.got === q.need) ev && ev.push({ e: 'quest', q }); }
}
function claimQuest(S, id) {
  const i = S.quests.findIndex(q => q.id === id && q.got >= q.need); if (i < 0) return null;
  const q = S.quests.splice(i, 1)[0]; gain(S, q.get); S.stat.quest++; const ev = []; addXp(S, 20 + q.need * 2, ev); refillQuests(S); return ev;
}
function dropQuest(S, id) {
  if (S.t < (S.dropAt || 0)) return false;
  const i = S.quests.findIndex(q => q.id === id); if (i < 0) return false;
  S.quests.splice(i, 1); S.dropAt = S.t + DAY; refillQuests(S); return true;
}

/* ---------- tiles ---------- */
const info = t => t && item(t.k === 'path' || t.k === 'fence' ? 'decor' : t.k, t.id);
const TREE_GROW = 34;
function ready(S, t) {
  if (!t) return false;
  switch (t.k) {
    case 'crop': return t.g >= CROPS[t.id][4];
    case 'flower': return t.g >= FLOWERS[t.id][4];
    case 'tree': return t.g >= TREE_GROW && t.cd <= 0 && TREES[t.id][4].includes(season(S));
    case 'animal': return t.n >= ANIMALS[t.id][4] && t.c <= 0;
    case 'pond': return t.g >= FISH[t.id][3];
    case 'build': return t.id === 'well' ? t.g >= 2 : t.id === 'hive' ? t.g >= 23 * H : BUILDS[t.id].make ? t.busy && t.g >= BUILDS[t.id].make[2] : false;
  }
  return false;
}
const hungry = t => t && t.k === 'animal' && t.c <= 0 && t.n < ANIMALS[t.id][4];
const root0 = (S, i) => { const t = S.tiles[i]; return t && t.of !== undefined ? t.of : i; };
function left(S, t) { // minutes until ready, at the current water level
  if (t.k === 'crop') { const need = Math.max(0, CROPS[t.id][4] - t.g); if (S.wx === 'snow') return need; const dr = S.wx === 'drought' ? 2 : 1, wet = t.w / dr; return need <= wet * 2 ? need / 2 : need - wet; }
  if (t.k === 'flower') return Math.max(0, FLOWERS[t.id][4] - t.g);
  if (t.k === 'pond') return Math.max(0, FISH[t.id][3] - t.g);
  if (t.k === 'tree') { if (t.g < TREE_GROW) return TREE_GROW - t.g; const ss = TREES[t.id][4]; for (let m = Math.max(0, t.cd); m < 200; m++) if (ss.includes(Math.floor((S.t + m) / SEASON) % 4)) return m; }
  if (t.k === 'animal') return Math.max(0, t.c);
  return 0;
}
function canPlace(S, i, it) {
  const [w, d] = it.s || [1, 1], x = X(i), z = Z(i);
  for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) { const j = at(x + a, z + b); if (j < 0 || !S.open[plotOf(j)] || S.tiles[j]) return false; }
  return true;
}
const NEED = { harvest: 1, water: 1, feed: 1, plow: 3, plant: 3, place: 4, plantkeep: 3, recycle: 4, open: 1 };
/* What pressing the action button does on tile i. The tile in front is always worked with its next step. */
function actionFor(S, i, hand, perm) {
  if (perm === undefined) perm = 5;
  if (i < 0 || !S.open[plotOf(i)]) return null;
  i = root0(S, i);
  const t = S.tiles[i], it = hand && hand.id ? item(hand.kind, hand.id) : null, s = season(S);
  const mk = (a, label, extra) => perm >= NEED[a] ? Object.assign({ a, i, label }, extra) : { a: null, i, label: 'The host only lets you ' + PERMS[perm].toLowerCase(), no: 1 };
  if (hand && hand.kind === 'recycle') return t ? mk('recycle', 'Recycle for half price') : null;
  if (t && ready(S, t)) return mk('harvest', (t.k === 'pond' ? 'Catch ' : t.k === 'animal' || t.k === 'build' ? 'Collect ' : 'Harvest ') + info(t).n.replace(/ (tree|pond)$/, '').toLowerCase());
  if (!t) {
    if (!it) return null;
    if (it.l > S.lvl) return { a: null, i, label: it.n + ' unlocks at farm level ' + it.l, no: 1 };
    if (it.kind === 'crop') return it.seas.includes(s) ? mk('plow', 'Plow', { cost: { c: PLOW } }) : { a: null, i, label: it.n + ' is out of season', no: 1 };
    if (!it.seas.includes(s) && it.kind === 'flower') return { a: null, i, label: it.n + ' is out of season', no: 1 };
    if (it.one && has(S, 'build', it.id)) return { a: null, i, label: 'You already have a ' + it.n.toLowerCase(), no: 1 };
    if (!canPlace(S, i, it)) return { a: null, i, label: 'Not enough room for the ' + it.n.toLowerCase(), no: 1 };
    return mk(it.kind === 'build' || it.kind === 'decor' ? 'place' : 'plantkeep', (it.kind === 'animal' ? 'Add ' : 'Place ') + it.n.toLowerCase(), { cost: priceOf(it) });
  }
  if (t.k === 'soil') {
    if (!it || it.kind !== 'crop') return { a: null, i, label: 'Pick a crop to plant here', no: 1 };
    if (it.l > S.lvl) return { a: null, i, label: it.n + ' unlocks at farm level ' + it.l, no: 1 };
    if (!it.seas.includes(s)) return { a: null, i, label: it.n + ' is out of season', no: 1 };
    return mk('plant', 'Plant ' + it.n.toLowerCase(), { cost: { c: it.c } });
  }
  if ((t.k === 'crop' || t.k === 'flower') && t.w < WATER_CAP * .55 && S.wx !== 'snow') { const need = info(t).time - t.g; if (t.k === 'flower' || t.w * 2 < need) return mk('water', 'Water ' + info(t).n.toLowerCase()); }
  if (hungry(t)) return mk('feed', 'Feed ' + info(t).n.toLowerCase(), { cost: { c: ANIMALS[t.id][3] } });
  if (t.k === 'build') return mk('open', t.id === 'house' && t.stage < 4 ? 'Work on the pod house' : 'Use the ' + info(t).n.toLowerCase());
  return { a: null, i, label: info(t).n, wait: left(S, t), t };
}
const VARS = {};
function act(S, i, hand, perm, who) {
  const A = actionFor(S, i, hand, perm), ev = [];
  if (!A || !A.a || A.a === 'open') return { A, ev, ok: false };
  if (A.cost && !canPay(S, A.cost)) return { A, ev, ok: false, poor: 1 };
  i = A.i;
  const t = S.tiles[i], it = hand && hand.id ? item(hand.kind, hand.id) : null;
  if (A.cost) pay(S, A.cost);
  if (A.a === 'plow') { S.tiles[i] = { k: 'soil', born: 1 }; S.stat.plow++; addXp(S, 1, ev); }
  else if (A.a === 'plant') S.tiles[i] = { k: 'crop', id: it.id, g: 0, w: S.wx === 'rain' ? WATER_CAP : 0 };
  else if (A.a === 'plantkeep') { S.tiles[i] = it.kind === 'tree' ? { k: 'tree', id: it.id, g: 0, cd: 0 } : it.kind === 'flower' ? { k: 'flower', id: it.id, g: 0, w: 0, dry: 0 } : it.kind === 'animal' ? { k: 'animal', id: it.id, n: 0, c: 0, st: 0 } : { k: 'pond', id: it.id, g: 0 }; addXp(S, 2, ev); }
  else if (A.a === 'place') put(S, i, it, ev);
  else if (A.a === 'water') t.w = WATER_CAP;
  else if (A.a === 'feed') { t.n++; t.c = ANIMALS[t.id][5]; }
  else if (A.a === 'recycle') { const p = priceOf(info(t)); const [w, d] = (info(t).s) || [1, 1]; for (const k in p) S[k] += Math.floor(p[k] / 2); for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) S.tiles[at(X(i) + a, Z(i) + b)] = null; }
  else if (A.a === 'harvest') harvest(S, i, ev);
  ev.unshift({ e: A.a, i, id: t ? t.id : it && it.id, k: t ? t.k : it && it.kind, who });
  return { A, ev, ok: true };
}
function put(S, i, it, ev) {
  const [w, d] = it.s, b = { k: it.kind === 'decor' ? (it.id === 'path' || it.id === 'fence' ? it.id : 'decor') : 'build', id: it.id, g: 0 };
  if (it.stages) { b.stage = 1; b.wait = 60; }
  if (it.id === 'drone') b.until = 0;
  for (let a = 0; a < w; a++) for (let c = 0; c < d; c++) if (a || c) S.tiles[at(X(i) + a, Z(i) + c)] = { k: 'part', of: i };
  S.tiles[i] = b; ev && addXp(S, 8, ev);
}
function harvest(S, i, ev) {
  const t = S.tiles[i], it = info(t), key = t.id, two = S.boostOn > 0 ? 2 : 1;
  if (t.k === 'build') {
    if (t.id === 'well') { S.c += 25; ev.push({ e: 'pay', i, c: 25 }); }
    if (t.id === 'hive') { gain(S, { honey: 1, d: 5 }); ev.push({ e: 'pay', i, d: 5, r: 'honey', n: 1 }); }
    if (BUILDS[t.id].make) { const r = BUILDS[t.id].make[1]; gain(S, { [r]: 1 }); t.busy = false; ev.push({ e: 'pay', i, r, n: 1 }); }
    t.g = 0; addXp(S, 2, ev); return;
  }
  const lv = S.il[key] || 1, buff = 1 + .02 * (S.buffs[t.k] || 0);
  let group = [i];
  if (t.k === 'pond') { // one cast takes up to 15 joined tiles of the same pond
    const seen = new Set(group); for (let q = 0; q < group.length && group.length < 15; q++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = at(X(group[q]) + a, Z(group[q]) + b), u = S.tiles[j]; if (j >= 0 && !seen.has(j) && u && u.k === 'pond' && u.id === t.id && ready(S, u) && group.length < 15) { seen.add(j); group.push(j); } }
  }
  let coin = it.pay * (1 + .03 * (lv - 1)) * buff;
  if (t.k === 'flower') coin *= 1 - .6 * Math.min(1, t.dry / it.time);
  if (S.boostOn > 0) coin *= 1.5;
  coin = Math.round(coin) * group.length;
  S.c += coin; S.stat.coin += coin; S.stat.harv += group.length;
  if (it.dia) S.d += it.dia * two;
  if (it.res && it.res !== 'none') gain(S, { [it.res]: group.length * two });
  const p = { e: 'pay', i, c: coin, r: it.res, n: group.length * two }; if (it.dia) p.d = it.dia * two; ev.push(p);
  if (rnd(S) < .012 + it.l * .0008) { gain(S, { nugget: 1 }); ev.push({ e: 'nugget', i }); }
  addXp(S, xpFor(t.k === 'animal' ? it.time * it.feeds : it.time) * group.length, ev);
  S.ih[key] = (S.ih[key] || 0) + group.length;
  if (S.ih[key] >= itemXp(lv)) { S.ih[key] = 0; S.il[key] = lv + 1; ev.push({ e: 'itemlevel', n: it.n, lvl: lv + 1 }); }
  questHit(S, t.k, key, group.length, ev);
  if (t.k === 'crop') S.tiles[i] = null;
  else if (t.k === 'flower') { t.g = 0; t.dry = 0; }
  else if (t.k === 'tree') t.cd = 51;
  else if (t.k === 'animal') { t.n = 0; t.c = 0; }
  else for (const j of group) S.tiles[j].g = 0;
}

/* ---------- time ---------- */
/* offline = nobody on the farm (drones are parked). viewOnly = only what a page can predict between two
   messages from the server: growth, water and timers. Weather, drone work and finished jobs come from the server. */
function advance(S, dt, offline, viewOnly) {
  if (viewOnly) { while (dt > 0) { const d = Math.min(dt, SEASON - (S.t % SEASON), 1); step(S, d, [], offline, true); dt -= d; } return []; }
  const ev = [];
  while (dt > 0) { const toS = SEASON - (S.t % SEASON), d = Math.min(dt, toS, Math.max(.01, S.wxT), offline ? 9 : 1); step(S, d, ev, offline); dt -= d; }
  return ev;
}
const view = (S, dt) => advance(S, dt, false, true);
function step(S, d, ev, offline, viewOnly) {
  const s0 = season(S); S.t += d; S.wxT -= d; if (S.boostOn > 0) S.boostOn = Math.max(0, S.boostOn - d);
  if (season(S) !== s0) ev.push({ e: 'season', s: season(S) });
  if (!viewOnly && S.wxT <= .011) { S.wxT = 8.5; rollWeather(S); ev.push({ e: 'weather', wx: S.wx }); }
  const drain = S.wx === 'drought' ? 2 : S.wx === 'snow' ? 0 : 1, T = S.tiles;
  for (let i = 0; i < T.length; i++) {
    const t = T[i]; if (!t) continue;
    if (t.k === 'crop' || t.k === 'flower') {
      if (S.wx === 'rain') t.w = WATER_CAP;
      const wet = drain ? Math.min(d, t.w / drain) : 0;
      t.g += t.k === 'crop' ? d + wet : d; t.w = Math.max(0, t.w - d * drain);
      if (t.k === 'flower' && t.g < FLOWERS[t.id][4]) t.dry += d - (drain ? wet : d);
    } else if (t.k === 'tree') { t.g += d; if (t.cd > 0) t.cd -= d; }
    else if (t.k === 'pond') t.g += d;
    else if (t.k === 'animal') { t.c -= d; let g = 0; while (t.c <= 0 && t.st > 0 && t.n < ANIMALS[t.id][4] && g++ < 9) { t.st--; t.n++; t.c += ANIMALS[t.id][5]; } if (t.c < 0) t.c = 0; }
    else if (t.k === 'build') {
      if (t.id === 'well' || t.id === 'hive' || t.busy) t.g += d;
      if (t.id === 'feeder') t.g = Math.min(15, t.g + d);
      if (t.wait > 0) t.wait -= d;
      if (t.id === 'sprinkler' && S.wx !== 'snow') area(i, 2, j => { const u = T[j]; if (u && (u.k === 'crop' || u.k === 'flower')) u.w = WATER_CAP; });
      if (t.id === 'drone' && t.until > 0 && viewOnly) t.until = Math.max(0, t.until - d);
      else if (t.id === 'drone' && t.until > 0 && !offline) { t.until -= d; t.job = (t.job || 0) + d * 5; while (t.job >= 1) { t.job--; droneWork(S, i, t, ev); } }
    }
  }
  if (S.jobs.cur && viewOnly) S.jobs.cur.left = Math.max(0, S.jobs.cur.left - d);
  else if (S.jobs.cur) { S.jobs.cur.left -= d; if (S.jobs.cur.left <= 0) { const j = JOBS.find(q => q.id === S.jobs.cur.id); gain(S, j.get); S.jobs[j.id] = (S.jobs[j.id] || 0) + 1; S.jobs.cur = null; ev.push({ e: 'job', j }); addXp(S, 25, ev); } }
}
function area(i, r, f) { for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) { const j = at(X(i) + x, Z(i) + z); if (j >= 0) f(j); } }
function droneWork(S, i, t, ev) {
  let best = -1, sc = 0;
  area(i, 6, j => { const u = S.tiles[j]; if (!u || u.of !== undefined || u.k === 'build') return; const q = ready(S, u) ? 3 : hungry(u) ? 2 : (u.k === 'crop' || u.k === 'flower') && u.w < 40 && S.wx !== 'snow' && info(u).time - u.g > u.w * 2 ? 1 : 0; if (q > sc) { sc = q; best = j; } });
  if (best < 0) return; const r = act(S, best, null, 5, 'drone' + i); if (r.ok) { t.go = best; ev.push(...r.ev); }
}

/* ---------- building panels ---------- */
function use(S, i, what, n) {
  const t = S.tiles[i], b = t && BUILDS[t.id], ev = []; if (!b || t.k !== 'build') return { ok: false };
  if (what === 'trade') { if (!b.trade || !b.trade[n]) return { ok: false }; const [a, g] = b.trade[n]; if (S.t < (t.cool || 0) || !canPay(S, a)) return { ok: false }; pay(S, a); gain(S, g); t.cool = S.t + 1; return { ok: true, ev, g }; }
  if (what === 'make') { if (!b.make || t.busy || !canPay(S, b.make[0])) return { ok: false }; pay(S, b.make[0]); t.busy = true; t.g = 0; return { ok: true, ev }; }
  if (what === 'feeder') { if (t.id !== 'feeder' || t.g < 15) return { ok: false }; let k = 0, cost = 0; const fed = []; area(i, 3, j => { const u = S.tiles[j]; if (u && u.k === 'animal' && u.st < 2 && k < 12) { const f = ANIMALS[u.id][3] * 2; if (S.c >= cost + f) { cost += f; k++; fed.push(u); } } }); if (!k) return { ok: false }; S.c -= cost; fed.forEach(u => { u.st = 2; if (u.c <= 0 && u.n < ANIMALS[u.id][4]) { u.st--; u.n++; u.c = ANIMALS[u.id][5]; } }); t.g = 0; return { ok: true, ev, k, cost }; }
  if (what === 'hire') { if (t.id !== 'drone' || ![1, 2, 4].includes(n) || (t.until || 0) + n * 60 > 240 || S.tk < 2 * n) return { ok: false }; S.tk -= 2 * n; t.until = Math.max(0, t.until || 0) + n * 60; return { ok: true, ev }; }
  if (what === 'stage') { if (t.id !== 'house' || t.stage >= 4 || t.wait > 0 || S.c < b.c) return { ok: false }; S.c -= b.c; t.stage++; t.wait = t.stage < 4 ? 60 : 0; addXp(S, 60, ev); return { ok: true, ev }; }
  if (what === 'buff') { if (!b.buff) return { ok: false }; const c = 40 + 10 * (S.buffs[b.buff] || 0); if (S.d < c || (S.buffs[b.buff] || 0) >= 100) return { ok: false }; S.d -= c; S.buffs[b.buff] = (S.buffs[b.buff] || 0) + 1; return { ok: true, ev }; }
  if (what === 'ad') { if (t.id !== 'agency' || S.m < 1 || S.quests.filter(q => q.ad).length >= 3) return { ok: false }; S.m--; S.quests.push(makeQuest(S, 1)); return { ok: true, ev }; }
  return { ok: false };
}
function startJob(S, id) {
  const j = JOBS.find(q => q.id === id);
  if (!j || S.jobs.cur || !S.tiles.some(t => t && t.id === 'house' && t.stage >= 4)) return false;
  if (j.need && !S.jobs['own' + j.at]) { if (S.tk < j.need) return false; S.tk -= j.need; S.jobs['own' + j.at] = 1; return true; }
  if (!canPay(S, j.use)) return false;
  pay(S, j.use); S.jobs.cur = { id, left: j.min }; return true;
}
function openPlot(S, p) { if (S.open[p] || S.d < PLOT_PRICE[p]) return false; const x = p % 3, z = (p / 3) | 0; const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => x + a >= 0 && x + a < 3 && z + b >= 0 && z + b < 3 && S.open[(z + b) * 3 + x + a]); if (!near) return false; S.d -= PLOT_PRICE[p]; S.open[p] = 1; return true; }

/* ---------- tractors: every farmer has their own battery ---------- */
const charge = (S, id) => has(S, 'build', 'hub') ? 100 : S.tr[id] === undefined ? 100 : S.tr[id];
function addCharge(S, id, n) { S.tr[id] = Math.round(Math.max(0, Math.min(100, (S.tr[id] === undefined ? 100 : S.tr[id]) + n)) * 100) / 100; }

/* ---------- what players send ---------- */
/* list = [[tile, action the player saw], ...]: one tile on foot, up to 9 on the tractor. A tile whose next step has
   changed (someone else got there first) is skipped, so two people never do each other's step twice. */
function actTiles(S, list, hand, perm, who, tractor) {
  const done = [], ev = [], missed = []; let poor = false;
  for (const [i, a] of list.slice(0, tractor ? 9 : 1)) {
    const A = Number.isInteger(i) && i >= 0 && i < W * W ? actionFor(S, i, hand, perm) : null;
    if (!A || A.a !== a || (tractor && charge(S, who) < .2)) { missed.push(i); continue; }
    const r = act(S, i, hand, perm, who); if (!r.ok) { poor = poor || !!r.poor; missed.push(i); continue; }
    done.push([A.i, A.a]); ev.push(...r.ev); if (tractor && !has(S, 'build', 'hub')) addCharge(S, who, -.16 / (1 + S.lvl * .03));
  }
  return { ok: done.length > 0, done, ev, missed, poor };
}
/* Panel actions and the permission each one needs (index into PERMS). */
const OP_NEED = { claim: 2, drop: 2, feeder: 1, trade: 3, make: 3, job: 3, hire: 4, stage: 4, buff: 5, ad: 5, plot: 5 };
function op(S, name, args, perm) {
  const need = name === 'use' ? OP_NEED[args[1]] : own(OP_NEED, name); if (need === undefined) return { ok: false, err: 'Unknown action' };
  if (perm < need) return { ok: false, err: need === 5 ? 'Only farmers with full access can do that' : 'The host only lets you ' + PERMS[perm].toLowerCase() };
  if (name === 'use') return Number.isInteger(args[0]) ? use(S, root0(S, args[0]), args[1], args[2] === undefined ? 0 : args[2]) : { ok: false };
  if (name === 'claim') { const ev = claimQuest(S, args[0]); return ev ? { ok: true, ev } : { ok: false }; }
  const ok = name === 'drop' ? dropQuest(S, args[0]) : name === 'job' ? startJob(S, args[0]) : name === 'plot' && PLOT_PRICE[args[0]] !== undefined ? openPlot(S, args[0]) : false;
  return { ok, ev: [] };
}
/* Numbers for the farm list and the launcher's leaderboards. */
function farmStats(S) {
  let animals = 0, buildings = 0, crops = 0; for (const t of S.tiles) if (t) { if (t.k === 'animal') animals++; else if (t.k === 'build') buildings++; else if (t.k === 'crop') crops++; }
  return { farmLevel: S.lvl, farmCoins: Math.round(S.stat.coin), farmHarvests: S.stat.harv, questsDone: S.stat.quest, fields: S.open.filter(Boolean).length, animals, buildings, crops };
}
/* Bring an older save up to date. */
function migrate(S) { S.v = S.v || 1; S.tr = S.tr || {}; S.boostOn = S.boostOn || 0; return S; }

/* ---------- a grown farm to show everything ---------- */
function showFarm(name, seed, small) {
  const S = newFarm(name, seed || 11);
  Object.assign(S, { t: 3, c: 24600, d: 214, m: 46, tk: 58, lvl: 24, xp: 1800 });
  S.open = small ? [0, 1, 0, 0, 1, 0, 0, 0, 0] : [0, 1, 0, 1, 1, 1, 0, 1, 0];
  S.res = { veg: 64, fruit: 41, grain: 38, flower: 33, egg: 22, milk: 12, wool: 9, fish: 24, fiber: 11, wood: 7, spice: 8, honey: 14, jam: 6, cheese: 3, nugget: 7 };
  S.il = { lettuce: 9, carrot: 6, tomato: 4, corn: 3, strawberry: 3, cabbage: 5, chicken: 4, cow: 3, apple: 5 };
  const P = (kind, id, x, z) => { const it = item(kind, id); if (canPlace(S, at(x, z), it)) put(S, at(x, z), it); };
  const crop = (id, x, z, w, d, f) => { for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) { const i = at(x + a, z + b); if (S.tiles[i] || !S.open[plotOf(i)]) continue; const T = CROPS[id][4]; S.tiles[i] = { k: 'crop', id, g: T * (f + rnd(S) * .04), w: 120 }; } };
  const keep = (k, id, x, z, w, d, f) => { for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) { const i = at(x + a, z + b); if (S.tiles[i] || !S.open[plotOf(i)]) continue; const T = item(k, id).time; S.tiles[i] = k === 'tree' ? { k, id, g: 40, cd: 0 } : k === 'animal' ? { k, id, n: f ? item(k, id).feeds : 1, c: f ? 0 : rnd(S) * T, st: 0 } : k === 'pond' ? { k, id, g: T * f } : { k, id, g: T * f, w: 150, dry: 0 }; } };
  // paths: a cross through the middle
  for (let q = 0; q < W; q++) for (const i of [at(q, 20), at(q, 21), at(20, q), at(21, q)]) if (S.open[plotOf(i)] && !S.tiles[i]) S.tiles[i] = { k: 'path', id: 'path', g: 0 };
  // middle plot: the yard
  P('build', 'house', 15, 15); S.tiles[at(15, 15)].stage = 4; S.tiles[at(15, 15)].wait = 0;
  P('build', 'charger', 23, 18); P('build', 'vegstand', 23, 23); P('build', 'fruitstand', 25, 23); P('build', 'flowerstand', 17, 23);
  P('build', 'well', 19, 18); P('build', 'well', 18, 18); P('decor', 'fountain', 24, 14); P('decor', 'lamp', 19, 19); P('decor', 'lamp', 22, 22); P('decor', 'lamp', 19, 22); P('decor', 'lamp', 22, 19); P('decor', 'bench', 22, 16);
  P('build', 'market', 14, 24); P('build', 'silo', 26, 26); P('build', 'coldstore', 14, 19);
  crop('lettuce', 16, 26, 4, 2, 1); crop('carrot', 22, 26, 4, 2, .7);
  // top plot: big fields
  P('build', 'drone', 24, 6); S.tiles[at(24, 6)].until = 200; P('build', 'sprinkler', 16, 3); P('build', 'sprinkler', 16, 9); P('build', 'sprinkler', 25, 3); P('build', 'sprinkler', 25, 10);
  crop('tomato', 14, 1, 5, 5, 1); crop('corn', 14, 7, 5, 5, .72); crop('strawberry', 23, 1, 5, 4, 1); crop('cabbage', 23, 8, 5, 5, .45);
  if (!small) {
    // left plot: orchard and flowers
    for (let a = 0; a < 5; a++) { keep('tree', ['apple', 'orange', 'peach', 'cherry', 'pear'][a], 1 + a * 2.6 | 0, 15, 1, 1); keep('tree', ['apple', 'orange', 'peach', 'cherry', 'pear'][a], 1 + a * 2.6 | 0, 18, 1, 1); }
    keep('tree', 'money', 12, 25, 1, 1); keep('tree', 'coconut', 1, 26, 1, 1);
    keep('flower', 'lavender', 1, 23, 5, 2, 1); keep('flower', 'sunflower', 7, 23, 4, 2, .8); keep('flower', 'tulip', 3, 26, 4, 1, 1); keep('flower', 'rose', 8, 26, 3, 1, .7); P('build', 'hive', 11, 23); P('build', 'hive', 12, 23); P('build', 'beacon', 6, 22);
    // right plot: animals and ponds
    for (let q = 29; q <= 40; q++) { if (q !== 34) P('decor', 'fence', q, 19); }
    keep('animal', 'cow', 30, 15, 2, 1, 1); keep('animal', 'cow', 33, 16, 1, 2, 0); keep('animal', 'sheep', 36, 15, 2, 1, 0); keep('animal', 'sheep', 38, 17, 1, 1, 1); keep('animal', 'alpaca', 40, 15, 1, 1, 0); P('build', 'feeder', 35, 17);
    keep('animal', 'chicken', 30, 23, 3, 2, 1); keep('animal', 'duck', 34, 23, 2, 1, 0);
    keep('pond', 'koi', 37, 23, 4, 4, 1); P('decor', 'turbine', 29, 26); P('decor', 'solar', 32, 26);
    // bottom plot: slow crops and the big barn
    P('build', 'bigbarn', 15, 29); P('decor', 'solar', 15, 33); P('decor', 'solar', 17, 33); P('build', 'press', 23, 29); P('build', 'pawn', 26, 29);
    P('build', 'sprinkler', 25, 35); P('build', 'sprinkler', 16, 38); crop('pumpkin', 23, 33, 5, 5, .9); crop('grape', 14, 36, 5, 5, .85); crop('watermelon', 23, 39, 5, 2, .6);
  }
  S.quests = [{ id: 1, k: 'crop', it: 'lettuce', need: 16, got: 9, get: { m: 2, c: 160 } }, { id: 2, k: 'crop', it: 'tomato', need: 20, got: 0, get: { m: 2, c: 200 } }, { id: 3, k: 'animal', it: 'chicken', need: 8, got: 3, get: { m: 1, c: 80 } }]; S.qn = 3;
  return S;
}
export const VA = { PLOT, W, SEASON, SEASONS, WATER_CAP, PLOW, CROPS, TREES, FLOWERS, ANIMALS, FISH, RES, BUILDS, DECOR, JOBS, PERMS, PLOT_PRICE, LIST, item, info, ready, hungry, left, season, newFarm, showFarm, actionFor, act, advance, use, startJob, openPlot, claimQuest, dropQuest, canPlace, canPay, cap, has, X, Z, at, plotOf, root0, levelXp, itemXp, xpFor, area, TREE_GROW, view, actTiles, op, OP_NEED, charge, addCharge, farmStats, migrate, WALLET: wallet };
export default VA;
