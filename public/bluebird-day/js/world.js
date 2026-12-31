import { makeVillage } from './village.js';
import { makeSitnyakovo } from './sitnyakovo.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flakeTex as crispFlake } from './park.js';
import { cabinGeo, cabinFar, cabinMats } from './cabin.js';
import { kit, tower, plates, steelMat } from './towers.js';

const rnd = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const colorGeo = (g, c) => { const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const tint = (g, snow = .55) => {  // white snow on upward faces
  const n = g.attributes.normal, c = g.attributes.color;
  for (let i = 0; i < n.count; i++) { const k = THREE.MathUtils.smoothstep(n.getY(i), snow, snow + .25); c.setXYZ(i, c.getX(i) * (1 - k) + .93 * k, c.getY(i) * (1 - k) + .95 * k, c.getZ(i) * (1 - k) + .99 * k); }
  return g;
};


// ---------- canvas textures (wood, stone, concrete, facades) ----------
const TX = {};
function ctex(key, w, h, draw, rep = [1, 1]) {
  if (TX[key]) return TX[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 4; return (TX[key] = t);
}
const R0 = rnd(3);
const woodTex = () => ctex('wood', 256, 256, (g, W, H) => { for (let y = 0; y < H; y += 16) { const v = 70 + R0() * 30; g.fillStyle = `rgb(${v + 40},${v + 10},${v - 20})`; g.fillRect(0, y, W, 15); g.fillStyle = 'rgba(30,15,5,.55)'; g.fillRect(0, y + 15, W, 1.5); for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(40,20,5,${.08 + R0() * .1})`; g.fillRect(R0() * W, y + R0() * 14, 30 + R0() * 80, 1); } } });
const stoneTex = () => ctex('stone', 256, 256, (g, W, H) => { g.fillStyle = '#6d6862'; g.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 22) for (let x = -(y % 44 ? 18 : 0); x < W; x += 36) { const v = 110 + R0() * 50; g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.beginPath(); g.roundRect(x + 2, y + 2, 32 + R0() * 6, 18, 6); g.fill(); } });
const concTex = () => ctex('conc', 128, 128, (g, W, H) => { g.fillStyle = '#c9ccd0'; g.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { const v = 170 + R0() * 60; g.fillStyle = `rgba(${v},${v},${v + 4},.35)`; g.fillRect(R0() * W, R0() * H, 2, 2); } g.fillStyle = 'rgba(90,95,100,.35)'; g.fillRect(0, 62, W, 2); });
function facadeTex(key, wall, win, floors, cols, balcony) {
  return ctex(key, 256, 256, (g, W, H) => {
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    const fh = H / floors, cw = W / cols;
    for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
      const x = c * cw + cw * .2, y = f * fh + fh * .22, ww = cw * .6, hh = fh * .55;
      g.fillStyle = '#f3efe6'; g.fillRect(x - 2, y - 2, ww + 4, hh + 4); g.fillStyle = win; g.fillRect(x, y, ww, hh);
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, y, ww * .45, hh);
      g.fillStyle = '#5a3b22'; g.fillRect(x - cw * .1, y, cw * .08, hh); g.fillRect(x + ww + cw * .02, y, cw * .08, hh);   // shutters
      if (balcony) { g.fillStyle = '#6b4526'; g.fillRect(c * cw, y + hh + 2, cw, 5); for (let k = 0; k < 6; k++) g.fillRect(c * cw + k * cw / 6, y + hh * .62, 2, hh * .4); }
    }
  });
}
function facadeGlow(key, floors, cols) { return ctex(key, 256, 256, (g, W, H) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); const fh = H / floors, cw = W / cols; for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) { if (R0() < .42) continue; g.fillStyle = R0() < .5 ? '#fff' : '#a98'; g.fillRect(c * cw + cw * .2, f * fh + fh * .22, cw * .6, fh * .55); } }); }
const MT = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: .85 }, o));

// ---------- trees ----------
function spruceGeo(detail, seed = 1) {   // whorls of drooping boughs, each carrying its own load of snow; seed changes the build
  const R = rnd(seed * 97 + 11), parts = [], slim = [1, .78, 1.12][seed % 3], trunk = new THREE.CylinderGeometry(.05, .3, 11, 5); trunk.translate(0, 5.5, 0); parts.push(colorGeo(trunk, '#4a3426').toNonIndexed());
  const H = 12.6, W = new THREE.Color('#f2f6fc'), G1 = new THREE.Color('#24503a'), G2 = new THREE.Color('#3a6a4c'), D = new THREE.Color('#12291f');
  if (detail === 'tiny') { const o = []; for (const [r, h, y, c] of [[1.95, 6.2, 1.2, '#4d7462'], [1.25, 6.4, 6, '#6d9080']]) { const g = new THREE.ConeGeometry(r, h, 5, 1, true); g.translate(0, y + h / 2, 0); o.push(tint(colorGeo(g, c), .3).toNonIndexed()); } return mergeGeometries(o); }
  if (!detail) { for (let i = 0; i < 4; i++) { const t = i / 3, r = 2.5 * slim * (1 - t * .8), h = 4.6 * (1 - t * .3), y = 1.2 + t * 8.2, c = new THREE.ConeGeometry(r, h, 6, 1, true); c.rotateY(i * .7); c.translate(0, y + h / 2, 0); parts.push(tint(colorGeo(c, i % 2 ? '#2a5640' : '#234a37'), .22).toNonIndexed()); } return mergeGeometries(parts); }
  const core = new THREE.ConeGeometry(1.15 * slim, H - 1.6, 7, 1, true); core.translate(0, 1.5 + (H - 1.6) / 2, 0); parts.push(colorGeo(core, detail === 'mid' ? '#2c4a3b' : D).toNonIndexed());
  const pos = [], col = [], tri = (...v) => { for (const [p, c] of v) { pos.push(...p); col.push(c.r, c.g, c.b); } }, lt = detail === 'mid', N = lt ? 6 : 10;
  for (let l = 0; l < N; l++) { const t = l / (N - 1), y = 1.7 + t * (H - 2.6), r0 = 2.75 * slim * (1 - t) ** .82 + .22, B = lt ? (l > 3 ? 4 : 5) : l > 7 ? 5 : 7, a0 = R() * 6.28;
    for (let b = 0; b < B; b++) { const a = a0 + (b + (R() - .5) * .5) / B * 6.283, r = r0 * (.8 + R() * .38), dr = r * (.34 + R() * .16), w = r * (lt ? .72 : .46) + .12, ca = Math.cos(a), sa = Math.sin(a), P = (d, o, h) => [ca * d - sa * o, y + h, sa * d + ca * o];
      const load = R() < .82 ? .72 + R() * .28 : .2, top = G1.clone().lerp(W, load), edge = G2.clone().lerp(W, load * .35 * R()), tip = G2.clone().lerp(W, load * .6), root = P(.1, 0, .42), m = P(r * .56, 0, .34 - dr * .42), L = P(r * .6, -w, -dr * .75 - .1), Q = P(r * .6, w, -dr * .75 - .1), T = P(r, 0, -dr);
      if (lt) { const e = edge.clone().lerp(top, .62), f = G1.clone().lerp(top, .5); tri([root, f], [L, e], [T, e]); tri([T, e], [Q, e], [root, f]); continue; }
      tri([root, G1], [L, edge], [m, top]); tri([L, edge], [T, tip], [m, top]); tri([T, tip], [Q, edge], [m, top]); tri([Q, edge], [root, G1], [m, top]); } }
  const tipG = new THREE.ConeGeometry(.2, 1.3, 5); tipG.translate(0, H - .1, 0); parts.push(colorGeo(tipG, '#dfe9ee').toNonIndexed());
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); parts.push(g);
  const out = mergeGeometries(parts), n = out.attributes.normal, p = out.attributes.position; for (let k = 0; k < n.count; k++) { const x = p.getX(k), z = p.getZ(k), l = Math.hypot(x, z) || 1, v = new THREE.Vector3(n.getX(k), Math.abs(n.getY(k)), n.getZ(k)).add(new THREE.Vector3(x / l * .8, .35, z / l * .8)).normalize(); n.setXYZ(k, v.x, v.y, v.z); }   // soft, rounded light over the whole tree
  return out;
}
function pineGeo() { // dwarf pine (klek) clump
  const parts = [];
  for (let i = 0; i < 4; i++) { const s = new THREE.IcosahedronGeometry(1 + i * .15, 0); s.scale(1.5, .7, 1.3); s.translate(Math.cos(i * 1.7) * 1.2, .5, Math.sin(i * 1.7) * 1.1); parts.push(tint(colorGeo(s, '#3a5e44'), .3)); }
  return mergeGeometries(parts.map(g => g.toNonIndexed()));
}
export function makeTrees(T, scene, mobile = false, world = { WS: 1 }) {
  // phones/tablets: same forest near Maya, a shorter and thinner far belt (draw distance 650 instead of 950)
  const FAR = mobile ? 800 : 1300, THIN = mobile ? 380 : 700, KEEP = mobile ? 3 : 2, FARCAP = mobile ? 16000 : 42000, DWR = mobile ? 380 : 520;
  const G = T.G, R = rnd(42), list = [];
  for (let i = 1; i < G.rows - 1; i++) for (let j = 1; j < G.cols - 1; j++) {
    const d = T.dens[i * G.cols + j] / 255; if (d < .04) continue;
    if (R() > d * .34) continue;
    const x = G.x0 + (j + R() - .5) * G.step, z = G.z0 + (i + R() - .5) * G.step, y = T.rawH(x, z);
    const real = y / world.WS + 1250, dwarf = real > 1990 + R() * 90;
    list.push({ x, y, z, s: dwarf ? .7 + R() * .6 : .55 + R() * .75 + d * .25, r: R() * 6.28, dwarf });
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, flatShading: false }), matN = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: THREE.DoubleSide }), NEAR = mobile ? 120 : 190;
  const see = { me: { value: new THREE.Vector3(0, -1e4, 0) }, on: { value: 0 } };
  matN.onBeforeCompile = sh => { sh.uniforms.uMe = see.me; sh.uniforms.uSee = see.on;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTw;').replace('#include <project_vertex>', '#include <project_vertex>\nvTw = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTw; uniform vec3 uMe; uniform float uSee;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  if (uSee > .5) { vec3 a = cameraPosition, d = uMe - a; float L = length(d), t = clamp(dot(vTw - a, d) / (L * L), 0., 1. + 5. / L), r = length(vTw - a - d * t);
    float keep = smoothstep(1.1, 3.4, r), nz = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))));   // a soft hole, wide enough to see her and the next trunks
    if (vColor.r > vColor.g * 1.12) keep = max(keep, .62); else keep = max(keep, .07 * step(1.6, r)); if (keep < nz) discard; }`); };
  // four bands: full trees around the rider, light ones behind them, plain cones, and tiny cones on the far slopes.
  // The outer bands are cut into slices like a cake, and only the slices in front of the camera are drawn.
  const matM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: THREE.DoubleSide }), FULL = mobile ? 55 : 85, CONE = mobile ? 330 : 480, DWN = mobile ? 70 : 110, SL = 12;
  const near = [1, 2, 3].map(k => new THREE.InstancedMesh(spruceGeo(true, k), matN, 1400)), dwn = new THREE.InstancedMesh(pineGeo(), mat, 1600);
  for (const m of [...near, dwn]) { m.frustumCulled = false; m.count = 0; m.castShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); } for (const m of near) m.receiveShadow = true;
  const band = (geo, mt, cap) => Array.from({ length: SL }, () => { const m = new THREE.InstancedMesh(geo, mt, cap); m.frustumCulled = false; m.count = 0; scene.add(m); return m; });
  const mid = band(spruceGeo('mid', 1), matM, 300), cone = band(spruceGeo(false), mat, 900), tiny = band(spruceGeo('tiny'), mat, 1500), dwf = band(pineGeo(), mat, 700), bands = [mid, cone, tiny, dwf];
  const room = (m, n) => { if (m.instanceMatrix.count >= n) return; const old = m.instanceMatrix.array, a = new Float32Array(Math.ceil(n * 1.5) * 16); a.set(old); m.dispose(); m.instanceMatrix = new THREE.InstancedBufferAttribute(a, 16); };
  const cell = 64, hash = new Map(), CK = (i, j) => i * 100000 + j;
  for (const t of list) { const k = CK(Math.floor(t.x / cell), Math.floor(t.z / cell)); (hash.get(k) || hash.set(k, []).get(k)).push(t); }
  const put = (a, o, t, y) => { const c = Math.cos(t.r), s = Math.sin(t.r), k = t.s; a[o] = c * k; a[o + 1] = 0; a[o + 2] = -s * k; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = k * y; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = s * k; a[o + 9] = 0; a[o + 10] = c * k; a[o + 11] = 0; a[o + 12] = t.x; a[o + 13] = t.y - .3; a[o + 14] = t.z; a[o + 15] = 1; };
  let lx = 1e9, lz = 1e9, less = 0;
  function update(px, pz, force) {
    if (!force && Math.hypot(px - lx, pz - lz) < (less ? 18 : 25)) return; lx = px; lz = pz; const full2 = (less ? [0, .6, .45][less] * FULL : FULL) ** 2, near2 = (less ? [0, .75, .6][less] * NEAR : NEAR) ** 2, cone2 = (less ? [0, .8, .6][less] * CONE : CONE) ** 2, thin2 = THIN * THIN, far2 = FAR * FAR, dwr2 = DWR * DWR, dwn2 = DWN * DWN;
    const a = [0, 0, 0], n = bands.map(() => new Int32Array(SL)); let dn = 0; const R0 = Math.ceil(FAR / cell), ci = Math.floor(px / cell), cj = Math.floor(pz / cell);
    for (let i = -R0; i <= R0; i++) for (let j = -R0; j <= R0; j++) { if ((Math.max(0, Math.abs(i) - 1) ** 2 + Math.max(0, Math.abs(j) - 1) ** 2) * cell * cell > far2) continue; const L = hash.get(CK(ci + i, cj + j)); if (!L) continue;
      for (const t of L) { const dx = t.x - px, dz = t.z - pz, d2 = dx * dx + dz * dz; if (d2 > far2) continue;
        if (t.dwarf) { if (d2 < dwn2 && dn < 1600) { put(dwn.instanceMatrix.array, 16 * dn++, t, 1); continue; } if (d2 > dwr2) continue; }
        else if (d2 < full2) { const k = (t.r * 733 | 0) % 3; if (a[k] < 1400) { put(near[k].instanceMatrix.array, 16 * a[k]++, t, 1 + (t.r % 1) * .2); continue; } }
        else if (d2 > thin2 && (t.r * 997 | 0) % KEEP) continue;   // thin out the far belt
        const b = t.dwarf ? 3 : d2 < near2 ? 0 : d2 < cone2 ? 1 : 2, s = Math.floor((Math.atan2(dz, dx) / (Math.PI * 2) + .5) * SL) % SL, m = bands[b][s], q = n[b][s]++; if (q >= m.instanceMatrix.count) room(m, q + 1); put(m.instanceMatrix.array, 16 * q, t, t.dwarf ? 1 : 1 + (t.r % 1) * .2); } }
    const send = (m, c) => { m.count = c; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, c * 16); m.instanceMatrix.needsUpdate = true; };
    near.forEach((m, k) => send(m, a[k])); send(dwn, dn); bands.forEach((B, b) => B.forEach((m, s) => send(m, n[b][s])));
  }
  // which slices can the camera see? The inner bands get a wider margin, because the camera is not exactly in the middle of the cake
  const fw = new THREE.Vector3(), MG = [.75, .4, .22, .55];
  function look(cam) { cam.getWorldDirection(fw); const flat = Math.hypot(fw.x, fw.z), a = Math.atan2(fw.z, fw.x), off = Math.hypot(cam.position.x - lx, cam.position.z - lz), v = cam.fov * Math.PI / 360, h = Math.atan(Math.tan(v) * Math.max(cam.aspect, .5)), all = off > 60 || Math.abs(fw.y) > .62; const tilt = all ? 9 : h / Math.max(.45, flat) + Math.PI / SL;
    for (let s = 0; s < SL; s++) { let d = Math.abs(((s + .5) / SL - .5) * Math.PI * 2 - a); d = Math.min(d, Math.PI * 2 - d); bands.forEach((B, b) => { B[s].visible = B[s].count > 0 && d < tilt + MG[b]; }); } }
  const lessen = k => { if (k === less) return; less = k; const x = lx, z = lz; if (lx < 1e8) update(x, z, true); };
  function nearby(x, z) { const out = [], ci = Math.floor(x / cell), cj = Math.floor(z / cell); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = hash.get(CK(ci + a, cj + b)); if (l) out.push(...l); } return out; }
  function remove(fn) { for (let i = list.length - 1; i >= 0; i--) if (fn(list[i])) list.splice(i, 1); hash.clear(); for (const t of list) { const k = CK(Math.floor(t.x / cell), Math.floor(t.z / cell)); (hash.get(k) || hash.set(k, []).get(k)).push(t); } lx = 1e9; }
  return { list, update, nearby, remove, see, look, lessen };
}

