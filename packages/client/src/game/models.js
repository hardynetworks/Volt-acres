/* Volt Acres 3D models. Everything is built from code: no model files to load. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const PI = Math.PI, TAU = PI * 2;
export const C = { lime: '#b6f22a', orange: '#ff5a1c', ink: '#16231d', white: '#f7f8f3', stone: '#d9dcd4', steel: '#9fb0b5', dark: '#2b3a36', wood: '#c98d52', wood2: '#a36a38', solar: '#16345c', glass: '#a8dcea', leaf: '#4fae3a', leaf2: '#2f8a35', soil: '#7a4a2b', red: '#d93a2f' };

/* ---------- materials ---------- */
export const time = { value: 0 }, wind = { value: 1 };
const std = o => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .82 }, o));
export const tint = { value: new THREE.Color('#ff8a2a') }, tint2 = { value: new THREE.Color('#d8431f') }, tintK = { value: 0 }, nearCut = { value: 0 };
/* sway: leaves move in the wind. leaf: seasons repaint the leaves. Anything between the camera and the farmer thins out. */
function patch(mat, amt, leaf) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uT: time, uW: wind, uA: tint, uB: tint2, uK: tintK, uN: nearCut });
    s.vertexShader = 'uniform float uT;uniform float uW;varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
 vec2 ip=vec2(instanceMatrix[3].x,instanceMatrix[3].z);
#else
 vec2 ip=vec2(modelMatrix[3].x,modelMatrix[3].z);
#endif
 vH=fract(sin(dot(ip,vec2(12.98,78.23)))*4375.85);
 ${amt ? `float h=max(0.,position.y); float a=uT*1.7+ip.x*.55+ip.y*.35;
 transformed.x+=(sin(a)+.5*sin(a*2.3+position.z*3.))*h*${amt}*uW; transformed.z+=cos(a*.8)*h*${amt}*.6*uW;` : ''}`);
    s.fragmentShader = 'uniform vec3 uA,uB;uniform float uK,uN;varying float vH;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
 float nd=length(vViewPosition); if(nd<uN && fract(dot(floor(gl_FragCoord.xy),vec2(.5,.25)))<.99*clamp((uN-nd)*.9,0.,1.)) discard;
 ${leaf ? 'float lu=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=mix(diffuseColor.rgb,mix(uA,uB,vH)*lu*2.6,uK);' : ''}`);
  };
  mat.customProgramCacheKey = () => 'va' + amt + !!leaf; return mat;
}
export const M = {
  m: patch(std({}), 0), g: patch(std({ roughness: .32, metalness: .15 }), 0),
  e: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  w: std({ roughness: .06, metalness: .1, transparent: true, opacity: .52 }),
  plant: patch(std({ side: THREE.DoubleSide, roughness: .7 }), .05),
  canopy: patch(std({ roughness: .85 }), .018), canopy2: patch(std({ roughness: .85, side: THREE.DoubleSide }), .02), leaf: patch(std({ roughness: .85 }), .018, true),
};

/* ---------- geometry builder ---------- */
const cache = {};
const geo = {
  box: (w, h, d, r = .04) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)),
  cube: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n),
  cone: (r, h, n = 12) => new THREE.ConeGeometry(r, h, n),
  sph: (r, n = 12) => new THREE.SphereGeometry(r, n, Math.max(5, n * .7 | 0)),
  tor: (R, r, n = 20, a = TAU) => new THREE.TorusGeometry(R, r, 8, n, a),
  cap: (r, l, n = 10) => new THREE.CapsuleGeometry(r, l, 4, n),
  blob(r, seed = 1, k = .16) { const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, q = 1 + k * (Math.sin(x * 4 + seed) * Math.cos(z * 4 - seed * 2) + .6 * Math.sin(y * 6 + seed * 3 + x * 3)); p.setXYZ(i, x * r * q, y * r * q, z * r * q); n.setXYZ(i, x, y, z); } return g; },
  // a leaf that grows from the origin along +y, bending toward +z
  leaf(len, wid, bend = .6, seg = 4, curl = .15) {
    const pos = [], idx = []; let y = 0, z = 0, a = 0;
    for (let i = 0; i <= seg; i++) { const t = i / seg, w = wid * Math.sin(PI * Math.min(.97, .12 + t * .86)) * .5; pos.push(-w, y, z + curl * w, 0, y, z, w, y, z + curl * w); a += bend / seg; y += Math.cos(a) * len / seg; z += Math.sin(a) * len / seg; }
    for (let i = 0; i < seg; i++) for (const q of [0, 1]) { const b = i * 3 + q; idx.push(b, b + 1, b + 3, b + 1, b + 4, b + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  },
};
const tmp = new THREE.Object3D(), nm = new THREE.Matrix3(), v3 = new THREE.Vector3(), col = new THREE.Color();
export class B {
  constructor() { this.ch = {}; this.st = [new THREE.Matrix4()]; }
  push(p = [0, 0, 0], r = [0, 0, 0], s = 1) { tmp.position.set(...p); tmp.rotation.set(...r); Array.isArray(s) ? tmp.scale.set(...s) : tmp.scale.setScalar(s); tmp.updateMatrix(); this.st.push(this.st[this.st.length - 1].clone().multiply(tmp.matrix)); return this; }
  pop() { this.st.pop(); return this; }
  // ch: m matte, g glossy, e glowing, w glass. shade darkens the bottom of the part so it reads as ambient shadow
  add(g, color, p = [0, 0, 0], r = [0, 0, 0], s = 1, ch = 'm', shade = 0) {
    this.push(p, r, s); const M4 = this.st.pop(); if (g.index) g = g.toNonIndexed();
    const P = g.attributes.position, N = g.attributes.normal, o = this.ch[ch] || (this.ch[ch] = { p: [], n: [], c: [] }); nm.getNormalMatrix(M4); col.set(color);
    let lo = 1e9, hi = -1e9; if (shade) for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < lo) lo = y; if (y > hi) hi = y; }
    for (let i = 0; i < P.count; i++) {
      const k = shade ? 1 - shade * (1 - (P.getY(i) - lo) / (hi - lo || 1)) : 1;
      v3.fromBufferAttribute(P, i).applyMatrix4(M4); o.p.push(v3.x, v3.y, v3.z); v3.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); o.n.push(v3.x, v3.y, v3.z); o.c.push(col.r * k, col.g * k, col.b * k);
    }
    return this;
  }
  geom(ch) { const o = this.ch[ch]; if (!o) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); return g; }
  group(mats) { const G = new THREE.Group(); for (const k in this.ch) { const m = new THREE.Mesh(this.geom(k), (mats && mats[k]) || M[k]); m.castShadow = k !== 'w' && k !== 'e'; m.receiveShadow = k !== 'e'; G.add(m); } return G; }
}
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const ring = (n, f, off = 0) => { for (let i = 0; i < n; i++) f(i / n * TAU + off, i); };

