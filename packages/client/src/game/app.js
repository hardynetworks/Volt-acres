/* Volt Acres in the browser: farm list, farm lobby, controls, HUD, cameras and panels.
   Rules live in @volt/rules, 3D in world.js, the connection in ../net.ts. */
import { VA as V } from '@volt/rules';
import { gameSound } from '../launcher-sound.ts';
import { createWorld, tileAt, wx, wz } from './world.js';
const { W, X, Z, at } = V, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e5 ? Math.round(n / 1e3) + 'K' : Math.floor(n).toLocaleString('en-US');
const mins = m => m >= 1440 ? Math.floor(m / 1440) + 'd ' + Math.round(m % 1440 / 60) + 'h' : m >= 60 ? Math.floor(m / 60) + 'h ' + Math.round(m % 60) + 'm' : m >= 1 ? Math.ceil(m) + ' min' : Math.ceil(m * 60) + ' sec';
const st = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
const IC = {
  coin: '<circle cx="12" cy="12" r="10" fill="#ffb91f" stroke="#b87400" stroke-width="1.6"/><path d="M13 5.5 8 13h3.4l-1 5.5L16 11h-3.4z" fill="#fff"/>', gem: '<path d="M6.5 4h11L22 10 12 21 2 10z" fill="#38c4f2" stroke="#0a7fae" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 10h8l-4 9zM6.5 4 8 10H2z" fill="#a9ebff"/>', medal: '<path d="M7 2h4l2 7-4 1zM17 2h-4l-2 7 4 1z" fill="#e8478b"/><circle cx="12" cy="15" r="7" fill="#ffd23a" stroke="#b87400" stroke-width="1.6"/><path d="m12 11 1.3 2.6 2.8.3-2 2 .5 2.8-2.6-1.3-2.6 1.3.5-2.8-2-2 2.8-.3z" fill="#fff"/>', ticket: '<path d="M2 7h20v3.5a2 2 0 0 0 0 4V18H2v-3.5a2 2 0 0 0 0-4z" fill="#ff7a30" stroke="#a82405" stroke-width="1.4"/><path d="M9 8v9" stroke="#fff" stroke-width="1.6" stroke-dasharray="2 2"/>',
  map: `<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" ${st}/>`, quest: `<path d="M6 3h12v18l-6-4-6 4zM9.5 9l2 2 3.5-4" ${st}/>`, box: `<path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8" ${st}/>`, people: `<circle cx="9" cy="8" r="3.5" ${st}/><path d="M2.5 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .8 3.500 2.500 3.500 5.500" ${st}/>`, gear: `<circle cx="12" cy="12" r="3.2" ${st}/><path d="M12 2v3.500M12 18.500V22M2 12h3.500M18.500 12H22M5 5l2.400 2.400M16.600 16.600 19 19M19 5l-2.400 2.400M7.400 16.600 5 19" ${st}/>`, menu: `<path d="M4 6h16M4 12h16M4 18h16" ${st}/>`, x: `<path d="M5 5l14 14M19 5 5 19" ${st}/>`, smile: `<circle cx="12" cy="12" r="9" ${st}/><path d="M8 14c2 3 6 3 8 0M9 9v.5M15 9v.5" ${st}/>`, help: `<circle cx="12" cy="12" r="9" ${st}/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.4-1 .9-1 1.700M12 17v.2" ${st}/>`,
  mic: `<rect x="9" y="3" width="6" height="11" rx="3" ${st}/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" ${st}/>`, micoff: `<rect x="9" y="3" width="6" height="11" rx="3" ${st}/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 3l16 18" ${st}/>`, cam: `<rect x="2.500" y="6" width="13" height="12" rx="3" ${st}/><path d="m15.500 11 6-3.500v9l-6-3.500" ${st}/>`, camoff: `<rect x="2.500" y="6" width="13" height="12" rx="3" ${st}/><path d="m15.500 11 6-3.500v9l-6-3.500M4 3l16 18" ${st}/>`,
  sun: '<circle cx="12" cy="12" r="5" fill="#ffb01f"/><path d="M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.500 4.500l2.200 2.200M17.300 17.300l2.200 2.200M19.500 4.500l-2.200 2.200M6.700 17.300l-2.200 2.200" stroke="#ffb01f" stroke-width="2.200" stroke-linecap="round"/>', rain: '<path d="M7 14a4.500 4.500 0 0 1 0-9 5.500 5.500 0 0 1 10.500 1.200A4 4 0 0 1 17 14z" fill="#8fa9b8"/><path d="M8 17l-1 4M12.500 17l-1 4M17 17l-1 4" stroke="#1f86e0" stroke-width="2.200" stroke-linecap="round"/>', snow: '<path d="M12 2v20M3.500 7l17 10M20.500 7l-17 10" stroke="#2a9bd6" stroke-width="2.400" stroke-linecap="round"/>', drought: '<circle cx="12" cy="9" r="6" fill="#ff7a1a"/><path d="M2 19h5l2-2 2 4 2-3h9" stroke="#a35a20" stroke-width="2.200" fill="none"/>', moon: '<path d="M20 14A9 9 0 1 1 10 4a7 7 0 0 0 10 10z" fill="#5a74c9"/>',
  shovel: `<path d="M14 10 21 3M11 7l6 6M12 8l-7 7c-2 2-2 4-2 6 2 0 4 0 6-2l7-7" ${st}/>`, recycle: `<path d="M4 8h16l-1.500 13h-13zM9 8V4h6v4M10 12v5M14 12v5" ${st}/>`, truck: `<circle cx="7" cy="16" r="5" ${st}/><circle cx="19" cy="18" r="3" ${st}/><path d="M12 15h4M7 11V4h6l1.500 6H19v5" ${st}/>`, home: `<path d="M3 11l9-8 9 8M5.500 9.500V21h13V9.500M10 21v-6h4v6" ${st}/>`, drop: '<path d="M12 2c5 6.500 7 9.500 7 13a7 7 0 0 1-14 0c0-3.500 2-6.500 7-13z" fill="#38b6ee"/>' };
const i = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
const MONEY = { c: 'coin', d: 'gem', m: 'medal', t: 'ticket' }, amt = o => Object.entries(o).map(([k, v]) => `<span class="am">${MONEY[k] ? i(MONEY[k]) : ''}${fmt(v)}${MONEY[k] ? '' : ' ' + (v === 1 ? V.RES[k].toLowerCase().replace(/s$/, '') : V.RES[k].toLowerCase())}</span>`).join('');
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };


/* ---------- people ---------- */
const COLORS = ['#ff5a1c', '#e8478b', '#2f8fe0', '#8a5ae0', '#1fa37a', '#e0b21f', '#d92f3f', '#33463d'];
function portrait(p) {
  const l = p.look, sk = ['#f3c9a5', '#d99e73', '#a86b43', '#6f4527'][l.skin], hr = ['#4a2f1d', '#22170f', '#d9a441', '#a8431f'][l.hair], bg = [['#33524a', '#f0b45a'], ['#4a3550', '#ff9fc4'], ['#26415c', '#8fd0ff'], ['#3a2f5e', '#c8b0ff'], ['#234a3d', '#a8f0c8'], ['#4d4420', '#ffe28a'], ['#522a30', '#ffb0b0'], ['#2b3a34', '#c9d6cc']][Math.max(0, COLORS.indexOf(l.color))];
  return `<svg class="pt" viewBox="0 0 160 104" aria-hidden="true"><rect width="160" height="104" fill="${bg[0]}"/><rect x="106" y="10" width="40" height="34" rx="3" fill="${bg[1]}" opacity=".85"/><path d="M126 10v34M106 27h40" stroke="${bg[0]}" stroke-width="2.500"/><path d="M8 34h38M8 62h34" stroke="#0004" stroke-width="4"/><path d="M12 32V18h6v14M20 32V14h7v18M30 32V20h5v12M12 60V46h8v14" fill="none" stroke="${bg[1]}" stroke-width="4" opacity=".55"/>
${l.long ? `<path d="M52 44c0-30 56-30 56 0v44H52z" fill="${hr}"/>` : ''}<path d="M34 106c2-22 20-28 46-28s44 6 46 28z" fill="${l.color}"/><path d="M62 78h36v10c-8 8-28 8-36 0z" fill="${sk}"/><ellipse cx="80" cy="51" rx="24" ry="28" fill="${sk}"/><circle cx="56" cy="53" r="5" fill="${sk}"/><circle cx="104" cy="53" r="5" fill="${sk}"/>
<path d="M55 48c-2-34 52-34 50 0-4-14-14-18-25-18s-21 4-25 18z" fill="${hr}"/><g class="lids" style="transform-origin:80px 52px"><ellipse cx="71" cy="52" rx="3" ry="4" fill="#241a16"/><ellipse cx="89" cy="52" rx="3" ry="4" fill="#241a16"/></g><path d="M66 44q5-3 9 0M85 44q5-3 9 0" stroke="${hr}" stroke-width="2.500" fill="none"/><path d="M80 54v7h4" stroke="#0003" stroke-width="2" fill="none"/><ellipse class="mouth" cx="80" cy="67" rx="7" ry="2.600" fill="#8c2f25" style="transform-origin:80px 67px"/>
${l.hat === 0 ? `<path d="M54 38c0-28 52-28 52 0z" fill="${l.color}"/><path d="M50 40c14-9 46-9 60 0l-4 4c-14-6-38-6-52 0z" fill="#10201a"/>` : l.hat === 1 ? `<ellipse cx="80" cy="33" rx="46" ry="8" fill="#efcf83"/><path d="M59 31c0-24 42-24 42 0z" fill="#f5dd9a"/><path d="M59 27h42v5H59z" fill="${l.color}"/>` : l.hat === 2 ? `<path d="M54 36c0-32 52-32 52 0z" fill="${l.color}"/><rect x="52" y="32" width="56" height="9" rx="4" fill="#fff"/>` : `<path d="M54 50C50 10 110 10 106 50" stroke="#10201a" stroke-width="6" fill="none"/><rect x="48" y="44" width="11" height="20" rx="5" fill="${l.color}"/><rect x="101" y="44" width="11" height="20" rx="5" fill="${l.color}"/>`}</svg>`;
}


/* ---------- app state ---------- */
let net = null, world = null, S = null, me = null, hand = null, hot = [], holding = false, panel = null, target = null, started = false, live = false, scale = 1, boost = 0, screen = 'home';
const prefs = Object.assign({ camSize: 'm', gfx: innerWidth < 900 ? 1 : 2, sound: true }, store.get('volt-acres-prefs')), setPref = (k, v) => { prefs[k] = v; store.set('volt-acres-prefs', prefs); };
let sound = prefs.sound; const keys = {}, isTouch = matchMedia('(pointer:coarse)').matches, people = new Map();
const PERM_NAMES = ['Look only', 'Harvest', 'Harvest + quests', 'Plant', 'Build', 'Full access'];
const wake = () => { if (!AC) try { AC = new AudioContext(); } catch { } }; addEventListener('pointerdown', wake); addEventListener('keydown', wake);
const toast = (h, up) => { const d = document.createElement('div'); d.className = 'toast' + (up ? ' up' : ''); d.innerHTML = h; $('#toasts').append(d); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove(); setTimeout(() => d.remove(), up ? 3600 : 2800); };