// ---------- lifts ----------
const M = (c, r = .6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
// 4-seat chair: padded seat and back with rounded edges, tube frame, armrests, raised safety bar with footrest
const tube = (pts, r = .035) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), Math.max(8, pts.length * 6), r, 6, false);
const pad = (w, h, d, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -d / 2); return g; };
const flat = a => mergeGeometries(a.map(g => g.index ? g.toNonIndexed() : g));
const tubeQ = (pts, r, n, m) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, m, false);
// one moulded seat: cushion, bend and backrest in a single curved shell
function seatShell(w, lo) {
  const c = new THREE.SplineCurve([[.37, -.05], [.33, .005], [.19, .012], [0, -.02], [-.13, -.02], [-.215, .07], [-.265, .3], [-.33, .66]].map(p => new THREE.Vector2(...p))).getPoints(lo ? 7 : 22), up = [], dn = [];
  c.forEach((p, k) => { const a = c[Math.max(0, k - 1)], b = c[Math.min(c.length - 1, k + 1)], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, f = k / (c.length - 1), th = .034 * (.55 + .45 * Math.sin(Math.min(1, f * 5) * Math.PI / 2) * Math.sin(Math.min(1, (1 - f) * 6) * Math.PI / 2)); up.push(new THREE.Vector2(p.x + dy / L * th, p.y - dx / L * th)); dn.push(new THREE.Vector2(p.x - dy / L * th, p.y + dx / L * th)); });
  const g = new THREE.ExtrudeGeometry(new THREE.Shape([...up, ...dn.reverse()]), { depth: w - (lo ? 0 : .05), bevelEnabled: !lo, bevelThickness: .025, bevelSize: .02, bevelSegments: 3, curveSegments: 1 }); g.translate(0, 0, -(w - (lo ? 0 : .05)) / 2); g.rotateY(-Math.PI / 2); return g;
}
export const CHAIR = { barY: .64, barZ: -.3, open: -1.72, hangY: 1.0, hangZ: -.42 };   // pivot of the safety bar, its raised angle, and where the hanger starts
// 4-seat chair: four moulded seats on a tube frame, a yoke behind the backs running into the hanger. hang = null leaves the hanger off
export function chairBody(hang = 3.3, lo = false, n = 4) {
  const W = .04 + n * .28;
  const st = '#b4bcc5', dk = '#7c858f', P = [], m = lo ? 4 : 8, T_ = (p, r, c, n = 14) => P.push(colorGeo(tubeQ(p, r, lo ? Math.max(3, n >> 2) : n, m), c));
  if (lo) { const s = seatShell(n * .55, true); P.push(colorGeo(s, '#22345c')); }
  else for (let k = 0; k < n; k++) { const s = seatShell(.53, false); s.translate((k - (n - 1) / 2) * .56, 0, 0); P.push(colorGeo(s, '#22345c')); }
  T_([[-W, -.09, .2], [0, -.09, .2], [W, -.09, .2]], .026, st, 6); T_([[-W, -.1, -.12], [0, -.1, -.12], [W, -.1, -.12]], .032, st, 6);
  if (!lo) for (const x of [-W, W]) { T_([[x, -.09, .2], [x, -.1, 0], [x, -.1, -.14], [x, .04, -.29], [x, .34, -.345], [x, .62, -.385]], .026, st, 20); T_([[x, .3, -.33], [x, .29, -.12], [x, .27, .1], [x, .19, .2], [x, -.06, .2]], .022, st, 18); const pad_ = new THREE.CapsuleGeometry(.034, .26, 3, 8); pad_.rotateX(Math.PI / 2 + .07); pad_.translate(x, .3, -.04); P.push(colorGeo(pad_, '#23272d')); }
  T_([[-W, .6, -.385], [0, .6, -.4], [W, .6, -.385]], .026, st, 6);
  for (const s of [-1, 1]) T_([[s * .56, -.1, -.12], [s * .56, .02, -.32], [s * .54, .4, -.41], [s * .4, .72, -.43], [s * .14, .9, -.42], [0, CHAIR.hangY, CHAIR.hangZ]], .034, st, 26);
  if (hang) { T_([[0, .97, -.42], [0, 1.35, -.45], [0, 2, -.36], [0, 2.7, -.12], [0, hang - .1, 0]], .046, st, 22); const g = gripGeo(lo); g.translate(0, hang, 0); P.push(g); }
  return flat(P);
}
export function gripGeo(lo) {
  const a = new THREE.CylinderGeometry(.075, .095, .3, lo ? 5 : 12); a.translate(0, -.09, 0); const b = new THREE.BoxGeometry(.15, .13, .46); const P = [colorGeo(a, '#7c858f'), colorGeo(b, '#4d545c')];
  if (!lo) { for (const z of [-.14, .14]) { const w = new THREE.CylinderGeometry(.075, .075, .05, 14); w.rotateZ(Math.PI / 2); w.translate(.1, .03, z); P.push(colorGeo(w, '#2b3036')); } const sp = new THREE.CylinderGeometry(.04, .04, .26, 10); sp.rotateX(Math.PI / 2); sp.translate(-.11, 0, 0); P.push(colorGeo(sp, '#d8402f')); }
  return flat(P);
}
// safety bar with foam grips and two foot rests, modelled closed, around its own pivot. rotation.x = CHAIR.open lifts it over the heads
export function barGeo(lo = false, n = 4) {
  const E = (n - 4) * .28;
  const st = '#c3cad2', P = [], y0 = -CHAIR.barY, z0 = -CHAIR.barZ, T_ = (p, r, c, n) => P.push(colorGeo(tubeQ(p.map(q => [q[0], q[1] + y0, q[2] + z0]), r, lo ? Math.max(3, n >> 2) : n, lo ? 4 : 8), c));
  T_([[-1.21 - E, .64, -.3], [-1.21 - E, .6, -.05], [-1.2 - E, .42, .27], [-1.1 - E, .33, .4], [-.8 - E, .32, .42], [0, .32, .42], [.8 + E, .32, .42], [1.1 + E, .33, .4], [1.2 + E, .42, .27], [1.21 + E, .6, -.05], [1.21 + E, .64, -.3]], .022, st, 60);
  if (!lo) for (let k = 0; k < n; k++) { const f = new THREE.CapsuleGeometry(.036, .36, 4, 10); f.rotateZ(Math.PI / 2); f.translate((k - (n - 1) / 2) * .54, .32 + y0, .42 + z0); P.push(colorGeo(f, '#1f2328')); }
  for (const s of [-1, 1]) { T_([[s * .57, .32, .42], [s * .57, .1, .44], [s * .57, -.2, .43], [s * .57, -.38, .46], [s * .57, -.42, .6]], .019, st, 18); T_([[s * .57 - .42, -.425, .6], [s * .57, -.425, .61], [s * .57 + .42, -.425, .6]], .026, '#3a4048', 6); }
  return flat(P);
}
export function chairGeo(lo, n = 4) { const b = barGeo(lo, n); b.rotateX(CHAIR.open); b.translate(0, CHAIR.barY, CHAIR.barZ); return flat([chairBody(3.3, lo, n), b]); }   // empty chairs travel with the bar up
export function jbarGeo() {
  const rod = new THREE.CylinderGeometry(.025, .025, 3.1, 5); rod.translate(0, -1.55, 0);
  const box = new THREE.CylinderGeometry(.09, .09, .5, 8); box.translate(0, -.1, 0);
  const t = new THREE.CylinderGeometry(.04, .04, .62, 6); t.rotateZ(Math.PI / 2); t.translate(.24, -3.1, 0);
  return mergeGeometries([colorGeo(rod, '#9aa0a8'), colorGeo(box, '#d8402f'), colorGeo(t, '#2a2f37')].map(g => g.index ? g.toNonIndexed() : g));
}
function towerGeo(h) {
  const leg = new THREE.CylinderGeometry(.35, .55, h, 8); leg.translate(0, h / 2, 0);
  const cross = new THREE.BoxGeometry(6.4, .45, .55); cross.translate(0, h, 0);
  const sheaveA = new THREE.BoxGeometry(1.6, .3, .3); sheaveA.translate(2.6, h + .1, 0); const sheaveB = sheaveA.clone(); sheaveB.translate(-5.2, 0, 0);
  const mg = a => mergeGeometries(a.map(g => g.index ? g.toNonIndexed() : g)); return [mg([colorGeo(leg, '#8c949c')]), mg([colorGeo(cross, '#7d858d'), colorGeo(sheaveA, '#3a3f45'), colorGeo(sheaveB, '#3a3f45')])];   // mast (stretched to the height it needs) and head
}
function station(w, d, h, wall, roof) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(wall, .8)); b.position.y = h / 2; g.add(b);
  const r = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, .5, d + 1.2), M(roof, .7)); r.position.y = h + .25; g.add(r);
  const snow = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, .25, d + 1.1), M('#f4f7fb', .9)); snow.position.y = h + .6; g.add(snow);
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true });
  return g;
}
function chalet(w, d, h, wall = '#6b4a30', stone = false, opts = {}) {
  const g = new THREE.Group(), base = h * .4, top = h * .6;
  const wood = woodTex().clone(); wood.needsUpdate = true; wood.repeat.set(w / 4, top / 4);
  const st = stoneTex().clone(); st.needsUpdate = true; st.repeat.set(w / 3, base / 2);
  const baseM = new THREE.Mesh(new THREE.BoxGeometry(w, base, d), MT({ map: st, color: stone ? '#bdb6ad' : '#a8a198' })); baseM.position.y = base / 2; g.add(baseM);
  const up = new THREE.Mesh(new THREE.BoxGeometry(w - .3, top, d - .3), MT({ map: wood, color: wall })); up.position.y = base + top / 2; g.add(up);
  // gabled roof with big overhang + snow cap
  const ov = 1.4, rh = Math.min(w, d) * .38, sh = new THREE.Shape(); sh.moveTo(-w / 2 - ov, 0); sh.lineTo(0, rh); sh.lineTo(w / 2 + ov, 0); sh.lineTo(w / 2 + ov, -.35); sh.lineTo(0, rh - .35); sh.lineTo(-w / 2 - ov, -.35); sh.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: d + ov * 2, bevelEnabled: false }), MT({ color: opts.roof || '#4a3424', roughness: .8 })); roof.position.set(0, h, -d / 2 - ov); g.add(roof);
  const ss = new THREE.Shape(); ss.moveTo(-w / 2 - ov - .05, .02); ss.lineTo(0, rh + .32); ss.lineTo(w / 2 + ov + .05, .02); ss.lineTo(0, rh - .02); ss.closePath();
  const snow = new THREE.Mesh(new THREE.ExtrudeGeometry(ss, { depth: d + ov * 2 + .1, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 2 }), MT({ color: '#f7f9fc', roughness: .95 })); snow.position.set(0, h, -d / 2 - ov - .05); g.add(snow);
  // gable end: dark timber triangle with a window
  for (const s of [-1, 1]) { const gs = new THREE.Shape(); gs.moveTo(-w / 2 + .15, 0); gs.lineTo(0, rh - .2); gs.lineTo(w / 2 - .15, 0); gs.closePath(); const ge = new THREE.Mesh(new THREE.ShapeGeometry(gs), MT({ map: wood, color: wall })); ge.position.set(0, h, s * (d / 2 - .14)); if (s < 0) ge.rotation.y = Math.PI; g.add(ge); }
  // windows with frames + shutters on both long sides, door, balcony on the front
  const frameM = MT({ color: '#f1ece2' }), glassM = new THREE.MeshStandardMaterial({ color: '#2c3a46', roughness: .15, metalness: .4, emissive: '#ffb75a', emissiveIntensity: .12 }), shutM = MT({ color: opts.shutter || '#2f4a2a' });
  const nW = Math.max(2, Math.floor(w / 3.2));
  for (const s of [-1, 1]) for (let i = 0; i < nW; i++) for (const [fy, sc] of [[base + top * .5, 1], [base * .55, .8]]) {
    if (sc < 1 && i === Math.floor(nW / 2) && s > 0) continue;
    const x = -w / 2 + (i + .5) * w / nW, zz = s * (d / 2 - .1);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1.25 * sc, 1.35 * sc, .12), frameM); fr.position.set(x, fy, zz + s * .02); g.add(fr);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(1.0 * sc, 1.1 * sc, .14), glassM); gl.position.set(x, fy, zz + s * .03); g.add(gl);
    for (const k of [-1, 1]) { const sh2 = new THREE.Mesh(new THREE.BoxGeometry(.5 * sc, 1.3 * sc, .08), shutM); sh2.position.set(x + k * .9 * sc, fy, zz + s * .05); g.add(sh2); }
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, .2), MT({ map: wood, color: '#5a3a1f' })); door.position.set(0, 1.15, d / 2); g.add(door);
  // balcony
  const bal = new THREE.Group(); bal.position.set(0, base + .05, d / 2 + .9); g.add(bal);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(w * .8, .18, 1.8), MT({ map: wood, color: '#7a5434' })); bal.add(deck);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(w * .8, .12, .12), MT({ color: '#5a3a1f' })); rail.position.set(0, 1.0, .85); bal.add(rail);
  for (let i = 0; i <= Math.floor(w * .8 / .35); i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.08, .9, .06), MT({ color: '#6b4526' })); b.position.set(-w * .4 + i * .35, .5, .85); bal.add(b); }
  for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(.2, base + .1, .2), MT({ color: '#5a3a1f' })); post.position.set(s * w * .38, -base / 2, .8); bal.add(post); }
  // chimney + sign
  const ch = new THREE.Mesh(new THREE.BoxGeometry(.8, 2.2, .8), MT({ map: st, color: '#a59d93' })); ch.position.set(w * .25, h + rh * .6, -d * .15); g.add(ch);
  const chs = new THREE.Mesh(new THREE.BoxGeometry(.95, .25, .95), MT({ color: '#f7f9fc' })); chs.position.set(w * .25, h + rh * .6 + 1.15, -d * .15); g.add(chs);
  if (opts.sign) {   // board sized to the name: never squeezed, never wider than the wall
    const cv = document.createElement('canvas'), c2 = cv.getContext('2d'), font = '800 64px Inter, sans-serif'; c2.font = font;
    const tw = Math.ceil(c2.measureText(opts.sign).width); cv.width = tw + 96; cv.height = 128;
    c2.fillStyle = '#3b2414'; c2.fillRect(0, 0, cv.width, 128); c2.strokeStyle = '#e8c66a'; c2.lineWidth = 6; c2.strokeRect(8, 8, cv.width - 16, 112);
    c2.font = font; c2.fillStyle = '#f6e7c8'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(opts.sign, cv.width / 2, 68);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    let sh = .95, sw = sh * cv.width / 128; if (sw > w * .82) { sw = w * .82; sh = sw * 128 / cv.width; }
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshStandardMaterial({ map: t, roughness: .7 })); sg.position.set(0, base + top * .86, d / 2 + .04); g.add(sg); }
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true });
  g.userData.still = true; return g;
}
function hotel(w, d, floors, wall, win) {
  const g = new THREE.Group(), fh = 3.1, h = floors * fh;
  const ft = facadeTex('fac' + wall + floors, wall, win, 4, 4, true).clone(); ft.needsUpdate = true; ft.repeat.set(w / 12, floors / 4);
  const ft2 = ft.clone(); ft2.needsUpdate = true; ft2.repeat.set(d / 12, floors / 4);
  const em = facadeGlow('glow' + floors, 4, 4).clone(); em.needsUpdate = true; em.repeat.copy(ft.repeat); const em2 = em.clone(); em2.needsUpdate = true; em2.repeat.copy(ft2.repeat);
  const side = MT({ map: ft2, emissive: '#ffb75a', emissiveMap: em2, emissiveIntensity: .1 }), front = MT({ map: ft, emissive: '#ffb75a', emissiveMap: em, emissiveIntensity: .1 }), roofM = MT({ color: '#5b4636' });
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, roofM, roofM, front, front]); b.position.y = h / 2; g.add(b);
  const st = stoneTex().clone(); st.needsUpdate = true; st.repeat.set(w / 3, 1.5);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + .2, 2.4, d + .2), MT({ map: st, color: '#b8b0a6' })); plinth.position.y = 1.2; g.add(plinth);
  const rh = d * .32, sh = new THREE.Shape(); sh.moveTo(-d / 2 - 1.2, 0); sh.lineTo(0, rh); sh.lineTo(d / 2 + 1.2, 0); sh.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: w + 2, bevelEnabled: false }), MT({ color: '#f5f8fc', roughness: .95 })); roof.rotation.y = Math.PI / 2; roof.position.set(-w / 2 - 1, h, 0); g.add(roof);
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true });
  g.userData.still = true; return g;
}
// lift terminal: open bay facing the line, big roof, bullwheel the cabins/chairs swing around
// Yastrebets top station, after the photos: a long cream box with ribbed cladding and olive stripe bands on steel stilts,
// flat roof with railings and antennas, lattice-block wall + teahouse under it, open steel bay for the cabins, portal tower outside.
function canvasTex(w, h, draw, rx = 1, ry = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; }
// PistenBully-style rescue snowcat ("Ambulanz"), after the photos at the gondola top: black rubber tracks with steel cleats
// and road wheels, red hull, cab with a raked windscreen up front, the tall rescue box behind, yellow 12-way blade.
function snowcat() {
  const g = new THREE.Group(), red = MT({ color: '#c8231a', roughness: .38, metalness: .15 }), dark = MT({ color: '#161718', roughness: .85 }), steel = MT({ color: '#8d949b', metalness: .7, roughness: .35 }),
    glass = MT({ color: '#13202c', roughness: .05, metalness: .75, side: THREE.DoubleSide }), white = MT({ color: '#f4f5f6', roughness: .5 }), yellow = MT({ color: '#f2b705', roughness: .45, metalness: .2 }), black = MT({ color: '#222426', roughness: .6 });
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, par = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  const ext = (pts, depth, m, x, bev = .04) => { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) s.lineTo(q[0], q[1]); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2 }); geo.rotateY(-Math.PI / 2); geo.translate(depth / 2, 0, 0); return add(geo, m, x, 0, 0); };   // profile in (z, y), extruded across x
  // tracks: stadium belt + cleats + road wheels + drive sprocket
  const TL = 5.2, TH = 1.0, R = TH / 2;
  for (const sx of [-1, 1]) {
    const tr = new THREE.Group(); tr.position.x = sx * 1.38; g.add(tr);
    const belt = new THREE.Shape(); belt.moveTo(-TL / 2 + R, 0); belt.lineTo(TL / 2 - R, 0); belt.absarc(TL / 2 - R, R, R, -Math.PI / 2, Math.PI / 2); belt.lineTo(-TL / 2 + R, TH); belt.absarc(-TL / 2 + R, R, R, Math.PI / 2, Math.PI * 1.5);
    const bg = new THREE.ExtrudeGeometry(belt, { depth: 1.22, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 1, curveSegments: 14 }); bg.rotateY(-Math.PI / 2); bg.translate(.61, 0, 0); add(bg, dark, 0, 0, 0, 0, 0, 0, tr);
    // steel cleats on the top and bottom runs
    const cg = new THREE.BoxGeometry(1.28, .05, .07), n = 18, cl = new THREE.InstancedMesh(cg, steel, n * 2), m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { const z = -TL / 2 + R + (i + .5) * (TL - 2 * R) / n; cl.setMatrixAt(i, m4.makeTranslation(0, -.02, z)); cl.setMatrixAt(n + i, m4.makeTranslation(0, TH + .02, z)); }
    cl.castShadow = true; tr.add(cl);
    // road wheels + sprocket on the outer face
    for (let i = 0; i < 5; i++) { const z = -1.9 + i * .95, wh = add(new THREE.CylinderGeometry(.33, .33, .08, 20), MT({ color: '#2c2f33', roughness: .5, metalness: .4 }), sx * .64, .38, z, 0, 0, Math.PI / 2, tr); add(new THREE.CylinderGeometry(.12, .12, .1, 12), steel, sx * .66, .38, z, 0, 0, Math.PI / 2, tr); }
    const sp = add(new THREE.CylinderGeometry(.42, .42, .1, 10), steel, sx * .64, R, -TL / 2 + R, 0, 0, Math.PI / 2, tr);
    for (let k = 0; k < 10; k++) { const th = k / 10 * Math.PI * 2; add(new THREE.BoxGeometry(.1, .14, .1), steel, sx * .64, R + Math.cos(th) * .45, -TL / 2 + R + Math.sin(th) * .45, th, 0, 0, tr); }
    // red fender over the belt
    const fd = ext([[-2.75, 1.08], [2.55, 1.08], [2.85, .95], [2.85, 1.16], [-2.75, 1.16]], 1.34, red, sx * 1.38, .02);
  }
  // hull between the tracks
  ext([[-2.5, .35], [2.3, .35], [2.75, .7], [2.75, 1.15], [-2.6, 1.15]], 1.5, MT({ color: '#2a2d30', roughness: .7 }), 0, .05);
  // cab up front: raked windscreen, side windows, white pillars
  const cab = [[.75, 1.15], [2.55, 1.15], [2.6, 1.75], [2.15, 2.72], [.75, 2.8]];
  ext(cab, 2.3, red, 0, .06);
  const ws = add(new THREE.PlaneGeometry(2.05, 1.02), glass, 0, 2.24, 2.42, -.86);                          // windscreen
  for (const sx of [-1, 1]) {
    const sw = new THREE.Shape(); sw.moveTo(.9, 1.85); sw.lineTo(2.45, 1.85); sw.lineTo(2.08, 2.62); sw.lineTo(.9, 2.66);
    const sg = new THREE.ShapeGeometry(sw); sg.rotateY(sx * -Math.PI / 2); const s = add(sg, glass, sx * 1.22, 0, 0); s.castShadow = false;
    add(new THREE.BoxGeometry(.04, .85, .06), white, sx * 1.235, 2.24, 1.55);                               // door pillar
    add(new THREE.BoxGeometry(.06, .04, 1.2), steel, sx * 1.24, 1.5, 1.6);                                 // step
    const arm = add(new THREE.CylinderGeometry(.02, .02, .45, 6), black, sx * 1.4, 2.5, 2.25, 0, 0, Math.PI / 2); add(new THREE.BoxGeometry(.06, .3, .2), black, sx * 1.62, 2.45, 2.25);   // mirrors
  }
  add(new THREE.BoxGeometry(2.15, .07, .05), white, 0, 1.73, 2.6);                                          // wiper line
  // light bar on the cab roof: blue beacons for the rescue cat + work lights
  add(new THREE.BoxGeometry(1.9, .14, .32), black, 0, 2.9, 1.65);
  for (const sx of [-.78, .78]) add(new THREE.CylinderGeometry(.12, .14, .22, 14), MT({ color: '#2a6bff', emissive: '#2a6bff', emissiveIntensity: .9, roughness: .2 }), sx, 3.07, 1.65);
  for (const sx of [-.35, 0, .35]) add(new THREE.BoxGeometry(.24, .17, .1), MT({ color: '#fffbe6', emissive: '#fff3c0', emissiveIntensity: .4 }), sx, 2.92, 1.83);
  // the tall rescue box behind the cab
  const box = [[-2.85, 1.15], [.72, 1.15], [.72, 3.0], [-2.7, 3.0], [-2.85, 2.85]];
  ext(box, 2.56, red, 0, .07);
  add(new THREE.BoxGeometry(2.6, .07, 3.6), white, 0, 3.07, -1.05);                                         // roof
  for (const sx of [-1, 1]) {
    for (const z of [-.25, -1.25]) add(new THREE.PlaneGeometry(.85, .55), glass, sx * 1.36, 2.5, z, 0, sx * Math.PI / 2);
    add(new THREE.PlaneGeometry(3.4, .14), white, sx * 1.355, 1.55, -1.05, 0, sx * Math.PI / 2);                       // white stripe
    const t = canvasTex(512, 96, (c, w2, h2) => { c.clearRect(0, 0, w2, h2); c.fillStyle = '#fff'; c.font = 'italic 900 76px Inter, sans-serif'; c.textBaseline = 'middle'; c.fillText('Ambulanz', 6, h2 / 2 + 4); });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1, 1);
    add(new THREE.PlaneGeometry(2.3, .43), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .5 }), sx * 1.36, 1.95, -1.05, 0, sx * Math.PI / 2);
    const cr = canvasTex(64, 64, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill(); c.fillStyle = '#d71920'; c.fillRect(24, 10, 16, 44); c.fillRect(10, 24, 44, 16); });
    cr.wrapS = cr.wrapT = THREE.ClampToEdgeWrapping; cr.repeat.set(1, 1); add(new THREE.PlaneGeometry(.5, .5), new THREE.MeshStandardMaterial({ map: cr, transparent: true }), sx * 1.36, 2.5, -2.25, 0, sx * Math.PI / 2);
  }
  // rear door with window, ladder, orange beacon and roof rack
  add(new THREE.PlaneGeometry(1.1, 1.5), MT({ color: '#b51f17', roughness: .4 }), 0, 2.05, -2.93, 0, Math.PI); add(new THREE.PlaneGeometry(.7, .45), glass, 0, 2.45, -2.94, 0, Math.PI);
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(.7, .04, .14), steel, 0, .55 + i * .28, -3.0);
  add(new THREE.CylinderGeometry(.11, .13, .2, 12), MT({ color: '#ff8a00', emissive: '#ff6a00', emissiveIntensity: .7 }), .9, 3.2, -2.4);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(.04, .04, 3.2), steel, sx * 1.1, 3.25, -1.05); for (const z of [-2.5, -1.05, .4]) add(new THREE.BoxGeometry(2.2, .04, .04), steel, 0, 3.25, z);
  add(new THREE.CylinderGeometry(.05, .05, .7, 8), black, -.95, 3.3, .55);                                   // exhaust stack
  // 12-way blade: curved yellow mouldboard with side wings, push frame and tilt rams
  const bl = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, 4.3, 24, 1, true, Math.PI * .15, Math.PI * .7), yellow); bl.material.side = THREE.DoubleSide; bl.rotation.z = Math.PI / 2; bl.position.set(0, .66, 3.55); bl.castShadow = true; g.add(bl);
  add(new THREE.BoxGeometry(4.35, .08, .14), steel, 0, .08, 3.33);                                          // cutting edge
  for (const sx of [-1, 1]) { const wg = add(new THREE.BoxGeometry(.06, 1.0, .75), yellow, sx * 2.17, .62, 3.25, 0, sx * .25, 0); }
  for (const sx of [-.85, .85]) { add(new THREE.BoxGeometry(.14, .14, 1.1), black, sx, .55, 2.95); add(new THREE.CylinderGeometry(.06, .06, .9, 8), steel, sx * .6, 1.0, 2.9, .9, 0, 0); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function gondolaTop(T, p, yaw) {
  const g = new THREE.Group(); g.position.copy(p); g.rotation.y = yaw; g.updateMatrixWorld();
  const clad = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#e8e1c9'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { c.fillStyle = 'rgba(80,70,40,.14)'; c.fillRect(x, 0, 2, h); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + 3, 0, 1, h); }
    for (const x of [90, 300, 420]) { c.fillStyle = 'rgba(110,112,82,.55)'; c.fillRect(x, 0, 46, h); for (let y = 0; y < h; y += 6) { c.fillStyle = 'rgba(60,60,40,.18)'; c.fillRect(x, y, 46, 2); } } }, 4, 1);
  const lattice = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#efeee9'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2a2a'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.beginPath(); c.arc(16 + x * 32, 16 + y * 32, 10, 0, 7); c.fill(); } }, 6, 1);
  const cladM = MT({ map: clad, roughness: .7 }), steel = MT({ color: '#8b9198', metalness: .55, roughness: .45 }), dark = MT({ color: '#2a2f36', roughness: .6 }), white = MT({ color: '#f4f5f7', roughness: .8 });
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const FX = -1, W = 14, Z0 = -32, Z1 = -4, Y0 = 2.8, Y1 = 10.6, cz = (Z0 + Z1) / 2, L = Z1 - Z0;
  // main body: four clad walls (front textured), floor, roof + snow, roof railings, antennas
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, Y1 - Y0, L), [cladM, cladM, white, dark, cladM, cladM]); body.position.set(0, (Y0 + Y1) / 2, cz); body.castShadow = body.receiveShadow = true; g.add(body);
  box(W + .6, .3, L + .6, MT({ color: '#c9ccd0' }), 0, Y1 + .15, cz); box(W + .2, .35, L + .2, white, 0, Y1 + .45, cz);
  for (const s of [-1, 1]) for (let z = Z0 + 2; z < Z0 + 16; z += 2) box(.06, 1.1, .06, steel, s * (W / 2 - .3), Y1 + 1.1, z);
  for (const s of [-1, 1]) box(.05, .05, 14, steel, s * (W / 2 - .3), Y1 + 1.6, Z0 + 9);
  for (const [x, z, h] of [[-6.3, -31, 4.5], [6.3, -31, 6], [6.3, -5, 3.5], [-6.3, -5, 5]]) /* antennas in the corners: the roof is rideable now */ { box(.12, h, .12, steel, x, Y1 + .6 + h / 2, z); const d = new THREE.Mesh(new THREE.SphereGeometry(.45, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), white); d.rotation.x = Math.PI / 2; d.position.set(x + .3, Y1 + h * .7, z); g.add(d); }
  // banners on the long side facing the snow (+x) and the station name by the bay
  const banner = (txt, sub, bg, fg, wdt, z, y) => { const t = canvasTex(1024, 320, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = '#d8d8d8'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 120px Inter, sans-serif'; c.fillText(txt, w / 2, sub ? 130 : h / 2, w - 80); if (sub) { c.font = '800 64px Inter, sans-serif'; c.fillText(sub, w / 2, 240, w - 80); } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wdt, wdt * .3125), new THREE.MeshStandardMaterial({ map: t, roughness: .7 })); m.position.set(FX * (W / 2 + .05), y, z); m.rotation.y = FX * Math.PI / 2; g.add(m); };
  banner('BOROVETS', 'RILA MOUNTAIN', '#f2f3f5', '#1f2a44', 11, -22, 7.2);
  banner('ЗАРЕДИ ЛИФТ КАРТА', 'ОНЛАЙН · MY BOROVETS', '#1d2b3a', '#ffffff', 9, -11, 7.2);
  banner('YASTREBETZ', 'GONDOLA · 2369 m', '#e9ecef', '#2a3a5a', 5.4, -5.6, 8.6);
  // ground floor: steel stilts to the slope, lattice-block wall, teahouse entrance and terrace
  const toWorld = v => v.clone().applyMatrix4(g.matrixWorld), toLocalY = (x, z) => { const wv = toWorld(new THREE.Vector3(x, 0, z)); return T.heightAt(wv.x, wv.z) - p.y; };
  for (const s of [-1, 1]) for (let z = Z0 + 1; z <= Z1; z += 4.6) { const gy = Math.min(toLocalY(s * (W / 2 - .4), z), Y0 - .3), h = Y0 - gy + .4; box(.3, h, .3, steel, s * (W / 2 - .4), gy + h / 2 - .2, z); }
  const latt = new THREE.Mesh(new THREE.PlaneGeometry(14, Y0), MT({ map: lattice, roughness: .9 })); latt.position.set(FX * (W / 2 - .6), Y0 / 2, -24); latt.rotation.y = FX * Math.PI / 2; g.add(latt);
  box(.3, 2.4, 3.2, white, FX * (W / 2 - .3), 1.2, -14.5); box(.3, 2.4, 3.2, white, FX * (W / 2 - .3), 1.2, -10.5);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), MT({ color: '#1c2026', roughness: .2, metalness: .4 })); door.position.set(FX * (W / 2 - .45), 1.1, -12.5); door.rotation.y = FX * Math.PI / 2; g.add(door);
  const tea = canvasTex(512, 96, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f3d8a'; c.font = '900 40px Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TEA HOUSE · GONDOLA YASTREBETS', w / 2, h / 2, w - 20); });
  const ts = new THREE.Mesh(new THREE.PlaneGeometry(4.2, .8), new THREE.MeshStandardMaterial({ map: tea })); ts.position.set(FX * (W / 2 - .1), 2.5, -12.5); ts.rotation.y = FX * Math.PI / 2; g.add(ts);
  const wood = MT({ color: '#8a5a32', roughness: .9 });
  for (let i = 0; i < 6; i++) { const x = FX * (W / 2 + 2.4 + (i % 2) * 2.6), z = -19 - ((i / 2) | 0) * 3.4, gy = toLocalY(x, z);
    box(.8, .07, 1.9, wood, x, gy + .76, z); for (const s of [-1, 1]) { box(.28, .06, 1.9, wood, x + s * .65, gy + .44, z); for (const e of [-1, 1]) { box(.06, .76, .06, wood, x + s * .3, gy + .38, z + e * .8); box(.05, .44, .05, wood, x + s * .65, gy + .22, z + e * .8); } } }
  // open steel bay at the line end: roof, side frames, dark back, platform, bullwheel inside
  box(W, .5, 11, MT({ color: '#c9ccd0' }), 0, 9.3, 1.5); box(W - .4, .3, 10.8, white, 0, 9.7, 1.5);
  for (const s of [-1, 1]) { for (const z of [-3.6, 1, 6.6]) box(.35, 9.2, .35, steel, s * (W / 2 - .2), 4.6, z); box(.25, .25, 10.6, steel, s * (W / 2 - .2), 8.6, 1.5); box(.2, .2, 10.6, steel, s * (W / 2 - .2), 2.2, 1.5);
    for (const z of [-1.3, 3.8]) { const br = box(.15, 6.8, .15, steel, s * (W / 2 - .2), 5.4, z); br.rotation.x = .55; }
    const up = new THREE.Mesh(new THREE.BoxGeometry(.2, 3, 10.6), cladM); up.position.set(s * (W / 2 - .15), 7.2, 1.5); g.add(up); }
  box(W - .6, 6.2, .3, dark, 0, 5.6, -3.9);
  box(W - 1, .25, 8.5, MT({ color: '#6b7178' }), 0, 1.6, .8); for (const s of [-1, 1]) box(.05, 1, 8.5, steel, s * 2.2, 2.2, .8);
  const bw = new THREE.Group(); bw.position.set(0, 5.6 + .35, 0); g.add(bw);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.6, .12, 8, 40), MT({ color: '#ffd23a', metalness: .3 })); rim.rotation.x = Math.PI / 2; bw.add(rim);
  for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(5.2, .08, .12), steel); sp.rotation.y = i * Math.PI / 6; bw.add(sp); }
  // portal tower outside the bay: two lattice legs, cross beam with sheaves, concrete counterweight
  const PZ = 26, PY = toLocalY(0, PZ), top = 9.6 + PY;
  { const K = kit().at(new THREE.Matrix4().makeTranslation(0, PY, PZ)), h = top - PY + .5, V3 = (x, y, z) => new THREE.Vector3(x, y, z);   // cables at x = ±2.6
    for (const e of [-1, 1]) { K.mast([V3(e * 1.75, -.6, 0), .3, 1.15], [V3(e * 1.2, h - 1.5, 0), .26, .5], .15, .08, 1.3); K.sheaves(e * 2.6, h - .02, -.12, e, 8, .26); K.bar(V3(e * 2.1, h - .6, .5), V3(e * 2, h + 1, .5), .08).bar(V3(e * 2.1, h - .6, -.5), V3(e * 2, h + 1, -.5), .08).bar(V3(e * 2, h + 1, -.9), V3(e * 2, h + 1, .9), .08); }
    K.truss(-2.15, 2.15, h - .6, .9, 1.0, 8); for (const z of [-.7, .7]) { K.bar(V3(-2.1, h - .5, z), V3(2.1, h - .5, z), .4, '#8f979d', .05); for (const y of [.55, 1.05]) K.bar(V3(-2.1, h - .5 + y, z * 1.25), V3(2.1, h - .5 + y, z * 1.25), .045, '#8f979d'); for (const x of [-2.1, -.7, .7, 2.1]) K.bar(V3(x, h - .5, z * 1.25), V3(x, h + .55, z * 1.25), .045, '#8f979d'); }
    K.wheel(.35, h + .15, 0, .62, .14, 18); K.block(0, 2.4, 0, 1.9, 3.4, 1.3, '#a39d95'); for (const x of [-.5, .5]) K.wheel(x, 4.55, 0, .45, .1, 14); g.add(K.mesh(steelMat())); }
  // the red Ambulanz snowcat parked on the plateau
  const cat = snowcat(); cat.position.set(FX * (W / 2 + 17), toLocalY(FX * (W / 2 + 17), -12), -12); cat.rotation.y = .55; g.add(cat);   // parked clear of the terrace
  // terrace tables: hand the bench seats to the crowd code so people can sit and eat (world space)
  const seats = [];
  for (let i = 0; i < 6; i++) { const x = FX * (W / 2 + 2.4 + (i % 2) * 2.6), z = -19 - ((i / 2) | 0) * 3.4, gy0 = toLocalY(x, z);
    for (const s of [-1, 1]) for (const dz of [-.5, .5]) { const v = new THREE.Vector3(x + s * .65, gy0 + .47, z + dz).applyMatrix4(g.matrixWorld); seats.push({ p: v, yaw: yaw + (s < 0 ? Math.PI / 2 : -Math.PI / 2), table: new THREE.Vector3(x, gy0 + .79, z + dz).applyMatrix4(g.matrixWorld) }); } }
  const chat = [[FX * (W / 2 + 9), -31, 3], [FX * (W / 2 + 3), -34, 2]].map(([x, z, n]) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld); return [v.x, v.z, n]; });
  g.userData = { bw, L: 0, seats, chat };
  return g;
}
// Yastrebets gondola bottom station (1315 m), after the photos: big yellow corrugated hall with olive stripe bands,
// blue lettering, grey gabled entrance canopy with WC / ВХОД ENTER, blue plinth, roof billboard, lamps, railings, car park.
function gondolaBase(T, p, yaw) {
  const g = new THREE.Group(); g.position.copy(p); g.rotation.y = yaw; g.updateMatrixWorld();
  const FX = 1, W = 22, Z0 = -21, Z1 = 5, EH = 9.5, cz = (Z0 + Z1) / 2, L = Z1 - Z0;
  const gy = (x, z) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld); return T.heightAt(v.x, v.z) - p.y; };
  let yb = 0; for (const x of [-W / 2, 0, W / 2]) for (const z of [Z0, cz, Z1]) yb = Math.min(yb, gy(x, z)); yb -= .6;
  const clad = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#e9d98c'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { c.fillStyle = 'rgba(90,75,20,.16)'; c.fillRect(x, 0, 2, h); c.fillStyle = 'rgba(255,255,230,.4)'; c.fillRect(x + 4, 0, 1, h); }
    for (const x of [40, 230, 380]) { const gr = c.createLinearGradient(x, 0, x + 60, 0); gr.addColorStop(0, 'rgba(120,112,50,.15)'); gr.addColorStop(.5, 'rgba(110,104,45,.55)'); gr.addColorStop(1, 'rgba(120,112,50,.15)'); c.fillStyle = gr; c.fillRect(x, 0, 60, h); } }, 5, 1);
  const cladM = MT({ map: clad, roughness: .65 }), blueM = MT({ color: '#6f84a6', roughness: .7 }), steel = MT({ color: '#9aa1a8', metalness: .5, roughness: .45 }), white = MT({ color: '#f4f6f8', roughness: .8 }), glass = MT({ color: '#203040', roughness: .08, metalness: .6 }), frame = MT({ color: '#2a56b8', roughness: .4 });
  const box = (w, h, d, m, x, y, z, par = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  const plane = (tex, w, h, x, y, z, ry, basic) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic ? new THREE.MeshBasicMaterial({ map: tex, transparent: true }) : new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .7 })); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
  const textTex = (w, h, draw) => { const t = canvasTex(w, h, draw); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1, 1); return t; };
  // hall body + blue plinth on the facade side + low gable roof with snow
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, EH - yb, L), cladM); body.position.set(0, (EH + yb) / 2, cz); body.castShadow = body.receiveShadow = true; g.add(body);
  box(.3, 2.6 - yb, L - .2, blueM, FX * (W / 2 + .1), (2.6 + yb) / 2, cz);
  const roofShape = new THREE.Shape(); roofShape.moveTo(-W / 2 - .6, 0); roofShape.lineTo(0, 1.8); roofShape.lineTo(W / 2 + .6, 0); roofShape.lineTo(-W / 2 - .6, 0);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: L + 1.2, bevelEnabled: false }), MT({ color: '#f6f8fb', roughness: .95 })); roof.position.set(0, EH, Z0 - .6); roof.castShadow = roof.receiveShadow = true; g.add(roof);
  box(W + 1.3, .35, L + 1.3, MT({ color: '#c8ccd0' }), 0, EH - .1, cz);
  for (const s of [-1, 1]) box(.18, .18, L, MT({ color: '#b9bec4', metalness: .4 }), s * (W / 2 + .5), EH - .35, cz);   // gutters
  // the line end: dark open bay where cabins come in, platform inside, bullwheel
  box(10, 6.6, .4, MT({ color: '#1d242c', roughness: .8 }), 0, 4.8, Z1 + .05);
  box(11, .5, 1.4, steel, 0, 8.3, Z1 + .5); for (const s of [-1, 1]) box(.4, 8, .4, steel, s * 5.3, 4, Z1 + .5);
  box(8, .3, 7, MT({ color: '#6b7178' }), 0, 1.4, Z1 - 3.2);
  const bw = new THREE.Group(); bw.position.set(0, 5.6, 0); g.add(bw);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.6, .14, 8, 40), MT({ color: '#ffd23a', metalness: .35 })); rim.rotation.x = Math.PI / 2; bw.add(rim);
  for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(5.2, .08, .12), steel); sp.rotation.y = i * Math.PI / 6; bw.add(sp); }
  // facade lettering
  const name = textTex(2048, 220, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#1f3f9e'; c.font = 'italic 900 150px Inter, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.save(); c.transform(1, 0, -.18, 1, 20, 0); c.fillText('YASTREBETZ GONDOLA – 1315 m', w / 2, h / 2, w - 80); c.restore(); });
  plane(name, 20, 2.15, FX * (W / 2 + .03), 7.6, cz + 1, FX * Math.PI / 2);
  const ticket = textTex(512, 180, (c, w, h) => { c.fillStyle = '#f3f5f8'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8202a'; c.font = '900 56px Inter, sans-serif'; c.fillText('КАСА БИЛЕТИ', 34, 70); c.fillText('TICKET OFFICE', 34, 140); c.strokeStyle = '#2a56b8'; c.lineWidth = 12; c.beginPath(); c.moveTo(450, 40); c.lineTo(450, 150); c.lineTo(420, 120); c.moveTo(450, 150); c.lineTo(480, 120); c.stroke(); });
  plane(ticket, 3.6, 1.27, FX * (W / 2 + .3), 1.6, Z1 - 3, FX * Math.PI / 2);
  const poster = (top, sub, bg, x0) => { const t = textTex(512, 400, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9fd0ff'); gr.addColorStop(1, '#e8f4ff'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#7a8fa8'; c.beginPath(); c.moveTo(0, 300); c.lineTo(140, 150); c.lineTo(230, 230); c.lineTo(360, 110); c.lineTo(512, 260); c.lineTo(512, 400); c.lineTo(0, 400); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(310, 160); c.lineTo(360, 110); c.lineTo(410, 160); c.fill(); c.fillStyle = bg; c.fillRect(0, 290, w, 110); c.fillStyle = '#fff'; c.font = '900 44px Inter, sans-serif'; c.fillText(top, 24, 340, w - 40); c.font = '700 28px Inter, sans-serif'; c.fillText(sub, 24, 380, w - 40); });
    plane(t, 5, 3.9, FX * (W / 2 + .03), 5.5, x0, FX * Math.PI / 2); };
  poster('OUTDOOR SPORTS', 'fun games & team building', '#1f3f9e', Z1 - 2.8); poster('SKI & BOARD RENTALS', 'gondola 1 · lessons', '#c8202a', Z1 - 8.2);
  // entrance: grey striped gable canopy with a snowflake star, blue-framed glass doors, WC / ВХОД ENTER
  const ez = Z0 + 6.5, ex = FX * (W / 2);
  const gable = textTex(512, 256, (c, w, h) => { c.fillStyle = '#7d858e'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 14) { c.fillStyle = '#5e6670'; c.fillRect(0, y, w, 5); } c.save(); c.translate(w / 2, h * .58); for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 4); c.fillStyle = ['#2a56b8', '#c8202a', '#2fa35a', '#f2b51c'][i]; c.beginPath(); c.moveTo(0, -78); c.lineTo(14, 0); c.lineTo(0, 78); c.lineTo(-14, 0); c.fill(); } c.restore(); });
  const gs = new THREE.Shape(); gs.moveTo(-5, 0); gs.lineTo(0, 3.2); gs.lineTo(5, 0); gs.lineTo(-5, 0);
  const gG = new THREE.ShapeGeometry(gs); gG.computeBoundingBox(); const uv = gG.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 5) / 10, uv.getY(i) / 3.2);
  const gm = new THREE.Mesh(gG, new THREE.MeshStandardMaterial({ map: gable, roughness: .8, side: THREE.DoubleSide })); gm.position.set(ex + FX * 3.6, 3.4, ez); gm.rotation.y = FX * Math.PI / 2; g.add(gm);
  for (const s of [-1, 1]) { const r = box(3.9, .2, 6, MT({ color: '#e7eaee', roughness: .5 }), ex + FX * 1.8, 5, ez + s * 2.45); r.rotation.x = s * .58; }
  for (const s of [-1, 1]) box(.5, 3.4 - yb, .5, blueM, ex + FX * 3.4, (3.4 + yb) / 2, ez + s * 4.6);
  box(.12, .7, 9.4, MT({ color: '#e0b35a', roughness: .6 }), ex + FX * .25, 3.05, ez);
  const lbl = (txt, wdt, z) => { const t = textTex(256, 96, (c, w, h) => { c.fillStyle = '#efe7d4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#444'; c.lineWidth = 5; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = '#222'; c.textAlign = 'center'; c.textBaseline = 'middle'; const ln = txt.split('|'); c.font = `900 ${ln.length > 1 ? 34 : 60}px Inter, sans-serif`; ln.forEach((l, i) => c.fillText(l, w / 2, h / 2 + (i - (ln.length - 1) / 2) * 38)); }); plane(t, wdt, wdt * .375, ex + FX * .33, 3.05, z, FX * Math.PI / 2); };
  lbl('WC', 1.3, ez + 2.3); lbl('ВХОД|ENTER', 1.6, ez - 2.1);
  for (const dz of [-3.3, -1.2, 1.2, 3.3]) { box(.08, 2.6, 1.9, glass, ex + FX * .2, 1.3, ez + dz); box(.12, 2.7, .12, frame, ex + FX * .22, 1.35, ez + dz - .98); box(.12, 2.7, .12, frame, ex + FX * .22, 1.35, ez + dz + .98); box(.12, .12, 2, frame, ex + FX * .22, 2.68, ez + dz); }
  for (const dz of [-6.4]) { box(.08, 1.9, 1.9, glass, ex + FX * .2, 1.5, ez + dz); box(.1, 2.1, .1, frame, ex + FX * .22, 1.5, ez + dz - .98); }
  // roof billboard (generic mountain scene) on steel legs, with lamps
  const bb = textTex(1024, 360, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4f8ed8'); gr.addColorStop(1, '#cfe4f7'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#5b6b55'; c.beginPath(); c.moveTo(0, 260); c.lineTo(260, 120); c.lineTo(420, 200); c.lineTo(640, 70); c.lineTo(860, 190); c.lineTo(1024, 140); c.lineTo(1024, 360); c.lineTo(0, 360); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(590, 110); c.lineTo(640, 70); c.lineTo(690, 110); c.fill(); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(0, 280, w, 80); c.fillStyle = '#1d2b3a'; c.font = 'italic 900 54px Inter, sans-serif'; c.fillText('RILA · SUMMER & WINTER', 30, 335); });
  const bbx = FX * (W / 2 - 2.5), bbz = cz - 2; plane(bb, 11, 3.9, bbx + FX * .06, EH + 4.6, bbz, FX * Math.PI / 2);
  box(.1, 3.9, 11, MT({ color: '#ffffff' }), bbx - FX * .02, EH + 4.6, bbz);
  for (const dz of [-4, 0, 4]) { box(.18, 3, .18, steel, bbx, EH + 1.6, bbz + dz); box(1.4, .08, .08, steel, bbx + FX * .7, EH + 6.8, bbz + dz); box(.3, .2, .4, MT({ color: '#222' }), bbx + FX * 1.4, EH + 6.7, bbz + dz); }
  // approach: path with blue railings, white-globe lamps, yellow signpost, benches
  const ax = ex + FX * 7;
  for (const s of [-1, 1]) { const z = ez + s * 1.9; for (let i = 0; i <= 4; i++) { const x = ex + FX * (4 + i * 1.6); box(.07, 1, .07, frame, x, gy(x, z) + .5, z); } box(6.6, .07, .07, frame, ex + FX * 7.2, (gy(ex + FX * 4, z) + gy(ex + FX * 10.4, z)) / 2 + 1, z); }
  for (const dz of [-12, 6]) { const x = ex + FX * 4, z = ez + dz, y0 = gy(x, z); box(.1, 4.2, .1, MT({ color: '#2b2b2b' }), x, y0 + 2.1, z); const gl = new THREE.Mesh(new THREE.SphereGeometry(.28, 14, 10), MT({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: .25 })); gl.position.set(x, y0 + 4.4, z); g.add(gl); }
  { const x = ax, z = ez - 4.5, y0 = gy(x, z); box(.12, 3.6, .12, steel, x, y0 + 1.8, z); const sg = textTex(256, 96, (c, w, h) => { c.fillStyle = '#f2c200'; c.beginPath(); c.moveTo(0, 0); c.lineTo(w - 40, 0); c.lineTo(w, h / 2); c.lineTo(w - 40, h); c.lineTo(0, h); c.fill(); c.fillStyle = '#1b1b1b'; c.font = '900 34px Inter, sans-serif'; c.fillText('КАБИНА', 22, 42); c.fillText('GONDOLA', 22, 80); }); const m = plane(sg, 1.7, .64, x, y0 + 3, z, FX * Math.PI / 2 + Math.PI / 2); m.material.side = THREE.FrontSide; const b = plane(textTex(256, 96, (c, w, h) => { c.fillStyle = '#f2c200'; c.beginPath(); c.moveTo(w, 0); c.lineTo(40, 0); c.lineTo(0, h / 2); c.lineTo(40, h); c.lineTo(w, h); c.fill(); c.fillStyle = '#1b1b1b'; c.font = '900 34px Inter, sans-serif'; c.fillText('КАБИНА', 48, 42); c.fillText('GONDOLA', 48, 80); }), 1.7, .64, x, y0 + 3, z, FX * Math.PI / 2 - Math.PI / 2); b.material.side = THREE.FrontSide; }
  const wood = MT({ color: '#7a5030', roughness: .9 });
  for (const dz of [-8, 9]) { const x = ex + FX * 3, z = ez + dz, y0 = gy(x, z); box(.5, .06, 1.8, wood, x, y0 + .46, z); box(.06, .45, 1.8, wood, x + FX * .25, y0 + .7, z); for (const e of [-.8, .8]) box(.45, .45, .06, MT({ color: '#2b2b2b' }), x, y0 + .22, z + e); }
  g.userData = { bw };
  return g;
}
// Yastrebets Express bottom station, after the photo: white rounded bullwheel cover with a dark glass band on a pylon,
// operator booth, red safety nets framing the queue, snow-laden wooden notice boards.
function expressBase(T, p, yaw) {
  const g = new THREE.Group(); g.position.copy(p); g.rotation.y = yaw; g.updateMatrixWorld();
  const white = MT({ color: '#f2f4f6', roughness: .45 }), glass = MT({ color: '#1b2a3a', roughness: .08, metalness: .65 }), steel = MT({ color: '#8f979f', metalness: .5, roughness: .45 }), dark = MT({ color: '#2b3036', roughness: .7 });
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const W = 7.6, H = 3.1, Y0 = 4.05, Z0 = -4.3, Z1 = 3.4, r = 1.1;
  const sh = new THREE.Shape(); sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(W / 2, H - r); sh.absarc(W / 2 - r, H - r, r, 0, Math.PI / 2); sh.lineTo(-W / 2 + r, H); sh.absarc(-W / 2 + r, H - r, r, Math.PI / 2, Math.PI); sh.lineTo(-W / 2, 0);
  const cover = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: Z1 - Z0, bevelEnabled: true, bevelThickness: .12, bevelSize: .12, bevelSegments: 3, curveSegments: 10 }), white); cover.position.set(0, Y0, Z0); cover.castShadow = cover.receiveShadow = true; g.add(cover);
  // glass band with white mullions all round (sides + both ends)
  const gy0 = Y0 + .45, gh = 1.75;
  for (const s of [-1, 1]) { box(.06, gh, Z1 - Z0 - .4, glass, s * (W / 2 + .13), gy0 + gh / 2, (Z0 + Z1) / 2); for (let z = Z0 + .2; z <= Z1 - .1; z += 1.25) box(.12, gh + .05, .12, white, s * (W / 2 + .16), gy0 + gh / 2, z); }
  for (const zz of [Z0 - .13, Z1 + .13]) { box(W - .6, gh, .06, glass, 0, gy0 + gh / 2, zz); for (let x = -W / 2 + .3; x <= W / 2 - .2; x += 1.2) box(.12, gh + .05, .12, white, x, gy0 + gh / 2, zz + Math.sign(zz) * .03); }
  box(W + .3, .14, Z1 - Z0 + .3, MT({ color: '#d8dde2' }), 0, Y0 - .02, (Z0 + Z1) / 2);
  box(W - .4, .28, Z1 - Z0 - .4, MT({ color: '#fbfcfe', roughness: .95 }), 0, Y0 + H + .22, (Z0 + Z1) / 2);    // snow on the roof
  // pylon + machinery, bullwheel just under the cover
  const gyL = (x, z) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld); return T.heightAt(v.x, v.z) - p.y; };
  const by = Math.min(gyL(0, -1.5), gyL(0, 1)) - .4; box(1.3, Y0 - by, 1.7, MT({ color: '#c9ced3', roughness: .8 }), 0, (Y0 + by) / 2, -1.2);
  box(3.2, .9, 3.4, dark, 0, Y0 - .45, -1); box(2.2, .5, 2.2, steel, 0, Y0 - 1.1, -1);
  const bw = new THREE.Group(); bw.position.set(0, 4.5, 0); g.add(bw);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.2, .12, 8, 40), MT({ color: '#ffcf3a', metalness: .35 })); rim.rotation.x = Math.PI / 2; bw.add(rim);
  for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(4.4, .08, .12), steel); sp.rotation.y = i * Math.PI / 6; bw.add(sp); }
  // little glass operator booth beside the boarding lane
  const ob = new THREE.Group(), ox = -W / 2 - 1.6, oz = 3.2; ob.position.set(ox, gyL(ox, oz), oz); g.add(ob);
  const B = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; ob.add(o); return o; };
  B(2.4, 1, 2.2, white, 0, .5, 0); B(2.3, 1.3, 2.1, glass, 0, 1.65, 0); for (const [x, z] of [[-1.15, -1.05], [1.15, -1.05], [-1.15, 1.05], [1.15, 1.05]]) B(.1, 1.3, .1, white, x, 1.65, z);
  B(2.7, .2, 2.5, white, 0, 2.4, 0); B(2.5, .25, 2.3, MT({ color: '#fbfcfe', roughness: .95 }), 0, 2.6, 0);
  g.userData = { bw };
  return g;
}
function snowRoofHut(w, d, h, opts = {}) {     // A-frame wooden notice board with a heavy snow cap
  const g = new THREE.Group(), wood = MT({ color: '#c98a3c', roughness: .8 }), dk = MT({ color: '#8a5a26', roughness: .8 }), snow = MT({ color: '#fbfcfe', roughness: .95 });
  const B = (bw, bh, bd, m, x, y, z, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); o.position.set(x, y, z); o.rotation.z = rz; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  for (const s of [-1, 1]) B(.16, h, .16, dk, s * (w / 2 - .1), h / 2, 0);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 192; const c = cv.getContext('2d'); c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, 256, 192); c.fillStyle = '#2f6db5'; c.fillRect(14, 14, 110, 160); c.fillStyle = '#fff'; c.fillRect(30, 40, 78, 4); c.fillRect(30, 60, 60, 4); c.fillStyle = '#9fc4e8'; c.fillRect(134, 14, 108, 100); c.fillStyle = '#333'; for (let i = 0; i < 6; i++) c.fillRect(140, 124 + i * 9, 90 - (i % 3) * 14, 3);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(w - .4, h * .55), new THREE.MeshStandardMaterial({ map: t, roughness: .8 })); board.position.set(0, h * .55, .09); g.add(board); B(w - .3, h * .6, .12, wood, 0, h * .55, 0);
  const rw = w / 2 + .35, rl = Math.hypot(rw, .9); for (const s of [-1, 1]) { B(rl, .1, d, wood, s * rw / 2, h + .45, 0, -s * Math.atan2(.9, rw)); B(rl + .1, .55, d + .3, snow, s * rw / 2, h + .78, 0, -s * Math.atan2(.9, rw)); }
  const cap = new THREE.Mesh(new THREE.SphereGeometry(.5, 12, 8), snow); cap.scale.set(1.2, .8, d * 1.1); cap.position.set(0, h + 1.05, 0); g.add(cap);
  return g;
}
function netTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = '#e0302a'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); x.lineTo(64, 64); x.moveTo(64, 0); x.lineTo(0, 64); x.stroke(); x.lineWidth = 5; x.beginPath(); x.moveTo(0, 2); x.lineTo(64, 2); x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function redNet(T, scene, a, b, h = 1.25) {     // a run of red safety netting between two ground points
  const g = new THREE.Group(), L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(L / 2.6)), tex = netTex(), post = MT({ color: '#d8261f', roughness: .6 });
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, x0 = a.x + (b.x - a.x) * t0, z0 = a.z + (b.z - a.z) * t0, x1 = a.x + (b.x - a.x) * t1, z1 = a.z + (b.z - a.z) * t1, y0 = T.heightAt(x0, z0), y1 = T.heightAt(x1, z1);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, z0, x1, y1, z1, x1, y1 + h, z1, x0, y0 + h, z0], 3)); const seg = L / n;
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, seg / .35, 0, seg / .35, h / .35, 0, h / .35], 2)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals();
    const tx = tex; const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tx, transparent: true, alphaTest: .3, side: THREE.DoubleSide })); g.add(m);
    const ps = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, h + .15, 6), post); ps.position.set(x0, y0 + (h + .15) / 2, z0); ps.castShadow = true; g.add(ps);
  }
  const pe = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, h + .15, 6), post); pe.position.set(b.x, T.heightAt(b.x, b.z) + (h + .15) / 2, b.z); g.add(pe);
  scene.add(g); return g;
}
function expressDressing(T, scene, l) {
  const lp = l.load.p, dir = l.dir, side = l.side, sg = l.load.sg, P = (a, s) => new THREE.Vector3(lp.x + dir.x * a + side.x * s, 0, lp.z + dir.z * a + side.z * s);
  // queue corral under the up-line: open at the plaza end (the entrance, with flared wings), leading to the boarding spot
  // where the chairs swing round the bullwheel and scoop you up from behind. side*s: 0 = up cable, -4.4 = down cable.
  const sd = 1;
  redNet(T, scene, P(-18, 3.2 * sd), P(1.5, 3.2 * sd)); redNet(T, scene, P(-18, 3.2 * sd), P(-22, 6.8 * sd));
  redNet(T, scene, P(-18, -1.8 * sd), P(-2.5, -1.8 * sd)); redNet(T, scene, P(-18, -1.8 * sd), P(-22, -5.4 * sd));
  // two snow-capped notice boards beside the corral
  for (const [a, s] of [[-9, 6.4], [-13, 6.6]]) { const hb = snowRoofHut(2.4, 1.1, 2.1), q = P(a, s); hb.position.set(q.x, T.heightAt(q.x, q.z) - .1, q.z); hb.rotation.y = Math.atan2(-side.x, -side.z); scene.add(hb); }
}
function woodKiosk() {     // brown timber ticket kiosk with a window band and a flat snowy roof
  const g = new THREE.Group(), wood = MT({ color: '#9a5a2c', roughness: .8 }), dk = MT({ color: '#5e3418', roughness: .8 }), glass = MT({ color: '#20303f', roughness: .1, metalness: .5 }), snow = MT({ color: '#fbfcfe', roughness: .95 });
  const B = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  B(7, 2.8, 3, wood, 0, 1.4, 0); for (let x = -3; x <= 3; x += 1.2) B(1, 1.1, .06, glass, x + .5, 1.75, 1.52);
  for (let x = -3.5; x <= 3.6; x += 1.2) B(.12, 1.3, .1, dk, x, 1.75, 1.55); B(7.1, .14, .2, dk, 0, 1.15, 1.56);
  B(7.8, .35, 3.8, dk, 0, 2.95, 0); B(7.6, .3, 3.6, snow, 0, 3.25, 0);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 80; const c = cv.getContext('2d'); c.fillStyle = '#f2ead8'; c.fillRect(0, 0, 512, 80); c.fillStyle = '#5e3418'; c.font = '900 46px Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('КАСИ · LIFT TICKETS', 256, 42, 490);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(4, .62), new THREE.MeshBasicMaterial({ map: t })); s.position.set(0, 2.95, 1.92); g.add(s);
  return g;
}
function terminal(kind, label) {
  const big = kind === 'gondola', W = big ? 13 : 9, L = big ? 16 : 10, H = big ? 7.02 : 5.92;
  const g = new THREE.Group(), conc = concTex().clone(); conc.needsUpdate = true; conc.repeat.set(3, 2);
  const cM = MT({ map: conc }), steel = MT({ color: '#8e979f', metalness: .5, roughness: .45 }), roofC = big ? '#d9462b' : '#2f5f9e';
  const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 2, 1.2, L + 2), cM); slab.position.y = .6; slab.userData.noSolid = true; g.add(slab);
  // back half enclosed (machine room), front half open bay with columns
  const back = new THREE.Mesh(new THREE.BoxGeometry(W, H * .62, L * .4), cM); back.position.set(0, 1.2 + H * .31, -L * .3); g.add(back);
  const band = new THREE.Mesh(new THREE.BoxGeometry(W + .05, 1.1, L * .4 + .05), new THREE.MeshStandardMaterial({ color: '#22303c', roughness: .2, metalness: .5 })); band.position.set(0, 1.2 + H * .45, -L * .3); g.add(band);
  for (const sx of [-1, 1]) for (const z of [-.05, .25, .5]) { const col = new THREE.Mesh(new THREE.BoxGeometry(.5, H, .5), steel); col.position.set(sx * (W / 2 - .3), 1.2 + H / 2, z * L); g.add(col); }
  // roof: low pitched, colour block edge, thick snow
  const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 2.4, .6, L + 2.4), MT({ color: '#e9edf1' })); roof.position.y = 1.2 + H + .3; g.add(roof);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(W + 2.5, .7, L + 2.5), MT({ color: roofC })); edge.position.y = 1.2 + H - .05; g.add(edge);
  const snow = new THREE.Mesh(new THREE.BoxGeometry(W + 2.2, .45, L + 2.2), MT({ color: '#f8fafd', roughness: .95 })); snow.position.y = 1.2 + H + .75; g.add(snow);
  // bullwheel under the roof at the open end
  const bw = new THREE.Group(); bw.position.set(0, 1.2 + H - 1.4, L * .12); g.add(bw);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(big ? 2.6 : 2.2, .16, 8, 40), MT({ color: '#ffcf3a', metalness: .4, roughness: .4 })); rim.rotation.x = Math.PI / 2; bw.add(rim);
  for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry((big ? 5.2 : 4.4), .12, .14), steel); sp.rotation.y = i * Math.PI / 6; bw.add(sp); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .6, 16), steel); bw.add(hub);
  // boarding rail + platform edge stripes
  const strip = new THREE.Mesh(new THREE.BoxGeometry(W - 1, .05, .4), MT({ color: '#ffcf3a' })); strip.position.set(0, 1.23, L * .32); g.add(strip);
  // name board
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160; const c2 = cv.getContext('2d'); c2.fillStyle = roofC; c2.fillRect(0, 0, 1024, 160); c2.fillStyle = '#fff'; c2.font = '900 92px Inter, sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(label || (big ? 'ЯСТРЕБЕЦ · YASTREBETS' : 'ЯСТРЕБЕЦ ЕКСПРЕС'), 512, 84, 980);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const nb = new THREE.Mesh(new THREE.PlaneGeometry(W * .85, W * .85 * 160 / 1024), new THREE.MeshBasicMaterial({ map: t })); nb.position.set(0, 1.2 + H - .05, L / 2 + 1.27); g.add(nb);
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true });
  g.userData = { bw, W, L, H };
  return g;
}

