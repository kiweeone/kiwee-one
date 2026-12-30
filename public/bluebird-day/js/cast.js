// Everyone who lives on the mountain: sculpted shapes (models/cast.bin, made by work/cast), fur, and people put together from clothes.
import * as THREE from 'three';
const buf = await (await fetch(new URL('../models/cast.bin', import.meta.url))).arrayBuffer(), hl = new DataView(buf).getUint32(0, true), META = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), O = 4 + hl, geos = {};
export const LITE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export function geo(name) {
  if (geos[name]) return geos[name]; if (!META[name]) { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)); e.setDrawRange(0, 0); e.boundingSphere = new THREE.Sphere(new THREE.Vector3(), .1); return geos[name] = e; } const m = META[name], n = m.n, p = new Uint16Array(buf, O + m.p, n * 4), c = new Uint8Array(buf, O + m.c, n * 4), P = new Float32Array(n * 3), C = new Float32Array(n * 3), F = new Float32Array(n);
  for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) { P[i * 3 + a] = m.lo[a] + p[i * 4 + a] / 65535 * (m.hi[a] - m.lo[a]); C[i * 3 + a] = (c[i * 4 + a] / 255) ** 2 * m.mc; } F[i] = c[i * 4 + 3] / 255 * 2.2; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, O + m.q, n * 4), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('fl', new THREE.BufferAttribute(F, 1)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, O + m.i, m.t), 1)); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.12; return geos[name] = g;
}
// ---------- fur: thin layers over the skin, cut into single hairs that get thinner and lighter toward the tip ----------
const NL = LITE ? 10 : 18, furM = {}, order = (() => { const o = []; for (let s = 16; o.length < 32; s /= 2) for (let k = s; k <= 32; k += s) if (!o.includes(k)) o.push(k); return o; })(), sh = new Float32Array(NL); { const pick = order.slice(0, NL).map(k => k / 32); pick.forEach((k, i) => sh[i] = k); }
function furMat(len, dens, droop) {
  const k = [len, dens, droop].join(); if (furM[k]) return furM[k]; const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fl; attribute float sh; varying vec3 vP0; varying float vS; varying float vF;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvP0 = position; vS = sh; vF = fl; { float L = ${len.toFixed(4)} * fl; vec3 q = normal * sh; q.y -= ${droop.toFixed(3)} * sh * sh; q += .22 * sh * sh * vec3(sin(position.y * 31. + position.z * 17.), 0., sin(position.x * 27. + position.y * 13.)); transformed += q * L; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP0; varying float vS; varying float vF; vec3 fh(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }')
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ if (vF < .06) discard; vec3 q = vP0 * ${dens.toFixed(1)}, c = floor(q), r = fh(c + 7.); float d = length(fract(q) - .5 - (r - .5) * .5), h = .45 + .55 * r.x; if (vS > h || d > mix(.62, .1, vS / h)) discard; diffuseColor.rgb *= mix(.5, 1.18, vS) * (.8 + .4 * r.y); }`); };
  m.customProgramCacheKey = () => 'fur' + k; return furM[k] = m;
}
const skins = {}; const V = new THREE.Vector3();
// one sculpted piece; fur = [length, hairs per metre, droop]
export function part(name, { rough = .85, fur = null, shadow = true } = {}) {
  const key = rough + (fur ? 'f' : ''), mat = skins[key] || (skins[key] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, color: fur ? '#c9c4bd' : '#ffffff' })), g = geo(name), m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true;
  if (fur) { const q = new THREE.InstancedBufferGeometry(); for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); q.setIndex(g.index); q.setAttribute('sh', new THREE.InstancedBufferAttribute(sh, 1)); q.instanceCount = NL; q.boundingSphere = g.boundingSphere; const f = new THREE.Mesh(q, furMat(...fur)); f.receiveShadow = true; m.add(f);
    m.onBeforeRender = (r, s, cam) => { V.setFromMatrixPosition(m.matrixWorld); const d = V.distanceTo(cam.position) * (cam.fov || 50) / 50; q.instanceCount = d < 9 * detail.k ? NL : d < 24 ? Math.ceil(NL * .6) : d < 60 ? 5 : 3; }; }
  return m;
}
export const gloss = (r, x, y, z, c = '#0b0908') => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), new THREE.MeshStandardMaterial({ color: c, roughness: .08 })); m.position.set(x, y, z); return m; };

// ---------- people: a detailed set of clothes near the camera, a light one farther away ----------
export const cloth = (c, r = .8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, vertexColors: true });
const wear = [];
export function piece(name, mat, tag) { const m = new THREE.Mesh(geo(name + '~'), mat); m.castShadow = true; m.receiveShadow = true; m.userData.pc = name; if (tag) m.userData.part = tag; return m; }
const UMW = THREE.Object3D.prototype.updateMatrixWorld;
export function watch(fig) { const w = { fig, l: null, near: false, flat: null }; wear.push(w);
  fig.updateMatrixWorld = function (force) { if (!w.isFlat) { const b = this.userData.body; if (b && b.on) b.solve(); return UMW.call(this, force); } if (this.matrixAutoUpdate) this.updateMatrix(); if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); else this.matrixWorld.copy(this.matrix); w.flat.matrixWorld.copy(this.matrixWorld); }; }   // one piece: no need to work out twenty-five joints
// Far away a person is drawn as one single piece instead of twenty-five. It is refreshed a few times a second, so they keep moving.
const FLATM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 }), I0 = new THREE.Matrix4(), M0 = new THREE.Matrix4(), WH = { r: 1, g: 1, b: 1 };
function bake(w) {
  const fig = w.fig, L = []; let nv = 0, ni = 0; UMW.call(fig, true); if (w.flat) for (const c of w.hid) c.visible = true;
  (function go(o) { for (const c of o.children) { if (!c.visible || c === w.flat) continue; if (c.isMesh && !c.geometry.isInstancedBufferGeometry && !Array.isArray(c.material) && !c.material.transparent && !c.material.map) { const g = c.geometry, a = g.attributes.position; if (g.drawRange.count > 0) { L.push(c); nv += a.count; ni += g.index ? g.index.count : a.count; } } go(c); } })(fig);
  let f = w.flat; if (!f) { f = w.flat = new THREE.Mesh(new THREE.BufferGeometry(), FLATM); f.castShadow = f.receiveShadow = true; f.matrixAutoUpdate = false; fig.add(f); }
  if (w.nv !== nv || w.ni !== ni) { w.nv = nv; w.ni = ni; f.geometry.dispose(); const g = f.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(nv * 4), 4, true).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(ni), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.9); w.fresh = true; }
  const G = f.geometry.attributes, P = G.position.array, N = G.normal.array, C = G.color.array, X = f.geometry.index.array; I0.copy(fig.matrixWorld).invert(); let v = 0, x = 0;
  for (const m of L) { const e = M0.multiplyMatrices(I0, m.matrixWorld).elements, g = m.geometry, p = g.attributes.position.array, na = g.attributes.normal, nr = na.array, ns = na.itemSize, nk = na.normalized ? 1 : 127, n = g.attributes.position.count, sx = 1 / (e[0] * e[0] + e[1] * e[1] + e[2] * e[2]), sy = 1 / (e[4] * e[4] + e[5] * e[5] + e[6] * e[6]), sz = 1 / (e[8] * e[8] + e[9] * e[9] + e[10] * e[10]), sc = Math.sqrt(sx) || 1;
    for (let i = 0; i < n; i++) { const a = p[i * 3], b = p[i * 3 + 1], c = p[i * 3 + 2], o = (v + i) * 3; P[o] = e[0] * a + e[4] * b + e[8] * c + e[12]; P[o + 1] = e[1] * a + e[5] * b + e[9] * c + e[13]; P[o + 2] = e[2] * a + e[6] * b + e[10] * c + e[14];
      const k = nk / sc, A = nr[i * ns] * sx * k, B = nr[i * ns + 1] * sy * k, D = nr[i * ns + 2] * sz * k, q = (v + i) * 4; N[q] = Math.max(-127, Math.min(127, e[0] * A + e[4] * B + e[8] * D)); N[q + 1] = Math.max(-127, Math.min(127, e[1] * A + e[5] * B + e[9] * D)); N[q + 2] = Math.max(-127, Math.min(127, e[2] * A + e[6] * B + e[10] * D)); }
    if (w.fresh || w.recol) { const c = m.material.color || WH, ca = m.material.vertexColors && g.attributes.color ? g.attributes.color.array : null; for (let i = 0; i < n; i++) { const o = (v + i) * 3; C[o] = c.r * (ca ? ca[i * 3] : 1); C[o + 1] = c.g * (ca ? ca[i * 3 + 1] : 1); C[o + 2] = c.b * (ca ? ca[i * 3 + 2] : 1); }
      const ix = g.index ? g.index.array : null, cn = ix ? ix.length : n, neg = M0.determinant() < 0; for (let i = 0; i < cn; i += 3) { const a = ix ? ix[i] : i, b = ix ? ix[i + 1] : i + 1, c = ix ? ix[i + 2] : i + 2; X[x++] = v + a; X[x++] = v + (neg ? c : b); X[x++] = v + (neg ? b : c); } }
    v += n; }
  G.position.needsUpdate = G.normal.needsUpdate = true; if (w.fresh || w.recol) { G.color.needsUpdate = true; f.geometry.index.needsUpdate = true; } w.fresh = w.recol = false;
  w.hid = fig.children.filter(c => c !== f && c.visible); for (const c of w.hid) c.visible = false; f.visible = true;
}
const unbake = w => { for (const c of w.hid) c.visible = true; w.flat.visible = false; w.isFlat = false; };
export const detail = { k: 1 }; const ND = [];
let wi = 0, wb = 0, T1 = 0, worn = 0; export function updatePeople(cam) { T1++; const p = cam.position, tall = (cam.fov || 50) / 50, FL = (LITE ? 17 : 27) * detail.k, BR = (LITE ? 26 : 40) * detail.k; let made = 0;
  // the nearest few get a smooth body, the rest stay simple figures
  let lim = BR; { ND.length = 0; for (const w of wear) if (w.d < BR && w.fig.userData.wear && w.fig.visible) ND.push(w.d); const N = LITE ? 6 : 16; if (ND.length > N) { ND.sort((a, b) => a - b); lim = ND[N - 1] + .01; } }
  for (let k = Math.min(16, wear.length); k--;) { const w = wear[wi++ % wear.length]; if (!w.l) { w.l = []; w.fig.traverse(o => { if (o.isMesh && o.userData.pc) w.l.push(o); }); } V.setFromMatrixPosition(w.fig.matrixWorld); const d = w.d = V.distanceTo(p) * tall, R = (LITE ? 9 : 16) * detail.k, n = w.near ? d < R * 1.2 : d < R; if (n !== w.near) { w.near = n; for (const o of w.l) o.geometry = geo(o.userData.pc + (n ? '' : '~')); }
    const wr = w.fig.userData.wear; let bd = w.fig.userData.body; if (wr && !bd && !w.isFlat && d < lim && worn !== T1) { worn = T1; bd = wr(); w.l = null; } if (bd && !w.isFlat) bd.show(bd.on ? d < Math.min(BR, lim) * 1.15 : d < lim); if (wr && !bd) bd = wr;
    const f = !n && d < 700 && (w.isFlat ? d > (bd ? BR * 1.2 : FL * .88) : d > (bd ? BR * 1.3 : FL)); if (f && !w.isFlat && made < 6) { made++; if (bd && bd.show) bd.show(false); w.isFlat = true; w.recol = true; bake(w); } else if (!f && w.isFlat && d < 700) unbake(w); }
  for (let k = wear.length, b = 0; k-- && b < 3;) { const w = wear[wb++ % wear.length]; if (w.isFlat && w.d < 90 && w.fig.visible) { bake(w); b++; } } }
// skis and boards: side cut, rounded ends, tips that turn up. col(u, v) paints the top
export function plank(len, tip, waist, tail, up0, up1, col, th = .014) {
  const N = 30, P = [], C = [], I = [], c = new THREE.Color(); for (let i = 0; i <= N; i++) { const u = i / N, k = u * 2 - 1, e = 1 - Math.max(0, Math.abs(k) - .86) / .14, round = Math.sqrt(Math.max(.0004, 1 - (1 - e) ** 2)), w = (waist + ((k > 0 ? tip : tail) - waist) * Math.min(1, (Math.abs(k) / .8) ** 2)) * round / 2, y = (k > .74 ? up1 * ((k - .74) / .26) ** 2 : 0) + (k < -.78 ? up0 * ((-.78 - k) / .22) ** 2 : 0), z = k * len / 2;
    for (const [x, h] of [[-w, 0], [w, 0], [w, th], [0, th * 1.35], [-w, th]]) { P.push(x, y + h, z); c.set(h ? col(u, x / (w || 1)) : '#1c1c20'); C.push(c.r, c.g, c.b); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) { const a = i * 5 + j, b = i * 5 + (j + 1) % 5; I.push(a, b, a + 5, b, b + 5, a + 5); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const n = g.toNonIndexed(); n.computeVertexNormals(); return n;
}