/* ---------- sound: small synth blips, no files ---------- */
gameSound.setup({ isOn: () => sound, setOn: on => { setPref('sound', sound = on); const c = $('#panel [data-snd]'); if (c) c.checked = on; }, sample: () => blip(660, .12, 'triangle', .09) });
let AC = null; function blip(f, d = .08, type = 'sine', v = .07, to = f) { v *= net.av.get().gameVolume / 80; if (!sound || !AC || v <= 0) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d); }
const SND = { plow: () => blip(150, .12, 'triangle', .12, 70), plant: () => blip(420, .07, 'sine', .07, 620), plantkeep: () => blip(420, .07, 'sine', .07, 620), water: () => { blip(900, .1, 'sine', .04, 500); setTimeout(() => blip(1100, .08, 'sine', .03, 600), 50); }, harvest: () => { blip(520, .08, 'triangle', .09, 780); setTimeout(() => blip(1040, .1, 'sine', .06), 60); }, feed: () => blip(300, .08, 'triangle', .08, 380), place: () => blip(110, .22, 'triangle', .16, 60), recycle: () => blip(300, .15, 'sawtooth', .04, 90), level: () => [523, 659, 784, 1047].forEach((f, k) => setTimeout(() => blip(f, .2, 'triangle', .1), k * 90)), no: () => blip(180, .1, 'square', .03, 150) };


/* ================= start ================= */
export async function boot(n, join) {
  net = n; $('#load').hidden = false; await new Promise(r => setTimeout(r, 40));
  try { world = createWorld($('#view')); } catch (e) { console.error(e); $('#load').innerHTML = '<p style="max-width:32ch;text-align:center">The 3D farm could not start. It needs WebGL, so try Chrome, Edge or Safari with graphics acceleration on.</p>'; return; }
  world.quality(prefs.gfx); size(); wire();
  const mine = await net.getMe().catch(() => null); me = { id: net.me.id, name: net.me.name, look: mine?.look || { color: '#ff5a1c', tractor: '#ff5a1c', skin: 0, hair: 0, hat: 0, pet: 1, long: 0 }, x: .2, z: 1.4 }; boost = mine?.boost || 0;
  S = V.showFarm('Volt Acres'); world.setFarm(S); world.addPlayer(me); me.ang = me.va = .3; hot = hotDefault(); hand = hot[0];
  let last = performance.now(); const loop = now => { requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; tick(dt); }; requestAnimationFrame(loop);
  backdrop(); $('#load').hidden = true;
  if (await net.resume()) return;
  if (join) { try { await net.join(join); return; } catch (e) { toast('Could not join that farm: ' + esc(e.message)); } }
  if (!live) openHome();
}
const hotDefault = () => [['crop', 'lettuce'], ['crop', 'carrot'], ['crop', 'tomato'], ['flower', 'daisy'], ['animal', 'chicken']].filter(([k, id]) => V.item(k, id).l <= S.lvl).map(([kind, id]) => ({ kind, id }));
const isPhone = () => document.body.classList.contains('phone');
function size() { const w = innerWidth, h = innerHeight, ph = w < 760 || h < 480; document.body.classList.toggle('phone', ph); document.body.classList.toggle('land', ph && w > h); document.body.classList.toggle('touch', isTouch || ph); net?.bridge.setMenu(ph); if (world) { world.resize(w, h); world.view.dist = clamp(world.view.dist, 6, 26); } if (me) cams(); }
addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 200));
function backdrop() { world.setFly({ x: .3, y: 1.35, z: .4, r: 6.4, h: 2.9, a: .28, v: 0 }); world.setDay(.35); world.outline([], '#fff'); world.hideUI(true); }

/* ================= messages from the farm server ================= */
let early = [];
function wire() {
  net.on('full', m => { S = m.S; scale = m.scale; boost = m.boost; live = true; pending.clear(); held = {}; seq = Math.max(seq, m.ack); world.setFarm(S); syncPeople(); if (!started) openRoom(); else { plots(); hotbar(); } const q = early; early = []; q.forEach(patch); });
  net.on('p', m => live ? patch(m) : early.push(m));
  net.on('fix', m => { for (const [k, t] of m.T) S.tiles[k] = t; Object.assign(S, m.s); held = {}; for (const n of pending.keys()) if (n <= m.ack) pending.delete(n); world.touch(); stats(true); });
  net.on('info', () => { if (live) { syncPeople(); if (!started) { if (screen === 'room') drawRoom(); } else if (panel && panel.id === 'people' && !$('#panel select:focus')) open('people'); } });
  net.on('pos', list => { for (const [id, x, z, a, tr] of list) { const p = people.get(id); if (!p || p === me) continue; const fresh = p.tx === undefined; p.tx = x; p.tz = z; p.ta = a; p.ttr = !!tr; if (fresh) { p.x = x; p.z = z; p.ang = p.va = a; syncPeople(); } } });
  net.on('emote', m => { const p = people.get(m.id); if (p) { p.emote = 2.6; p.emoteK = m.k; } });
  net.on('opr', m => { if (!m.ok) { SND.no(); if (m.err) toast(esc(m.err)); } });
  net.on('boost', b => { if (b >= 100 && boost < 100) toast('Your visit boost is full. Go home to use it.', true); boost = b; });
  net.on('error', m => toast(esc(m)));
  net.on('chat', l => { chat.push(l); if (chat.length > 100) chat.shift(); if (panel && panel.id === 'chat') chatLines(); if (l.sys) { if (started && !l.text.startsWith(me.name + ' ')) toast(esc(l.text)); } else say(l); });
  net.on('chatHistory', l => { chat.length = 0; chat.push(...l); });
  net.on('rooms', () => { if (screen === 'home' && !live) drawHome(); });
  net.on('voice', () => { dock(); cams(); }); net.on('voiceError', m => { voiceErr = m; dock(); cams(); });
  net.on('dropped', () => { toast('Connection lost. Trying to get back to the farm.'); for (const p of people.values()) if (p !== me) p.tx = undefined; });
  net.on('back', () => toast('Back on the farm.', true));
  net.on('left', code => { live = started = false; closePanel(); me.tractor = false; for (const p of [...people.values()]) if (p !== me) drop(p); S = V.showFarm('Volt Acres'); world.setFarm(S); $('#hud').innerHTML = ''; $('#plots').hidden = $('#cams').hidden = true; me.x = .2; me.z = 1.4; me.ang = .3; backdrop(); openHome(); if (code === 4021) toast('The host sent you home.'); else if (code === 4022) toast('You opened this farm in another window.'); else if (code === 4100) toast('The farm could not be reached. Try opening it again.'); });
  net.voice.onChange(() => { if (me) { dock(); cams(); } }); net.bridge.onChange(() => { if (screen === 'room' && live && !started) drawRoom(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && live) net.send('hello'); });
}
function patch(m) {
  if (m.t > S.t) V.view(S, m.t - S.t); for (const n of pending.keys()) if (n <= m.ack) pending.delete(n); let hit = false;
  for (const [k, t] of m.T || []) { let mine = false; for (const s of pending.values()) if (s.has(k)) mine = true; if (!mine) { S.tiles[k] = t; hit = true; } }
  Object.assign(held, m.s); if (!pending.size) { const had = S.open.join(); Object.assign(S, held); held = {}; if (started && S.open.join() !== had) plots(); }
  if (hit) world.touch(); for (const q of m.ev || []) others(q);
  if (m.T || m.s) { stats(); if (panel && ['quests', 'store', 'house', 'build'].includes(panel.id) && !$('#panel').matches(':active')) open(panel.id, panel.arg); }
}
/* what other farmers, drones and the clock did */
function others({ by, ev, tr }) {
  const p = by ? people.get(by) : null, mine = by === me.id;
  if (p && !mine && started) { const a = ev.find(e => e.i !== undefined && e.e !== 'pay'); if (a && !tr) { p.actDur = .38; world.doAct(p, a.e, a.k === 'pond'); } }
  for (const e of ev) {
    if (e.e === 'welcome') setTimeout(() => toast(`Welcome back. The farm grew for ${mins(e.min)} while everyone was away.`, true), started ? 0 : 600);
    else if (!started) continue;
    else if (e.e === 'season') toast(`${V.SEASONS[e.s]} is here. ${['Tulips and tomatoes are in.', 'Watch for drought, water dries twice as fast.', 'Pumpkins and grapes are in.', 'Money trees pay out in winter.'][e.s]}`);
    else if (e.e === 'job') { SND.level(); toast(`${e.j.n} finished in the pod house`, true); }
    else if (e.e === 'op') { if (mine) SND.harvest(); if (e.op === 'plot') { SND.level(); toast('New field opened', true); world.touch(); plots(); } }
    else if (!mine || LUCK.has(e.e) || ev[0].e === 'op') event(e, mine ? me : p);
  }
}

/* ================= farmers ================= */
const SPOTS = [[.2, 1.4], [1.5, .4], [-1.2, .5], [2.1, 1.9], [-1.9, 1.8], [.6, -.6]];
function drop(p) { people.delete(p.id); world.removePlayer(p); p.card?.remove(); p.bub?.remove(); }
function syncPeople() {
  const seats = net.info()?.seats || []; people.set(me.id, me);
  seats.forEach((s, k) => {
    let p = people.get(s.id); if (!p) { p = { id: s.id, name: s.name, look: s.look }; people.set(s.id, p); }
    const look = JSON.stringify(s.look); p.name = s.name; if (p.lookKey !== look) { p.lookKey = look; p.look = s.look; if (world.players.includes(p)) world.dress(p); p.face = 0; }
    if (p === me) return; if (!s.connected) p.tx = undefined; const show = s.connected && (p.tx !== undefined || !started), on = world.players.includes(p);
    if (show && !on) { const q = SPOTS[1 + (k % 5)]; if (p.tx === undefined) { p.x = q[0]; p.z = q[1]; } const a = p.ta ?? .3; world.addPlayer(p); p.ang = p.va = a; } else if (!show && on) world.removePlayer(p);
  });
  for (const p of [...people.values()]) if (p !== me && !seats.some(s => s.id === p.id)) drop(p); cams();
}
function remote(dt) {
  for (const p of people.values()) {
    if (p === me || p.tx === undefined) continue; const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz); p.tractor = p.ttr;
    if (d > 6) { p.x = p.tx; p.z = p.tz; p.sp = 0; } else { const k = Math.min(1, dt * 9); p.x += dx * k; p.z += dz * k; p.sp += (Math.min(8, d * k / Math.max(dt, .001)) - p.sp) * Math.min(1, dt * 8); if (d < .02) p.sp = Math.min(p.sp, .1); } p.ang = p.ta;
  }
  if (live && net.info()?.settings.voice === 'near' && started && (nearT -= dt) < 0) { nearT = .3; const g = new Map(); for (const p of people.values()) if (p !== me) g.set(p.id, p.tx === undefined ? .15 : clamp(1.25 - Math.hypot(p.x - me.x, p.z - me.z) / 16, .08, 1)); net.voice.setGains(g); } else if (live && net.info()?.settings.voice === 'all' && net.voice.gains.size) net.voice.setGains(new Map());
}
let nearT = 0, posT = 0, posK = '';
function sendPos(dt) { posT -= dt; if (posT > 0) return; posT = .1; const m = { x: +me.x.toFixed(2), z: +me.z.toFixed(2), a: +(me.ang || 0).toFixed(2), tr: !!me.tractor }, k = JSON.stringify(m); if (k !== posK) { posK = k; net.send('pos', m); } }