const PHONE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches, NEARC = PHONE ? 5 : 14, NEARD = PHONE ? 1225 : 4900;   // how many chairs get the full model, and how close (m²)
export function makeLifts(T, world, scene) {
  T.parkCand = T.parkCand || []; T.buildings = T.buildings || [];   // park kicker candidates (park.js) + everything that should be solid (solids.js)
  const lifts = {}, Y = new THREE.Vector3(0, 1, 0), spin = [];
  for (const [k, l] of Object.entries(world.lifts)) {
    const vehicles = k === 'gondola' || /_express$/.test(k) || k === 'markudjik_2', seats = k === 'martinovi_express' ? 6 : 4;
    const drag = /markudjik_[013]|carpet|_drag$/.test(k);
    const path = l.path.map(p => new THREE.Vector3(p[0], 0, p[2]));
    const dir = path[path.length - 1].clone().sub(path[0]).setY(0).normalize(), side = new THREE.Vector3(-dir.z, 0, dir.x);
    const tall = k === 'gondola' ? 12 : vehicles ? 9.5 : 6.5, R = k === 'gondola' ? 2.6 : 2.2;
    const bwH = k === 'gondola' ? 5.6 : 4.5;      // bullwheel height above the station ground
    // tower positions along the line (every ~110 m gondola / 70 m chairs)
    const real = path.length > 6, pts = [path[0].clone()];   // surveyed lines: every point is a real tower (checked against satellite), so none are invented in between
    if (real) for (let i = 1; i < path.length; i++) { if (k === 'gondola' && i === path.length - 1) pts.push(path[i].clone().addScaledVector(path[i].clone().sub(path[i - 1]).normalize(), -26)); pts.push(path[i].clone()); }   /* the portal tower just outside the top station (drawn with the station) */
    else for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], n = Math.max(1, Math.round(a.distanceTo(b) / (k === 'gondola' ? 110 : 70))); for (let s = 1; s <= n; s++) pts.push(a.clone().lerp(b, s / n)); }
    for (const p of pts) p.y = T.heightAt(p.x, p.z);
    const midN = world.nodes.gondola_mid, isMid = p => k === 'gondola' && Math.hypot(p.x - midN[0], p.z - midN[2]) < 30;
    const top = pts.map((p, i) => new THREE.Vector3(p.x, p.y + (i === 0 || i === pts.length - 1 || isMid(p) ? bwH : k === 'gondola' && i === pts.length - 2 ? 10.1 : tall), p.z));
    // add towers where the ground bulges between supports (rounded summits), so cabins / chairs never touch the snow
    if (!drag) {
      const need = 3.3 + (k === 'gondola' ? 2.6 : 1.6), sagF = (a, b, t) => -Math.sin(t * Math.PI) * a.distanceTo(b) * .011;
      for (let it = 0; it < (real ? 160 : 40); it++) {
        let worst = null;
        for (let i = 0; i < top.length - 1; i++) { const endA = i === 0, endB = i === top.length - 2; for (let s = 1; s < 24; s++) {
          const t = s / 24, dE = Math.min(endA ? t : 9, endB ? 1 - t : 9) * pts[i].distanceTo(pts[i + 1]); if (dE < 16) continue;   /* the last metres belong to the station platform */
          const q = top[i].clone().lerp(top[i + 1], t); q.y += sagF(top[i], top[i + 1], t);
          for (const off of [R, -R]) { const x = q.x + side.x * off, z = q.z + side.z * off, def = T.heightAt(x, z) + need - q.y; if (def > .05 && (!worst || def > worst.def)) worst = { def, i, t }; }
        } }
        if (!worst) break;
        if (real) { const { i, t, def } = worst, fx = n => n > 0 && n < top.length - 1 && !(k === 'gondola' && n === top.length - 2) ? 1 : 0, a = fx(i), b = fx(i + 1), s = (a ? (1 - t) ** 2 : 0) + (b ? t * t : 0); if (a) top[i].y += def * (1 - t) / Math.max(.08, s) * 1.03; if (b) top[i + 1].y += def * t / Math.max(.08, s) * 1.03; if (!a && !b) break; continue; }   // taller towers, not more of them
        const { i, t } = worst, p = pts[i].clone().lerp(pts[i + 1], t); p.y = T.heightAt(p.x, p.z);
        const lo = Math.max(T.heightAt(p.x + side.x * R, p.z + side.z * R), T.heightAt(p.x - side.x * R, p.z - side.z * R), p.y);
        pts.splice(i + 1, 0, p); top.splice(i + 1, 0, new THREE.Vector3(p.x, Math.max(p.y + Math.min(tall, 7.5), lo + need + 1.2), p.z));
      }
    }
    if (k === 'gondola') {   // steel lattice, in a few stretches of the line so only the ones in view are drawn
      const mat = steelMat(), idx = pts.map((_, i) => i).filter(i => i > 0 && i < pts.length - 2 && !isMid(pts[i])), N = 6, nums = [];
      for (let a = 0; a < idx.length; a += N) { const K = kit(); for (const i of idx.slice(a, a + N)) { const h = top[i].y - pts[i].y, m = new THREE.Matrix4().makeBasis(side.clone(), new THREE.Vector3(0, 1, 0), new THREE.Vector3().crossVectors(side, new THREE.Vector3(0, 1, 0))).setPosition(pts[i]), zd = new THREE.Vector3().setFromMatrixColumn(m, 2), d = top[i + 1].clone().sub(top[i - 1]), run = d.x * zd.x + d.z * zd.z; tower(K, m, h, R, d.y / run); nums.push({ m, z: 1.0, y: 3.2 }); } scene.add(K.mesh(mat)); }
      scene.add(plates(nums));
    } else if (k !== 'markudjik_carpet') {
      const [gM, gH] = towerGeo(tall), tm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .35 }), im = new THREE.InstancedMesh(gM, tm, pts.length), ih = new THREE.InstancedMesh(gH, tm, pts.length), up1 = new THREE.Vector3();
      let c = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), side);
      for (let i = 1; i < pts.length - 1; i++) if (!isMid(pts[i]) && !(k === 'gondola' && i === pts.length - 2)) { const sy = (top[i].y - pts[i].y) / tall; const f = drag ? .55 : 1; ih.setMatrixAt(c, m4.compose(up1.copy(pts[i]).setY(top[i].y - tall), q, new THREE.Vector3(f, 1, f))); im.setMatrixAt(c++, m4.compose(up1.copy(pts[i]).setY(pts[i].y - .8), q, new THREE.Vector3(f, sy + .8 / tall, f))); }
      for (const o of [im, ih]) { o.count = c; o.castShadow = true; o.frustumCulled = false; scene.add(o); }
    }
    // terminals at both ends (open bay toward the line) + pass-through mid station
    const terms = [];
    if (!drag) {
      for (const [i, sgn] of [[0, 1], [pts.length - 1, -1]]) {
        if (k === 'yastrebets_express' && sgn > 0) { const p = pts[i], t = expressBase(T, new THREE.Vector3(p.x, p.y, p.z), Math.atan2(dir.x, dir.z)); scene.add(t); terms.push(t); T.parkCand.push({ kind: 'xbase', g: t, name: 'Express base' }); T.buildings.push({ g: t, mode: 'open', walls: [[-.7, .7, -2.1, -.3, 4]] }); spin.push({ bw: t.userData.bw, s: .5 }); continue; }
        if (k === 'gondola' && sgn > 0) { const p = pts[i], t = gondolaBase(T, new THREE.Vector3(p.x, p.y, p.z), Math.atan2(dir.x, dir.z)); scene.add(t); terms.push(t); T.buildings.push({ g: t, mode: 'open' }); spin.push({ bw: t.userData.bw, s: .35 }); continue; }
        if (k === 'gondola' && sgn < 0) { const p = pts[i], t = gondolaTop(T, new THREE.Vector3(p.x, p.y, p.z), Math.atan2(-dir.x, -dir.z)); scene.add(t); terms.push(t); T.parkCand.push({ kind: 'gtop', g: t, name: 'Gondola top' }); T.buildings.push({ g: t, mode: 'open', walls: [[-7, 7, -32, -4, 11.23]] }); spin.push({ bw: t.userData.bw, s: -.35 }); continue; }
        const t = terminal(k === 'gondola' ? 'gondola' : 'chair', { markudjik_2: 'МАРКУДЖИК 2 · MARKUDJIK 2', sitnyakovo_express: 'СИТНЯКОВО ЕКСПРЕС · SITNYAKOVO', martinovi_express: 'МАРТИНОВИ БАРАКИ ЕКСПРЕС' }[k]), p = pts[i];
        t.position.set(p.x - dir.x * sgn * t.userData.L * .12, p.y - 1.22, p.z - dir.z * sgn * t.userData.L * .12);   // the concrete floor is flush with the snow: you glide onto it, not into it
        t.rotation.y = Math.atan2(dir.x * sgn, dir.z * sgn); scene.add(t); terms.push(t); if (k === 'markudjik_2') T.parkCand.push({ kind: 'term', g: t, name: sgn < 0 ? 'Markudjik 2 top' : 'Markudjik 2 base' }); { const u = t.userData; T.buildings.push({ g: t, mode: 'open', walls: [[-u.W / 2, u.W / 2, -u.L * .5, -u.L * .1, 1.2 + u.H * .62]] }); } spin.push({ bw: t.userData.bw, s: sgn * (k === 'gondola' ? .35 : .5) });
      }
      if (k === 'gondola') { const t = terminal('gondola'), p = new THREE.Vector3(midN[0], T.heightAt(midN[0], midN[2]), midN[2]); t.userData.bw.visible = false; t.position.set(p.x, p.y - 1.22, p.z); t.rotation.y = Math.atan2(dir.x, dir.z); t.scale.set(1, 1, 1.5); scene.add(t); T.buildings.push({ g: t, mode: 'open' }); }
    } else {
      if (k !== 'markudjik_carpet') for (const i of [0, pts.length - 1]) { const p = pts[i], hut = chalet(4.6, 3.8, 2.9, '#6e4b2e', false, { sign: i ? '' : l.name.toUpperCase() }); hut.scale.setScalar(.9); let hs = 7; if (/_drag$/.test(k)) { const room = v => { let b = 1e9; for (const r of world.runs) for (const q of r.pts) b = Math.min(b, Math.hypot(q[0] - p.x - side.x * v, q[2] - p.z - side.z * v) - q[3]); return b; }; for (const v of [7, -7, 11, -11, 16, -16, 22, -22]) if (room(v) > room(hs) && room(hs) < 4) hs = v; } hut.position.set(p.x + side.x * hs, T.heightAt(p.x + side.x * hs, p.z + side.z * hs) - .3, p.z + side.z * hs); hut.rotation.y = Math.atan2(-side.x * Math.sign(hs), -side.z * Math.sign(hs)); scene.add(hut); terms.push(hut); if (!/_drag$/.test(k)) T.parkCand.push({ kind: 'hut', g: hut, name: `${l.name} ${i ? 'top' : 'bottom'} hut`, lift: k }); T.buildings.push({ g: hut, mode: 'box' }); }
    }
    // cable loop: up line (+side) → around top bullwheel → down line (−side) → around bottom bullwheel
    const sag = (a, b, t) => -Math.sin(t * Math.PI) * a.distanceTo(b) * .011;
    const lineAt = off => { const o = []; for (let i = 0; i < top.length - 1; i++) for (let s = 0; s < 8; s++) { const t = s / 8, p = top[i].clone().lerp(top[i + 1], t); p.y += sag(top[i], top[i + 1], t); o.push(p.addScaledVector(side, off)); } o.push(top[top.length - 1].clone().addScaledVector(side, off)); return o; };
    const arc = (C, from, sgnDir) => { const o = []; for (let a = 1; a < 12; a++) { const th = a / 12 * Math.PI; o.push(C.clone().addScaledVector(side, Math.cos(th) * R).addScaledVector(dir, Math.sin(th) * R * sgnDir)); } return o; };
    const upL = lineAt(R), dnL = lineAt(-R).reverse();
    const loop = drag ? upL : [...upL, ...arc(top[top.length - 1], 1, 1), ...dnL, ...arc(top[0], -1, -1).reverse().map(p => p)];
    if (!drag) { // fix bottom arc orientation: from −side back to +side going around the downhill side
      loop.length = upL.length + 11 + dnL.length; const C = top[0]; for (let a = 1; a < 12; a++) { const th = Math.PI - a / 12 * Math.PI; loop.push(C.clone().addScaledVector(side, Math.cos(th) * R).addScaledVector(dir, -Math.sin(th) * R)); } loop.push(upL[0].clone()); }
    const cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints(loop), new THREE.LineBasicMaterial({ color: '#2a2d33' })); scene.add(cable);
    const mk = c => { const s = [0]; for (let i = 1; i < c.length; i++) s.push(s[i - 1] + c[i].distanceTo(c[i - 1])); return { c, s, L: s[s.length - 1] }; };
    const LOOP = mk(loop), U = mk(upL);
    const at = (P, d, out) => { d = ((d % P.L) + P.L) % P.L; let lo = 1, hi = P.s.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (P.s[m] < d) lo = m + 1; else hi = m; } const i = lo, t = (d - P.s[i - 1]) / ((P.s[i] - P.s[i - 1]) || 1); return out.copy(P.c[i - 1]).lerp(P.c[i], t); };
    let veh = null;
    if (vehicles || (drag && k !== 'markudjik_carpet')) {
      const spacing = k === 'gondola' ? 30 : drag ? 13 : 15, n = Math.floor(LOOP.L / spacing);
      veh = new THREE.InstancedMesh(k === 'gondola' ? cabinFar() : drag ? jbarGeo() : chairGeo(true, seats), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .2 }), n);
      if (!drag && k !== 'gondola') { const hi = new THREE.InstancedMesh(chairGeo(false, seats), veh.material, NEARC); hi.castShadow = true; hi.frustumCulled = false; hi.count = 0; scene.add(hi); veh.hi = hi; }
      if (k === 'gondola') { const g = cabinGeo(), hi = new THREE.InstancedMesh(g, cabinMats(), 8); hi.seed = new THREE.InstancedBufferAttribute(new Float32Array(8), 1); g.setAttribute('aSeed', hi.seed); hi.near = PHONE ? 2500 : 8100; hi.castShadow = true; hi.frustumCulled = false; hi.count = 0; scene.add(hi); veh.hi = hi; }
      veh.castShadow = true; veh.frustumCulled = false; scene.add(veh); veh.userData = { n, spacing, drop: k === 'gondola' ? 3.3 : drag ? 0 : 3.3, gondola: k === 'gondola', drag };
    }
    // loading spot: painted circle on the snow where you wait for the chair / J-bar
    let load = null;
    if (k !== 'gondola' && k !== 'markudjik_carpet') {
      const dl = 3, lp = new THREE.Vector3(); (() => { let acc = 0; for (let i = 1; i < upL.length; i++) { const sd = upL[i].distanceTo(upL[i - 1]); if (acc + sd >= dl) { lp.copy(upL[i - 1]).lerp(upL[i], (dl - acc) / sd); return; } acc += sd; } })();
      lp.y = T.heightAt(lp.x, lp.z);
      const ring = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.9, 40), new THREE.MeshBasicMaterial({ color: '#C8F169', transparent: true, opacity: .35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
      const rim = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.1, 48), new THREE.MeshBasicMaterial({ color: '#E8C66A', depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(4.2, .22), new THREE.MeshBasicMaterial({ color: '#e10600', depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); bar.position.y = -2.4;
      for (const o of [disc, rim, bar]) { o.rotation.x = -Math.PI / 2; o.renderOrder = 2; ring.add(o); }
      bar.rotation.set(-Math.PI / 2, 0, 0); ring.children[2].position.set(0, 0, 0);
      const bar2 = bar.clone(); ring.remove(bar);
      bar2.position.set(0, 0, -2.4); ring.add(bar2);           // red "wait here" line just in front of the circle
      ring.position.set(lp.x, lp.y + .1, lp.z); ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), T.normalAt(lp.x, lp.z, new THREE.Vector3(), 2)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(dir.x, dir.z) + Math.PI)); scene.add(ring);
      // entry sign on the side the pistes arrive from, clear of the chairs' path
      let rp = null, rd = 1e9; for (const r of world.runs) for (const q of r.pts) { const dd = (q[0] - lp.x) ** 2 + (q[2] - lp.z) ** 2; if (dd < rd) { rd = dd; rp = q; } }
      const sg = Math.sign((rp[0] - lp.x) * side.x + (rp[2] - lp.z) * side.z) || 1, ex = lp.x + side.x * sg * 7.5 - dir.x * 3, ez = lp.z + side.z * sg * 7.5 - dir.z * 3, ey = T.heightAt(ex, ez);
      const sign = new THREE.Group(), cv = document.createElement('canvas'), c2 = cv.getContext('2d'); c2.font = '900 64px Inter, sans-serif';
      const label = l.name.toUpperCase(), tw = Math.ceil(c2.measureText(label).width); cv.width = tw + 200; cv.height = 128;
      c2.fillStyle = '#1a1a1a'; c2.fillRect(0, 0, cv.width, 128); c2.fillStyle = '#E8C66A'; c2.fillRect(0, 0, 120, 128); c2.fillStyle = '#1a1a1a'; c2.font = '900 84px Inter, sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText('↑', 60, 70);
      c2.fillStyle = '#fff'; c2.font = '900 64px Inter, sans-serif'; c2.textAlign = 'left'; c2.fillText(label, 150, 68);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const bw = 1.1 * cv.width / 128;
      for (const r of [0, Math.PI]) { const board = new THREE.Mesh(new THREE.PlaneGeometry(bw, 1.1), new THREE.MeshBasicMaterial({ map: tx })); board.position.set(0, 3.3, r ? -.02 : .02); board.rotation.y = r; sign.add(board); }
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, 3.9, 8), M('#2a2d33', .5, .4)); pole.position.set(-bw / 2 - .05, 1.95, 0); pole.castShadow = true; sign.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(.9, .55), new THREE.MeshBasicMaterial({ color: '#C8F169', side: THREE.DoubleSide })); flag.position.set(-bw / 2 + .4, 4.1, 0); sign.add(flag);
      sign.position.set(ex, ey - .1, ez); sign.rotation.y = Math.atan2(side.x * sg, side.z * sg); scene.add(sign);
      if (drag && sg > 0 && terms[0] && !/_drag$/.test(k)) { const h = terms[0], hx = pts[0].x - side.x * 7, hz = pts[0].z - side.z * 7; h.position.set(hx, T.heightAt(hx, hz) - .3, hz); h.rotation.y = Math.atan2(side.x, side.z); }   // hut opposite the entry
      load = { p: lp, d: dl, ring, entry: new THREE.Vector3(ex, ey, ez), sign, sg };
    }
    lifts[k] = { key: k, load, name: l.name, path, pts, top, U, LOOP, at, veh, side, dir, terms, drag, seats, chair: vehicles && k !== 'gondola', t: Math.random() * 100, hideD: null };
    if (k === 'yastrebets_express' && load) expressDressing(T, scene, lifts[k]);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), p = new THREE.Vector3(), p2 = new THREE.Vector3();
  function update(dt, eye) {
    for (const s of spin) s.bw.rotation.y += dt * s.s;
    for (const l of Object.values(lifts)) {
      if (!l.veh) continue; let c = 0, shade = false; if (eye) { const a = l.pts[0], b = l.pts[l.pts.length - 1], dx = b.x - a.x, dz = b.z - a.z, u = Math.max(0, Math.min(1, ((eye.x - a.x) * dx + (eye.z - a.z) * dz) / (dx * dx + dz * dz))), far = Math.hypot(eye.x - a.x - dx * u, eye.z - a.z - dz * u) > (l.drag ? 700 : 1900) && l.lock == null; l.veh.visible = !far; if (l.veh.hi) l.veh.hi.visible = !far; if (far) { l.t += dt * (l.drag ? 2.2 : 5); continue; } }   /* a lift on the other side of the mountain: too small to see */ const { n, spacing, drop, gondola, drag } = l.veh.userData, hi = l.veh.hi; let nh = 0; if (l.lock != null) l.t = l.lock; else l.t += dt * (gondola ? 4.5 : drag ? 2.2 : 5);   // while Maya rides, the whole chain moves with her chair (no overtaking)
      for (let i = 0; i < n; i++) {
        const d = i * spacing + l.t; l.at(l.LOOP, d, p); l.at(l.LOOP, d + 1, p2);
        q.setFromAxisAngle(Y, Math.atan2(p2.x - p.x, p2.z - p.z) + (gondola ? Math.PI / 2 : 0));
        let hid = false; if (l.hideD != null) { const dd = (((d - l.hideD) % l.LOOP.L) + l.LOOP.L * 1.5) % l.LOOP.L - l.LOOP.L / 2; hid = Math.abs(dd) < spacing * .55; }
        p.y -= drop; if (hid) continue; const d2 = eye ? p.distanceToSquared(eye) : 0; if (d2 > (gondola ? 2.6e6 : 8.1e5)) continue; m4.compose(p, q, one); if (hi && eye && nh < hi.instanceMatrix.count && d2 < (hi.near || NEARD)) { if (hi.seed) hi.seed.setX(nh, i); hi.setMatrixAt(nh++, m4); continue; } if (d2 < 8100) shade = true; l.veh.setMatrixAt(c++, m4);   // only the ones that can be seen
      }
      l.veh.count = c; l.veh.visible = c > 0; l.veh.castShadow = shade && !hi; l.veh.instanceMatrix.clearUpdateRanges(); l.veh.instanceMatrix.addUpdateRange(0, c * 16); l.veh.instanceMatrix.needsUpdate = true; if (hi) { hi.castShadow = nh > 0; hi.count = nh; hi.instanceMatrix.needsUpdate = true; if (hi.seed) hi.seed.needsUpdate = true; }
    }
  }
  return { lifts, update };
}