/* ---------- crops: three looks each (sprout, half grown, ripe) ---------- */
const leafy = (b, x, z, s, c1, c2, n = 3, seed = 1) => { for (let q = n; q > 0; q--) ring(5 + q, (a) => b.add(geo.leaf(.2 * s * (.55 + q * .17), .2 * s * (.7 + q * .14), .35 + q * .32, 4, .5), q === n ? c1 : q === 1 ? c2 : c1, [x, .02, z], [0, a + q * .7 + seed, 0], 1, 'm', .4)); };
const tuft = (b, x, z, h, c, n = 6, w = .07, bend = .7) => ring(n, (a, i) => b.add(geo.leaf(h * (.8 + (i % 3) * .14), w, bend, 3), c, [x, .03, z], [0, a + x * 3, 0], 1, 'm', .45));
const bush = (b, h, r, c, seed, n = 26) => { const R = rng(seed * 991 + 7); b.add(geo.cyl(.018, .028, h * .8, 6), '#5d7f35', [0, h * .4, 0]); for (let i = 0; i < n; i++) { const a = R() * TAU, y = .12 + R() * h * .8, q = r * (.35 + .65 * Math.sin(PI * Math.min(1, y / h * .9 + .1))); b.add(geo.leaf(.17, .13, .9, 3), i % 3 ? c : C.leaf2, [Math.sin(a) * q * .45, y, Math.cos(a) * q * .45], [.5, a, 0], .8 + R() * .6, 'm', .3); } };
const hang = (b, n, r, y0, y1, f, seed = 3) => { const R = rng(seed * 77 + 5); for (let i = 0; i < n; i++) { const a = i / n * TAU + R(); f(Math.sin(a) * r, y0 + R() * (y1 - y0), Math.cos(a) * r, a, R()); } };
const four = f => [[-.23, -.23], [.23, -.23], [-.23, .23], [.23, .23]].forEach(([x, z], i) => f(x, z, i));
const vine = (b, c, seed) => { const R = rng(seed + 11); for (let i = 0; i < 11; i++) { const a = R() * TAU, q = .14 + R() * .3; b.add(geo.leaf(.22, .24, 1.1, 3, .4), i % 2 ? c : C.leaf2, [Math.sin(a) * q, .05, Math.cos(a) * q], [.4, a, 0], 1, 'm', .3); } };
const stake = (b, h) => b.add(geo.cyl(.015, .015, h, 6), '#e8e4d4', [0, h / 2, 0]);
const RIPE = {
  lettuce: b => four((x, z, i) => leafy(b, x, z, 1, '#6fce3c', '#d4f58a', 3, i)),
  cabbage: b => four((x, z, i) => { leafy(b, x, z, 1.05, '#58b78a', '#a7e3b4', 2, i); b.add(geo.sph(.12, 10), '#b5e8b0', [x, .13, z], [0, 0, 0], [1, .9, 1], 'm', .3); }),
  cauliflower: b => four((x, z, i) => { leafy(b, x, z, 1.05, '#6fae4c', '#7fc257', 2, i); for (let q = 0; q < 7; q++) b.add(geo.sph(.055, 7), '#fffbe9', [x + Math.sin(q * .9) * (q ? .065 : 0), .15 + (q ? 0 : .04), z + Math.cos(q * .9) * (q ? .065 : 0)], [0, 0, 0], 1, 'm', .2); }),
  carrot: b => four((x, z) => { b.add(geo.cyl(.062, .045, .12), '#ff7a1a', [x, .06, z], [0, 0, 0], 1, 'm', .2); b.add(geo.sph(.062, 9), '#ff8a2a', [x, .115, z], [0, 0, 0], [1, .5, 1]); tuft(b, x, z, .34, '#4db13c', 7, .06, .6); }),
  turnip: b => four((x, z) => { b.add(geo.sph(.105, 11), '#fbf1f6', [x, .08, z]); b.add(geo.sph(.107, 11), '#c04a9b', [x, .097, z], [0, 0, 0], [1, .85, 1]); tuft(b, x, z, .32, '#58b53e', 6, .1, .7); }),
  onion: b => four((x, z) => { b.add(geo.sph(.1, 11), '#e2a13c', [x, .08, z], [0, 0, 0], [1, .92, 1], 'g'); b.add(geo.cone(.045, .1, 8), '#e9b65e', [x, .18, z]); tuft(b, x, z, .4, '#5fa748', 5, .035, .4); }),
  potato: b => { four((x, z, i) => { tuft(b, x, z, .26, '#4f9a3b', 7, .14, 1); b.add(geo.sph(.07, 8), '#d6a868', [x * 1.25, .04, z * .8], [0, i, 0], [1.3, .8, 1]); }); b.add(geo.sph(.05, 7), '#ffffff', [.05, .27, 0], [0, 0, 0], .5); },
  peanut: b => four((x, z, i) => { tuft(b, x, z, .24, '#74b83c', 8, .1, 1); b.add(geo.cap(.035, .06, 7), '#dcb273', [x * .6, .04, z * 1.2], [PI / 2, i, 0]); b.add(geo.cap(.035, .06, 7), '#cfa261', [x * 1.3, .04, z * .7], [PI / 2, i + 1, 0]); }),
  pumpkin: b => { vine(b, '#5aa83a', 1); ring(9, a => b.add(geo.sph(.15, 10), '#ff8420', [Math.sin(a) * .12, .19, Math.cos(a) * .12], [0, a, 0], [.85, 1.22, 1], 'g', .3)); b.add(geo.cyl(.025, .04, .12, 7), '#58762f', [0, .41, 0], [.2, 0, .15]); },
  watermelon: b => { vine(b, '#4f9e46', 5); b.add(geo.sph(.24, 18), '#2e8f3e', [0, .22, 0], [0, .5, 0], [1.3, .95, .95], 'g', .25); ring(8, a => b.add(geo.tor(.236, .013, 16, PI), '#bfe98c', [0, .22, 0], [a, .5, 0], [1.3, .95, .95].map((q, i) => [1.3, .96, .96][i]), 'g')); },
  squash: b => { vine(b, '#63ac3b', 9); for (const [x, z, a] of [[-.1, .05, .4], [.14, -.08, 2.2]]) { b.add(geo.cap(.075, .2, 10), '#ffd23a', [x, .1, z], [PI / 2, 0, a], 1, 'g'); b.add(geo.cyl(.02, .03, .07, 6), '#5d7f35', [x + Math.sin(-a) * -.2, .1, z + Math.cos(a) * .2], [PI / 2, 0, a]); } },
  tomato: b => { stake(b, .85); bush(b, .78, .3, '#4c9f37', 3, 30); hang(b, 9, .2, .2, .68, (x, y, z) => { b.add(geo.sph(.07, 10), '#f0322a', [x, y, z], [0, 0, 0], [1, .9, 1], 'g'); b.add(geo.cone(.035, .03, 5), '#3f8a2f', [x, y + .06, z]); }); },
  eggplant: b => { bush(b, .6, .32, '#5c9d55', 4, 24); hang(b, 6, .21, .17, .36, (x, y, z) => { b.add(geo.cap(.055, .12, 9), '#5a2590', [x, y, z], [0, 0, .15], [1, 1, 1], 'g'); b.add(geo.cone(.05, .05, 6), '#4c8a3e', [x, y + .11, z]); }); },
  paprika: b => { bush(b, .55, .3, '#4ba33a', 6, 24); hang(b, 7, .2, .17, .42, (x, y, z) => { b.add(geo.box(.1, .13, .1, .04), '#ffc51f', [x, y, z], [0, x * 9, 0], 1, 'g'); b.add(geo.cyl(.012, .012, .05, 5), '#4c8a3e', [x, y + .08, z]); }); },
  blackberry: b => { bush(b, .6, .36, '#3f8f3f', 7, 30); hang(b, 13, .25, .16, .55, (x, y, z) => { for (const [a, c, d] of [[0, 0, 0], [.02, .02, .01], [-.02, .02, 0], [0, .035, -.015]]) b.add(geo.sph(.03, 6), '#3b1650', [x + a, y + c, z + d], [0, 0, 0], 1, 'g'); }); },
  pepper: b => { stake(b, .95); bush(b, .9, .22, '#2f8a4a', 8, 28); hang(b, 10, .15, .25, .8, (x, y, z) => { for (let q = 0; q < 4; q++) b.add(geo.sph(.022, 6), q % 2 ? '#c2342b' : '#26302a', [x, y - q * .035, z]); }); },
  cotton: b => { bush(b, .6, .32, '#6d9c4a', 9, 18); hang(b, 10, .2, .26, .62, (x, y, z) => { for (const [a, c, d] of [[0, .02, 0], [.035, 0, 0], [-.03, 0, .02], [0, 0, -.035]]) b.add(geo.sph(.045, 7), '#ffffff', [x + a, y + c, z + d]); }); },
  strawberry: b => four((x, z, i) => { ring(7, a => b.add(geo.leaf(.19, .13, 1, 3, .4), '#3fa03c', [x, .03, z], [.25, a + i, 0], 1, 'm', .4)); ring(3, a => b.add(geo.cone(.045, .085, 9), '#f4233b', [x + Math.sin(a + i) * .11, .07, z + Math.cos(a + i) * .11], [PI, 0, .25], 1, 'g')); b.add(geo.sph(.02, 6), '#fff', [x, .17, z]); }),
  corn: b => [[-.22, -.2], [.2, -.22], [0, .02], [-.21, .23], [.23, .2]].forEach(([x, z], i) => { b.add(geo.cyl(.018, .028, 1.15, 6), '#7fb04a', [x, .57, z]); for (let q = 0; q < 6; q++) b.add(geo.leaf(.42, .085, 1.7, 4), q % 2 ? '#5fae3a' : '#77c24a', [x, .2 + q * .14, z], [.25, q * 2.4 + i, 0], 1, 'm', .2); b.add(geo.cap(.045, .13, 9), '#ffd447', [x + .05, .62, z], [0, 0, -.25], 1, 'g'); b.add(geo.leaf(.22, .1, .3, 3), '#a6d468', [x + .02, .5, z], [0, 0, -.25]); ring(4, a => b.add(geo.leaf(.14, .02, .7, 2), '#e8c66a', [x, 1.13, z], [0, a, 0])); }),
  grape: b => { b.add(geo.cyl(.022, .022, .95, 7), '#e8e4d4', [-.42, .47, 0]); b.add(geo.cyl(.022, .022, .95, 7), '#e8e4d4', [.42, .47, 0]); for (const y of [.45, .85]) b.add(geo.cyl(.008, .008, .9, 5), C.steel, [0, y, 0], [0, 0, PI / 2]); b.add(geo.cyl(.03, .04, .8, 7), '#7b5231', [0, .4, 0]); const R = rng(41); for (let i = 0; i < 30; i++) b.add(geo.leaf(.19, .19, .8, 3, .3), i % 3 ? '#63ad3c' : '#3f8f35', [(R() - .5) * .85, .38 + R() * .5, (R() - .5) * .12], [.6, R() * TAU, 0], 1, 'm', .2); for (const [x, y] of [[-.28, .5], [-.05, .42], [.22, .52], [.05, .72]]) for (let q = 0; q < 9; q++) b.add(geo.sph(.036, 7), q % 2 ? '#7a2fae' : '#6a2398', [x + (q % 3 - 1) * .04, y - (q / 3 | 0) * .055, .09 + (q % 2) * .035], [0, 0, 0], 1, 'g'); },
  pea: b => pole(b, '#6cc23f', '#8fe04c'), bean: b => pole(b, '#4f9e3e', '#c23b2e'),
  aloe: b => { [[0, 0, 1], [-.28, .22, .6], [.27, -.24, .65]].forEach(([x, z, s], k) => ring(9, (a, i) => b.add(geo.cone(.045, .46, 5), i % 2 ? '#6fbf8a' : '#8fd6a0', [x + Math.sin(a) * .1 * s, .18 * s, z + Math.cos(a) * .1 * s], [Math.cos(a) * .55, 0, -Math.sin(a) * .55], s, 'm', .3))); b.add(geo.cyl(.012, .012, .5, 5), '#7ba85a', [0, .45, 0]); b.add(geo.cone(.045, .18, 7), '#ff8a3c', [0, .74, 0]); },
};
function pole(b, c, pod) { for (const x of [-.22, .22]) { b.push([x, 0, 0]); stake(b, .95); const R = rng(x > 0 ? 3 : 8); for (let i = 0; i < 16; i++) { const a = i * 1.1, y = .1 + i * .052; b.add(geo.leaf(.15, .13, .9, 3), i % 3 ? c : C.leaf2, [Math.sin(a) * .06, y, Math.cos(a) * .06], [.7, a, 0], 1, 'm', .2); } for (let i = 0; i < 6; i++) b.add(geo.cap(.018, .13, 6), pod, [(R() - .5) * .3, .3 + R() * .5, (R() - .5) * .3], [.2, 0, .2], 1, 'g'); b.pop(); } }
export function crop(id, stage) {
  const k = 'c' + id + stage; if (cache[k]) return cache[k]; const b = new B();
  if (stage === 0) four((x, z, i) => { b.add(geo.leaf(.12, .07, .9, 3), '#8fdc4e', [x, .03, z], [0, i, 0]); b.add(geo.leaf(.12, .07, .9, 3), '#8fdc4e', [x, .03, z], [0, i + PI, 0]); });
  else if (stage === 1) { if (['corn', 'grape', 'pea', 'bean', 'pepper', 'tomato'].includes(id)) { four((x, z, i) => tuft(b, x * .8, z * .8, .42, '#6bbf45', 6, .08, .8)); } else four((x, z, i) => tuft(b, x, z, .2, id === 'aloe' ? '#86cf9a' : '#6bbf45', 6, .09, .9)); }
  else RIPE[id](b);
  return cache[k] = b;
}

