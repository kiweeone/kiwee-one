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
    m.onBeforeRender = (r, s, cam) => { V.setFromMatrixPosition(m.matrixWorld); const d = V.distanceTo(cam.position) * (cam.fov || 50) / 50; q.instanceCount = d < 9 ? NL : d < 24 ? Math.ceil(NL * .6) : d < 60 ? 5 : 3; }; }
  return m;
}
export const gloss = (r, x, y, z, c = '#0b0908') => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), new THREE.MeshStandardMaterial({ color: c, roughness: .08 })); m.position.set(x, y, z); return m; };

// ---------- people: a detailed set of clothes near the camera, a light one farther away ----------
export const cloth = (c, r = .8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, vertexColors: true });
const wear = [];
export function piece(name, mat, tag) { const m = new THREE.Mesh(geo(name + '~'), mat); m.castShadow = true; m.receiveShadow = true; m.userData.pc = name; if (tag) m.userData.part = tag; return m; }
export function watch(fig) { const l = []; fig.traverse(o => { if (o.isMesh && o.userData.pc) l.push(o); }); wear.push({ fig, l, near: false }); }
let wi = 0; export function updatePeople(cam) { const p = cam.position, tall = (cam.fov || 50) / 50; for (let k = Math.min(12, wear.length); k--;) { const w = wear[wi++ % wear.length]; V.setFromMatrixPosition(w.fig.matrixWorld); const d = V.distanceTo(p) * tall, R = LITE ? 9 : 16, n = w.near ? d < R * 1.2 : d < R; if (n !== w.near) { w.near = n; for (const o of w.l) o.geometry = geo(o.userData.pc + (n ? '' : '~')); } } }
// skis and boards: side cut, rounded ends, tips that turn up. col(u, v) paints the top
export function plank(len, tip, waist, tail, up0, up1, col, th = .014) {
  const N = 30, P = [], C = [], I = [], c = new THREE.Color(); for (let i = 0; i <= N; i++) { const u = i / N, k = u * 2 - 1, e = 1 - Math.max(0, Math.abs(k) - .86) / .14, round = Math.sqrt(Math.max(.0004, 1 - (1 - e) ** 2)), w = (waist + ((k > 0 ? tip : tail) - waist) * Math.min(1, (Math.abs(k) / .8) ** 2)) * round / 2, y = (k > .74 ? up1 * ((k - .74) / .26) ** 2 : 0) + (k < -.78 ? up0 * ((-.78 - k) / .22) ** 2 : 0), z = k * len / 2;
    for (const [x, h] of [[-w, 0], [w, 0], [w, th], [0, th * 1.35], [-w, th]]) { P.push(x, y + h, z); c.set(h ? col(u, x / (w || 1)) : '#1c1c20'); C.push(c.r, c.g, c.b); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) { const a = i * 5 + j, b = i * 5 + (j + 1) % 5; I.push(a, a + 5, b, b, a + 5, b + 5); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const n = g.toNonIndexed(); n.computeVertexNormals(); return n;
}
