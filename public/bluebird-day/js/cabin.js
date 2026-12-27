// The six-seat Yastrebets cabin after Zhelyo's photos: a rounded red-orange shell, big dark panes with soft corners, two-leaf doors on the sides,
// a white ski rack at each end and a hooked arm up to the cable. x runs along the cable, z to the sides; the cable is 3.3 m above the origin.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gripGeo } from './world.js';
const RED = '#df4a1c', N = 4.4, HY = [[-.96, 0, 0], [-.95, .5, .42], [-.89, .67, .56], [-.72, .77, .655], [-.3, .855, .735], [.1, .905, .775], [.45, .9, .77], [.7, .845, .72], [.86, .74, .63], [.95, .56, .47], [.99, .3, .25], [1, 0, 0]];
const side = y => { let i = 1; while (i < HY.length - 1 && HY[i][0] < y) i++; const a = HY[i - 1], b = HY[i], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
const sm = y => { const a = side(y - .05), b = side(y), c = side(y + .05); return y < -.88 || y > .9 ? b : [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3]; };
const onX = (y, z) => { const [hx, hz] = sm(y); return hx * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(z) / hz), N)), 1 / N); }, onZ = (y, x) => { const [hx, hz] = sm(y); return hz * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x) / hx), N)), 1 / N); };
function tint(g, c, k = 0) { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, col = new THREE.Color(c), a = new Float32Array(n * 3), q = new Float32Array(n).fill(k); for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aK', new THREE.BufferAttribute(q, 1)); g.deleteAttribute('uv'); return g; }
function shell(seg, rows) {
  const P = [], I = []; for (const y of rows) { const [hx, hz] = sm(y); for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / N; P.push(Math.sign(c) * Math.pow(Math.abs(c), e) * hx, y, Math.sign(s) * Math.pow(Math.abs(s), e) * hz); } }
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + (i + 1) % seg; I.push(a, a + seg, b, b, a + seg, b + seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// panes: [end or side, sign, centre along the wall, centre height, half width, half height]
const WIN = [['x', 1, 0, .33, .6, .42], ['x', -1, 0, .33, .6, .42], ...[1, -1].flatMap(s => [['z', s, -.4, .33, .335, .42], ['z', s, .4, .33, .335, .42]])];
function patch([ax, s, c, cy, w, h], r0, r1, out, seg, rings) {   // a rounded pane lying on the shell, from r0 to r1 of its size
  const P = [], I = []; for (let r = 0; r <= rings; r++) { const k = r0 + (r1 - r0) * r / rings; for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), u = c + Math.sign(C) * Math.pow(Math.abs(C), .42) * w * k, y = cy + Math.sign(S) * Math.pow(Math.abs(S), .42) * h * k, d = (ax === 'x' ? onX(y, u) : onZ(y, u)) + out; ax === 'x' ? P.push(d * s, y, u) : P.push(u, y, d * s); } }
  const f = (ax === 'x') !== (s > 0); for (let r = 0; r < rings; r++) for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + (i + 1) % seg; f ? I.push(a, a + seg, b, b, a + seg, b + seg) : I.push(a, b, a + seg, b, b + seg, a + seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const tube = (p, r, n, m) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(...q)), false, 'centripetal'), n, r, m, false);