/* ---------- flowers ---------- */
const FL = { daisy: ['#ffffff', '#ffc928', 12, .055, .3], tulip: ['#ff4f79', '#ffd23a', 6, .1, .36], lavender: ['#8a62e8', '#a98bff', 0, 0, .46], sunflower: ['#ffc21a', '#6b3d1c', 14, .11, .85], rose: ['#e81f45', '#ff7a94', 9, .08, .42] };
export function flower(id, stage) {
  const k = 'f' + id + stage; if (cache[k]) return cache[k]; const b = new B(), [c, c2, n, L, h] = FL[id], R = rng(id.length * 13 + 5);
  const spots = id === 'sunflower' ? [[-.22, -.2], [.22, .16], [-.12, .25], [.2, -.24]] : [[-.3, -.28], [0, -.3], [.3, -.25], [-.26, 0], [.03, .03], [.29, .06], [-.28, .3], [.02, .3], [.3, .32]];
  const H = h * [.35, .7, 1][stage];
  spots.forEach(([x, z], i) => {
    const y = H * (.85 + R() * .3); b.add(geo.cyl(.012, .015, y, 5), '#4f9a3b', [x, y / 2, z]); for (let q = 0; q < 3; q++) b.add(geo.leaf(.16, .06, .8, 3), '#58ad42', [x, y * .15 * q + .02, z], [.2, i + q * 2.1, 0], 1, 'm', .3);
    if (stage < 2) return stage && b.add(geo.sph(.035, 6), c, [x, y, z], [0, 0, 0], [1, 1.4, 1]);
    if (id === 'lavender') for (let q = 0; q < 7; q++) b.add(geo.sph(.034 - q * .0025, 6), q % 2 ? c : c2, [x + Math.sin(q * 2) * .012, y - .1 + q * .035, z + Math.cos(q * 2) * .012]);
    else if (id === 'tulip') { ring(6, a => b.add(geo.leaf(.13, .1, -.25, 3, .5), i % 3 === 1 ? '#ffd23a' : i % 3 === 2 ? '#ff8ad0' : c, [x + Math.sin(a) * .035, y - .02, z + Math.cos(a) * .035], [.25, a, 0], 1, 'm', .25)); }
    else if (id === 'rose') { b.add(geo.sph(.05, 8), c2, [x, y + .015, z]); for (const q of [0, 1]) ring(5, a => b.add(geo.leaf(.09 + q * .02, .1, .5 + q * .5, 3, .6), c, [x, y - .03, z], [.2, a + q * .6, 0], 1, 'm', .3)); }
    else { b.push([x, y, z], [id === 'sunflower' ? 1.05 : .35, .3, 0]); ring(n, a => b.add(geo.leaf(L * 1.35, L * .62, .12, 2), c, [Math.sin(a) * L * .4, 0, Math.cos(a) * L * .4], [PI / 2, 0, -a + PI], 1)); b.add(geo.sph(L * .55, 9), c2, [0, .01, 0], [0, 0, 0], [1, .45, 1]); b.pop(); }
  });
  return cache[k] = b;
}

/* ---------- trees: trunk, canopy and fruit are separate so seasons can tint the leaves ---------- */
const TR = { apple: ['#4fae3a', '#f0372e'], lemon: ['#5cb342', '#ffe02e'], pear: ['#6abb3f', '#c9e04a'], almond: ['#7fb866', '#c99058'], peach: ['#62b548', '#ff9a6b'], orange: ['#3f9e3c', '#ff8b1c'], apricot: ['#6ab846', '#ffb04a'], cherry: ['#4aa53c', '#e0123c'], money: ['#36b07d', '#5fe0ff'] };
export const evergreen = id => ['coconut', 'bamboo', 'cypress', 'banana', 'money'].includes(id);
export function tree(id) {
  const k = 't' + id; if (cache[k]) return cache[k]; const t = new B(), c = new B(), f = new B();
  if (id === 'cypress') { t.add(geo.cyl(.05, .07, .4, 8), '#7b5231', [0, .2, 0]); for (let q = 0; q < 5; q++) c.add(geo.blob(.34 - q * .055, q + 2, .1), '#2f7f45', [0, .5 + q * .36, 0], [0, q, 0], [1, 1.35, 1], 'm', .35); ring(6, (a, i) => f.add(geo.sph(.05, 7), '#a5713c', [Math.sin(a) * .3, .5 + i * .14, Math.cos(a) * .3])); }
  else if (id === 'bamboo') { const R = rng(9); for (let i = 0; i < 11; i++) { const a = R() * TAU, q = R() * .33, h = 1.3 + R() * .7; t.push([Math.sin(a) * q, 0, Math.cos(a) * q], [R() * .1 - .05, 0, R() * .1 - .05]); for (let y = 0; y < 6; y++) { t.add(geo.cyl(.026, .028, h / 6 - .012, 7), '#8fc94a', [0, h / 6 * (y + .5), 0], [0, 0, 0], 1, 'g'); t.add(geo.cyl(.031, .031, .012, 7), '#5f9a33', [0, h / 6 * (y + 1), 0]); } t.pop(); for (let q2 = 0; q2 < 5; q2++) c.add(geo.leaf(.3, .055, 1, 3), '#6fc04a', [Math.sin(a) * q, h * (.55 + q2 * .1), Math.cos(a) * q], [.6, q2 * 2 + i, 0]); } ring(3, a => f.add(geo.cone(.05, .2, 7), '#c9b26a', [Math.sin(a) * .36, .1, Math.cos(a) * .36])); }
  else if (id === 'coconut' || id === 'banana') {
    const H = id === 'banana' ? 1.05 : 1.75, bend = id === 'banana' ? .02 : .05; let x = 0; for (let q = 0; q < 8; q++) { t.add(geo.cyl(.055, .07, H / 8 + .01, 9), q % 2 ? '#b08a5a' : '#9c7748', [x, H / 8 * (q + .5), 0], [0, 0, -bend]); x += bend * .7 * q / 5; }
    ring(id === 'banana' ? 7 : 11, (a, i) => c.add(geo.leaf(id === 'banana' ? .95 : 1, id === 'banana' ? .3 : .2, 1.9 + (i % 3) * .25, 7, .4), i % 2 ? '#4cae3e' : '#6cc44a', [x, H, 0], [.45, a, 0], 1, 'm', .15));
    if (id === 'banana') for (let q = 0; q < 14; q++) f.add(geo.cap(.028, .1, 6), '#ffdd35', [x + Math.sin(q * 1.3) * .08, H - .1 - (q / 5 | 0) * .09, .13 + Math.cos(q * 1.3) * .06], [.4, 0, Math.sin(q) * .4], 1, 'g'); else ring(5, a => f.add(geo.sph(.095, 9), '#8a5a30', [x + Math.sin(a) * .12, H - .1, Math.cos(a) * .12]));
  } else {
    const [lc, fc] = TR[id], s = id.length; t.add(geo.cyl(.06, .1, .75, 9), '#8a5c38', [0, .37, 0], [0, 0, 0], 1, 'm', .25); t.add(geo.cyl(.03, .05, .4, 7), '#8a5c38', [.13, .75, 0], [0, 0, -.6]); t.add(geo.cyl(.03, .05, .4, 7), '#8a5c38', [-.12, .72, .05], [0, 0, .6]);
    [[0, 1.2, 0, .46], [.3, 1, .1, .32], [-.29, 1.02, -.08, .33], [.04, 1, .3, .3], [-.05, .98, -.3, .3], [.12, 1.48, -.05, .27]].forEach(([x, y, z, r], i) => c.add(geo.blob(r, i * 3 + s, .13), i % 2 ? lc : new THREE.Color(lc).multiplyScalar(1.13), [x, y, z], [0, i, 0], 1, 'm', .5));
    const R = rng(s * 31); for (let i = 0; i < 15; i++) { const a = i * 2.4, y = -.35 + i / 15 * 1.1, q = Math.sqrt(Math.max(.1, 1 - y * y)) * .56; const p = [Math.sin(a) * q, 1.12 + y * .5, Math.cos(a) * q]; if (id === 'money') f.add(new THREE.OctahedronGeometry(.075), fc, p, [0, a, 0], [1, 1.4, 1], 'g'); else { f.add(geo.sph(id === 'cherry' || id === 'almond' ? .05 : .072, 9), fc, p, [0, 0, 0], id === 'pear' ? [1, 1.35, 1] : id === 'lemon' ? [1, 1.25, 1] : 1, 'g'); if (id === 'cherry') f.add(geo.sph(.05, 8), fc, [p[0] + .07, p[1] - .02, p[2]], [0, 0, 0], 1, 'g'); } }
  }
  return cache[k] = { t: t, c: c, f: f };
}