/* ================= farm list ================= */
let farms = null, sure = '', busy = false;
const ago = t => { const m = (Date.now() - t) / 60000; return m < 2 ? 'just now' : m < 60 ? Math.round(m) + ' min ago' : m < 1440 ? Math.round(m / 60) + (Math.round(m / 60) === 1 ? ' hour ago' : ' hours ago') : Math.round(m / 1440) + (Math.round(m / 1440) === 1 ? ' day ago' : ' days ago'); };
async function openHome() { screen = 'home'; farms = null; drawHome(); try { farms = await net.listFarms(); } catch (e) { farms = { max: 6, farms: [], err: e.message }; } const m = await net.getMe().catch(() => null); if (m) boost = m.boost; if (screen === 'home') drawHome(); }
function drawHome() {
  const list = farms ? farms.farms : [], others = net.openFarms().filter(f => f.hostId !== me.id), typed = $('#fname')?.value, foc = document.activeElement?.id === 'fname';
  $('#room').hidden = false; $('#room').innerHTML = `<section class="card"><h2>Your farms</h2>${!farms ? '<p class="note">Loading your farms.</p>' : farms.err ? `<p class="note">Your farms could not be loaded: ${esc(farms.err)}</p>` : ''}${list.map(f => `<div class="farm"><b>${esc(f.name)}</b><small>Level ${f.level} · ${f.crops} crops growing · ${f.roomId ? 'open now' : 'last open ' + ago(f.savedAt)}</small><div class="row"><button class="b lime" data-farm="${f.id}" data-r="${f.roomId || ''}">${f.roomId ? 'Go back in' : 'Open farm'}</button>${f.roomId ? '' : `<button class="b ${sure === f.id ? 'or' : ''}" data-del="${f.id}">${sure === f.id ? 'Delete for good' : 'Delete'}</button>`}</div></div>`).join('')}
  ${farms && list.length < farms.max ? `<div class="fld" style="margin-top:14px"><b><label for="fname">${list.length ? 'Start another farm' : 'Name your first farm'}</label></b><input id="fname" type="text" maxlength="28" value="${esc(typed ?? (list.length ? '' : me.name + "'s farm"))}" placeholder="Farm name"></div><button class="b go" data-new style="width:100%">Start a new farm</button>` : ''}</section>
  <div class="mid"><img src="./word.png" alt="Volt Acres"></div>
  <section class="card"><h2>Family farms open now</h2>${others.length ? others.map(f => `<div class="farm"><b>${esc(f.name)}</b><small>${esc(f.host)}'s farm · level ${f.level} · ${f.crew.length} of ${f.max} here: ${f.crew.map(esc).join(', ')}</small><div class="row"><button class="b lime" data-join="${f.roomId}" ${f.crew.length >= f.max ? 'disabled' : ''}>${f.crew.length >= f.max ? 'Full' : 'Join'}</button><span class="note" style="margin:0">New helpers can: ${PERM_NAMES[f.perm].toLowerCase()}</span></div></div>`).join('') : '<p class="note">Nobody else has a farm open right now. Open yours and invite someone.</p>'}<p class="note">Harvesting on someone else's farm fills your visit boost (${Math.round(boost)}% now). It doubles XP and goods for a while when you open your own farm.</p>${lookCard()}</section>`;
  if (foc) { const e = $('#fname'); e?.focus(); e?.setSelectionRange(e.value.length, e.value.length); }
}
const go = async f => { if (busy) return; busy = true; wake(); try { await f(); } catch (e) { toast(esc(e?.message || 'That did not work. Try again.')); if (!live) openHome(); } busy = false; };

/* ================= farm lobby: who is here, what they may do, setup and your look ================= */
const seg = (k, opts, cur) => `<div class="seg" role="group">${opts.map(([v, n]) => `<button data-set="${k}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${n}</button>`).join('')}</div>`;
const sw = (k, cur) => `<div class="sw">${COLORS.map((c, n) => `<button style="--c:${c}" data-look="${k}" data-v="${c}" aria-label="Color ${n + 1}" aria-pressed="${cur === c}"></button>`).join('')}</div>`;
const lookCard = () => { const L = me.look; return `<h2 style="margin-top:18px">Your look</h2><div class="fld"><b>Outfit</b>${sw('color', L.color)}</div><div class="fld"><b>Tractor</b>${sw('tractor', L.tractor)}</div><div class="fld"><b>Hat</b>${seg('hat', world.K.HATS.map((n, k) => [k, n]), L.hat)}</div><div class="fld"><b>Hair</b>${seg('hair', [[0, 'Brown'], [1, 'Black'], [2, 'Blond'], [3, 'Red']], L.hair)}</div><div class="fld"><b>Hair length</b>${seg('long', [[0, 'Short'], [1, 'Long']], L.long)}</div><div class="fld"><b>Skin</b>${seg('skin', [[0, 'Light'], [1, 'Tan'], [2, 'Brown'], [3, 'Dark']], L.skin)}</div><div class="fld"><b>Pet</b>${seg('pet', world.K.PETS.map((n, k) => [k, n]), L.pet)}</div>`; };
const permSel = s => `<select data-perm="${esc(s.id)}" aria-label="What ${esc(s.name)} can do">${PERM_NAMES.map((n, k) => `<option value="${k}" ${k === s.perm ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
function openRoom() { screen = 'room'; $('#hud').innerHTML = ''; $('#cams').hidden = $('#plots').hidden = true; closePanel(); started = false; net.setPlaying(false); me.tractor = false; me.x = SPOTS[0][0]; me.z = SPOTS[0][1]; me.ang = .3; syncPeople(); backdrop(); drawRoom(); }
function drawRoom() {
  if (document.activeElement?.matches?.('#room select, #room input')) return; const f = net.info(), host = net.isHost(); if (!f) return; const sc = $$('#room .card').map(c => c.scrollTop), inv = net.bridge.invitedHtml(f.roomId, f.seats.map(s => s.id), 'seat'), left = f.max - f.seats.length;
  $('#room').hidden = false; $('#room').innerHTML = `<section class="card"><h2>${esc(f.name)}</h2><p class="note" style="margin-top:-6px">Level ${S.lvl} · ${f.seats.length} of ${f.max} farmers here</p>${f.seats.map(s => `<div class="seat"><span class="th" style="--c:${s.look.color}">${portrait(s)}</span><span>${esc(s.name)}<small>${s.host ? 'Host' : s.connected ? host ? 'Here' : PERM_NAMES[s.perm] : 'Reconnecting'}${s.id === me.id ? ' · you' : ''}</small></span>${host && !s.host ? permSel(s) : ''}</div>`).join('')}${inv}${left ? `<div class="seat empty"><span class="th">+</span><span>${left} open seat${left > 1 ? 's' : ''}</span>${net.bridge.inviteButtonHtml('Invite', 'b')}</div>` : ''}</section>
  <div class="mid"><img src="./word.png" alt="Volt Acres"><button class="b lime big" data-start>Start farming</button><button class="b" data-leave>${host ? 'Back to your farms' : 'Leave this farm'}</button></div>
  <section class="card">${host ? `<h2>Farm setup</h2><div class="fld"><b><label for="rname">Farm name</label></b><input id="rname" type="text" maxlength="28" value="${esc(f.name)}"></div><div class="fld"><b>Who can come in</b>${seg('listed', [[1, 'Family can join'], [0, 'Invite only']], +f.settings.listed)}</div><div class="fld"><b><label for="gperm">New helpers can</label></b><select id="gperm">${PERM_NAMES.map((n, k) => `<option value="${k}" ${k === f.settings.guestPerm ? 'selected' : ''}>${n}</option>`).join('')}</select></div><div class="fld"><b>Voice</b>${seg('voice', [['all', 'Whole farm'], ['near', 'Closer is louder']], f.settings.voice)}</div><p class="note">Everything grows in real time: lettuce takes 10 minutes, or 5 if you water it, and a season is 17. The farm keeps growing after everyone leaves.</p>` : `<h2>${esc(f.hostName)}'s farm</h2><p class="note">You can: ${PERM_NAMES[permOf()].toLowerCase()}. The host can change that at any time. What you harvest here fills your own visit boost.</p>`}${lookCard()}</section>`;
  $$('#room .card').forEach((c, k) => c.scrollTop = sc[k] || 0);
}
$('#room').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  // Safari leaves the cursor in the text box when a button is clicked, and drawRoom() waits while someone is typing.
  const typed = $('#fname')?.value; document.activeElement?.blur?.();
  if (d.farm) go(() => d.r ? net.join(d.r) : net.open(d.farm)); else if (d.join) go(() => net.join(d.join)); else if ('new' in d) { const name = typed; go(() => net.create({ name })); }
  else if (d.del) { if (sure !== d.del) { sure = d.del; drawHome(); } else { sure = ''; go(async () => { await net.deleteFarm(d.del); await openHome(); }); } }
  else if ('start' in d) startFarm(); else if ('leave' in d) net.leave();
  else if (d.look) setLook(d.look, d.v); else if (d.set) { if (['hat', 'pet', 'hair', 'skin', 'long'].includes(d.set)) setLook(d.set, +d.v); else net.send('settings', { [d.set]: d.set === 'listed' ? d.v === '1' : d.v }); }
});
function setLook(k, v) {
  me.look = { ...me.look, [k]: v }; world.dress(me); me.face = 0; if (live) net.send('look', me.look); else net.putLook(me.look).catch(() => toast('Your look could not be saved.')); const sc = $$('#room .card').map(c => c.scrollTop); live ? drawRoom() : drawHome(); $$('#room .card').forEach((c, n) => c.scrollTop = sc[n] || 0);
  if (k === 'tractor') { me.tractor = true; clearTimeout(me.tt); me.tt = setTimeout(() => { if (!started) me.tractor = false; }, 2200); }
}
$('#room').addEventListener('change', e => { const t = e.target, d = t.dataset; t.blur(); if (t.id === 'rname') net.send('settings', { name: t.value }); else if (t.id === 'gperm') net.send('settings', { guestPerm: +t.value }); else if (d.perm) net.send('perm', { playerId: d.perm, perm: +t.value }); });
function startFarm() {
  started = true; screen = 'farm'; $('#room').hidden = true; $('#cams').hidden = $('#plots').hidden = false; world.setFly(null); world.setDay(null); world.hideUI(false); Object.assign(world.view, { yaw: .5, pitch: isPhone() ? .85 : .72, dist: isPhone() ? 11 : 13 }); clearTimeout(me.tt); me.tractor = false;
  // a free tile near the middle, a little apart for each farmer
  const n = Math.max(0, (net.info()?.seats || []).findIndex(s => s.id === me.id)); let best = 1e9; for (let k = 0; k < W * W; k++) { const x = wx(k), z = wz(k), dd = Math.hypot(x - SPOTS[n][0], z - SPOTS[n][1]); if (dd < best && !solid(x, z)) { best = dd; me.x = x; me.z = z; } }
  hot = hotDefault(); hand = hot[0]; posK = ''; net.setPlaying(true); syncPeople(); hud(); plots();
  if (S.lvl > 1) setTimeout(() => toast(isTouch ? 'Move with the stick. The orange button does the next step on the yellow tile.' : 'Walk with WASD. Hold E to work the yellow tile. V gets on the tractor.'), 700);
}