const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const ARM = [[0, .93, 0], [0, 1.1, -.02], [0, 1.24, -.17], [0, 1.44, -.32], [0, 1.8, -.36], [0, 2.5, -.33], [0, 2.95, -.25], [0, 3.16, -.1], [0, 3.22, 0]];
function person(x, z, c, k, helmet) {
  const s = Math.sign(x), P = [], t = new THREE.CapsuleGeometry(.155, .3, 4, 10); t.scale(.85, 1, 1.1); t.translate(x, -.1, z); P.push(tint(t, c, k)); const h = new THREE.SphereGeometry(.115, 12, 9); h.translate(x - s * .02, .37, z); P.push(tint(h, '#e2b391', k)); const m = new THREE.SphereGeometry(.142, 12, 7, 0, Math.PI * 2, 0, 1.75); m.translate(x, .39, z); P.push(tint(m, helmet, k));
  P.push(tint(box(.42, .15, .27, x - s * .2, -.37, z), '#23262c', k));
  for (const e of [-1, 1]) { const a = tube([[x + s * .02, .08, z + e * .15], [x - s * .06, -.14, z + e * .19], [x - s * .24, -.24, z + e * .12]], .055, 6, 6); P.push(tint(a, c, k)); const h2 = new THREE.SphereGeometry(.058, 8, 6); h2.translate(x - s * .27, -.24, z + e * .11); P.push(tint(h2, '#1c1e22', k)); }
  const gg = new THREE.SphereGeometry(.122, 12, 6, 0, Math.PI, 1.15, .55); gg.rotateY(s > 0 ? -Math.PI / 2 : Math.PI / 2); gg.translate(x - s * .022, .385, z); P.push(tint(gg, '#24324a', k)); return P;
}
function board(s, z, c) { const g = new THREE.CapsuleGeometry(.14, 1.3, 6, 14); g.scale(.12, 1, 1); g.translate(s * (onX(-.5, 0) + .12), .12, z); return tint(g, c); }
function skis(s, z, c, k) { const X = onX(-.5, 0) + .13, P = []; for (const d of [-.05, .05]) { P.push(tint(tube([[s * X, -.66, z + d], [s * (X - .015), .1, z + d], [s * (X - .035), .85, z + d], [s * (X + .03), 1.02, z + d]], .03, 8, 5), c, k)); } return P; }
const COATS = ['#2b6cb0', '#e5b321', '#1f8a5b', '#7a3fa0', '#d23a6b', '#e8e9ea'], HELM = ['#1b1d21', '#f2f2f2', '#c8202a', '#22345c', '#1b1d21', '#3a8f8a'];
// crew: who sits inside during the ride up; without it the seats fill by chance (a different mix in every cabin)
export function cabinGeo(crew = null) {
  const P = [], rows = [-.96, -.955, -.95, -.92, -.89, -.8, -.7, -.5, -.3, -.1, .1, .3, .5, .62, .7, .78, .86, .905, .95, .975, .99, 1]; P.push(tint(shell(64, rows), RED, -1));
  for (const w of WIN) P.push(tint(patch(w, .985, 1.075, .008, 44, 1), '#17191d'));                                              // rubber seal
  for (const s of [-1, 1]) { for (const x of [0]) { const L = []; for (let y = -.78; y <= .84; y += .18) L.push([x, y, s * (onZ(y, x) + .001)]); P.push(tint(tube(L, .009, 18, 4), '#6e1e0a')); }   // door leaves
    P.push(tint(tube([[-.42, -.76, s * (onZ(-.76, .42) - .02)], [-.36, -.76, s * (onZ(-.76, .36) + .05)], [0, -.76, s * (onZ(-.76, 0) + .06)], [.36, -.76, s * (onZ(-.76, .36) + .05)], [.42, -.76, s * (onZ(-.76, .42) - .02)]], .026, 10, 6), '#2a2d32'));   // step
    const X = onX(-.42, 0) + .15, q = (y, z, d = 0) => [s * (X + d), y, z];                                                       // ski rack: a white tube with two holders and the number plate
    P.push(tint(tube([[s * onX(-.36, .5), -.36, -.52], q(-.34, -.5, -.03), q(-.3, -.36), q(-.29, 0), q(-.3, .36), q(-.34, .5, -.03), [s * onX(-.36, .5), -.36, .52]], .02, 30, 7), '#eceff1'));
    P.push(tint(tube([[s * onX(-.64, .5), -.62, -.5], q(-.64, -.48, -.04), q(-.66, -.34), q(-.66, 0), q(-.66, .34), q(-.64, .48, -.04), [s * onX(-.64, .5), -.62, .5]], .02, 30, 7), '#eceff1'));
    for (const z of [-.3, .3]) P.push(tint(box(.035, .4, .07, s * (X - .005), -.48, z), '#25282d'));
    P.push(tint(box(.02, .13, .22, s * (onX(-.47, 0) + .012), -.47, 0), '#f4f4f2'));
    P.push(tint(box(.34, .07, 1.0, s * .52, -.46, 0), '#33373d'), tint(box(.05, .42, 1.0, s * .73, -.2, 0), '#3c4147')); }            // benches
  P.push(tint(box(.5, .06, .34, 0, .985, 0), '#8f979e'), tint(tube(ARM, .052, 40, 9), '#c9ced2'), tint(box(.34, .09, .13, 0, 1.03, 0), '#7c858f')); { const g = gripGeo(false); g.deleteAttribute('aK'); g.rotateY(Math.PI / 2); g.translate(0, 3.3, 0); const c = g.attributes.color.clone(), n = tint(g, '#fff'); n.setAttribute('color', c); P.push(n); }
  P.push(tint(box(.22, .1, .22, 0, -.99, 0), '#4b5056'));
  if (crew) crew.forEach(([c, h], i) => { P.push(...person(i ? -.52 : .52, i ? .12 : -.1, c, 0, h)); P.push(...(i ? skis(-1, -.2, '#1b1d21', 0) : [board(1, .14, '#f3f1ea')])); });
  else for (let i = 0; i < 6; i++) { const s = i < 3 ? 1 : -1, z = (i % 3 - 1) * .4; P.push(...person(s * .52, z, COATS[i], i + 1, HELM[i])); if (i % 3 !== 1) P.push(...skis(s, z * .75, ['#d9dde1', '#c8202a', '#1b1d21', '#e5b321', '#2b6cb0', '#1f8a5b'][i], i + 1)); }
  const glass = WIN.map(w => tint(patch(w, .001, 1, -.006, 36, 5), '#ffffff'));
  const g = mergeGeometries([mergeGeometries(P), mergeGeometries(glass)], true); return g;
}
export function cabinFar() {   // far away: the same outline, painted panes
  const P = [tint(shell(28, [-.96, -.93, -.72, -.1, .15, .5, .78, .93, 1]), RED)]; for (const w of WIN) P.push(tint(patch(w, .001, 1.05, .03, 16, 3), '#1b242c'));
  P.push(tint(tube(ARM, .06, 9, 5), '#c0c6cb'), tint(box(.5, .16, .2, 0, 3.27, 0), '#5a626a')); for (const s of [-1, 1]) P.push(tint(box(.04, .05, 1, s * 1, -.3, 0), '#eceff1'), tint(box(.04, .05, 1, s * .98, -.65, 0), '#eceff1'));
  const g = mergeGeometries(P); g.deleteAttribute('aK'); return g;
}
export function cabinMats() {
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .05, side: THREE.DoubleSide, envMapIntensity: 1.4 });
  const wins = WIN.map(([ax, s, c, y, w, h]) => ax === 'x' && s > 0 ? `if(abs(p.x)>.6) m=min(m, pow(abs(p.z)/${w.toFixed(3)},4.76)+pow(abs(p.y-${y.toFixed(3)})/${h.toFixed(3)},4.76));` : ax === 'z' && s > 0 ? `if(abs(p.z)>.52) m=min(m, pow(abs(p.x-(${c.toFixed(3)}))/${w.toFixed(3)},4.76)+pow(abs(p.y-${y.toFixed(3)})/${h.toFixed(3)},4.76));` : '').join('');
  paint.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK; attribute float aSeed; varying vec3 vCab; varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCab = position; vK = aK; if (aK > .5 && fract(sin(mod(aSeed * 7.13 + aK * 3.77, 6.2831) * 12.9898) * 437.585) > .62) transformed = vec3(0.);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCab; varying float vK;').replace('#include <color_fragment>', `#include <color_fragment>\nif (vK < -.5) { vec3 p = vCab; float m = 9.; ${wins} if (m < 1.) discard; if (!gl_FrontFacing) diffuseColor.rgb = vec3(.30, .29, .28); }`);
  }; paint.customProgramCacheKey = () => 'cabin';
  return [paint, new THREE.MeshStandardMaterial({ color: '#0e1a24', roughness: .06, metalness: .25, transparent: true, opacity: .5, envMapIntensity: 2.2, depthWrite: false, side: THREE.DoubleSide })];
}