/* ---------- animals: body, head, two leg pairs so they can walk ---------- */
export function animal(id) {
  const k = 'a' + id; if (!cache[k]) {
    const b = new B(), h = new B(), l1 = new B(), l2 = new B(); let hp = [0, .45, .25], lp = .2;
    const eye = (x, y, z, r = .022) => { h.add(geo.sph(r, 8), '#1d1a18', [x, y, z], [0, 0, 0], 1, 'g'); h.add(geo.sph(r, 8), '#1d1a18', [-x, y, z], [0, 0, 0], 1, 'g'); h.add(geo.sph(r * .35, 5), '#fff', [x + .006, y + .01, z + r * .85], [0, 0, 0], 1, 'e'); h.add(geo.sph(r * .35, 5), '#fff', [-x + .006, y + .01, z + r * .85], [0, 0, 0], 1, 'e'); };
    if (id === 'chicken' || id === 'redhen' || id === 'duck') {
      const c = id === 'chicken' ? '#fdfaf2' : id === 'duck' ? '#fffdf6' : '#b8562c', d = id === 'redhen' ? '#8c3d1f' : '#e9e2d2';
      b.add(geo.sph(.17, 14), c, [0, .24, 0], [-.1, 0, 0], [1, .95, 1.25], 'm', .25); for (const x of [-1, 1]) b.add(geo.sph(.11, 10), d, [x * .13, .26, -.02], [0, 0, 0], [.4, .8, 1.25]); for (let q = -2; q <= 2; q++) b.add(geo.leaf(.2, .09, -.5, 3), d, [q * .03, .28, -.17], [-.7, 0, q * .25]);
      hp = [0, .36, .14]; h.add(geo.cap(.065, .1, 10), c, [0, .06, .02], [.15, 0, 0]); h.add(geo.sph(.085, 12), c, [0, .15, .04]); eye(.05, .17, .1, .015);
      if (id === 'duck') { h.add(geo.box(.09, .025, .11, .012), '#ff9d1f', [0, .13, .15], [0, 0, 0], 1, 'g'); } else { h.add(geo.cone(.028, .07, 7), '#ffb52e', [0, .145, .145], [PI / 2, 0, 0], 1, 'g'); for (const [y, z] of [[.23, .07], [.245, .03], [.235, -.01]]) h.add(geo.sph(.028, 7), '#e2302a', [0, y, z], [0, 0, 0], [.6, 1, 1]); h.add(geo.sph(.024, 7), '#e2302a', [0, .09, .12], [0, 0, 0], [.7, 1.3, .7]); }
      for (const [L, x] of [[l1, .06], [l2, -.06]]) { L.add(geo.cyl(.012, .012, .14, 6), '#ff9d1f', [x, -.06, 0]); L.add(geo.box(.07, .015, .09, .007), '#ff9d1f', [x, -.125, .02]); } lp = .14;
    } else if (id === 'cow') {
      b.add(geo.box(.42, .42, .78, .16), '#c98a4f', [0, .56, 0], [0, 0, 0], 1, 'm', .2); b.add(geo.box(.43, .2, .3, .09), '#fff6e8', [0, .42, .05]); b.add(geo.sph(.1, 9), '#ffb7a8', [0, .34, -.18], [0, 0, 0], [1, .7, 1]); b.add(geo.cyl(.015, .015, .34, 5), '#a36a38', [0, .55, -.41], [.25, 0, 0]); b.add(geo.sph(.04, 6), '#5d3a20', [0, .37, -.45]);
      hp = [0, .74, .4]; h.add(geo.box(.27, .29, .3, .1), '#c98a4f', [0, .03, .08]); h.add(geo.box(.24, .15, .16, .07), '#f8d9c4', [0, -.05, .23]); for (const x of [-1, 1]) { h.add(geo.sph(.014, 6), '#8c5b48', [x * .05, -.03, .315]); h.add(geo.sph(.07, 8), '#b3763f', [x * .19, .08, .02], [0, 0, x * -.3], [1.2, .5, .7]); h.add(geo.cone(.025, .11, 7), '#f4ecd8', [x * .09, .22, .04], [0, 0, x * -.4]); } eye(.1, .08, .22, .026); h.add(geo.box(.3, .045, .32, .02), C.lime, [0, -.14, -.02], [.3, 0, 0]);
    } else {
      const al = id === 'alpaca', w = al ? '#f2dcc0' : '#fbf8ef', fc = al ? '#f7e8d4' : '#3a3431'; const y = al ? .62 : .46;
      b.add(geo.blob(.3, al ? 4 : 2, .1), w, [0, y, 0], [0, 0, 0], [.85, .85, 1.18], 'm', .3); const R = rng(al ? 5 : 3); for (let i = 0; i < 22; i++) { const a = R() * TAU, q = R() * PI; b.add(geo.sph(.085, 7), w, [Math.sin(a) * Math.sin(q) * .23, y + Math.cos(q) * .22, Math.cos(a) * Math.sin(q) * .32], [0, 0, 0], 1, 'm', .15); }
      hp = [0, al ? .74 : .56, .3]; if (al) h.add(geo.cap(.1, .34, 10), w, [0, .15, .02], [.12, 0, 0]); const hy = al ? .4 : .04; h.add(geo.box(.17, .18, .24, .07), fc, [0, hy, .1]); h.add(geo.blob(.12, 3, .15), w, [0, hy + .11, .03], [0, 0, 0], 1); for (const x of [-1, 1]) h.add(geo.sph(.05, 7), fc, [x * .13, hy + (al ? .16 : .05), .02], [0, 0, x * (al ? -1.2 : -.3)], [1.4, .5, .7]); h.add(geo.sph(.018, 6), '#1d1a18', [0, hy - .01, .225]); eye(.065, hy + .04, .2, .02);
    }
    if (!['chicken', 'redhen', 'duck'].includes(id)) { const c = id === 'cow' ? '#b3763f' : id === 'alpaca' ? '#ead2b2' : '#3a3431', H = id === 'cow' ? .38 : id === 'alpaca' ? .42 : .28, x = id === 'cow' ? .14 : .12, z = id === 'cow' ? .27 : .2; lp = H; const leg = (L, a, c2) => { L.add(geo.cyl(.045, .04, H, 8), c, [a, -H / 2, c2]); L.add(geo.cyl(.048, .052, .05, 8), '#2a221e', [a, -H + .025, c2]); }; leg(l1, x, z); leg(l1, -x, -z); leg(l2, -x, z); leg(l2, x, -z); }
    cache[k] = { b, h, l1, l2, hp, lp };
  }
  const A = cache[k], G = new THREE.Group(); G.body = A.gb ? A.gb.clone() : (A.gb = A.b.group()).clone(); G.head = (A.gh || (A.gh = A.h.group())).clone(); G.head.position.set(...A.hp); G.l1 = (A.g1 || (A.g1 = A.l1.group())).clone(); G.l2 = (A.g2 || (A.g2 = A.l2.group())).clone(); G.l1.position.y = G.l2.position.y = A.lp; G.add(G.body, G.head, G.l1, G.l2); G.top = id === 'cow' ? 1.25 : id === 'alpaca' ? 1.45 : id === 'sheep' ? 1.05 : .75; return G;
}