/* ================= cameras: a card over each farmer, yours at the bottom left, like Low Tide ================= */
let voiceErr = '';
const voiceOf = p => { const v = net.voice, r = v.room; if (!r) return p === me ? 'voice off' : ''; if (p === me) return v.micOn ? 'mic on' : 'mic off'; const q = r.remoteParticipants.get(p.id); return q ? q.isMicrophoneEnabled ? 'mic on' : 'mic off' : 'no voice'; };
function cams() {
  if (!me || !$('#cams')) return; $('#cams').className = prefs.camSize; const phone = isPhone(), bub = $('#bub');
  for (const p of people.values()) {
    if (!p.card) { p.card = document.createElement('div'); p.card.className = 'cam' + (p === me ? ' me' : ''); p.card.innerHTML = '<div class="v"></div><div class="n"><span></span><i></i></div>'; p.bub = document.createElement('div'); p.bub.className = 'bb'; p.bub.innerHTML = '<div class="v"></div>'; }
    const on = p === me || world.players.includes(p); if (on && !p.card.isConnected) { $('#cams').append(p.card); p.cx = undefined; } else if (!on) p.card.remove(); if (bub && p.bub.parentNode !== bub) bub.append(p.bub);
    if (!p.face) { p.face = 1; for (const e of [p.card, p.bub]) { $('.pt', e)?.remove(); $('.v', e).insertAdjacentHTML('afterbegin', portrait(p)); e.style.setProperty('--c', p.look.color); } }
    const t = voiceOf(p), i = $('.n i', p.card); $('.n span', p.card).textContent = p === me ? 'You' : p.name; i.textContent = t; i.className = t === 'mic on' ? '' : 'off'; p.bub.title = p.name;
    const vid = p === me ? net.voice.localVideo : net.voice.videos.get(p.id), box = $('.v', phone ? p.bub : p.card); for (const e of [p.card, p.bub]) for (const old of $$('video', e)) if (old !== vid) old.remove();
    if (vid && vid.parentNode !== box) { box.append(vid); void vid.play?.()?.catch?.(() => {}); } const talk = net.voice.isTalking(p.id, p === me); p.card.classList.toggle('talk', talk); p.bub.classList.toggle('talk', talk);
  }
}
const chat = [];
function say(l) { const p = people.get(l.id); if (!p || !started) return; if (!isPhone() && p.card?.isConnected && prefs.camSize !== 'off') { $('.say', p.card)?.remove(); const s = document.createElement('div'); s.className = 'say'; s.textContent = l.text; p.card.append(s); setTimeout(() => s.remove(), 6000); } else if (p !== me) toast(`<b>${esc(l.name)}:</b> ${esc(l.text)}`); }
function placeCams(dt) {
  if (document.body.classList.contains('phone')) return; const w = innerWidth, h = innerHeight, k = { s: 116, m: 150, l: 196 }[prefs.camSize] || 150, rh = k * .86, right = panel && !panel.wide ? 460 : 10;
  const put = []; for (const p of world.players) { if (p === me || !p.card) continue; const q = world.project(p.x, p.tractor ? 2.35 : 1.75, p.z), s = clamp(15 / q.d, .62, 1.08); let x = q.x - k / 2, y = q.y - rh - 6; if (q.behind) { x = q.x < w / 2 ? w : 0; y = h; } put.push({ p, s, x, y, a: x }); }
  // side by side when farmers stand close together, then kept on screen
  put.sort((a, b) => a.a - b.a); for (let n = 0; n < 4; n++) for (let a = 0; a < put.length; a++) for (let b = a + 1; b < put.length; b++) { const A = put[a], B = put[b], need = k * (A.s + B.s) / 2 + 6, d = need - (B.x - A.x); if (d > 0 && Math.abs(A.y - B.y) < rh * Math.max(A.s, B.s)) { A.x -= d / 2; B.x += d / 2; } }
  const seat = q => { q.x = clamp(q.x, 10, w - k - right); q.y = clamp(q.y, 66, h - rh - 96); if (q.x < 200 && q.y > h - rh - 190) q.y = h - rh - 190; if (q.x > w - k - 270 && q.y < 116) q.y = 116; }, done = [];
  for (const q of put) { seat(q); const hit = () => done.find(o => Math.abs(o.x - q.x) < k * .98 && Math.abs(o.y - q.y) < rh); const y0 = q.y; let o, n = 0; while ((o = hit()) && n++ < 4) q.y = o.y - rh - 6; if (q.y < 66) { q.y = y0; n = 0; while ((o = hit()) && n++ < 4) q.y = o.y + rh + 6; } const y1 = q.y; seat(q); if (hit()) { q.y = y1; q.x += q.x < w / 2 ? k + 6 : -k - 6; } done.push(q); }
  for (const { p, s, x: x0, y: y0 } of put) { const x = x0, y = y0; p.cx = p.cx === undefined ? x : p.cx + (x - p.cx) * Math.min(1, dt * 14); p.cy = p.cy === undefined ? y : p.cy + (y - p.cy) * Math.min(1, dt * 14); p.card.style.transform = `translate(${p.cx.toFixed(1)}px,${p.cy.toFixed(1)}px) scale(${s.toFixed(3)})`; }
}