// ---------- buildings: huts at the top, café at the base, village blocks ----------
// flat-roofed mountain block (concrete / painted), with a window band and a snow-capped roof
function flatHouse(w, d, h, wall, opts = {}) {
  const g = new THREE.Group(), wm = MT({ color: wall, roughness: .85 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wm); body.position.y = h / 2; g.add(body);
  const band = new THREE.Mesh(new THREE.BoxGeometry(w * .86, h * .3, d + .06), new THREE.MeshStandardMaterial({ color: '#27333f', roughness: .2, metalness: .4, emissive: '#ffb75a', emissiveIntensity: .08 })); band.position.y = h * .6; g.add(band);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + .8, .35, d + .8), MT({ color: opts.trim || '#8d939b' })); roof.position.y = h + .17; g.add(roof);
  const snow = new THREE.Mesh(new THREE.BoxGeometry(w + .6, .4, d + .6), MT({ color: '#f6f8fb', roughness: .95 })); snow.position.y = h + .55; g.add(snow);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.1, .1), MT({ color: '#2a2d33' })); door.position.set(-w * .3, 1.05, d / 2 + .05); g.add(door);
  if (opts.sign) { const cv = document.createElement('canvas'), c2 = cv.getContext('2d'), font = '800 64px Inter, sans-serif'; c2.font = font; cv.width = Math.ceil(c2.measureText(opts.sign).width) + 96; cv.height = 128;
    c2.fillStyle = opts.signBg || '#1a1a1a'; c2.fillRect(0, 0, cv.width, 128); c2.font = font; c2.fillStyle = '#fff'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(opts.sign, cv.width / 2, 68);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; let sh = .9, sw = sh * cv.width / 128; if (sw > w * .8) { sw = w * .8; sh = sw * 128 / cv.width; }
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshStandardMaterial({ map: t, roughness: .7 })); sg.position.set(0, h * .88, d / 2 + .06); g.add(sg); }
  if (opts.cross) { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c2 = cv.getContext('2d'); c2.fillStyle = '#fff'; c2.fillRect(0, 0, 128, 128); c2.fillStyle = '#e10600'; c2.fillRect(44, 14, 40, 100); c2.fillRect(14, 44, 100, 40); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshStandardMaterial({ map: t })); p.position.set(s * (w / 2 + .04), h * .6, 0); p.rotation.y = s * Math.PI / 2; g.add(p); } }
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return g;
}
function weatherMast(spin) {
  const g = new THREE.Group(), st = MT({ color: '#c9ced6', metalness: .6, roughness: .35 });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.06, .09, 7, 8), st); mast.position.y = 3.5; g.add(mast);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, .06, .06), st); arm.position.y = 6.4; g.add(arm);
  const cups = new THREE.Group(); cups.position.set(.75, 6.75, 0); g.add(cups);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, rod = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .5, 5), st); rod.rotation.z = Math.PI / 2; rod.position.set(Math.cos(a) * .25, 0, Math.sin(a) * .25); rod.rotation.y = -a; cups.add(rod); const c = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), MT({ color: '#1a1a1a' })); c.position.set(Math.cos(a) * .5, 0, Math.sin(a) * .5); c.rotation.z = Math.PI / 2; cups.add(c); }
  const vane = new THREE.Mesh(new THREE.BoxGeometry(.04, .3, .7), MT({ color: '#e10600' })); vane.position.set(-.75, 6.65, 0); g.add(vane);
  const box = new THREE.Mesh(new THREE.BoxGeometry(.5, .6, .3), MT({ color: '#f1f1f1' })); box.position.set(0, 2.2, .2); g.add(box);
  const solar = new THREE.Mesh(new THREE.BoxGeometry(.9, .04, .6), new THREE.MeshStandardMaterial({ color: '#1d2b4a', metalness: .5, roughness: .25 })); solar.position.set(0, 4.2, .3); solar.rotation.x = -.7; g.add(solar);
  const cam = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .45), MT({ color: '#ffffff' })); cam.position.set(0, 5.6, .25); g.add(cam);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); cups.userData.live = true; spin.push(cups); return g;
}
// Finish Line: long timber house with a low snowy roof, a band of windows, a raised deck with railing and umbrellas, banners and a snow gun
function finishLineHut() {
  const g = new THREE.Group(), wood = woodTex().clone(); wood.needsUpdate = true; wood.repeat.set(4, 1.2); const W = 17, D = 9, H = 4.4, F = 1.1;
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; }, B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const st = stoneTex().clone(); st.needsUpdate = true; st.repeat.set(5, .8); const timber = MT({ map: wood, color: '#b8703a' }), dark = MT({ color: '#4a2f1c' }), deckM = MT({ map: wood, color: '#8a5f3c' }), glass = new THREE.MeshStandardMaterial({ color: '#26323c', roughness: .15, metalness: .4, emissive: '#ffb75a', emissiveIntensity: .35 }), curtain = MT({ color: '#e9e4d8' }), cream = MT({ color: '#d9c9a4' });
  add(B(W, F + 3, D), MT({ map: st, color: '#a59d93' }), 0, (F - 3) / 2, 0); add(B(W - .2, H, D - .2), timber, 0, F + H / 2, 0);
  // low gable roof, ridge along the house, wide eaves, thick snow
  const roof = (w, d, h, t) => { const p = new THREE.Shape(); p.moveTo(-d / 2, 0); p.lineTo(0, h); p.lineTo(d / 2, 0); p.lineTo(d / 2, -t); p.lineTo(0, h - t); p.lineTo(-d / 2, -t); p.closePath(); const q = new THREE.ExtrudeGeometry(p, { depth: w, bevelEnabled: false }); q.translate(0, 0, -w / 2); q.rotateY(Math.PI / 2); return q; };
  add(roof(W + 2.6, D + 3.4, 1.75, .3), dark, 0, F + H + .1, 0); const sn = MT({ color: '#f8fafd', roughness: .95 }); add(roof(W + 2.7, D + 3.5, 1.78, .42), sn, 0, F + H + .5, 0);
  for (const e of [-1, 1]) { const p = new THREE.Shape(); p.moveTo(-D / 2 + .1, 0); p.lineTo(0, 1.35); p.lineTo(D / 2 - .1, 0); p.closePath(); add(new THREE.ShapeGeometry(p), timber, e * (W / 2 - .1), F + H, 0, e * Math.PI / 2); }
  add(B(.9, 1.5, .9), MT({ map: st, color: '#8f8880' }), 4.2, F + H + 2, -.6); add(B(1.2, .25, 1.2), sn, 4.2, F + H + 2.85, -.6);
  // front: window bands with curtains, a cream bay in the middle; one window in each gable
  const win = (x, w, z, ry = 0, y = F + 2.3) => { const s = Math.sin(ry), c = Math.cos(ry), at = (o, u) => [x + s * o + c * u, y, z + c * o - s * u]; add(B(w + .3, 1.75, .12), dark, ...at(0, 0), ry); add(B(w, 1.45, .14), glass, ...at(.02, 0), ry); for (const e of [-1, 1]) add(B(w * .17, 1.4, .15), curtain, ...at(.03, e * w * .38), ry); for (let k = 1; k < 3; k++) add(B(.1, 1.5, .17), dark, ...at(.03, w * (k / 3 - .5)), ry); };
  win(-5.4, 4.2, D / 2); win(5.6, 4, D / 2); add(B(4.6, 2.9, 1.1), cream, .3, F + 1.75, D / 2 + .4); win(.3, 3.8, D / 2 + .98); win(W / 2, 3.4, .6, Math.PI / 2); win(-W / 2, 3.4, -.6, -Math.PI / 2);
  { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#12402a'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#f3dcd4'; x.font = '900 62px Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('FINISH LINE', 256, 52); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; add(new THREE.PlaneGeometry(5.2, .98), new THREE.MeshBasicMaterial({ map: t }), .3, F + 3.85, D / 2 + 1.05); }
  // deck along the front, wrapping the downhill corner
  const dw = W + 3, dd = 5.2, dz = D / 2 + dd / 2, dx = -1; add(B(dw, .3, dd), deckM, dx, F - .1, dz); add(B(dw - .4, 3.2, dd - .4), dark, dx, F - 1.85, dz);
  const rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), n = Math.round(L / 1.9); for (const y of [.55, 1.02]) add(B(L, .12, .1), deckM, (x0 + x1) / 2, F + y, (z0 + z1) / 2, ry); for (let k = 0; k <= n; k++) add(B(.14, 1.08, .14), deckM, x0 + (x1 - x0) * k / n, F + .54, z0 + (z1 - z0) * k / n); };
  const zF = D / 2 + dd - .1, xL = dx - dw / 2 + .1, xR = dx + dw / 2 - .1; rail(xL, zF, xR - 2.4, zF); rail(xL, D / 2, xL, zF); rail(xR, D / 2, xR, zF); for (let k = 0; k < 4; k++) add(B(2.2, .22, .5), deckM, xR - 1.2, F - .28 - k * .24, zF + .3 + k * .45);
  for (const [x, col] of [[-8, '#234a9a'], [-3.6, '#234a9a'], [3.4, '#c8202c']]) { const z = D / 2 + 3.5; add(B(1.5, .1, .85), deckM, x, F + .78, z); for (const e of [-1, 1]) add(B(1.5, .08, .32), deckM, x, F + .46, z + e * .75); add(new THREE.CylinderGeometry(.03, .03, 2.5, 6), dark, x, F + 1.25, z); add(new THREE.ConeGeometry(1.35, .55, 8), MT({ color: col, flatShading: true }), x, F + 2.55, z); }
  // plain red banners, skis in a rack, a yellow snow gun on its orange pad
  for (const [x, z] of [[xR + 1.6, zF - .6], [xR + 2.9, zF + .4]]) { add(new THREE.CylinderGeometry(.03, .04, 4, 6), dark, x, 2, z); const p = new THREE.Shape(); p.moveTo(0, 0); p.lineTo(.75, .25); p.quadraticCurveTo(.95, 2.6, .1, 3.3); p.lineTo(0, 3.3); p.closePath(); add(new THREE.ShapeGeometry(p, 8), new THREE.MeshStandardMaterial({ color: '#d2202c', side: THREE.DoubleSide }), x, .7, z, .2); }
  const gx = xL - 3.2, gz = zF - .4, yel = MT({ color: '#f2b417', roughness: .5 }), gun = add(new THREE.CylinderGeometry(.62, .5, 1.25, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#f2b417', roughness: .5, side: THREE.DoubleSide }), gx, 1.75, gz); gun.rotation.set(Math.PI / 2 - .35, 0, .5); add(new THREE.CylinderGeometry(.09, .12, 1.4, 8), dark, gx, .7, gz); add(B(1.7, .5, 1.5), yel, gx, .25, gz); add(B(2.6, 1.1, .3), MT({ color: '#e8741a' }), gx, .5, gz + 1.3);
  for (let k = 0; k < 7; k++) { const s = add(B(.09, 1.7, .03), MT({ color: ['#d8402f', '#2f5f9e', '#e8c66a', '#1a1a1a'][k % 4] }), xR + .8 + k * .22, .8, zF + 1.6); s.rotation.x = -.22; }
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g;
}
// tall bare beeches with hoar frost around the Finish Line
function beechGeo(seed) {
  const R = mulberry(seed), P = [], limb = (a, dir, len, r, lvl) => { const b = a.clone().addScaledVector(dir, len), g = new THREE.CylinderGeometry(r * (lvl ? .45 : .32), r, len, lvl ? 4 : 7, 1, true); g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)); g.translate(a.x, a.y, a.z); P.push(colorGeo(g, lvl === 0 ? '#8d8880' : lvl === 1 ? '#a5a29d' : '#eef3f8'));
    if (lvl >= 3) return; const n = lvl === 0 ? 11 : 4; for (let k = 0; k < n; k++) { const f = lvl === 0 ? .42 + .58 * k / (n - 1) : .35 + .65 * k / (n - 1), th = R() * 6.28, up = lvl === 0 ? .75 + f * .5 : .35, d = new THREE.Vector3(Math.cos(th), up, Math.sin(th)).normalize(); if (lvl) d.lerp(dir, .45).normalize(); limb(a.clone().addScaledVector(dir, len * f), d, len * (lvl === 0 ? .24 * (1.25 - f * .55) : .5) * (.8 + R() * .4), r * (lvl === 0 ? .3 : .5), lvl + 1); } };
  limb(new THREE.Vector3(0, -.5, 0), new THREE.Vector3(R() * .06 - .03, 1, R() * .06 - .03).normalize(), 15, .2, 0); return mergeGeometries(P.map(g => g.index ? g.toNonIndexed() : g));
}
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function finishLineTrees(T, scene) {
  const R = mulberry(7), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), spots = []; T.beech = spots;
  for (let k = 0; k < 900 && spots.length < 46; k++) { const x = 500 + R() * 62, z = -3500 + R() * 96; if (T.sample(T.groom, x, z) > 6 || Math.hypot((x - 511) * 1.1, z + 3444) < 15 || spots.some(p => Math.hypot(p[0] - x, p[1] - z) < 4.6) || (T.roadNear && T.roadNear(x, z) < 6)) continue; spots.push([x, z, .85 + R() * .5, R() * 6.28]); }
  for (let v = 0; v < 3; v++) { const m = spots.filter((_, i) => i % 3 === v), im = new THREE.InstancedMesh(beechGeo(11 + v * 5), mat, m.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(); m.forEach((p, i) => im.setMatrixAt(i, M4.compose(new THREE.Vector3(p[0], T.heightAt(p[0], p[1]), p[1]), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p[3]), new THREE.Vector3(p[2], p[2], p[2])))); im.castShadow = true; im.computeBoundingSphere(); scene.add(im); }
}
// the water reservoir: frozen basin inside a stone retaining wall with a snowy walkway on top
function reservoir(T, scene, cx, cz, rx, rz, y) {
  const N = 72, geo = new THREE.CircleGeometry(1, N); geo.rotateX(-Math.PI / 2); const P = geo.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, cx + P.getX(i) * (rx - 1.2), y + .1, cz + P.getZ(i) * (rz - 1.2));
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), R = mulberry(3); x.fillStyle = '#eaf1f7'; x.fillRect(0, 0, 512, 512); for (let k = 0; k < 26; k++) { const a = R() * 6.28, d = R() * 190, r = 18 + R() * 55, X = 256 + Math.cos(a) * d, Z = 256 + Math.sin(a) * d, g = x.createRadialGradient(X, Z, 0, X, Z, r); g.addColorStop(0, 'rgba(120,150,170,.55)'); g.addColorStop(.7, 'rgba(150,178,196,.3)'); g.addColorStop(1, 'rgba(234,241,247,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const ice = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: .25 })); ice.receiveShadow = true; scene.add(ice);
  const st = stoneTex().clone(); st.needsUpdate = true; const pos = [], uv = [], pos2 = [], E = (i, k) => { const a = i / N * Math.PI * 2; return [cx + Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k]; }, V = (o, a, b, c2) => o.push(a, b, c2);
  for (let i = 0; i < N; i++) { const [ax, az] = E(i, 1.02), [bx, bz] = E(i + 1, 1.02), ya = Math.min(y - 1, T.heightAt(...E(i, 1.25)) - 2), yb = Math.min(y - 1, T.heightAt(...E(i + 1, 1.25)) - 2), Y = y + .55, u = i / 2, w = (i + 1) / 2;
    V(pos, ax, ya, az); V(pos, ax, Y, az); V(pos, bx, Y, bz); V(pos, ax, ya, az); V(pos, bx, Y, bz); V(pos, bx, yb, bz); uv.push(u, (ya - Y) / 3, u, 0, w, 0, u, (ya - Y) / 3, w, 0, w, (yb - Y) / 3);
    const [cx1, cz1] = E(i, .97), [dx1, dz1] = E(i + 1, .97); V(pos, cx1, Y, cz1); V(pos, cx1, y - 1.5, cz1); V(pos, dx1, y - 1.5, dz1); V(pos, cx1, Y, cz1); V(pos, dx1, y - 1.5, dz1); V(pos, dx1, Y, dz1); uv.push(u, 0, u, -.6, w, -.6, u, 0, w, -.6, w, 0);
    const e = E(i, .96), f = E(i + 1, .96), g = E(i, 1.03), h = E(i + 1, 1.03); V(pos2, e[0], Y + .12, e[1]); V(pos2, f[0], Y + .12, f[1]); V(pos2, h[0], Y + .12, h[1]); V(pos2, e[0], Y + .12, e[1]); V(pos2, h[0], Y + .12, h[1]); V(pos2, g[0], Y + .12, g[1]); }
  const mk = (p, u, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; scene.add(o); };
  st.wrapS = st.wrapT = THREE.RepeatWrapping; mk(pos, uv, new THREE.MeshStandardMaterial({ map: st, color: '#a39b90', roughness: .9, side: THREE.DoubleSide })); mk(pos2, null, new THREE.MeshStandardMaterial({ color: '#f7f9fc', roughness: .95, side: THREE.DoubleSide }));
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, L = Math.PI * 2 / 26 * Math.hypot(Math.sin(a) * rx, Math.cos(a) * rz) * 1.06, w = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(L, 7, 1.2)); b.position.y = -2.4; b.visible = false; w.add(b); w.position.set(cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz); w.rotation.y = -Math.atan2(Math.cos(a) * rz, -Math.sin(a) * rx); T.buildings.push({ g: w, mode: 'box', name: 'reservoir' }); scene.add(w); }
}
function frozenPond(T, cx, cz, rx, rz, rot) {
  const geo = new THREE.CircleGeometry(1, 48); geo.rotateX(-Math.PI / 2); const P = geo.attributes.position, c = Math.cos(rot), s = Math.sin(rot);
  let y0 = 1e9; for (let i = 0; i < P.count; i++) { const x = P.getX(i) * rx, z = P.getZ(i) * rz, X = cx + x * c - z * s, Z = cz + x * s + z * c; y0 = Math.min(y0, T.heightAt(X, Z)); P.setXYZ(i, X, 0, Z); }
  for (let i = 0; i < P.count; i++) P.setY(i, y0 + .08);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#b9d6ec', roughness: .08, metalness: .1 })); m.receiveShadow = true; return m;
}
export function makeBuildings(T, world, scene) {
  T.buildings = T.buildings || [];
  const n = world.nodes, put = (o, x, z, ry = 0) => { o.position.set(x, T.heightAt(x, z) - .4, z); o.rotation.y = ry; scene.add(o); if (!o.userData.open) T.buildings.push({ g: o, mode: 'box' }); return o; };
  const out = {};
  // buildings along the road just west of the gondola top, where Zhelyo's arrows put them; nudged clear of the pistes/road
  const roadDir = 1.154;   // long sides along the road (gondola top → north-west)
  const placedB = [];
  const clearOf = (x, z, rad) => { for (let it = 0; it < 40; it++) { let worst = null, wd = 0;
      for (const r of world.runs) { for (const q of r.pts) { const lim = q[3] + rad * .55, d = Math.hypot(q[0] - x, q[2] - z); if (d < lim && lim - d > wd) { wd = lim - d; worst = [q[0], q[2], d]; } } }
      for (const b of placedB) { const lim = b.r + rad * .8, d = Math.hypot(b.x - x, b.z - z); if (d < lim && lim - d > wd) { wd = lim - d; worst = [b.x, b.z, d]; } }
      if (!worst) break; const [qx, qz, d] = worst; x += (x - qx) / (d || 1) * (wd + .3); z += (z - qz) / (d || 1) * (wd + .3); }
    placedB.push({ x, z, r: rad * .8 }); return [x, z]; };
  const putClear = (b, x, z, rad, ry) => { const [cx, cz] = clearOf(x, z, rad); return put(b, cx, cz, ry); };
  // positions measured off the satellite view (registered on the carpet lift + gondola station); only nudged apart from each other, not off the runs
  const putAt = (b, x, z, rad, ry) => { for (let it = 0; it < 30; it++) { let moved = false; for (const q of placedB) { const lim = q.r + rad * .8, d = Math.hypot(q.x - x, q.z - z); if (d < lim) { x += (x - q.x) / (d || 1) * (lim - d + .2); z += (z - q.z) / (d || 1) * (lim - d + .2); moved = true; } } if (!moved) break; }
    placedB.push({ x, z, r: rad * .8 }); return put(b, x, z, ry); };
  const roadDir2 = 1.0;   // the road/carpet axis at the top, from the satellite
  out.hut = putAt(chalet(17, 12, 8, '#6a4a2e', true, { sign: 'ХИЖА ЯСТРЕБЕЦ', roof: '#b0412c' }), 37.2, 88, 9, roadDir2);
  out.cafe = put(chalet(13, 10, 7, '#8a5a34', false, { sign: 'HOT COCOA ☕', shutter: '#8a2b1f' }), n.cocoa_spot[0] + 19, n.cocoa_spot[2] - 13, -.5);
  // Finish Line guest house: on the edge of the link between Popangelov and the end of Yastrebets 3, facing the reservoir (satellite + photos)
  { const g = finishLineHut(); out.finishLine = put(g, 511, -3444, Math.atan2(-.97, .25)); finishLineTrees(T, scene); }
  out.spin = [];
  // on-mountain huts & shops: positions from OpenStreetMap where mapped, else next to the lift they serve (resort's own list)
  const L = world.lifts, clearAt = (x, z, r) => { for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * .7, r * .7], [-r * .7, r * .7], [r * .7, -r * .7], [-r * .7, -r * .7]]) if (T.sample(T.groom, x + dx, z + dz) > 20) return false; return true; };
  const off = (x, z, ox, oz, r = 6) => { for (let i = 0; i < 40 && !clearAt(x, z, r); i++) { x += ox; z += oz; } return [x, z]; };   // step sideways until the whole footprint is off the piste
  const spot = (x, z, ox, oz, o, ry) => { o.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(o), r = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * .55 + 2; const [a, c] = off(x, z, ox, oz, r); return put(o, a, c, ry); };
  out.tea = putAt(chalet(16, 8, 5.5, '#7a5232', true, { sign: 'ЧАЙНА ЯСТРЕБЕЦ · TEAHOUSE', shutter: '#8a2b1f', roof: '#8d939b' }), -104, 251.4, 7, roadDir2);
  out.mk3 = spot(L.markudjik_3.path[0][0] + 14, L.markudjik_3.path[0][2] + 10, 4, 4, chalet(6, 5, 4, '#6b4a30', false, { sign: 'ЧАЙ · TEA' }), 2.4);
  out.hills = spot(127, -3800.4, -4, 0, hotel(30, 14, 6, '#e8dcc8', '#2e4156'), .9);
  out.chanovete = spot(90.6, -3729.6, -4, 2, chalet(12, 9, 6.5, '#6b4a30', true, { sign: 'CHANOVETE', shutter: '#8a2b1f' }), .6);
  out.rent = spot(n.finish_gondola_base[0] - 26, n.finish_gondola_base[2] + 18, -3, 3, chalet(9, 7, 5.5, '#3f6fa8', false, { sign: 'SKI RENT · SHOP', shutter: '#1a1a1a' }), 2.6);
  const eb = n.express_base, E = world.lifts.yastrebets_express.path, ed = [E[1][0] - E[0][0], E[1][2] - E[0][2]], el = Math.hypot(ed[0], ed[1]), ex = [ed[0] / el, ed[1] / el];   // up-line direction at the express base
  out.hotelY = spot(256, -3530, -4, 0, chalet(34, 13, 11, '#efe6d6', true, { sign: 'ХОТЕЛ ЯСТРЕБЕЦ · HOTEL YASTREBETS', roof: '#b0412c', shutter: '#5a3a24' }), Math.atan2(ex[0], ex[1]) + Math.PI);
  out.hotelY2 = put(chalet(22, 11, 9, '#e8dcc8', true, { roof: '#a8432e', shutter: '#5a3a24' }), 246, -3466, Math.PI / 2 - .5);   // annex just above the road, by the tunnel under Yastrebets 3
  const sd = [ex[1], -ex[0]], at = (al, sl) => [eb[0] + ex[0] * al + sd[0] * sl, eb[2] + ex[1] * al + sd[1] * sl];   // sd: the side away from the queue
  out.ticketsY = put(woodKiosk(), ...at(-3, 13.5), Math.atan2(-sd[0], -sd[1]));
  { const bb = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 768; cv.height = 384; const c = cv.getContext('2d'); const gr = c.createLinearGradient(0, 0, 0, 384); gr.addColorStop(0, '#2457b8'); gr.addColorStop(1, '#8fb8ea'); c.fillStyle = gr; c.fillRect(0, 0, 768, 384);
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, 384); c.lineTo(0, 300); c.lineTo(220, 200); c.lineTo(380, 280); c.lineTo(560, 170); c.lineTo(768, 290); c.lineTo(768, 384); c.fill(); c.font = '900 64px Inter, sans-serif'; c.fillText('ЗАРЕДИ', 36, 86); c.fillText('ОНЛАЙН', 36, 150);
    c.fillStyle = '#c8202a'; c.font = 'italic 900 44px Inter, sans-serif'; c.textAlign = 'right'; c.fillText('И НАПРАВО', 740, 316); c.fillText('НА ПИСТИТЕ', 740, 364);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const pl = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), new THREE.MeshStandardMaterial({ map: t, roughness: .6 })); pl.position.y = 2.9; bb.add(pl);
    const back = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3, .1), MT({ color: '#3a3f46' })); back.position.set(0, 2.9, -.07); back.castShadow = true; bb.add(back);
    for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.6, .12), MT({ color: '#3a3f46' })); leg.position.set(s * 2.4, .8, -.07); bb.add(leg); }
    out.expressBillboard = put(bb, ...at(-13, 11), Math.atan2(-sd[0] - ex[0] * .8, -sd[1] - ex[1] * .8)); }
  reservoir(T, scene, 424, -3450, 36, 30, 1474.2 - 1250);
  // Yastrebets Express top (2,049 m): rescue post, webcam + weather station
  { const t = E[E.length - 1]; out.rescueY = spot(t[0] + 16, t[2] - 10, 3, -2, flatHouse(7, 5, 3.2, '#efefed', { sign: 'ПСС · SKI RESCUE', signBg: '#e10600', cross: true }), Math.atan2(ex[0], ex[1]) + Math.PI);
    const wm = weatherMast(out.spin); const [a, c] = off(t[0] + 24, t[2] - 4, 3, 0); wm.position.set(a, T.heightAt(a, c), c); scene.add(wm); }
  // Markudjik 2 top (~2,550 m): rescue post + weather station; bottom: white flat-roofed huts where the roads meet
  { const t = L.markudjik_2.path[L.markudjik_2.path.length - 1]; out.rescueM = spot(t[0] - 14, t[2] + 12, -3, 2, flatHouse(7, 5, 3.2, '#efefed', { sign: 'ПСС · SKI RESCUE', signBg: '#e10600', cross: true }), 1.2);
    const wm = weatherMast(out.spin); const [a, c] = off(t[0] - 22, t[2] + 4, -3, 0); wm.position.set(a, T.heightAt(a, c), c); scene.add(wm); }
  { const b = L.markudjik_2.path[0]; out.wc = spot(b[0] + 12, b[2] + 16, 3, 3, flatHouse(6, 4, 2.8, '#f2f2f0', { sign: 'WC · WiFi' }), 2.4);
    const wm = weatherMast(out.spin); wm.scale.setScalar(.7); const [a, c] = off(b[0] + 18, b[2] + 22, 3, 3); wm.position.set(a, T.heightAt(a, c), c); scene.add(wm); }
  out.white = putAt(flatHouse(14, 9, 4.6, '#f4f3ef', { sign: 'THE WHITE HOUSE', trim: '#9aa0a8' }), -78.8, 155.4, 7.5, roadDir2 + .5 + Math.PI);
  out.white2 = putAt(flatHouse(9, 7, 3.6, '#e9e6df', { trim: '#9aa0a8' }), -27, 152, 5.5, roadDir2);
  out.bonkers = putAt(chalet(18, 7, 4.6, '#6e4b2e', false, { sign: 'BONKERS · HOT FOOD', shutter: '#c8352b', roof: '#8d939b' }), -125.8, 218.8, 9, roadDir2);
  out.shed = putAt(flatHouse(6, 5, 3, '#cfd2d6', { trim: '#8d939b' }), -140.2, 238.6, 4, roadDir2);
  out.bonkers2 = putAt(chalet(14, 7, 4.2, '#6e4b2e', false, { roof: '#8d939b' }), -96, 174, 7, roadDir2);
  // gondola top: rescue post next to the station
  out.rescueTop = spot(n.start_gondola_top[0] + 24, n.start_gondola_top[2] - 14, 3, -2, flatHouse(7, 5, 3.2, '#efefed', { sign: 'ПСС · SKI RESCUE', signBg: '#e10600', cross: true }), -1.2);
  out.school = putAt(chalet(7, 6, 4.6, '#c8352b', false, { sign: 'SKI SCHOOL' }), 6, 77, 4.5, roadDir2);   // the small red-roofed hut by the station
  Object.assign(out, makeVillage(T, world, scene, { chalet, hotel, put })); out.sit = makeSitnyakovo(T, world, scene, { chalet, hotel, put });   // palace, village, food trailer at the Express
  // café terrace: tables + umbrellas
  const terrace = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .06, 16), M('#6b4a30', .8)); t.position.set((i % 2) * 2.6 - 1.3, .95, (i >> 1) * 2.6); terrace.add(t);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .95, 6), M('#2a2a2a')); leg.position.set(t.position.x, .47, t.position.z); terrace.add(leg);
    const um = new THREE.Mesh(new THREE.ConeGeometry(1.4, .5, 8, 1, true), M(i % 2 ? '#c8352b' : '#f3efe6', .8)); um.material.side = THREE.DoubleSide; um.position.set(t.position.x, 2.6, t.position.z); terrace.add(um);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 2.4, 6), M('#ddd')); pole.position.set(t.position.x, 1.3, t.position.z); terrace.add(pole);
  }
  terrace.traverse(o => { if (o.isMesh) o.castShadow = true }); terrace.userData.open = true;
  out.terrace = put(terrace, n.cocoa_spot[0] + 8, n.cocoa_spot[2] - 2, -.5);
  return out;
}