/* ---------- buildings ---------- */
const panel = (b, w, d, p, r = [0, 0, 0]) => { b.push(p, r); b.add(geo.cube(w, .05, d), '#e8edf0', [0, 0, 0], [0, 0, 0], 1, 'g'); b.add(geo.cube(w - .05, .02, d - .05), C.solar, [0, .03, 0], [0, 0, 0], 1, 'g'); for (let i = 1; i < Math.round(w / .3); i++) b.add(geo.cube(.012, .022, d - .05), '#5f86b8', [-w / 2 + i * w / Math.round(w / .3), .031, 0], [0, 0, 0], 1, 'g'); for (let i = 1; i < Math.round(d / .3); i++) b.add(geo.cube(w - .05, .022, .012), '#5f86b8', [0, .031, -d / 2 + i * d / Math.round(d / .3)], [0, 0, 0], 1, 'g'); b.pop(); };
const glow = (b, w, h, d, p, c = C.lime) => b.add(geo.cube(w, h, d), c, p, [0, 0, 0], 1, 'e');
const slab = (b, w, d, c = C.stone) => b.add(geo.box(w - .08, .1, d - .08, .04), c, [0, .05, 0]);
const planter = (b, x, z, w = .5, d = .22) => { b.add(geo.box(w, .2, d, .03), C.dark, [x, .2, z]); for (let i = 0; i < 6; i++) ring(3, a => b.add(geo.leaf(.2, .07, .8, 3), i % 2 ? C.leaf : '#7ccc4a', [x - w * .4 + i * w * .16, .3, z], [0, a + i, 0])); };
const crate = (b, x, y, z, c, r = .07) => { b.add(geo.box(.4, .14, .32, .02), C.wood, [x, y, z], [.22, 0, 0]); for (let i = 0; i < 6; i++) b.add(geo.sph(r, 8), c, [x - .12 + (i % 3) * .12, y + .09 + (i < 3 ? .03 : 0), z - .06 + (i / 3 | 0) * .12], [0, 0, 0], 1, 'g'); };
function stand(b, accent, goods) {
  slab(b, 2, 2); b.add(geo.box(1.6, .5, .45, .04), C.wood, [0, .35, .45]); for (let i = 0; i < 7; i++) b.add(geo.cube(.02, .44, .01), C.wood2, [-.66 + i * .22, .35, .68]); b.add(geo.box(1.7, .06, .55, .02), C.white, [0, .63, .45], [0, 0, 0], 1, 'g');
  for (const x of [-.8, .8]) for (const z of [-.7, .72]) b.add(geo.box(.07, 1.6, .07, .01), C.dark, [x, .85, z], [0, 0, 0], 1, 'g');
  b.add(geo.box(1.9, .09, 1.85, .03), C.white, [0, 1.7, 0], [.09, 0, 0], 1, 'g'); panel(b, 1.2, .8, [0, 1.79, -.35], [.09, 0, 0]);
  for (let i = 0; i < 8; i++) b.add(geo.cube(.23, .26, .03), i % 2 ? accent : C.white, [-.805 + i * .23, 1.5, .93]); glow(b, 1.7, .03, .03, [0, 1.36, .95]);
  goods.forEach((c, i) => crate(b, -.5 + i * .5, .73, .45, c)); b.add(geo.box(1.6, .9, .1, .02), '#e9efe6', [0, .6, -.72]); goods.forEach((c, i) => crate(b, -.5 + i * .5, .95, -.55, c, .06));
}
function kiosk(b, accent, motif) {
  slab(b, 2, 2); b.add(geo.box(1.55, 1.15, 1.25, .14), C.white, [0, .68, -.08], [0, 0, 0], 1, 'g', .12); b.add(geo.box(1.6, .2, 1.3, .08), accent, [0, 1.25, -.08], [0, 0, 0], 1, 'g'); b.add(geo.box(1.1, .55, .1, .04), C.ink, [0, .8, .52], [0, 0, 0], 1, 'g'); b.add(geo.box(1, .46, .06, .03), '#ffe6a6', [0, .8, .56], [0, 0, 0], 1, 'e'); b.add(geo.box(1.25, .07, .32, .02), C.wood, [0, .48, .66]); glow(b, 1.3, .03, .03, [0, 1.12, .58]);
  b.add(geo.cyl(.03, .03, .25, 8), C.dark, [0, 1.45, -.08]); b.push([0, 1.75, -.08]); motif(b); b.pop(); planter(b, -.62, .8, .4, .2); planter(b, .62, .8, .4, .2);
}
const jar = (c, lid) => b => { b.add(geo.cyl(.2, .2, .32, 16), c, [0, 0, 0], [0, 0, 0], 1, 'g'); b.add(geo.cyl(.21, .21, .08, 16), lid, [0, .2, 0], [0, 0, 0], 1, 'g'); b.add(geo.box(.22, .14, .02, .01), '#fff', [0, 0, .2]); };
const wedge = b => { const g = new THREE.CylinderGeometry(.36, .36, .24, 10, 1, false, 0, 1.1); b.add(g, '#ffcf3d', [-.1, 0, -.18], [0, .1, 0], 1, 'g'); b.add(geo.cube(.36, .24, .01), '#ffe37a', [-.1, 0, 0], [0, PI / 2 + .1, 0]); b.add(geo.cube(.36, .24, .01), '#ffe37a', [.05, 0, -.1], [0, -.45, 0]); };
function lab(b, c) { slab(b, 2, 2); b.add(geo.cyl(.86, .9, .28, 24), C.white, [0, .22, 0], [0, 0, 0], 1, 'g'); b.add(new THREE.SphereGeometry(.8, 20, 10, 0, TAU, 0, PI / 2), C.glass, [0, .36, 0], [0, 0, 0], 1, 'w'); for (let i = 0; i < 4; i++) b.add(geo.tor(.8, .018, 24, PI), C.white, [0, .36, 0], [0, i * PI / 4, 0], 1, 'g'); b.add(geo.cyl(.07, .1, .5, 10), C.dark, [0, .55, 0]); b.add(new THREE.IcosahedronGeometry(.2, 0), c, [0, .88, 0], [0, 0, 0], 1, 'e'); b.add(geo.tor(.87, .02, 30), c, [0, .37, 0], [PI / 2, 0, 0], 1, 'e'); }
const BLD = {
  well(b) { b.add(geo.cyl(.36, .4, .3, 18), C.stone, [0, .15, 0], [0, 0, 0], 1, 'm', .2); b.add(geo.cyl(.29, .29, .02, 18), '#3cc3e8', [0, .29, 0], [0, 0, 0], 1, 'g'); b.add(geo.tor(.33, .035, 20), C.white, [0, .31, 0], [PI / 2, 0, 0], 1, 'g'); b.add(geo.box(.07, .9, .07, .02), C.dark, [-.32, .5, -.2]); b.add(geo.box(.36, .05, .06, .02), C.dark, [-.18, .72, -.14], [0, -.4, 0]); panel(b, .5, .4, [-.25, 1, -.15], [.4, 0, 0]); glow(b, .03, .3, .03, [-.28, .5, -.165]); },
  vegstand: b => stand(b, '#4fb63a', ['#ff7a1a', '#6fce3c', '#5a2590']), fruitstand: b => stand(b, C.orange, ['#f0322a', '#ffd23a', '#7a2fae']), flowerstand: b => stand(b, '#ff5fa2', ['#ff4f79', '#ffffff', '#8a62e8']),
  charger(b) { slab(b, 2, 2, C.dark); b.add(geo.cube(1.5, .02, 1.5), '#33463f', [0, .1, 0]); for (const [w, d, x, z] of [[1.6, .05, 0, .8], [1.6, .05, 0, -.8], [.05, 1.6, .8, 0], [.05, 1.6, -.8, 0]]) glow(b, w, .02, d, [x, .115, z]); b.add(geo.box(.32, 1.2, .24, .08), C.white, [-.72, .7, -.72], [0, .78, 0], 1, 'g'); b.add(geo.box(.2, .3, .02, .01), C.lime, [-.63, .95, -.63], [0, .78, 0], 1, 'e'); b.add(geo.tor(.17, .022, 14, PI), C.ink, [-.5, .62, -.62], [0, .5, PI]); const s = new THREE.Shape([[.05, .35], [-.16, -.03], [-.02, -.03], [-.06, -.35], [.16, .06], [.02, .06]].map(q => new THREE.Vector2(...q))); b.add(new THREE.ShapeGeometry(s), C.lime, [0, .125, 0], [-PI / 2, 0, 0], 1.3, 'e'); },
  hub(b) { slab(b, 3, 3, C.dark); for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) b.add(geo.cyl(.05, .07, 1.9, 10), C.white, [x, 1, z], [0, 0, 0], 1, 'g'); b.add(geo.box(2.8, .12, 2.8, .05), C.white, [0, 2, 0], [0, 0, 0], 1, 'g'); panel(b, 2.4, 2.4, [0, 2.09, 0]); for (const x of [-.7, .7]) { b.add(geo.box(.34, 1.1, .3, .08), C.white, [x, .65, -1], [0, 0, 0], 1, 'g'); b.add(geo.box(.22, .34, .02, .01), C.lime, [x, .9, -.84], [0, 0, 0], 1, 'e'); } for (const [w, d, x, z] of [[2.5, .05, 0, 1.25], [.05, 2.5, 1.25, 0], [.05, 2.5, -1.25, 0]]) glow(b, w, .02, d, [x, .115, z]); glow(b, 2.6, .04, .04, [0, 1.92, 1.38]); },
  coldstore(b) { slab(b, 2, 3); b.add(geo.box(1.7, 1.35, 2.6, .08), C.white, [0, .78, 0], [0, 0, 0], 1, 'g', .1); for (let i = 0; i < 9; i++) b.add(geo.cube(.02, 1.1, .03), '#cfd8d8', [.86, .78, -1.1 + i * .27]); b.add(geo.box(1.1, 1, .06, .03), '#c9dfe6', [0, .65, 1.3], [0, 0, 0], 1, 'g'); b.add(geo.box(.05, .4, .07, .02), C.dark, [.38, .65, 1.35]); glow(b, 1.5, .05, .03, [0, 1.3, 1.31], '#7be6ff'); panel(b, 1.4, 1.5, [0, 1.52, -.4], [0, 0, 0]); for (const x of [-.4, .4]) { b.add(geo.cyl(.25, .25, .12, 16), C.dark, [x, 1.5, .8]); b.add(geo.tor(.24, .025, 16), C.white, [x, 1.56, .8], [PI / 2, 0, 0]); } const a = b; for (let q = 0; q < 3; q++) a.add(geo.cube(.4, .05, .02), '#58c7ee', [0, .7, 1.34], [0, 0, q * PI / 3], 1, 'e'); },
  market(b) { slab(b, 3, 2); for (const x of [-1.35, 1.35]) for (const z of [-.8, .8]) b.add(geo.box(.09, 1.5, .09, .02), C.dark, [x, .8, z]); b.add(geo.box(2.8, 1.3, .1, .03), C.wood, [0, .75, -.82]); for (let i = 0; i < 3; i++) { b.push([-.95 + i * .95, 1.62, 0]); b.add(geo.box(.95, .08, 1.9, .03), C.white, [0, .16, 0], [0, 0, .33], 1, 'g'); b.add(geo.cube(.05, .32, 1.8), C.glass, [.42, .15, 0], [0, 0, 0], 1, 'g'); panel(b, .7, 1.4, [-.03, .22, 0], [0, 0, .33]); b.pop(); } b.add(geo.box(2.5, .5, .45, .05), C.orange, [0, .35, .5], [0, 0, 0], 1, 'g'); b.add(geo.box(2.6, .05, .55, .02), C.white, [0, .62, .5]); ['#fdfaf2', '#a8dcea', '#ffb52e', '#d6a868'].forEach((c, i) => crate(b, -.9 + i * .6, .73, .5, c, .06)); glow(b, 2.7, .04, .04, [0, 1.5, .88]); },
  sprinkler(b) { b.add(geo.cyl(.2, .26, .08, 16), C.dark, [0, .05, 0]); b.add(geo.cyl(.035, .045, .75, 10), C.white, [0, .42, 0], [0, 0, 0], 1, 'g'); b.add(geo.tor(.06, .02, 14), C.lime, [0, .6, 0], [PI / 2, 0, 0], 1, 'e'); },
  pawn: b => kiosk(b, '#f2b51f', b => { for (const [x, y, r] of [[-.15, -.08, .1], [.16, -.08, -.1], [0, .06, 0]]) b.add(geo.box(.28, .12, .15, .03), '#ffc928', [x, y, 0], [0, r, 0], 1, 'g'); }),
  gift: b => kiosk(b, '#e8478b', b => { b.add(geo.box(.36, .3, .36, .03), '#ff6fae', [0, 0, 0], [0, 0, 0], 1, 'g'); b.add(geo.box(.08, .31, .37, .01), '#fff', [0, 0, 0]); b.add(geo.box(.37, .31, .08, .01), '#fff', [0, 0, 0]); for (const x of [-1, 1]) b.add(geo.tor(.08, .025, 12), '#fff', [x * .08, .2, 0], [0, 0, 0]); }),
  honeystand: b => kiosk(b, '#ffb01f', b => { for (const [x, y] of [[0, 0], [.2, .115], [-.2, .115], [0, .23], [.2, -.115], [-.2, -.115]]) b.add(geo.cyl(.115, .115, .1, 6), (x + y) > .1 ? '#ffc53a' : '#ff9d1f', [x, y, 0], [PI / 2, 0, 0], 1, 'g'); }),
  press: b => kiosk(b, '#8a3fc0', b => { b.add(geo.cyl(.2, .2, .3, 16), C.steel, [0, -.05, 0], [0, 0, 0], 1, 'g'); b.add(geo.cyl(.23, .23, .05, 16), C.wood, [0, .13, 0]); b.add(geo.cyl(.025, .025, .2, 8), C.dark, [0, .22, 0]); b.add(geo.box(.4, .04, .04, .01), C.dark, [0, .33, 0]); }),
  jamstall: b => kiosk(b, '#d3274b', jar('#d3274b', '#fff3e0')), dairy: b => kiosk(b, '#4aa8e0', b => { b.add(geo.cyl(.13, .16, .32, 14), '#fff', [0, -.03, 0], [0, 0, 0], 1, 'g'); b.add(geo.cyl(.07, .12, .1, 14), '#fff', [0, .18, 0], [0, 0, 0], 1, 'g'); b.add(geo.cyl(.08, .08, .05, 14), '#4aa8e0', [0, .25, 0], [0, 0, 0], 1, 'g'); }), cheesestand: b => kiosk(b, '#ffcf3d', wedge),
  agency(b) { slab(b, 3, 2); b.add(geo.box(2.5, 1.2, 1.3, .1), C.dark, [0, .7, -.15], [0, 0, 0], 1, 'g'); b.add(geo.box(2.2, .8, .06, .03), C.glass, [0, .65, .5], [0, 0, 0], 1, 'g'); b.add(geo.box(2.4, .95, .12, .04), C.ink, [0, 1.95, -.15], [0, 0, 0], 1, 'g'); b.add(geo.cube(2.26, .8, .02), C.orange, [0, 1.95, -.08], [0, 0, 0], 1, 'e'); for (let i = 0; i < 3; i++) b.add(geo.cube(.9 - i * .2, .1, .02), '#fff', [-.35 + i * -.1, 2.15 - i * .2, -.065], [0, 0, 0], 1, 'e'); b.add(geo.sph(.2, 14), C.lime, [.7, 1.95, -.07], [0, 0, 0], [1, 1, .1], 'e'); },
  silo(b) { slab(b, 2, 2); b.add(geo.cyl(.68, .68, 2.5, 28), '#dfe7e8', [0, 1.35, 0], [0, 0, 0], 1, 'g', .15); for (let i = 0; i < 6; i++) b.add(geo.tor(.685, .018, 28), '#b9c6c9', [0, .35 + i * .42, 0], [PI / 2, 0, 0], 1, 'g'); b.add(new THREE.SphereGeometry(.7, 24, 8, 0, TAU, 0, PI / 2), C.orange, [0, 2.58, 0], [0, 0, 0], [1, .55, 1], 'g'); b.add(geo.box(.12, 1.9, .05, .02), C.ink, [0, 1.3, .68]); glow(b, .07, 1.2, .03, [0, 1, .705]); for (let i = 0; i < 9; i++) b.add(geo.cube(.24, .02, .03), C.dark, [.72, .35 + i * .26, 0], [0, PI / 2, 0]); },
  beacon(b) { b.add(geo.cyl(.38, .42, .08, 24), C.dark, [0, .04, 0]); b.add(geo.tor(.34, .025, 28), '#58c7ee', [0, .09, 0], [PI / 2, 0, 0], 1, 'e'); b.add(geo.cyl(.03, .05, 1.3, 10), C.white, [0, .7, 0], [0, 0, 0], 1, 'g'); b.add(geo.sph(.09, 12), '#58c7ee', [0, 1.42, 0], [0, 0, 0], 1, 'e'); b.add(geo.tor(.2, .02, 24), C.white, [0, 1.42, 0], [PI / 2, 0, 0], 1, 'g'); },
  hive(b) { for (let i = 0; i < 3; i++) { b.add(geo.cyl(.33, .33, .25, 6), i % 2 ? '#ffb92e' : '#fff4d8', [0, .3 + i * .26, 0], [0, 0, 0], 1, 'g'); } b.add(geo.cyl(.36, .36, .06, 6), C.dark, [0, .97, 0]); for (const a of [0, 2.1, 4.2]) b.add(geo.cyl(.025, .025, .2, 6), C.dark, [Math.sin(a) * .22, .1, Math.cos(a) * .22]); b.add(geo.cyl(.05, .05, .02, 10), C.ink, [0, .3, .29], [PI / 2, 0, 0]); },
  feeder(b) { b.add(geo.box(.8, .16, .5, .05), C.dark, [0, .13, .05]); b.add(geo.box(.7, .05, .4, .02), '#e2c06a', [0, .2, .05]); b.add(geo.cyl(.26, .14, .45, 12), C.white, [0, .72, -.1], [0, 0, 0], 1, 'g'); b.add(geo.cyl(.27, .27, .05, 12), C.orange, [0, .96, -.1], [0, 0, 0], 1, 'g'); b.add(geo.box(.06, .5, .06, .01), C.dark, [0, .35, -.2]); glow(b, .16, .03, .03, [0, .62, .1]); },
  drone(b) { b.add(geo.box(.86, .1, .86, .05), C.dark, [0, .05, 0]); b.add(geo.tor(.3, .02, 26), C.lime, [0, .11, 0], [PI / 2, 0, 0], 1, 'e'); b.add(geo.box(.1, .5, .1, .03), C.white, [-.34, .3, -.34], [0, 0, 0], 1, 'g'); },
  bigbarn(b) {
    slab(b, 4, 3); const s = new THREE.Shape([[-1.75, 0], [1.75, 0], [1.75, 1.35], [0, 2.6], [-1.75, 1.35]].map(q => new THREE.Vector2(...q))); b.add(new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: false }), C.red, [0, .1, -1.2], [0, 0, 0], 1, 'm', .2);
    for (let i = 0; i < 12; i++) b.add(geo.cube(.02, 1.33, 2.42), '#b52a22', [i < 6 ? -1.76 : 1.76, .78, 0]); for (const x of [-1, 1]) { b.push([x * .93, 2.12, 0], [0, 0, -x * .62]); b.add(geo.box(2.35, .09, 2.75, .03), C.dark, [0, 0, 0], [0, 0, 0], 1, 'g'); panel(b, 1.7, 2.2, [0, .07, 0]); b.pop(); }
    b.add(geo.box(1.5, 1.2, .06, .02), C.white, [0, .72, 1.22]); b.add(geo.box(1.36, 1.08, .06, .02), '#7a1a15', [0, .7, 1.24]); for (const a of [.67, -.67]) b.add(geo.box(1.66, .07, .05, .01), C.white, [0, .7, 1.28], [0, 0, a]); const g = new THREE.Shape([[-.7, 1.5], [.7, 1.5], [0, 2.1]].map(q => new THREE.Vector2(...q))); b.add(new THREE.ShapeGeometry(g), '#ffe6a6', [0, .1, 1.21], [0, 0, 0], 1, 'e'); glow(b, 1.6, .04, .04, [0, 1.42, 1.26]);
  },
  croplab: b => lab(b, '#b6f22a'), orchardlab: b => lab(b, '#ff8b1c'), barnlab: b => lab(b, '#ffd23a'), bloomlab: b => lab(b, '#ff5fa2'), aqualab: b => lab(b, '#3cc3e8'),
  lamp(b) { b.add(geo.cyl(.1, .13, .06, 12), C.dark, [0, .03, 0]); b.add(geo.cyl(.025, .035, 1.7, 9), C.dark, [0, .85, 0], [0, 0, 0], 1, 'g'); b.add(geo.box(.5, .05, .12, .02), C.dark, [.18, 1.7, 0]); b.add(geo.box(.3, .02, .09, .01), '#fff2c0', [.25, 1.67, 0], [0, 0, 0], 1, 'e'); panel(b, .34, .3, [0, 1.8, 0], [.3, 0, 0]); },
  bench(b) { for (let i = 0; i < 3; i++) b.add(geo.box(.86, .04, .1, .015), C.wood, [0, .3, -.1 + i * .12]); for (let i = 0; i < 2; i++) b.add(geo.box(.86, .1, .03, .012), C.wood, [0, .44 + i * .13, -.2], [-.15, 0, 0]); for (const x of [-.34, .34]) { b.add(geo.box(.05, .3, .36, .015), C.dark, [x, .15, 0]); b.add(geo.box(.05, .4, .04, .015), C.dark, [x, .42, -.2], [-.15, 0, 0]); } },
  solar(b) { slab(b, 2, 2, '#cfd6cb'); b.add(geo.cyl(.07, .1, .9, 10), C.dark, [0, .5, 0]); b.push([0, 1, 0], [.5, 0, 0]); panel(b, 1.85, 1.5, [0, 0, 0]); b.pop(); },
  turbine(b) { b.add(geo.cyl(.28, .32, .1, 16), C.stone, [0, .05, 0]); b.add(geo.cyl(.035, .07, 2.5, 10), C.white, [0, 1.3, 0], [0, 0, 0], 1, 'g'); b.add(geo.box(.14, .14, .34, .05), C.white, [0, 2.55, 0], [0, 0, 0], 1, 'g'); },
  fountain(b) { b.add(geo.cyl(1.3, 1.38, .3, 36), C.stone, [0, .15, 0], [0, 0, 0], 1, 'm', .2); b.add(geo.tor(1.27, .07, 40), C.white, [0, .32, 0], [PI / 2, 0, 0], 1, 'g'); b.add(geo.cyl(1.22, 1.22, .02, 36), '#3cc3e8', [0, .29, 0], [0, 0, 0], 1, 'g'); b.add(geo.cyl(.12, .2, .8, 14), C.white, [0, .6, 0], [0, 0, 0], 1, 'g'); b.add(geo.cyl(.55, .2, .14, 24), C.white, [0, 1, 0], [0, 0, 0], 1, 'g'); b.add(geo.cyl(.5, .5, .02, 24), '#6fdcf5', [0, 1.075, 0], [0, 0, 0], 1, 'g'); b.add(geo.tor(1.15, .02, 40), C.lime, [0, .31, 0], [PI / 2, 0, 0], 1, 'e'); },
};
function house(b, stage) {
  b.add(geo.box(3.9, .14, 2.9, .04), C.stone, [0, .07, 0]); if (stage === 1) { for (let i = 0; i < 6; i++) b.add(geo.cyl(.02, .02, .4, 5), C.steel, [-1.6 + i * .6, .3, -1]); b.add(geo.box(.8, .3, .6, .02), C.wood, [1, .3, .4]); return; }
  if (stage === 2) { for (const x of [-1.7, -.6, .5, 1.6]) for (const z of [-1.1, .7]) { b.add(geo.box(.09, 2, .09, .01), C.wood, [x, 1.1, z]); } for (const z of [-1.1, .7]) for (const y of [1.1, 2.05]) b.add(geo.box(3.4, .09, .09, .01), C.wood, [-.05, y, z]); return; }
  const done = stage >= 4, wall = done ? C.white : '#e6d9bf';
  b.add(geo.box(3.5, 1.15, 2.1, .05), wall, [0, .7, -.25], [0, 0, 0], 1, 'm', .1); b.add(geo.box(2.1, .95, 2.2, .05), done ? C.wood : '#e6d9bf', [.65, 1.75, 0], [0, 0, 0], 1, 'm', .1); if (done) for (let i = 0; i < 12; i++) b.add(geo.cube(.015, .9, 2.22), C.wood2, [-.32 + i * .176, 1.75, 0]);
  if (!done) return;
  b.add(geo.box(3.7, .09, 2.3, .03), C.dark, [0, 1.31, -.25], [0, 0, 0], 1, 'g'); b.add(geo.box(2.3, .09, 2.4, .03), C.dark, [.65, 2.27, 0], [0, 0, 0], 1, 'g'); panel(b, 1.9, 1.6, [.65, 2.38, -.15], [.12, 0, 0]);
  b.add(geo.box(1.5, .86, .06, .02), '#ffe2a0', [-.75, .68, .82], [0, 0, 0], 1, 'e'); for (const x of [-1.5, -1, -.5, 0]) b.add(geo.box(.05, .92, .08, .01), C.dark, [x, .68, .83]); b.add(geo.box(1.5, .62, .06, .02), '#ffe2a0', [.65, 1.78, 1.1], [0, 0, 0], 1, 'e'); for (const x of [-.1, .65, 1.4]) b.add(geo.box(.04, .66, .08, .01), C.dark, [x, 1.78, 1.11]);
  b.add(geo.box(.52, .92, .07, .02), C.orange, [.9, .6, .81], [0, 0, 0], 1, 'g'); b.add(geo.box(.03, .24, .05, .01), C.white, [.72, .6, .86]); b.add(geo.box(1.4, .06, .5, .02), C.wood, [.9, .15, 1.15]); glow(b, 3.4, .035, .035, [0, 1.24, .92]); glow(b, 2, .035, .035, [.65, 1.29, 1.12]); planter(b, -1.3, 1.15, .9, .26); planter(b, 1.6, 1.1, .4, .26); b.add(geo.box(.26, .55, .26, .03), C.dark, [-1.3, 1.6, -.7]);
  b.add(geo.box(1.1, .5, .02, .01), C.glass, [-1.05, 1.58, .78], [0, 0, 0], 1, 'w');
}
export function building(id, stage) { const k = 'b' + id + (stage || ''); if (!cache[k]) { const b = new B(); id === 'house' ? house(b, stage || 4) : BLD[id](b); cache[k] = b.group(); } return cache[k].clone(); }
export const droneBody = () => { const k = 'drn'; if (!cache[k]) { const b = new B(); b.add(geo.box(.34, .13, .4, .06), C.white, [0, 0, 0], [0, 0, 0], 1, 'g'); b.add(geo.box(.2, .06, .42, .02), C.orange, [0, .05, 0], [0, 0, 0], 1, 'g'); glow(b, .2, .035, .02, [0, 0, .205]); for (const x of [-1, 1]) for (const z of [-1, 1]) { b.add(geo.box(.3, .03, .04, .01), C.dark, [x * .23, .02, z * .2], [0, -x * z * .6, 0]); b.add(geo.cyl(.03, .03, .08, 8), C.dark, [x * .34, .05, z * .28]); b.add(geo.tor(.15, .012, 18), C.dark, [x * .34, .07, z * .28], [PI / 2, 0, 0]); } b.add(geo.box(.18, .12, .18, .03), C.dark, [0, -.11, 0]); cache[k] = b.group(); } return cache[k].clone(); };
export const rotor = (len = .13, w = .025, n = 2, c = '#eef3f3') => { const b = new B(); ring(n, a => b.add(geo.box(len * 2 / (n === 2 ? 2 : 2), .008, w, .003), c, [Math.sin(a) * len / 2, 0, Math.cos(a) * len / 2], [0, a + PI / 2, 0], 1, 'g')); return b.group(); };
export const blades = (len, w) => { const b = new B(); ring(3, a => { b.push([0, 0, 0], [0, 0, a]); b.add(geo.box(w, len, w * .25, w * .1), C.white, [0, len / 2, 0], [0, .3, 0], [1, 1, 1], 'g'); b.add(geo.box(w * .98, len * .12, w * .27, w * .1), C.orange, [0, len * .93, 0], [0, .3, 0], 1, 'g'); b.pop(); }); b.add(geo.sph(w * .8, 10), C.white, [0, 0, 0], [0, 0, 0], 1, 'g'); return b.group(); };
export const bigTurbine = () => { const b = new B(); b.add(geo.cyl(.28, .6, 20, 12), C.white, [0, 10, 0], [0, 0, 0], 1, 'g'); b.add(geo.box(1, 1, 2.6, .3), C.white, [0, 20.2, -.3], [0, 0, 0], 1, 'g'); return b.group(); };
export const greenhouse = () => { const b = new B(); b.add(geo.cube(7, .4, 16), C.stone, [0, .2, 0]); const s = new THREE.CylinderGeometry(3.4, 3.4, 15.6, 18, 1, false, -PI / 2, PI); b.add(s, C.glass, [0, .4, 0], [PI / 2, PI, 0], 1, 'w'); for (let i = 0; i < 9; i++) b.add(geo.tor(3.42, .07, 18, PI), C.white, [0, .4, -7.8 + i * 1.95], [0, 0, 0]); for (const x of [-1.8, 0, 1.8]) b.add(geo.cube(1, .8, 14), '#5dbb45', [x, .8, 0]); b.add(geo.cube(.3, .1, 14), '#ff9ae0', [0, 3, 0], [0, 0, 0], 1, 'e'); return b.group(); };
export const slabTile = () => { const b = new B(); b.add(geo.box(.96, .08, .96, .03), '#dfe2da', [0, .03, 0]); return b.geom('m'); };
export const soilTile = () => { const g = new THREE.PlaneGeometry(.97, .97, 20, 4); g.rotateX(-PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = Math.min(1, (.485 - Math.max(Math.abs(x), Math.abs(z))) * 9); p.setY(i, e * (.055 + .035 * Math.cos(x * TAU * 4.1) + .008 * Math.sin(z * 19 + x * 7))); } g.computeVertexNormals(); const c = []; for (let i = 0; i < p.count; i++) { const q = .72 + p.getY(i) * 5; col.set('#a3683c').multiplyScalar(q); c.push(col.r, col.g, col.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
export const fencePost = () => { const b = new B(); b.add(geo.box(.08, .62, .08, .015), C.dark, [0, .31, 0]); b.add(geo.box(.1, .03, .1, .01), C.lime, [0, .63, 0], [0, 0, 0], 1, 'm'); return b.geom('m'); };
export const fenceRail = () => { const b = new B(); for (const y of [.2, .38, .54]) b.add(geo.box(1, .045, .03, .01), '#eef1ea', [.5, y, 0]); return b.geom('m'); };
export const hedge = () => { const b = new B(); b.add(geo.blob(.62, 2, .12), '#3f9440', [0, .25, 0], [0, 0, 0], [1, .85, .75], 'm', .5); return b.geom('m'); };
export const grassTuft = () => { const b = new B(); ring(6, (a, i) => b.add(geo.leaf(.26 + (i % 3) * .1, .045, .6, 3), i % 2 ? '#7ccc4a' : '#58ad3c', [Math.sin(a) * .05, 0, Math.cos(a) * .05], [.1, a, 0], 1, 'm', .5)); return b.geom('m'); };
export const wildTree = () => { const t = new B(), c = new B(); t.add(geo.cyl(.12, .2, 1.4, 8), '#7b5231', [0, .7, 0]); [[0, 2.2, 0, .95], [.55, 1.75, .2, .62], [-.5, 1.8, -.25, .65], [.1, 1.7, .55, .55]].forEach(([x, y, z, r], i) => c.add(geo.blob(r, i * 5 + 1, .15), i % 2 ? '#4a9f3d' : '#5cb449', [x, y, z], [0, i, 0], 1, 'm', .5)); return [t.geom('m'), c.geom('m')]; };
export const rock = () => { const b = new B(); b.add(geo.blob(.4, 7, .25), '#b7bdb4', [0, .12, 0], [0, 0, 0], [1.2, .7, 1], 'm', .3); return b.geom('m'); };
export const fishGeo = () => { const b = new B(); b.add(geo.sph(.1, 10), '#ff7a2a', [0, 0, 0], [0, 0, 0], [.55, .7, 1.6], 'g'); b.add(geo.sph(.08, 8), '#fff', [0, .02, .05], [0, 0, 0], [.6, .75, 1], 'g'); b.add(geo.leaf(.12, .12, 0, 2), '#ff7a2a', [0, 0, -.13], [-PI / 2, 0, PI / 2], 1, 'g'); return b.group({ g: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, side: THREE.DoubleSide }) }); };

/* ---------- people, pets and the tractor ---------- */
export const HATS = ['Cap', 'Straw hat', 'Beanie', 'Headphones'], PETS = ['None', 'Pup', 'Cat', 'Robo pup'];
export const SKIN = ['#f3c9a5', '#d99e73', '#a86b43', '#6f4527'], HAIR = ['#4a2f1d', '#22170f', '#d9a441', '#a8431f'];
export function farmer(o) {
  const c = o.color, sk = SKIN[o.skin || 0], hr = HAIR[o.hair || 0], G = new THREE.Group(), P = (f) => { const b = new B(); f(b); return b.group(); };
  G.hips = new THREE.Group(); G.add(G.hips);
  const torso = P(b => { b.add(geo.box(.36, .4, .26, .1), c, [0, .58, 0], [0, 0, 0], 1, 'm', .12); b.add(geo.box(.38, .2, .28, .07), '#2d4a6b', [0, .42, 0]); b.add(geo.box(.22, .2, .04, .02), '#2d4a6b', [0, .58, .125]); for (const x of [-.1, .1]) { b.add(geo.box(.045, .3, .3, .015), '#2d4a6b', [x, .66, 0]); b.add(geo.sph(.018, 6), C.lime, [x, .66, .152]); } b.add(geo.box(.1, .06, .02, .01), '#24405f', [0, .57, .148]); if (o.hat !== 3) b.add(geo.tor(.1, .035, 14), c, [0, .78, 0], [PI / 2, 0, 0]); });
  G.head = P(b => {
    b.add(geo.sph(.2, 18), sk, [0, .16, 0], [0, 0, 0], [1, 1.02, .96]); for (const x of [-1, 1]) { b.add(geo.sph(.025, 8), '#241a16', [x * .075, .17, .18], [0, 0, 0], [.85, 1.25, .5], 'g'); b.add(geo.sph(.009, 5), '#fff', [x * .075 + .008, .18, .193], [0, 0, 0], 1, 'e'); b.add(geo.sph(.03, 7), '#f59a8a', [x * .12, .105, .15], [0, 0, 0], [1, .6, .4]); b.add(geo.sph(.04, 8), sk, [x * .195, .15, 0]); } b.add(geo.sph(.022, 7), sk, [0, .135, .2]); b.add(geo.tor(.045, .009, 10, PI), '#8c3a2c', [0, .1, .18], [.2, 0, PI]);
    if (o.long) { b.add(geo.sph(.215, 14), hr, [0, .17, -.035], [0, 0, 0], [1.02, 1, .95]); for (const x of [-1, 1]) b.add(geo.cap(.055, .16, 8), hr, [x * .17, .02, .02]); } else b.add(geo.sph(.206, 14), hr, [0, .19, -.03], [0, 0, 0], [1, .95, .95]);
    const h = o.hat || 0; if (h === 0) { b.add(new THREE.SphereGeometry(.222, 16, 8, 0, TAU, 0, PI / 2), c, [0, .2, -.005]); b.add(geo.box(.27, .025, .19, .012), C.ink, [0, .262, .235], [-.12, 0, 0]); b.add(geo.box(.09, .07, .02, .01), C.lime, [0, .325, .18], [-.55, 0, 0]); } else if (h === 1) { b.add(geo.cyl(.36, .38, .03, 22), '#efcf83', [0, .24, 0]); b.add(geo.cyl(.17, .22, .17, 18), '#efcf83', [0, .33, 0]); b.add(geo.cyl(.222, .226, .05, 18), c, [0, .275, 0]); } else if (h === 2) { b.add(new THREE.SphereGeometry(.226, 16, 8, 0, TAU, 0, PI / 2), c, [0, .19, -.01], [0, 0, 0], [1, 1.1, 1]); b.add(geo.tor(.212, .035, 18), C.white, [0, .2, -.01], [PI / 2, 0, 0]); b.add(geo.sph(.05, 8), C.white, [0, .45, -.01]); } else { b.add(geo.tor(.22, .022, 18, PI), C.ink, [0, .17, 0]); for (const x of [-1, 1]) { b.add(geo.cyl(.07, .07, .06, 14), c, [x * .22, .15, 0], [0, 0, PI / 2], 1, 'g'); b.add(geo.cyl(.035, .035, .065, 12), C.lime, [x * .225, .15, 0], [0, 0, PI / 2], 1, 'e'); } b.add(geo.sph(.215, 14), hr, [0, .2, -.02], [0, 0, 0], [1, 1, .98]); }
  }); G.head.position.y = .8;
  const arm = () => { const a = P(b => { b.add(geo.cap(.055, .15, 8), c, [0, -.1, 0]); b.add(geo.cap(.045, .06, 8), sk, [0, -.22, 0]); b.add(geo.sph(.055, 9), C.white, [0, -.285, 0]); }); return a; };
  G.al = arm(); G.ar = arm(); G.al.position.set(.225, .74, 0); G.ar.position.set(-.225, .74, 0); const leg = () => P(b => { b.add(geo.cap(.068, .13, 8), '#2d4a6b', [0, -.1, 0]); b.add(geo.box(.135, .16, .22, .05), C.lime === c ? C.orange : '#ffb41f', [0, -.27, .03], [0, 0, 0], 1, 'g'); }); G.ll = leg(); G.lr = leg(); G.ll.position.set(.09, .36, 0); G.lr.position.set(-.09, .36, 0);
  G.tool = new THREE.Group(); G.tool.position.y = -.29; G.ar.add(G.tool); G.hips.add(torso, G.head, G.al, G.ar, G.ll, G.lr); return G;
}
export const TOOLS = {
  plow: b => { b.add(geo.cyl(.018, .018, .85, 7), C.wood, [0, 0, .12], [.5, 0, 0]); b.add(geo.box(.2, .03, .13, .01), C.steel, [0, .38, .36], [.5, 0, 0], 1, 'g'); },
  water: b => { b.add(geo.cyl(.1, .11, .18, 14), C.orange, [0, -.05, .08], [0, 0, 0], 1, 'g'); b.add(geo.cyl(.02, .025, .24, 8), C.orange, [0, 0, .24], [1, 0, 0], 1, 'g'); b.add(geo.cyl(.05, .03, .03, 10), C.white, [0, .07, .34], [1, 0, 0], 1, 'g'); b.add(geo.tor(.08, .012, 12, PI), C.dark, [0, .03, .05], [0, PI / 2, 0]); },
  plant: b => { b.add(geo.blob(.11, 3, .1), '#e8d3a0', [0, -.04, .06], [0, 0, 0], [1, 1.2, .8]); b.add(geo.box(.1, .08, .02, .01), '#58ad3c', [0, -.03, .15]); },
  net: b => { b.add(geo.cyl(.016, .016, 1, 7), C.wood, [0, 0, .3], [1.1, 0, 0]); b.add(geo.tor(.17, .015, 16), C.steel, [0, .28, .85], [1.1, 0, 0]); b.add(geo.cone(.16, .26, 10), '#eafaff', [0, .16, .9], [1.1 + PI, 0, 0], 1, 'w'); },
  feed: b => { b.add(geo.cyl(.12, .09, .15, 14), C.steel, [0, -.06, .08], [0, 0, 0], 1, 'g'); b.add(geo.cyl(.11, .11, .02, 14), '#e2c06a', [0, .01, .08]); },
};
export const tool = k => { const b = new B(); TOOLS[k](b); return b.group(); };
export function tractor(c) {
  const G = new THREE.Group(), b = new B();
  b.add(geo.box(.62, .42, 1.15, .14), c, [0, .72, .55], [0, 0, 0], 1, 'g', .12); b.add(geo.box(.64, .1, 1.1, .04), C.white, [0, .92, .55], [0, 0, 0], 1, 'g'); b.add(geo.box(.85, .22, 1.7, .08), C.dark, [0, .48, .15], [0, 0, 0], 1, 'g');
  b.add(geo.box(.56, .26, .06, .03), C.ink, [0, .72, 1.12], [0, 0, 0], 1, 'g'); for (let i = 0; i < 5; i++) b.add(geo.box(.04, .2, .03, .01), C.steel, [-.18 + i * .09, .7, 1.15], [0, 0, 0], 1, 'g'); for (const x of [-1, 1]) { b.push([x * .22, .86, 1.13], [0, 0, x * .3]); glow(b, .17, .045, .03, [0, 0, 0], '#eaffb0'); b.pop(); glow(b, .02, .05, .9, [x * .32, .74, .55]); }
  b.add(geo.box(.95, .16, .7, .07), c, [0, .72, -.4], [0, 0, 0], 1, 'g'); for (const x of [-1, 1]) { b.add(geo.box(.26, .1, .95, .05), c, [x * .56, 1.08, -.42], [0, 0, 0], 1, 'g'); b.add(geo.box(.05, 1.1, .05, .02), C.dark, [x * .42, 1.5, -.72], [-.05, 0, 0], 1, 'g'); b.add(geo.box(.05, 1.15, .05, .02), C.dark, [x * .42, 1.5, .02], [.12, 0, 0], 1, 'g'); }
  b.add(geo.box(1.05, .08, 1.05, .04), C.white, [0, 2.08, -.32], [0, 0, 0], 1, 'g'); panel(b, .8, .8, [0, 2.14, -.32]); glow(b, .7, .03, .03, [0, 2.05, .21]); b.add(geo.box(.4, .08, .36, .03), C.ink, [0, .86, -.38]); b.add(geo.box(.4, .4, .08, .03), C.ink, [0, 1.06, -.6], [-.12, 0, 0]); b.add(geo.tor(.13, .018, 16), C.ink, [0, 1.12, .0], [-.7, 0, 0]); b.add(geo.cyl(.018, .018, .3, 7), C.ink, [0, 1, .08], [.7, 0, 0]);
  b.add(geo.box(2.7, .1, .12, .03), C.dark, [0, .42, -1.12], [0, 0, 0], 1, 'g'); b.add(geo.box(.12, .1, .5, .03), C.dark, [0, .42, -.9]); for (let i = 0; i < 7; i++) b.add(geo.cone(.09, .38, 5), C.steel, [-1.2 + i * .4, .22, -1.14], [PI + .3, 0, 0], 1, 'g'); glow(b, 2.6, .025, .025, [0, .49, -1.12]);
  G.add(b.group()); const wheel = (r, w) => { const q = new B(); q.add(geo.cyl(r, r, w, 22), '#242a29', [0, 0, 0], [0, 0, PI / 2]); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; q.add(geo.cube(w * .98, .06, .06), '#171c1b', [0, Math.sin(a) * r, Math.cos(a) * r], [-a, 0, 0]); } q.add(geo.cyl(r * .58, r * .58, w * 1.04, 18), C.white, [0, 0, 0], [0, 0, PI / 2], 1, 'g'); q.add(geo.tor(r * .5, .018, 20), C.lime, [w * .53, 0, 0], [0, PI / 2, 0], 1, 'e'); q.add(geo.tor(r * .5, .018, 20), C.lime, [-w * .53, 0, 0], [0, PI / 2, 0], 1, 'e'); for (let i = 0; i < 5; i++) q.add(geo.cube(w * 1.06, r * .9, .05), C.dark, [0, 0, 0], [i / 5 * PI, 0, 0]); return q.group(); };
  G.w = []; for (const x of [-1, 1]) { const r = wheel(.52, .28); r.position.set(x * .58, .52, -.42); const f = wheel(.33, .22); f.position.set(x * .48, .33, .78); G.add(r, f); G.w.push([r, .52], [f, .33]); } return G;
}
export function pet(k) { const G = new THREE.Group(), b = new B(), rb = k === 3, c = rb ? C.white : k === 2 ? '#f0a24a' : '#d99a55', d = rb ? C.dark : k === 2 ? '#fff' : '#fff3e0', ch = rb ? 'g' : 'm'; b.add(geo.box(.2, .19, .36, rb ? .04 : .09), c, [0, .27, 0], [0, 0, 0], 1, ch); b.add(geo.box(.2, .19, .2, rb ? .04 : .08), c, [0, .43, .2], [0, 0, 0], 1, ch); b.add(geo.box(.11, .09, .1, .04), d, [0, .39, .31], [0, 0, 0], 1, ch); if (rb) glow(b, .14, .04, .02, [0, .46, .305], '#58c7ee'); else { b.add(geo.sph(.02, 6), '#1d1a18', [0, .425, .36]); for (const x of [-1, 1]) b.add(geo.sph(.018, 6), '#1d1a18', [x * .055, .47, .3]); } for (const x of [-1, 1]) b.add(k === 2 ? geo.cone(.045, .1, 4) : geo.box(.05, .13, .07, .02), k === 2 ? c : rb ? C.lime : '#a86b35', [x * .085, k === 2 ? .57 : .47, .18], [0, 0, k === 2 ? 0 : x * .3]); b.add(geo.cap(.025, .16, 6), c, [0, .4, -.22], [-.7, 0, 0]); G.add(b.group()); G.l = []; for (const [x, z] of [[.07, .13], [-.07, -.13], [-.07, .13], [.07, -.13]]) { const q = new B(); q.add(geo.cyl(.032, .03, .2, 7), rb ? C.dark : c, [0, -.1, 0]); const m = q.group(); m.position.set(x, .2, z); G.add(m); G.l.push(m); } return G; }
export { geo, ring, rng };