/* ================= HUD ================= */
function hud() {
  $('#hud').innerHTML = `<div id="top"><button class="chip ib" data-p="menu" aria-label="Menu">${i('menu')}</button><button class="chip" data-p="stats" aria-label="Farm level"><img class="em" src="emblem.png" alt=""><span class="lv"><span id="lvl"></span><span class="bar"><i id="xp"></i></span></span></button><button class="chip money" data-p="store" aria-label="Storage"><span>${i('coin')}<b id="mc"></b></span><span>${i('gem')}<b id="md"></b></span><span>${i('medal')}<b id="mm"></b></span><span class="m2 xs">${i('ticket')}<b id="mt"></b></span></button><button class="chip" id="sea" data-p="season"></button><span class="sp"></span><button class="chip ib" data-p="quests" aria-label="Quests">${i('quest')}<em id="qn" hidden></em></button><button class="chip ib" data-p="map" aria-label="Map">${i('map')}</button><button class="chip ib dk" data-p="store" aria-label="Storage">${i('box')}</button><button class="chip ib dk" data-p="people" aria-label="Players">${i('people')}</button><button class="chip ib dk" data-p="emote" aria-label="Emotes">${i('smile')}</button></div>
  <div id="dock"><span class="grip" title="Drag to move"></span><button class="d" id="mic"></button><button class="d" id="cam"></button><button class="d g" id="avb" aria-label="Audio and video settings">${i('gear')}</button></div><div id="bub"></div><div id="boost" hidden></div><div id="tip" hidden></div><div id="act" hidden></div><div id="hot"></div><div id="joy"><i></i></div><button id="tact">Work</button>`;
  dock(); hotbar(); cams(); stats(true); touch();
}
async function toggleAv(k) {
  const v = net.voice; if (!v.room) { voiceErr = ''; await net.joinVoice(); if (!v.room) return toast(voiceErr ? 'Voice chat is off: ' + esc(voiceErr) : 'Voice chat could not connect.'); }
  if (k === 'mic') { const on = !v.micOn; await v.setMic(on); if (on && !v.micOn) toast('The browser did not allow the microphone. Check its permission, then try again.'); } else { const on = !v.camOn; await v.setCamera(on); if (on && !v.camOn) toast('The browser did not allow the camera. Check its permission, then try again.'); } dock(); cams();
}
function dock() { if (!$('#mic')) return; const v = net.voice, m = v.micOn && !!v.room, c = v.camOn && !!v.room; $('#mic').innerHTML = i(m ? 'mic' : 'micoff') + `<span>MIC ${m ? 'ON' : 'OFF'}</span>`; $('#mic').className = 'd' + (m ? '' : ' off'); $('#mic').setAttribute('aria-label', m ? 'Mute your mic' : 'Turn your mic on'); $('#cam').innerHTML = i(c ? 'cam' : 'camoff') + `<span>CAM ${c ? 'ON' : 'OFF'}</span>`; $('#cam').className = 'd' + (c ? '' : ' off'); $('#cam').setAttribute('aria-label', c ? 'Turn your camera off' : 'Turn your camera on'); }
function hotbar() {
  const T = me.tractor; $('#hot').innerHTML = `<button class="slot w" data-p="shop" aria-label="Shop and build">${i('shovel')}<span>Shop</span></button>${hot.map((h, k) => `<button class="slot ${k > 2 ? 'xs' : ''}" data-hot="${k}" aria-pressed="${hand && hand.kind === h.kind && hand.id === h.id}" aria-label="${esc(V.item(h.kind, h.id).n)}"><small>${k + 1}</small><img src="${world.icon(h.kind, h.id)}" alt=""></button>`).join('')}<button class="slot xs" data-rec aria-pressed="${hand && hand.kind === 'recycle'}" aria-label="Recycle for half price">${i('recycle')}</button><button class="slot t" data-tr aria-pressed="${!!T}" aria-label="${T ? 'Get off the tractor' : 'Get on the tractor'}">${i('truck')}<span class="bar"><i id="chg"></i></span></button>`; stats(true);
}
let sT = 0, seaKey = '';
function stats(force) {
  if (!$('#lvl')) return; const set = (id, v) => { const e = $(id); if (e && e.textContent !== v) e.textContent = v; };
  set('#lvl', 'Level ' + S.lvl); $('#xp').style.width = clamp(S.xp / V.levelXp(S.lvl) * 100, 0, 100) + '%'; set('#mc', fmt(S.c)); set('#md', fmt(S.d)); set('#mm', fmt(S.m)); set('#mt', fmt(S.tk)); if ($('#chg')) $('#chg').style.width = V.charge(S, me.id) + '%';
  const s = V.season(S), left = V.SEASON - S.t % V.SEASON, w = { sun: 'Sunny', rain: 'Rain waters everything', snow: 'Snow', drought: 'Drought' }[S.wx], ph = document.body.classList.contains('phone'), key = s + S.wx + Math.ceil(left) + (world.night > .5) + ph; if (force || key !== seaKey) { seaKey = key; $('#sea').innerHTML = `${i(world.night > .5 && S.wx === 'sun' ? 'moon' : S.wx)}<span class="t"><span>${V.SEASONS[s]}${ph ? '' : ' · ' + (S.wx === 'rain' ? 'Rain' : w)}</span>${ph ? '' : `<small>${V.SEASONS[(s + 1) % 4]} in ${Math.ceil(left)} min</small>`}</span>`; }
  const n = S.quests.filter(q => q.got >= q.need).length; $('#qn').hidden = !n; $('#qn').textContent = n;
  const b = $('#boost'), bt = S.boostOn > 0 ? `Visit boost: double XP and goods for ${mins(S.boostOn)}` : !net.isHost() && boost > 0 ? `Your visit boost: ${Math.round(boost)}%. It doubles XP on your own farm` : ''; b.hidden = !bt; if (bt && b.textContent !== bt) b.textContent = bt; tip();
}
/* first steps on a new farm, until the first level up */
function tip() {
  const e = $('#tip'), q = S.stat, n = S.quests.some(z => z.got >= z.need); let t = '';
  if (S.lvl < 2 && !panel) t = n ? 'A quest is done. Open Quests at the top and collect your medals.' : !q.plow ? (isTouch ? 'Face the yellow tile and press the orange button to plow it.' : 'Face the yellow tile and press E to plow it.') : !q.harv && !S.tiles.some(z => z && z.k === 'crop') ? 'Press again on the plowed tile to plant lettuce.' : S.tiles.some(z => z && z.k === 'crop' && z.w <= 0) ? 'Water your plants. Wet crops grow twice as fast, so lettuce takes 5 minutes.' : S.tiles.some(z => V.ready(S, z)) ? 'Something is ready. Harvest it for coins.' : 'Plant more while you wait. The farm also grows while you are away.';
  e.hidden = !t; if (t && e.textContent !== t) e.textContent = t;
}
$('#hud').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset; b.blur();
  if (d.p) panel && panel.id === d.p ? closePanel() : open(d.p); else if (d.hot) pickHand(hot[+d.hot]); else if ('rec' in d) pickHand(hand && hand.kind === 'recycle' ? hot[0] : { kind: 'recycle' }); else if ('tr' in d) mount();
  else if (b.id === 'mic') toggleAv('mic'); else if (b.id === 'cam') toggleAv('cam'); else if (b.id === 'avb') net.av.open();
});
function pickHand(h) { hand = h; if (h.id && !hot.some(q => q.kind === h.kind && q.id === h.id)) { hot.unshift(h); hot.length = Math.min(5, hot.length); } hotbar(); }
function mount() { if (!me.tractor && V.charge(S, me.id) < 1) return toast('The tractor is flat. Place a charge pad and wait beside it.'); me.tractor = !me.tractor; me.path = null; blip(me.tractor ? 200 : 400, .25, 'sawtooth', .04, me.tractor ? 480 : 160); hotbar(); }
// drag the mic and camera dock, like the other games
addEventListener('pointerdown', e => { if (!e.target.classList || !e.target.classList.contains('grip')) return; const d = $('#dock'), r = d.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top; const mv = q => { d.style.transform = 'none'; d.style.right = 'auto'; d.style.left = clamp(q.clientX - ox, 4, innerWidth - r.width - 4) + 'px'; d.style.top = clamp(q.clientY - oy, 4, innerHeight - r.height - 4) + 'px'; }, up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); });

/* ---------- unopened fields ---------- */
function plots() { $('#plots').innerHTML = V.PLOT_PRICE.map((p, k) => { const x = k % 3, z = k / 3 | 0, ok = !S.open[k] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => x + a >= 0 && x + a < 3 && z + b >= 0 && z + b < 3 && S.open[(z + b) * 3 + x + a]); return ok ? `<button class="b" data-plot="${k}">Open field ${i('gem')}${p}</button>` : ''; }).join(''); }
$('#plots').addEventListener('click', e => { const b = e.target.closest('button'); if (b) buyPlot(+b.dataset.plot); });
function buyPlot(k) { if (S.d < V.PLOT_PRICE[k]) return toast(`You need ${V.PLOT_PRICE[k]} diamonds for that field. Stands and level ups pay diamonds.`); net.send('op', { op: 'plot', a: [k] }); }
const placePlots = () => { for (const b of $$('#plots button')) { const k = +b.dataset.plot, x = (k % 3 - 1) * 14, z = ((k / 3 | 0) - 1) * 14, q = world.project(x, 1.4, z), d = Math.hypot(x - me.x, z - me.z), on = !q.behind && d < 19 && q.y > 70 && q.y < innerHeight - 110 && q.x > 60 && q.x < innerWidth - (panel ? 520 : 90); b.style.display = on ? '' : 'none'; if (on) b.style.transform = `translate(-50%,-50%) translate(${q.x | 0}px,${q.y | 0}px)`; } };

/* ================= moving and working ================= */
const solid = (x, z) => { const k = tileAt(x, z); if (k < 0 || !S.open[V.plotOf(k)]) return true; let t = S.tiles[k]; if (t && t.k === 'part') t = S.tiles[t.of]; return !!t && ((t.k === 'build' && t.id !== 'charger' && t.id !== 'hub' && t.id !== 'drone') || (t.k === 'decor') || t.k === 'fence' || t.k === 'pond' || t.k === 'tree'); };
function move(p, dx, dz, dt, max) {
  const l = Math.hypot(dx, dz), t = tileAt(p.x, p.z), onPath = t >= 0 && S.tiles[t] && S.tiles[t].k === 'path', top = (max || (p.tractor ? 6.2 : 4)) * (onPath ? 1.3 : 1); p.sp += ((l > .05 ? top * Math.min(1, l) : 0) - p.sp) * Math.min(1, dt * (p.tractor ? 4 : 11)); if (l > .05) p.ang = Math.atan2(dx, dz); if (p.sp < .05) { p.sp = 0; return; }
  const a = l > .05 ? p.ang : p.va || p.ang, vx = Math.sin(a) * p.sp * dt, vz = Math.cos(a) * p.sp * dt, r = .26, stuck = solid(p.x, p.z); let mv = false; if (stuck || !solid(p.x + vx + Math.sign(vx) * r, p.z)) { p.x += vx; mv = true; } if (stuck || !solid(p.x, p.z + vz + Math.sign(vz) * r)) { p.z += vz; mv = true; } p.block = mv ? 0 : (p.block || 0) + dt;
}
/* shortest walk over open tiles; ends next to the goal, or on it when it can be stood on */
const prev = new Int32Array(W * W), qq = new Int32Array(W * W);
function route(p, goal, onTop) {
  const s = tileAt(p.x, p.z); if (s < 0 || goal < 0) return null; prev.fill(-1); prev[s] = s; let h = 0, n = 0; qq[n++] = s; const gx = X(goal), gz = Z(goal); let end = -1;
  while (h < n) { const c = qq[h++], dx = Math.abs(X(c) - gx), dz = Math.abs(Z(c) - gz); if (onTop ? c === goal : dx + dz === 1 || c === goal) { end = c; break; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = at(X(c) + a, Z(c) + b); if (j >= 0 && prev[j] < 0 && !solid(wx(j), wz(j))) { prev[j] = c; qq[n++] = j; } } }
  if (end < 0) return null; const out = []; for (let c = end; c !== s; c = prev[c]) out.push(c); return out.reverse();
}
function follow(p, dt) { if (!p.path || !p.path.length) return true; const g = p.path[0], dx = wx(g) - p.x, dz = wz(g) - p.z, d = Math.hypot(dx, dz); if (d < (p.path.length > 1 ? .3 : .12)) { p.path.shift(); return !p.path.length; } move(p, dx / d, dz / d, dt, 0); if (p.block > .8) { p.block = 0; p.path = null; } return false; }
const front = p => { const a = p.va === undefined ? p.ang : p.va; return tileAt(p.x + Math.sin(a) * .85, p.z + Math.cos(a) * .85); };
const three = c => { const o = []; if (c < 0) return o; for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) { const j = at(X(c) + x, Z(c) + z); if (j >= 0) o.push(j); } return o; };
const permOf = () => net.info()?.seats.find(s => s.id === me.id)?.perm ?? 1;
/* Your own step shows at once and goes to the server, which has the last word. Anything it can't confirm comes back as 'fix'. */
let seq = 0; const pending = new Map(); let held = {};
function work(tiles, h) {
  const list = []; for (const k of me.tractor ? tiles : tiles.slice(0, 1)) { const A = V.actionFor(S, k, h, permOf()); if (A && A.a && A.a !== 'open' && !list.some(q => q[0] === A.i)) list.push([A.i, A.a]); }
  if (!list.length) return null; const r = V.actTiles(S, list, h, permOf(), me.id, me.tractor); if (!r.ok) return r;
  const n = ++seq, set = new Set(); for (const [i] of r.done) { set.add(i); for (const e of r.ev) if (e.i !== undefined) set.add(e.i); } pending.set(n, set);
  net.send('act', { n, l: r.done, h: h && { kind: h.kind, id: h.id }, tr: !!me.tractor });
  for (const e of r.ev) if (!LUCK.has(e.e)) event(e, me); me.actDur = me.tractor ? .2 : .38; world.doAct(me, r.done[0][1], r.ev[0].k === 'pond'); (SND[r.done[0][1]] || SND.harvest)(); world.touch(); return r;
}
/* only the server knows these: they come with its answer */
const LUCK = new Set(['level', 'quest', 'nugget', 'itemlevel']);
function event(e, p) {
  if (e.i !== undefined) world.fx(e); if (e.i !== undefined) world.touch();
  if (e.e === 'pay') { const near = p === me || Math.hypot(wx(e.i) - me.x, wz(e.i) - me.z) < 9; if (near) floatAt(e, p === me); }
  else if (e.e === 'level') { SND.level(); const nw = [].concat(...['crop', 'tree', 'flower', 'animal', 'pond', 'build'].map(k => V.LIST[k].map(id => V.item(k, id)))).filter(q => q.l === e.lvl).map(q => q.n); toast(`Farm level ${e.lvl}! +${e.d} diamonds${nw.length ? ' · new: ' + nw.slice(0, 3).join(', ') : ''}`, true); hotbar(); }
  else if (e.e === 'quest') { SND.level(); toast('Quest finished. Collect your medals.', true); } else if (e.e === 'nugget' && p === me) toast('You found a gold nugget'); else if (e.e === 'itemlevel' && p === me) toast(`${e.n} is now level ${e.lvl}. It pays 3% more.`);
}
function floatAt(e, big) {
  if ($('#floats').children.length > 14 || !started) return; const t = e.r, q = world.project(wx(e.i), 1, wz(e.i)); if (q.behind) return; const d = document.createElement('div'); d.className = 'fl'; d.innerHTML = `${e.c ? '+' + fmt(e.c) + i('coin') : ''}${e.d ? '+' + e.d + i('gem') : ''}${!e.c && !e.d && t ? '+' + e.n + ' ' + V.RES[t].toLowerCase() : ''}`; $('#floats').append(d); const s = big ? 1 : .75; d.animate([{ transform: `translate(${q.x}px,${q.y}px) translate(-50%,0) scale(${s * .5})`, opacity: 0 }, { transform: `translate(${q.x}px,${q.y - 34}px) translate(-50%,0) scale(${s * 1.15})`, opacity: 1, offset: .2 }, { transform: `translate(${q.x}px,${q.y - 90}px) translate(-50%,0) scale(${s})`, opacity: 0 }], { duration: 1100, easing: 'ease-out' }).onfinish = () => d.remove();
}