// ---------- piste furniture: marker poles, signs, kickers, flakes ----------
const RUNCOL = { green: '#2e9e44', blue: '#1f5fd6', red: '#d42b2b', black: '#111111', orange: '#f08a00' };
export function makePisteStuff(T, world, scene) {
  const poles = [], pm = new THREE.Matrix4(), q = new THREE.Quaternion();
  const poleGeo = mergeGeometries([colorGeo(new THREE.CylinderGeometry(.06, .07, 2.4, 6).translate(0, 1.2, 0), '#f4f4f4').toNonIndexed(), colorGeo(new THREE.CylinderGeometry(.075, .075, .9, 6).translate(0, 2.05, 0), '#ffffff').toNonIndexed(), colorGeo(new THREE.CylinderGeometry(.32, .32, .06, 18).rotateX(Math.PI / 2).translate(0, 2.65, 0), '#ffffff').toNonIndexed()]);
  const byColor = {};
  // no poles inside another run's piste (where runs merge), and never two poles closer than ~14 m
  const placed = new Map(), cellK = (x, z) => ((x / 14) | 0) + ',' + ((z / 14) | 0);
  const markerOk = (r, x, z) => {
    if (T.pipe.ramp(x, z, T.rawH(x, z)) - T.rawH(x, z) > .1) return false;   // nor on the drop-in
    if (T.pipe.near(x, z) && Math.abs(T.pipe.at(x, z).t) < T.pipe.W + 6) return false;   // no piste poles in the half pipe
    if (((x - 424) / 39) ** 2 + ((z + 3450) / 33) ** 2 < 1) return false;   // nor in the reservoir
    for (const o of world.runs) { if (o === r || o.free || o.minor) continue; for (let i = 0; i < o.pts.length; i += 2) { const q = o.pts[i], lim = (q[3] * 1.05) ** 2; if ((q[0] - x) ** 2 + (q[2] - z) ** 2 < lim) return false; } }
    for (const rd of world.roads || []) for (const pc of rd.pieces) for (const q of pc) if ((q[0] - x) ** 2 + (q[2] - z) ** 2 < 64) return false;   // keep the road clear
    const ci = (x / 14) | 0, cj = (z / 14) | 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of placed.get((ci + a) + ',' + (cj + b)) || []) if ((q[0] - x) ** 2 + (q[1] - z) ** 2 < 14 * 14) return false;
    const k = cellK(x, z); (placed.get(k) || placed.set(k, []).get(k)).push([x, z]); return true;
  };
  for (const r of world.runs) {
    if (r.free || r.minor || r.hidden || r.wild) continue;   // the Musala freeride is unmarked
    const pts = r.pts; let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[2] - a[2]); acc += d; if (acc < 26) continue; acc = 0;
      const nx = -(b[2] - a[2]) / d, nz = (b[0] - a[0]) / d;
      for (const s of [-1, 1]) { const x = b[0] + nx * s * (b[3] + 1.2), z = b[2] + nz * s * (b[3] + 1.2); if (!markerOk(r, x, z)) continue; const v = new THREE.Vector3(x, T.heightAt(x, z) - .15, z); v.ry = Math.atan2(b[0] - a[0], b[2] - a[2]); (byColor[r.color] ||= []).push(v); }
    }
  }
  for (const [c, list] of Object.entries(byColor)) {
    const g = poleGeo.clone(); const col = g.attributes.color, cc = new THREE.Color(RUNCOL[c]);
    for (let i = 0; i < col.count; i++) if (g.attributes.position.getY(i) > 1.58) col.setXYZ(i, cc.r, cc.g, cc.b);
    const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), list.length);
    list.forEach((p, i) => im.setMatrixAt(i, pm.compose(p, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.ry || 0), new THREE.Vector3(1, 1, 1)))); im.castShadow = true; scene.add(im); poles.push(im);
  }
  // run name signs at run starts
  const signAt = [];
  for (const r of world.runs) {
    if (!r.name || r.free || r.hidden || r.wild || r.id.includes('_1') && r.key !== 'yastrebets_1' && r.key !== 'markudjik_1') continue;
    const p = r.pts[Math.min(3, r.pts.length - 1)], a = r.pts[0], b = r.pts[Math.min(6, r.pts.length - 1)];
    const nx = -(b[2] - a[2]), nz = b[0] - a[0], L = Math.hypot(nx, nz) || 1; if (signAt.some(q => q[2] === r.name)) continue; let o_ = p[3] + 4, x = p[0] + nx / L * o_, z = p[2] + nz / L * o_; while (signAt.some(q => Math.hypot(q[0] - x, q[1] - z) < 5) && o_ < 60) { o_ += 3; x = p[0] + nx / L * o_; z = p[2] + nz / L * o_; } signAt.push([x, z, r.name]);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160; const g = cv.getContext('2d');
    g.fillStyle = '#5b3b22'; g.fillRect(0, 0, 512, 160); g.fillStyle = '#f5ecd8'; g.fillRect(8, 8, 496, 144);
    g.fillStyle = RUNCOL[r.color]; g.beginPath(); g.arc(80, 80, 48, 0, 7); g.fill();
    g.fillStyle = '#2a1a0e'; g.font = 'bold 54px Rubik, sans-serif'; g.textBaseline = 'middle'; g.fillText(r.name, 150, 62); g.font = '36px Rubik, sans-serif'; g.fillText(r.name_bg || '', 150, 118);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const sign = new THREE.Group(); const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1, .1), [M('#5b3b22'), M('#5b3b22'), M('#5b3b22'), M('#5b3b22'), new THREE.MeshStandardMaterial({ map: tex, roughness: .8 }), new THREE.MeshStandardMaterial({ map: tex, roughness: .8 })]);
    board.position.y = 2.4; sign.add(board); for (const s of [-1.3, 1.3]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, 2.6, 6), M('#5b3b22')); post.position.set(s, 1.3, 0); sign.add(post); }
    sign.position.set(x, T.heightAt(x, z) - .2, z); sign.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]) + Math.PI; sign.traverse(o => { if (o.isMesh) o.castShadow = true }); scene.add(sign);
  }
  // kickers: small snow ramps on a few runs (also added to the height field)
  const kickers = [];
  const spots = [['haramia', .35], ['haramia', .7], ['yastrebets_3', .3], ['yastrebets_3', .62], ['markudjik_1', .45], ['popangelov', .5], ['yastrebets_1', .55], ['suhar', .5], ['martinovi_1', .4], ['sitnyakovo_3', .5], ['sitnyakovo_1', .2], ['rila', .45], ['iglika', .62]];
  const kmat = new THREE.MeshStandardMaterial({ color: '#f6f9fd', roughness: .7 });
  for (const [key, f] of spots) {
    const r = world.runs.find(rr => rr.id === key); if (!r) continue;
    const i = Math.floor(r.pts.length * f), a = r.pts[i - 1], b = r.pts[i + 1]; if (!a || !b) continue;
    const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, cx = r.pts[i][0], cz = r.pts[i][2];
    const len = 11, wid = 4.2, hgt = 1.55;
    const f2 = (x, z) => { const s = (x - cx) * ux + (z - cz) * uz, t = (x - cx) * -uz + (z - cz) * ux; if (s < -len || s > .6 || Math.abs(t) > wid) return 0; const ramp = s < 0 ? (1 + s / len) ** 1.6 * hgt : hgt * (1 - s / .6); const side = 1 - THREE.MathUtils.smoothstep(Math.abs(t), wid - 1.2, wid); return Math.max(0, ramp) * side; };
    T.bumps.push({ f: f2 });
    const g = new THREE.PlaneGeometry(len + 2.6, wid * 2 + 2, 22, 10); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const s = p.getX(k) - len / 2 + .3, t = p.getZ(k), x = cx + ux * s - uz * t, z = cz + uz * s + ux * t; p.setXYZ(k, x, T.heightAt(x, z) + .02, z); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, T.material); m.receiveShadow = m.castShadow = true; scene.add(m);
    kickers.push({ x: cx, z: cz, ux, uz });
  }
  // collectible snowflakes ✻ along runs
  const flakeTex = crispFlake('#eaff00', '#fbffc4');   // neon yellow, dark rim: pops on bright snow
  const flakes = []; const R = rnd(5); const fmat = new THREE.SpriteMaterial({ map: flakeTex, transparent: true, depthWrite: false, toneMapped: false });
  for (const r of world.runs) {
    if (r.minor) continue; const every = r.key === 'musala_pathway' ? 46 : 36;
    for (let i = 8; i < r.pts.length - 4; i += every) {
      const a = r.pts[i - 1], b = r.pts[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), o = (R() - .5) * r.pts[i][3] * 1.1;
      const x = r.pts[i][0] - dz / L * o, z = r.pts[i][2] + dx / L * o, s = new THREE.Sprite(fmat); s.scale.set(1, 1, 1);
      s.position.set(x, T.heightAt(x, z) + 1.1, z); scene.add(s); flakes.push({ s, x, z, got: false, ph: R() * 6 });
    }
  }
  // trails of flakes over the flat stretches, to keep you rolling
  for (const r of world.runs) {
    const P = r.pts; let s0 = -1;
    const grade = i => { const a = P[Math.max(0, i - 3)], b = P[Math.min(P.length - 1, i + 3)]; return (a[1] - b[1]) / (Math.hypot(b[0] - a[0], b[2] - a[2]) || 1); };
    for (let i = 0; i <= P.length; i++) {
      const flat = i < P.length && grade(i) < .045;
      if (flat && s0 < 0) s0 = i;
      if (!flat && s0 >= 0) {
        let len = 0; for (let k = s0 + 1; k < i; k++) len += Math.hypot(P[k][0] - P[k - 1][0], P[k][2] - P[k - 1][2]);
        if (len > 30) { let acc = 9; for (let k = s0 + 1; k < i; k++) { acc += Math.hypot(P[k][0] - P[k - 1][0], P[k][2] - P[k - 1][2]); if (acc >= 11) { acc = 0;
          const x = P[k][0], z = P[k][2]; if (flakes.some(f => (f.x - x) ** 2 + (f.z - z) ** 2 < 49)) continue;
          const s = new THREE.Sprite(fmat); s.scale.set(1, 1, 1); s.position.set(x, T.heightAt(x, z) + 1.1, z); scene.add(s); flakes.push({ s, x, z, got: false, ph: k * .7, trail: true }); } } }
        s0 = -1;
      }
    }
  }
  return { kickers, flakes };
}