/* ================= main loop ================= */
let actT = 0, pt = 0, lastS = -1;
function tick(dt) {
  if (!S) return;
  if (S && live) V.view(S, dt / 60 * scale * .995); // a touch slow on purpose: the server's messages pull it forward, never back
  if (started) {
    if (!screenPanelBlocks()) { let dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joy.x, dz = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + joy.y; if (dx || dz) { target = null; me.path = null; const l = Math.max(1, Math.hypot(dx, dz)), y = world.view.yaw; dx /= l; dz /= l; move(me, dx * Math.cos(y) + dz * Math.sin(y), -dx * Math.sin(y) + dz * Math.cos(y), dt); } else if (target !== null) walkTo(dt); else move(me, 0, 0, dt); } else move(me, 0, 0, dt);
    let k = target !== null && me.path === null ? target : front(me); const set = me.tractor ? three(tileAt(me.x, me.z)) : [k]; const it = hand && hand.id ? V.item(hand.kind, hand.id) : null, A = me.tractor ? set.map(j => V.actionFor(S, j, hand, permOf())).find(q => q && q.a && q.a !== 'open') || null : V.actionFor(S, k, hand, permOf()); showAct(A, me.tractor);
    let foot = set, gh = null; if (it && !me.tractor && A && (it.kind === 'build' || it.kind === 'decor') && !S.tiles[k]) { const [w, d] = it.s; foot = []; for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) { const j = at(X(k) + a, Z(k) + b); if (j >= 0) foot.push(j); } gh = Object.assign({}, it, { i: k, ok: A.a === 'place' }); } else if (!me.tractor && k >= 0) { const r = V.root0(S, k), t = S.tiles[r]; if (t && (t.k === 'build' || t.k === 'decor')) { const [w, d] = V.info(t).s; foot = []; for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) foot.push(at(X(r) + a, Z(r) + b)); } } world.outline(foot.filter(j => j >= 0 && S.open[V.plotOf(j)]), A && A.no ? '#ff6a4a' : '#ffe11a', gh, S.tiles[k] && S.tiles[k].k === 'path' ? .14 : .16);
    actT -= dt; if ((holding || keys.e || keys[' ']) && actT <= 0 && !screenPanelBlocks()) { actT = me.tractor ? .16 : .4; if (A && A.a === 'open') { holding = false; keys.e = keys[' '] = false; use(A.i); } else if (A && A.a) { const r = work(set, hand); if (r && r.poor) { SND.no(); toast('Not enough ' + (A.cost.m ? 'medals. Quests pay medals.' : A.cost.d ? 'diamonds. Stands and level ups pay diamonds.' : 'coins. Harvest something first.')); actT = 1.2; } } else if (A && A.no) { SND.no(); toast(A.label); actT = 1.4; } }
    sendPos(dt);
    if (me.tractor && V.charge(S, me.id) < 100) { const u = V.root0(S, Math.max(0, tileAt(me.x, me.z))), t = S.tiles[u]; if (t && (t.id === 'charger' || t.id === 'hub')) { V.addCharge(S, me.id, dt * 22); if (Math.random() < dt * 12) world.spray(me.x, .6, me.z, 1, ['#b6f22a', '#f6ffc8'], { up: 3, r: .04, w: 1.2, g: 1 }); } } if (me.tractor && V.charge(S, me.id) <= .2) { mount(); toast('The tractor is flat. It charges when you drive it onto a charge pad.'); V.addCharge(S, me.id, 1.5); }
    if ((sT -= dt) < 0) { sT = .2; stats(); if (panel && panel.live && !document.activeElement?.closest?.('#panel select')) panel.live(); }
  }
  remote(dt);
  if (V.season(S) !== lastS) { lastS = V.season(S); if (panel && panel.id === 'shop') open('shop'); }
  world.frame(dt, me); if (started) { placeCams(dt); placePlots(); }
}
const screenPanelBlocks = () => false;
function walkTo(dt) { if (me.path === undefined || me.path === null) { move(me, 0, 0, dt); return; } if (follow(me, dt)) { const dx = wx(target) - me.x, dz = wz(target) - me.z; me.path = null; if (Math.hypot(dx, dz) > .2) me.ang = Math.atan2(dx, dz); const A = V.actionFor(S, target, hand, permOf()); if (!A) { target = null; return; } actT = 0; if (A.a === 'open') { use(A.i); target = null; } else if (A.a) { if (me.tractor) work(three(target), hand); else { const r = work([target], hand); if (r && r.poor) toast('Not enough to pay for that yet.'); } } else if (A.no) toast(A.label); } }
let actKey = ''; function showAct(A, tr) {
  const e = $('#act'), b = $('#tact'); if (!e) return; if (A && !A.a && !A.no && A.t && ['decor', 'path', 'fence'].includes(A.t.k)) A = null; const k = A ? A.label + (A.wait !== undefined ? Math.ceil(A.wait) : '') + JSON.stringify(A.cost || '') + !!A.a : ''; if (k === actKey) return; actKey = k; e.hidden = !A; if (!A) { b.textContent = 'Work'; b.className = 'no'; return; }
  const wet = A.t && A.t.w !== undefined ? ` · ${A.t.w > 0 ? 'watered' : 'dry'}` : '', w = A.wait !== undefined && !A.no ? (A.t && A.t.k === 'animal' ? `eating, ${A.t.n} of ${V.ANIMALS[A.t.id][4]} feeds` : A.wait > 0 ? 'ready in ' + mins(A.wait) : '') + wet : ''; e.className = A.a ? '' : 'no'; e.innerHTML = `${A.a ? '<kbd>E</kbd>' : ''}<span>${esc(A.label)}${tr && A.a ? ' · 3 by 3' : ''}${w ? ' · ' + w : ''}</span>${A.cost && A.a ? `<span class="cost">${amt(A.cost)}</span>` : ''}`; b.className = A.a ? '' : 'no'; b.textContent = A.a ? A.label.split(' ')[0] : A.wait !== undefined ? 'Wait' : 'Work';
}

/* ---------- keyboard, mouse, touch ---------- */
addEventListener('keydown', e => { if (!started || e.target.matches?.('input,select,textarea')) return; const k = e.key.toLowerCase(); if (k === 'tab') { e.preventDefault(); if (!e.repeat) panel && panel.id === 'store' ? closePanel() : open('store'); return; } if (e.repeat) { keys[k] = keys[k] || false; if ([' ', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault(); return; } if (e.target.closest?.('#panel') && (k === ' ' || k === 'enter')) return; keys[k] = true; if (k === ' ' || k.startsWith('arrow')) e.preventDefault(); if (k === 'escape') panel ? closePanel() : open('menu'); else if (k === 'v') mount(); else if (k === 'q' || k === 'b') panel && panel.id === 'shop' ? closePanel() : open('shop'); else if (k === 'm') panel && panel.id === 'map' ? closePanel() : open('map'); else if (k === 'j') panel && panel.id === 'quests' ? closePanel() : open('quests'); else if (k === 'x') pickHand({ kind: 'recycle' }); else if (k === 'g') emote('wave'); else if (k === 'enter') { e.preventDefault(); open('chat'); } else if (+k >= 1 && +k <= 5 && hot[k - 1]) pickHand(hot[k - 1]); });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; holding = false; joy.x = joy.y = 0; });
const joy = { x: 0, y: 0 }, cv = $('#view'), ptr = new Map(); let moved = 0, pinch = 0;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; });
cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p || !started) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; if (ptr.size === 2) { const a = [...ptr.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (pinch) world.view.dist = clamp(world.view.dist * pinch / d, 6, 26); pinch = d; moved = 99; } else { moved += Math.abs(dx) + Math.abs(dy); if (moved > 7) { world.view.yaw -= dx * .006; world.view.pitch = clamp(world.view.pitch + dy * .005, .22, 1.35); } } p[0] = e.clientX; p[1] = e.clientY; });
const pend = e => { if (ptr.has(e.pointerId) && moved <= 7 && ptr.size === 1 && started && e.type === 'pointerup') { const r = cv.getBoundingClientRect(), h = world.pick(e.clientX - r.left, e.clientY - r.top); if (h && h.i >= 0 && S.open[V.plotOf(h.i)]) { target = V.root0(S, h.i); const own = solid(wx(h.i), wz(h.i)); target = h.i; me.path = route(me, h.i, me.tractor && !own); if (!me.path) { target = null; toast('No way to walk there.'); } } } ptr.delete(e.pointerId); pinch = 0; }; cv.addEventListener('pointerup', pend); cv.addEventListener('pointercancel', pend);
cv.addEventListener('wheel', e => { e.preventDefault(); if (world) world.view.dist = clamp(world.view.dist * (1 + e.deltaY * .001), 6, 26); }, { passive: false }); cv.addEventListener('contextmenu', e => e.preventDefault());
function touch() {
  const j = $('#joy'), n = $('i', j), a = $('#tact'); const mv = e => { const r = j.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = Math.abs(x) + Math.abs(y) < .15 ? 0 : x; joy.y = Math.abs(x) + Math.abs(y) < .15 ? 0 : y; n.style.transform = `translate(${x * R * .6}px,${y * R * .6}px)`; }, up = () => { joy.x = joy.y = 0; n.style.transform = ''; };
  j.addEventListener('pointerdown', e => { j.setPointerCapture(e.pointerId); mv(e); }); j.addEventListener('pointermove', e => { if (j.hasPointerCapture(e.pointerId)) mv(e); }); j.addEventListener('pointerup', up); j.addEventListener('pointercancel', up); a.addEventListener('pointerdown', e => { e.preventDefault(); holding = true; actT = 0; }); for (const q of ['pointerup', 'pointercancel', 'pointerleave']) a.addEventListener(q, () => holding = false);
}
const emote = k => { me.emote = 2.6; me.emoteK = k; net.send('emote', { k }); };

/* ================= panels ================= */
let tab = 'crop', inSeason = false;
function closePanel() { panel = null; $('#panel').hidden = true; $('#stage').classList.remove('pan'); }
function open(id, arg) {
  const P = PANELS[id]; if (!P || !S) return; const keep = panel && panel.id === id ? $('#panel .body')?.scrollTop : 0, r = P(arg); panel = { id, arg, wide: r.wide, live: r.live }; const e = $('#panel'); e.hidden = false; $('#stage').classList.toggle('pan', !r.wide); e.className = r.wide ? 'wide' : ''; e.innerHTML = `<header><h2>${r.t}</h2><button class="b x" data-x aria-label="Close">${i('x')}</button></header>${r.tabs || ''}<div class="body">${r.b}</div>`; $('.body', e).scrollTop = keep || 0; r.after && r.after(e);
}
const use = k => { const t = S.tiles[k]; open(t.id === 'house' && t.stage >= 4 ? 'house' : 'build', k); };
const bar = f => `<span class="bar"><i style="width:${clamp(f * 100, 0, 100)}%"></i></span>`;
const PANELS = {
  shop() {
    const T = [['crop', 'Crops'], ['tree', 'Trees'], ['flower', 'Flowers'], ['animal', 'Animals'], ['pond', 'Ponds'], ['build', 'Buildings'], ['decor', 'Decor']], s = V.season(S); let ids = V.LIST[tab].map(id => V.item(tab, id)); if (inSeason) ids = ids.filter(q => q.seas.includes(s)); const cost = q => amt(Object.fromEntries(['c', 'd', 'm'].filter(k => q[k]).map(k => [k, q[k]])));
    const line = q => q.kind === 'crop' ? `Pays ${q.dia ? q.dia + ' diamond' : fmt(q.pay)} in ${mins(q.time)}` : q.kind === 'tree' ? (q.dia ? 'Pays 1 diamond a year' : `Pays ${q.pay} each fruiting, forever`) : q.kind === 'flower' ? `Pays ${q.pay} every ${mins(q.time)}. Keep it wet` : q.kind === 'animal' ? `Pays ${q.pay} after ${q.feeds} feeds at ${q.feed}` : q.kind === 'pond' ? `${q.pay} a tile every ${mins(q.time)}` : q.info;
    return { t: 'Shop', tabs: `<div class="tabs" role="tablist">${T.map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${n}</button>`).join('')}</div>`, b: `${['crop', 'tree', 'flower'].includes(tab) ? `<label class="kv" style="padding:0 0 10px;border:0">Only what's in season in ${V.SEASONS[s].toLowerCase()}<input type="checkbox" data-ins ${inSeason ? 'checked' : ''}></label>` : ''}<div class="items">${ids.map(q => { const lock = q.l > S.lvl; return `<button class="it ${lock ? 'lock' : ''}" data-pick="${q.kind}:${q.id}" aria-pressed="${!!hand && hand.id === q.id}"><img data-ico="${q.kind}:${q.id}" alt=""><b>${q.n}</b><span class="c">${lock ? 'Level ' + q.l : cost(q)}</span>${q.seas.length < 4 ? `<span class="seas">${V.SEASONS.map((n, k) => `<i class="${q.seas.includes(k) ? 'on' : ''} ${k === s && q.seas.includes(k) ? 'now' : ''}">${n.slice(0, 3)}</i>`).join('')}</span>` : ''}<p>${line(q)}</p></button>`; }).join('')}</div>`,
      after(e) { const im = $$('[data-ico]', e); let k = 0; const nx = () => { const t0 = performance.now(); while (k < im.length && performance.now() - t0 < 12) { const [a, b] = im[k].dataset.ico.split(':'); im[k++].src = world.icon(a, b); } if (k < im.length && e.contains(im[k])) requestAnimationFrame(nx); }; nx(); } };
  },
  quests() { return { t: 'Quests', b: S.quests.map(q => { const it = V.item(q.k, q.it), done = q.got >= q.need; return `<div class="q"><img src="${world.icon(q.k, q.it)}" alt=""><b>${q.k === 'animal' ? 'Collect from' : 'Harvest'} ${esc(it.n.toLowerCase())} ${q.need} times</b><span>${Math.floor(q.got)} of ${q.need}</span><div class="rw">${amt(q.get)}${done ? `<button class="b lime" data-claim="${q.id}">Collect</button>` : `<button class="b" data-drop="${q.id}" ${S.t < (S.dropAt || 0) ? 'disabled' : ''}>Swap</button>`}</div>${bar(q.got / q.need)}</div>`; }).join('') + '<p class="note">Everyone on the farm fills the same quests. You can swap one quest a day. An ad agency adds three more.</p>', live() { const k = S.quests.map(q => q.id + ':' + q.got).join(); if (k !== panel.k) { const f = panel.k !== undefined; panel.k = k; if (f) { open('quests'); panel.k = k; } } } }; },
  store() { return { t: 'Storage', b: `<div class="store">${Object.keys(V.RES).map(r => `<div>${V.RES[r]}<span>${fmt(S.res[r] || 0)} / ${V.cap(S, r)}</span>${bar((S.res[r] || 0) / V.cap(S, r))}</div>`).join('')}</div><p class="note">Every kind of goods holds 20 to start. Stands, silos, cold stores and barns add room. Coins never fill up.</p>`, wide: true }; },
  stats() { return { t: esc(S.name), b: `<div class="kv">Farm level<b>${S.lvl}</b></div><div class="kv">XP to next level<b>${fmt(V.levelXp(S.lvl) - S.xp)}</b></div><div class="kv">Things harvested<b>${fmt(S.stat.harv)}</b></div><div class="kv">Coins from harvests<b>${fmt(S.stat.coin)}</b></div><div class="kv">Quests finished<b>${S.stat.quest}</b></div><h3>Your best crops</h3>${Object.entries(S.il).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, l]) => { const it = V.item('crop', k) || V.item('animal', k) || V.item('tree', k) || V.item('flower', k) || V.item('pond', k); return `<div class="kv">${it.n}<b>Level ${l} · pays ${(l - 1) * 3}% more</b></div>`; }).join('')}` }; },
  season() { const s = V.season(S); return { t: 'Seasons and weather', b: V.SEASONS.map((n, k) => `<div class="kv"><b>${n}${k === s ? ' (now)' : ''}</b><span class="note" style="margin:0 0 0 auto;text-align:right">${['Sun, or rain 1 in 4', 'Sun, or drought about 1 in 5', 'Sun, or rain 1 in 4', 'Sun, or snow about 1 in 5'][k]}</span></div>`).join('') + '<p class="note">A season is 17 minutes of game time. Crops need their season to be planted, but keep growing after it ends. Trees only fruit in their seasons.</p><p class="note">A watered crop grows twice as fast. Rain waters the whole farm for free. Drought dries the ground twice as fast. Snow freezes sprinklers. Flowers never grow faster, but dry ones lose up to 60% of their value.</p>' }; },
  map() {
    return { t: 'Map', wide: true, b: `<canvas width="630" height="630" style="width:min(100%,62vh);display:block;margin:auto;border-radius:14px;touch-action:manipulation"></canvas><p class="note" style="text-align:center">Dotted means ready. Pink: charging. Yellow: house. Red: buildings. Blue: ponds. Tap a drone beacon to fly there${V.has(S, 'build', 'beacon') ? '.' : ' once you own one.'}</p>`, live: drawMap, after(e) { drawMap(); $('canvas', e).onclick = q => { const r = q.target.getBoundingClientRect(), k = at((q.clientX - r.left) / r.width * W | 0, (q.clientY - r.top) / r.height * W | 0); let hit = -1; V.area(k, 2, j => { if (S.tiles[j] && S.tiles[j].id === 'beacon') hit = j; }); if (hit >= 0) { me.x = wx(hit); me.z = wz(hit) + 1; me.path = target = null; closePanel(); world.spray(me.x, .5, me.z, 30, ['#58c7ee', '#fff'], { up: 3, s: 2 }); } else if (!S.open[V.plotOf(k)] ) buyPlot(V.plotOf(k)); }; } };
  },
  people() { const f = net.info(), host = net.isHost(); return { t: 'Players', b: `${f.seats.map(s => `<div class="kv"><span class="dot" style="background:${s.look.color}"></span>${esc(s.name)}${s.host ? ' (host)' : ''}${s.id === me.id ? '<span></span>' : host ? `${permSel(s)}<button class="b" data-kick="${esc(s.id)}">Send home</button>` : `<span>${PERM_NAMES[s.perm]}</span>`}</div>`).join('')}${net.bridge.invitedHtml(f.roomId, f.seats.map(s => s.id), 'kv')}<div class="row" style="margin-top:12px">${net.bridge.inviteButtonHtml('Invite friends', 'b go')}<button class="b" data-p="chat">Chat</button></div><p class="note">Each permission includes the ones before it. New helpers start with: ${PERM_NAMES[f.settings.guestPerm].toLowerCase()}.</p>` }; },
  emote() { return { t: 'Emotes and chat', b: `<div class="row">${['wave', 'cheer', 'dance', 'clap', 'spin', 'sit'].map(k => `<button class="b" data-emote="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div><div class="row" style="margin-top:12px"><button class="b go" data-p="chat">Open chat</button></div>` }; },
  chat() { return { t: 'Chat', b: '<div id="lines"></div><form id="cf"><input id="ci" type="text" maxlength="200" autocomplete="off" placeholder="Say something" aria-label="Chat message"><button class="b lime">Send</button></form>', after(e) { chatLines(); $('#cf', e).onsubmit = q => { q.preventDefault(); const t = $('#ci').value.trim(); if (t) net.send('chat', { text: t }); $('#ci').value = ''; if (!t) closePanel(); }; $('#ci', e).onkeydown = q => { if (q.key === 'Escape') { q.stopPropagation(); closePanel(); } }; if (!isTouch) $('#ci', e).focus(); } }; },
  menu() { const own = net.bridge.ownMenu; return { t: 'Menu', b: `<div class="kv">Graphics<select data-cfg="gfx">${['Low', 'Medium', 'High'].map((n, k) => `<option value="${k}" ${prefs.gfx === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div><label class="kv">Sound effects<input type="checkbox" data-snd ${sound ? 'checked' : ''}></label><div class="kv">Volume${gameSound.sliderHtml()}</div><div class="kv">Friends' cameras<select data-cfg="camSize">${[['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['off', 'Hidden']].map(([k, n]) => `<option value="${k}" ${prefs.camSize === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div><div class="row" style="margin:14px 0"><button class="b" data-p="people">Players</button><button class="b" data-p="store">Storage</button><button class="b" data-p="emote">Emotes</button><button class="b" data-p="chat">Chat</button><button class="b" data-av>Audio and video</button>${own ? '<button class="b" data-launch="friends">Friends</button><button class="b" data-launch="menu">Launcher menu</button>' : ''}</div><h3>Controls</h3><div class="keys"><span class="kbd">W A S D</span>Walk or drive<span class="kbd">E</span>Do the next step, hold to keep going<span class="kbd">V</span>Tractor on and off<span class="kbd">Q</span>Shop<span class="kbd">1 to 5</span>Pick from the bar<span class="kbd">Tab</span>Storage<span class="kbd">M</span>Map<span class="kbd">J</span>Quests<span class="kbd">X</span>Recycle<span class="kbd">G</span>Wave<span class="kbd">Enter</span>Chat</div><p class="note">You can also click or tap any tile to walk there and work it. Drag to turn the camera, scroll or pinch to zoom.</p><div class="row"><button class="b" data-room>Farm lobby</button><button class="b or" data-quit>Leave the farm</button></div>` }; },
  house(k) { const c = S.jobs.cur, own = a => a === 'Stove' || S.jobs['own' + a]; return { t: 'Pod house', b: `<p class="note">One job runs at a time. Tickets pay your farmhand drones.</p>${c ? `<div class="q" style="grid-template-columns:1fr auto"><b>${V.JOBS.find(j => j.id === c.id).n}</b><span id="jl">${mins(c.left)} left</span>${bar(1 - c.left / V.JOBS.find(j => j.id === c.id).min)}</div>` : ''}${['Stove', 'Easel', 'Piano'].map(a => { const js = V.JOBS.filter(j => j.at === a); return `<h3 style="margin:16px 0 6px">${a}</h3>${own(a) ? js.map(j => `<div class="trade"><span>${j.n}</span>${amt(j.use)}<span>for</span>${amt(j.get)}<span class="note" style="margin:0">${mins(j.min)}</span><button class="b lime" data-job="${j.id}" ${c || !V.canPay(S, j.use) ? 'disabled' : ''}>Start</button></div>`).join('') : `<div class="trade"><span>Buy the ${a.toLowerCase()}</span>${amt({ t: js[0].need })}<button class="b lime" data-job="${js[0].id}" ${S.tk < js[0].need ? 'disabled' : ''}>Buy</button></div>`}`; }).join('')}`, live() { const q = S.jobs.cur, e = $('#jl'); if (q && e) { e.textContent = mins(q.left) + ' left'; $('#panel .q .bar i').style.width = (1 - q.left / V.JOBS.find(j => j.id === q.id).min) * 100 + '%'; } } }; },
  build(k) {
    const t = S.tiles[k], b = t && V.BUILDS[t.id]; if (!b) return { t: 'Gone', b: '' }; let h = `<p class="note">${b.info}.</p>`; const cool = S.t < (t.cool || 0);
    if (b.trade) h += b.trade.map(([a, g], n) => `<div class="trade">${amt(a)}<span>for</span>${amt(g)}<button class="b lime" data-use="trade" data-n="${n}" ${cool || !V.canPay(S, a) ? 'disabled' : ''}>Trade</button></div>`).join('') + '<p class="note">After a trade the stand restocks for 1 minute.</p>';
    if (b.make) h += `<div class="trade">${amt(b.make[0])}<span>for 1 ${b.make[1]}</span><button class="b lime" data-use="make" ${t.busy || !V.canPay(S, b.make[0]) ? 'disabled' : ''}>${t.busy ? 'Working' : 'Start'}</button></div>`; if (t.id === 'drone') h += `<div class="kv">${t.until > 0 ? 'Flying for ' + mins(t.until) + ' more' : 'Parked'}<b>${S.tk} tickets</b></div>${[1, 2, 4].map(n => `<div class="trade"><span>${n} hour${n > 1 ? 's' : ''}</span>${amt({ t: n * 2 })}<button class="b lime" data-use="hire" data-n="${n}" ${S.tk < n * 2 || t.until > 180 ? 'disabled' : ''}>Hire</button></div>`).join('')}<p class="note">It harvests, waters and feeds, but does not replant. The clock only runs while someone is playing.</p>`; if (t.id === 'feeder') h += `<button class="b lime" data-use="feeder" ${t.g < 15 ? 'disabled' : ''}>${t.g < 15 ? 'Ready in ' + mins(15 - t.g) : 'Fill it for nearby animals'}</button>`;
    if (t.id === 'house') h += `<p>Stage ${t.stage} of 4</p>${bar(t.stage / 4)}<div class="trade"><span>Next stage</span>${amt({ c: b.c })}<button class="b lime" data-use="stage" ${t.wait > 0 || S.c < b.c ? 'disabled' : ''}>${t.wait > 0 ? 'Drying, ' + mins(t.wait) : 'Build'}</button></div>`; if (b.buff) h += `<div class="trade"><span>Level ${S.buffs[b.buff] || 0}, +${(S.buffs[b.buff] || 0) * 2}%</span>${amt({ d: 40 + 10 * (S.buffs[b.buff] || 0) })}<button class="b lime" data-use="buff">Upgrade</button></div>`; if (t.id === 'agency') h += `<div class="trade"><span>One more quest</span>${amt({ m: 1 })}<button class="b lime" data-use="ad">Buy</button></div>`; if (t.id === 'charger' || t.id === 'hub') h += `<div class="kv">Tractor battery<b>${Math.round(V.charge(S, me.id))}%</b></div><p class="note">Drive the tractor onto the pad to charge.</p>`; if (t.id === 'beacon') h += '<button class="b lime" data-p="map">Open the map</button>';
    let k0 = ''; return { t: b.n, b: h, live() { const q = [t.busy, S.t < (t.cool || 0), Math.ceil(t.wait || 0), Math.ceil(t.until || 0), Math.floor(t.g > 15 ? 15 : t.g || 0)].join(); if (k0 && q !== k0 && !$('#panel').matches(':active')) { open('build', k); } k0 = q; } };
  },
};
function drawMap() {
  const c = $('#panel canvas'); if (!c) return; const x = c.getContext('2d'), q = 15; for (let k = 0; k < W * W; k++) { const a = X(k) * q, b = Z(k) * q; let t = S.tiles[k]; if (t && t.k === 'part') t = S.tiles[t.of]; x.fillStyle = !S.open[V.plotOf(k)] ? '#86a878' : !t ? '#b9e08a' : t.k === 'soil' ? '#9a6238' : t.k === 'path' ? '#e4e6de' : t.k === 'pond' ? '#38b6ee' : t.k === 'build' ? (t.id === 'charger' || t.id === 'hub' ? '#ff6fb5' : t.id === 'house' ? '#ffd23a' : t.id === 'beacon' ? '#0a6fd0' : t.id === 'sprinkler' ? '#8ad8f0' : '#d8402f') : t.k === 'decor' || t.k === 'fence' ? '#8a978f' : t.k === 'animal' ? '#e9c48a' : t.k === 'flower' ? '#d58ae0' : '#3f8f35'; x.fillRect(a, b, q, q); if (t && t.k !== 'build' && V.ready(S, t)) { x.fillStyle = '#fff'; x.beginPath(); x.arc(a + q / 2, b + q / 2, 3, 0, 7); x.fill(); } }
  x.font = '800 24px Archivo'; x.textAlign = 'center'; V.PLOT_PRICE.forEach((p, k) => { if (!S.open[k]) { x.fillStyle = '#10201a'; x.fillText(p + ' diamonds', (k % 3 + .5) * 210, ((k / 3 | 0) + .5) * 210 + 8); } }); for (const p of world.players) { x.beginPath(); x.arc((p.x + 21) * q, (p.z + 21) * q, 11, 0, 7); x.fillStyle = p.look.color; x.fill(); x.lineWidth = 4; x.strokeStyle = '#fff'; x.stroke(); }
}
const chatLines = () => { const e = $('#lines'); if (!e) return; e.innerHTML = chat.slice(-60).map(l => l.sys ? `<p class="note">${esc(l.text)}</p>` : `<p><b>${esc(l.name)}</b> ${esc(l.text)}</p>`).join('') || '<p class="note">No messages yet.</p>'; const b = $('#panel .body'); b.scrollTop = b.scrollHeight; };
$('#panel').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('x' in d) closePanel(); else if (d.p) open(d.p); else if (d.tab) { tab = d.tab; panel = null; open('shop'); } else if (d.pick) { const [k, id] = d.pick.split(':'), it = V.item(k, id); if (it.l > S.lvl) return toast(`${it.n} unlocks at farm level ${it.l}.`); pickHand({ kind: k, id }); if (isPhone()) closePanel(); else $$('#panel .it').forEach(q => q.setAttribute('aria-pressed', q === b)); toast(`${it.n} ready. ${k === 'crop' ? 'Plow, then plant.' : 'Face an empty tile to place it.'}`); }
  else if (d.claim) net.send('op', { op: 'claim', a: [+d.claim] }); else if (d.drop) net.send('op', { op: 'drop', a: [+d.drop] }); else if (d.job) net.send('op', { op: 'job', a: [d.job] }); else if (d.use) net.send('op', { op: 'use', a: [panel.arg, d.use, +d.n || 0] });
  else if (d.emote) { emote(d.emote); closePanel(); } else if (d.kick) net.send('kick', { playerId: d.kick }); else if ('av' in d) net.av.open(); else if (d.launch) { closePanel(); net.bridge.openLauncher(d.launch); } else if ('room' in d) openRoom(); else if ('quit' in d) { closePanel(); net.leave(); }
});
$('#panel').addEventListener('change', e => { const d = e.target.dataset; if ('ins' in d) { inSeason = e.target.checked; open('shop'); } else if (d.perm) net.send('perm', { playerId: d.perm, perm: +e.target.value }); else if ('snd' in d) { setPref('sound', sound = e.target.checked); gameSound.refresh(); } else if (d.cfg) { const v = e.target.value; if (d.cfg === 'gfx') { setPref('gfx', +v); world.quality(+v); } else { setPref(d.cfg, v); cams(); } } e.target.blur(); });
if (import.meta.env.DEV || import.meta.env.VITE_TEST_HOOK === '1') self.va = { V, get S() { return S; }, get world() { return world; }, get me() { return me; }, get net() { return net; }, get pending() { return pending; }, people, open, closePanel, startFarm, pickHand, mount, keys, tick };