// ---------- the car road that runs below the pistes, through small tunnels ----------
export function makeRoads(T, world, scene) {
  const out = { roads: [] }; if (!world.roads) return out;
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const c = cv.getContext('2d');
  c.fillStyle = '#d9dee4'; c.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 900; i++) { const v = 200 + Math.random() * 40; c.fillStyle = `rgba(${v},${v + 3},${v + 8},.5)`; c.fillRect(Math.random() * 128, Math.random() * 256, 2, 3); }
  for (const x of [30, 44, 84, 98]) { c.fillStyle = 'rgba(120,128,138,.45)'; c.fillRect(x, 0, 7, 256); }            // packed tyre tracks
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 }), bank = MT({ color: '#f7f9fc', roughness: .95 });
  const berms = [];
  for (const r of world.roads) {
    for (const piece of r.pieces) {
      if (piece.length < 2) continue;
      const pos = [], uv = [], idx = []; let acc = 0;
      for (let i = 0; i < piece.length; i++) {
        const p = piece[i], a = piece[Math.max(0, i - 1)], b = piece[Math.min(piece.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, nx = -dz / L * r.w / 2, nz = dx / L * r.w / 2;
        if (i) acc += Math.hypot(p[0] - piece[i - 1][0], p[2] - piece[i - 1][2]);
        const y = Math.max(p[1], T.heightAt(p[0], p[2]) - .02) + .06;
        const yl = Math.max(y, T.heightAt(p[0] + nx, p[2] + nz) + .06, T.heightAt(p[0] + nx * .5, p[2] + nz * .5) + .06), yr = Math.max(y, T.heightAt(p[0] - nx, p[2] - nz) + .06, T.heightAt(p[0] - nx * .5, p[2] - nz * .5) + .06), hot = T.sample(T.groom, p[0], p[2]) > 25; pos.push(p[0] + nx, hot ? yl : y, p[2] + nz, p[0] - nx, hot ? yr : y, p[2] - nz); uv.push(0, acc / 6, 1, acc / 6);
        if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
        // snow berms thrown up by the plough
        if (T.sample(T.groom, p[0], p[2]) < 25 && !r.portals.some(q => Math.hypot(q.x - p[0], q.z - p[2]) < 7)) for (const s of [-1, 1]) { const bx = p[0] + nx * s * 1.12, bz = p[2] + nz * s * 1.12; if (bx > 1700 && world.roads.some(o => o.pieces.some(c => c !== piece && c.some(e => (e[0] - bx) ** 2 + (e[2] - bz) ** 2 < (o.w / 2 + 1.2) ** 2)))) continue; if (r.lane && r.gaps.some(e => (e[0] - bx) ** 2 + (e[1] - bz) ** 2 < 120)) continue;   // no snow bank across a side road or at a bus stop
          berms.push(new THREE.Matrix4().compose(new THREE.Vector3(bx, T.heightAt(bx, bz) + .05, bz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(dx, dz)), new THREE.Vector3(.75, .55, 2.6))); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m);
    }
    // tunnel portals: concrete headwall with a dark opening, wing walls, snow on top
    const conc = MT({ map: concTex(), color: '#c9ccd0', roughness: .85 }), dark = new THREE.MeshBasicMaterial({ color: '#0d0f12' }), snow = MT({ color: '#fbfcfe', roughness: .95 });
    for (const pt of r.portals) {
      const P = new THREE.Group(); P.position.set(pt.x, pt.y, pt.z); P.rotation.y = pt.yaw; scene.add(P);
      const B = (w, h, d, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; P.add(o); return o; };
      const H = Math.max(6.4, pt.top - pt.y + .8);
      B(12, H, 1.1, conc, 0, H / 2 - .5, 0);                                            // headwall up to the piste above
      const hole = new THREE.Shape(); hole.moveTo(-3.1, 0); hole.lineTo(3.1, 0); hole.lineTo(3.1, 2.3); hole.absarc(0, 2.3, 3.1, 0, Math.PI); hole.lineTo(-3.1, 0);
      const hm = new THREE.Mesh(new THREE.ShapeGeometry(hole, 16), dark); hm.position.set(0, -.05, .57); P.add(hm);
      const rimG = new THREE.Shape(); rimG.absarc(0, 2.3, 3.55, 0, Math.PI); rimG.lineTo(-3.1, 2.3); rimG.absarc(0, 2.3, 3.1, Math.PI, 0, true); rimG.lineTo(3.55, 2.3);
      const rm = new THREE.Mesh(new THREE.ShapeGeometry(rimG, 16), MT({ color: '#a9adb2', roughness: .8 })); rm.position.set(0, -.05, .565); P.add(rm);
      for (const s of [-1, 1]) { const wg = B(.8, Math.min(H, 4), 7, conc, s * 6.4, Math.min(H, 4) / 2 - .5, 3.3, s * -.4); }
      B(12.4, .5, 1.7, snow, 0, H - .25, 0);
      const ln = new THREE.Mesh(new THREE.PlaneGeometry(5.6, .3), MT({ color: '#ffcc00' })); ln.position.set(0, 5.75, .57); P.add(ln);
    }
    out.roads.push(r);
  }
  const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(.9, 8, 5), bank, berms.length); berms.forEach((m, i) => bm.setMatrixAt(i, m)); bm.receiveShadow = true; scene.add(bm);
  return out;
}
