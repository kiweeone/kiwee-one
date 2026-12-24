// The Bistritsa through the palace park, laid out from the park map: a stream from the forest, stepped ponds with stone
// weirs below the palace, the bridge by the chapel, then a stream down to the pistes. It also shapes the ground there
// (palace terraces, paved lanes, the hidden path). x east, z south, metres.
import * as THREE from 'three';
const M = o => new THREE.MeshStandardMaterial({ roughness: .8, ...o }), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerpT = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * (x - a) / (b - a); } return T[T.length - 1][1]; };
// ponds, upstream first: z from, z to, water level (above the game's zero)
export const POOLS = [[-3358, -3402, 160.6], [-3402, -3440, 158.4], [-3440, -3460, 156.4], [-3460, -3481, 154.3], [-3481, -3503, 152.2], [-3503, -3529, 150.2], [-3529, -3542, 148.3]];
const WEST = [[-3542, 1276], [-3529, 1265], [-3505, 1260], [-3485, 1262], [-3465, 1264], [-3445, 1262], [-3424, 1264], [-3405, 1267], [-3381, 1263], [-3358, 1259]], EAST = [[-3542, 1287], [-3529, 1281], [-3505, 1277], [-3485, 1283], [-3465, 1285], [-3445, 1290], [-3424, 1293], [-3405, 1288], [-3381, 1281], [-3358, 1273]];
const ISLE = [1279, -3421, 5, 9];
const UP = [[1296, -3250], [1284, -3268], [1270, -3288], [1266, -3303], [1270, -3322], [1269, -3340], [1266, -3352], [1266, -3359]], DOWN = [[1281, -3540], [1288, -3552], [1295, -3570], [1300, -3600], [1294, -3624], [1282, -3638], [1275, -3664], [1269, -3698], [1264, -3732], [1267, -3760], [1282, -3792], [1305, -3813], [1334, -3834], [1360, -3858], [1384, -3888]];
export const LANES = { west: [[1160, -3346], [1186, -3344], [1204, -3362], [1214, -3384], [1212, -3408], [1204, -3436], [1200, -3464], [1200, -3490], [1206, -3512], [1212, -3528], [1200, -3572], [1190, -3600], [1188, -3632], [1190, -3660]], east: [[1214, -3398], [1226, -3380], [1238, -3362], [1253, -3350], [1277, -3349], [1303, -3372], [1317, -3405], [1329, -3449], [1355, -3478], [1381, -3501], [1404, -3528], [1433, -3543], [1452, -3552]], bridge: [[1355, -3478], [1322, -3483], [1300, -3500], [1284, -3515], [1268, -3529], [1254, -3548], [1238, -3566], [1218, -3574], [1200, -3572]] };
const PATH = [[986, -3292], [1000, -3318], [1024, -3345], [1056, -3368], [1090, -3386], [1120, -3392], [1150, -3396], [1174, -3408], [1188, -3432], [1192, -3464], [1190, -3496], [1183, -3528], [1180, -3562], [1183, -3598], [1184, -3632], [1190, -3664], [1206, -3690], [1224, -3718], [1236, -3752], [1246, -3790], [1255, -3826], [1263, -3850], [1271, -3868]];

function spline(P, step) { const c = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal'), n = Math.max(2, Math.round(c.getLength() / step)); return c.getSpacedPoints(n).map(v => [v.x, v.z]); }
function nearest(L, x, z, o) { let b = 1e9; for (let i = 0; i < L.length - 1; i++) { const p = L[i], q = L[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t); if (d < b) { b = d; o.i = i; o.t = t; } } return o.d = b; }
const along = (V, o) => V[o.i] + (V[o.i + 1] - V[o.i]) * o.t;

export function shapeRiver(H, G, world) {
  const B = [1040, 1470, -3920, -3240], j0 = Math.round((B[0] - G.x0) / G.step), j1 = Math.round((B[1] - G.x0) / G.step), i0 = Math.round((B[2] - G.z0) / G.step), i1 = Math.round((B[3] - G.z0) / G.step), C = G.cols;
  const at = (x, z) => { const fj = (x - G.x0) / G.step, fi = (z - G.z0) / G.step, j = fj | 0, i = fi | 0, u = fj - j, v = fi - i, q = i * C + j; return (H[q] * (1 - u) + H[q + 1] * u) * (1 - v) + (H[q + C] * (1 - u) + H[q + C + 1] * u) * v; };
  const cells = f => { for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) f(i * C + j, G.x0 + j * G.step, G.z0 + i * G.step); };
  const run = world.runs.find(r => r.id === 'palace_path'), oldPath = run.pts.map(p => [p[0], p[2]]), o = {}, road = []; for (const r of world.roads) if (r.id === 'through') for (const pc of r.pieces) road.push(pc.map(p => [p[0], p[2]]));
  const roadD = (x, z) => { let d = 1e9; for (const L of road) { if (L.length > 1) d = Math.min(d, nearest(L, x, z, {})); } return d; };
  // terraces for the palace, falling towards the chapel
  cells((k, x, z) => { const w = (1 - ss(0, 14, Math.abs(x - 1217) - 39)) * (1 - ss(0, 16, Math.abs(z + 3492) - 88)); if (w > 0) H[k] += (lerpT([[-3590, 152.4], [-3560, 153.4], [-3515, 156.6], [-3480, 159.6], [-3410, 162.4]], z) - H[k]) * w; });
  // flatten a lane into the slope: level across, 45 degree banks
  const grade = (L, hw, sm, fall) => { let y = L.map(p => at(p[0], p[1])); const n = Math.round(sm / Math.hypot(L[1][0] - L[0][0], L[1][1] - L[0][1])); y = y.map((_, i) => { const w = Math.min(n, i, L.length - 1 - i); let a = 0; for (let q = -w; q <= w; q++) a += y[i + q]; return a / (2 * w + 1); });
    if (fall) for (let i = 1; i < y.length; i++) y[i] = Math.min(y[i], y[i - 1] - fall * Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
    cells((k, x, z) => { const d = nearest(L, x, z, o); if (d > hw + 14) return; const w = ss(5, 10, roadD(x, z)); if (w <= 0) return; const a = along(y, o), e = Math.max(0, d - hw), h = clamp(H[k], a - e * .9, a + e * .9); H[k] += (h - H[k]) * w; }); return y; };
  const lanes = {}; for (const k in LANES) { const L = spline(LANES[k], 5); lanes[k] = { L, y: null }; }
  lanes.east.y = grade(lanes.east.L, 3.6, 22); lanes.bridge.y = grade(lanes.bridge.L, 3.6, 22); lanes.west.y = grade(lanes.west.L, 3.6, 20);
  const pl = spline(PATH, 7); const py = grade(pl, 5, 21, .035); py[0] = at(pl[0][0], pl[0][1]);
  // river: water level per place, bed below it, banks above it
  const S1 = spline(UP, 4), S2 = spline(DOWN, 4), lev = (L, y0, y1, drop) => { const y = L.map(p => Math.min(at(p[0], p[1]), at(p[0] + 4, p[1]), at(p[0] - 4, p[1])) - drop); y[0] = Math.min(y[0], y0); for (let i = 1; i < y.length; i++) y[i] = Math.min(y[i], y[i - 1] - .03); for (let n = 0; n < 3; n++) for (let i = 1; i < y.length - 1; i++) y[i] = (y[i - 1] + y[i] * 2 + y[i + 1]) / 4; if (y1) for (let i = 0; i < y.length; i++) y[i] = Math.max(y[i], y1); return y; };
  const l1 = lev(S1, 178.2, 166, 1.4), l2 = lev(S2, 147.9, 0, .9), HW = 3.1;
  const feat = (x, z, r) => { r.d = 1e9;                       // signed distance to the water's edge and the level of the nearest water
    if (x > 1225 && x < 1330 && z < -3325 && z > -3575) for (const [a, b, y] of POOLS) { const zc = clamp(z, b, a), dz = Math.max(z - a, b - z), w = lerpT(WEST, zc), e = lerpT(EAST, zc), d = Math.max(w - x, x - e), q = dz > 0 ? Math.hypot(Math.max(0, d), dz) : d; if (q < r.d) { r.d = q; r.y = y; r.pool = true; } }
    if (r.pool && r.d < 0) { const k = 1 - Math.hypot((x - ISLE[0]) / ISLE[2], (z - ISLE[1]) / ISLE[3]); if (k > -.4) r.d = Math.max(r.d, k * 5); }
    for (const [L, y] of [[S1, l1], [S2, l2]]) { if (L === S1 ? z < -3375 : z > -3525) continue; const d = nearest(L, x, z, o) - HW; if (d < r.d - .5) { r.d = d; r.y = along(y, o); r.pool = false; } }
    return r; };
  const r = {};
  cells((k, x, z) => { if (x < 1222) return; r.pool = false; feat(x, z, r); if (r.d > 24) return; if (roadD(x, z) < 7) return;
    if (r.d < 0) H[k] = Math.min(H[k], r.y - (r.pool ? 1.5 : .8)); else H[k] = clamp(H[k], r.d < 5 ? r.y + .45 : -1e9, r.y + .55 + Math.max(0, r.d - 1) * .95); });
  // water surface on its own 2 m grid, for whoever rides in
  const gx = 1236, gz = -3900, gw = 88, gh = 330, LV = new Float32Array(gw * gh).fill(-1e4), DW = new Float32Array(gw * gh).fill(9);
  for (let i = 0; i < gh; i++) for (let j = 0; j < gw; j++) { r.pool = false; feat(gx + j * 2, gz + i * 2, r); if (r.d < 6) { LV[i * gw + j] = r.y; DW[i * gw + j] = r.d; } }
  const water = (x, z) => { if (x < 1238 || x > 1408 || z < -3898 || z > -3244) return -1e4; const fj = (x - gx) / 2, fi = (z - gz) / 2, j = fj | 0, i = fi | 0, k = i * gw + j; if (DW[Math.round(fi) * gw + Math.round(fj)] > .3) return -1e4; let a = 0, n = 0; for (const [q, w] of [[k, (1 - fj + j) * (1 - fi + i)], [k + 1, (fj - j) * (1 - fi + i)], [k + gw, (1 - fj + j) * (fi - i)], [k + gw + 1, (fj - j) * (fi - i)]]) if (LV[q] > -1e3) { a += LV[q] * w; n += w; } return n > .01 ? a / n : -1e4; };
  // the hidden path and the lanes replace the first guess
  run.pts = pl.map(([x, z], i) => [x, py[i], z, 3.6]);
  const wet = (x, z) => { r.pool = false; return feat(x, z, r).d < 1.6 && roadD(x, z) > 7; }, pieces = [];
  for (const k in lanes) { let cur = []; for (const [x, z] of spline(LANES[k], 3)) { if (wet(x, z)) { if (cur.length > 1) pieces.push(cur); cur = []; } else cur.push([x, -1e3, z]); } if (cur.length > 1) pieces.push(cur); }
  world.roads = world.roads.filter(q => q.id !== 'palace').concat({ id: 'palace', w: 5, pieces, portals: [] });
  // trees and grooming: open where there is water, lane or path; the forest closes over the old path
  const maps = (groom, dens, runId) => { const id = world.runs.indexOf(run) + 1; cells((k, x, z) => {
    const dn = nearest(pl, x, z, o), od = nearest(oldPath, x, z, o); if (od < 13 && dn > 9 && (runId[k] === id || !runId[k])) { let other = false; for (const q of world.runs) if (q !== run) for (const p of q.pts) if (Math.abs(p[0] - x) < p[3] + 12 && Math.abs(p[2] - z) < p[3] + 12) other = true; if (!other) { groom[k] = 0; runId[k] = 0; if (Math.abs(x - 1217) > 40 || Math.abs(z + 3492) > 84) dens[k] = 205; } }
    if (dn < 5 && !runId[k]) runId[k] = id; if (dn < 7) dens[k] = 0;
    let c = 1; for (const q in lanes) c = Math.min(c, ss(4, 8, nearest(lanes[q].L, x, z, o))); r.pool = false; if (x > 1222) c = Math.min(c, ss(r.pool ? 5 : 2, 9, feat(x, z, r).d)); if (c < 1) dens[k] = Math.round(dens[k] * c); }); };
  return { maps, water, S1, S2, l1, l2, HW, lanes, feat };
}

// ---------- what you see ----------
function flowTex(foam) { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); if (!foam) { g.fillStyle = '#8080ff'; g.fillRect(0, 0, 128, 256); }
  for (let i = 0; i < (foam ? 420 : 260); i++) { const x = Math.random() * 128, y = Math.random() * 256, h = foam ? 18 + Math.random() * 70 : 2 + Math.random() * 3, w = foam ? 1 + Math.random() * 4 : 14 + Math.random() * 34; g.fillStyle = foam ? `rgba(255,255,255,${.18 + Math.random() * .5})` : `rgba(${118 + Math.random() * 20 | 0},${96 + Math.random() * 64 | 0},240,.5)`; for (const oy of [0, -256]) g.fillRect(x, y + oy, w, h); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (foam) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function rockGeo() { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .82 + .3 * Math.abs(Math.sin(x * 5.1 + y * 3.7) * Math.cos(z * 4.3 + x * 2.9)); p.setXYZ(i, x * k, y * k * .8, z * k); } g.computeVertexNormals(); return g; }

export function makeRiver(T, scene) {
  const { S1, S2, l1, l2, HW, lanes } = T.river, out = {}, R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77), clock = { t: 0 };
  const nm = flowTex(false), pond = M({ color: '#16241f', roughness: .1, metalness: .15, normalMap: nm, normalScale: new THREE.Vector2(.22, .22), envMapIntensity: 2.2, transparent: true, opacity: .94 }); nm.repeat.set(1, 1);
  const nm2 = nm.clone(); nm2.needsUpdate = true; const run = pond.clone(); run.normalMap = nm2; run.color.set('#22352f'); run.normalScale = new THREE.Vector2(.5, .5);
  const ft = flowTex(true), foam = M({ map: ft, color: '#ffffff', transparent: true, roughness: .5, side: THREE.DoubleSide, depthWrite: false, emissive: '#dfeaf2', emissiveMap: ft, emissiveIntensity: .22 });
  const mesh = (pos, uv, idx, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = mat !== foam; m.renderOrder = mat === foam ? 2 : 1; scene.add(m); return m; };
  const rocks = [], caps = [], rock = (x, y, z, s, cap = true) => { rocks.push([x, y, z, s]); if (cap) caps.push([x, y + s * .5, z, s]); };
  // ponds
  POOLS.forEach(([a, b, y], n) => { const pos = [], uv = [], idx = [], N = 8; for (let i = 0; i <= N; i++) { const z = a + (b - a) * i / N, w = lerpT(WEST, z) - 2, e = lerpT(EAST, z) + 2; pos.push(w, y, z, e, y, z); uv.push(w / 9, z / 9, e / 9, z / 9); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } } mesh(pos, uv, idx, pond);
    for (let i = 0; i < 26; i++) { const z = a + (b - a) * R(), s = R() < .5 ? lerpT(WEST, z) - .2 : lerpT(EAST, z) + .2; rock(s + R() * .8 - .4, y + .05, z, .35 + R() * .65); }
    // weir at the upstream end: stacked stones with the water falling through the gaps
    const top = n ? POOLS[n - 1][2] : l1[l1.length - 1], dr = top - y, w = n ? lerpT(WEST, a) - .6 : 1261, e = n ? lerpT(EAST, a) + .6 : 1271, gaps = n ? [[.12 + R() * .1, .16 + R() * .08], [.46 + R() * .12, .22 + R() * .1], [.84, .08]] : [[.22, .6]];
    if (n === POOLS.length - 1) gaps.splice(0, 3, [.3, .45]);
    for (let h = .1; h < dr + .3; h += .62) for (let x = w; x <= e; x += .95) rock(x + R() * .3, y + h - .1, a - .9 + h / dr * .8 + R() * .25, .55 + R() * .22, h > dr - .55 && !gaps.some(q => Math.abs((x - w) / (e - w) - q[0] - q[1] / 2) < q[1] / 2));
    for (const [g0, gw] of gaps) { const x0 = w + (e - w) * g0, x1 = x0 + (e - w) * gw, P = [[1.2, .06], [.3, .08], [-.35, -.12], [-.95, -dr * .3], [-1.3, -dr * .68], [-1.55, -dr + .05]], pos = [], uv = [], idx = [], nx = 4; let v = 0; P.forEach(([dz, dy], i) => { if (i) v += Math.hypot(dz - P[i - 1][0], dy - P[i - 1][1]); for (let q = 0; q <= nx; q++) { pos.push(x0 + (x1 - x0) * q / nx, top + dy + Math.sin(q * 2.1 + i) * .05, a + dz + Math.sin(q * 1.7) * .12); uv.push((x0 + (x1 - x0) * q / nx) / 3, -v / 5); } if (i) for (let q = 0; q < nx; q++) { const k = i * (nx + 1) + q; idx.push(k - nx - 1, k, k - nx, k - nx, k, k + 1); } }); mesh(pos, uv, idx, foam);
      const fp = [], fu = [], fi = []; for (let i = 0; i < 4; i++) for (let q = 0; q < 2; q++) { fp.push(q ? x1 + .5 - i * .15 : x0 - .5 + i * .15, y + .05, a - 1.1 - i * .9); fu.push(q, i * .16); if (i && q) { const k = i * 2; fi.push(k - 2, k - 1, k, k - 1, k + 1, k); } } mesh(fp, fu, fi, foam); } });
  // streams, white where they are steep
  for (const [L, y] of [[S1, l1], [S2, l2]]) { const pos = [], uv = [], idx = [], fp = [], fu = [], fi = []; let acc = 0, prev = false; L.forEach(([x, z], i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, w = HW + 1.4, st = (y[Math.max(0, i - 1)] - y[Math.min(L.length - 1, i + 1)]) / l; if (i) acc += Math.hypot(x - L[i - 1][0], z - L[i - 1][1]);
      pos.push(x + nx * w, y[i], z + nz * w, x - nx * w, y[i], z - nz * w); uv.push(0, -acc / 7, 1, -acc / 7); if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
      const f = st > .07, fw = clamp(st * 9, .7, 2.6), k = fp.length / 3; fp.push(x + nx * fw, y[i] + .06, z + nz * fw, x - nx * fw, y[i] + .06, z - nz * fw); fu.push(0, -acc / 6, fw * .5, -acc / 6); if (i && f && prev) fi.push(k - 2, k, k - 1, k - 1, k, k + 1); prev = f;
      for (const s of [-1, 1]) if (R() < .75) rock(x + nx * s * (HW + .2 + R()), y[i] + .1, z + nz * s * (HW + .2 + R()), .35 + R() * .6); if (R() < .35 + st * 2) rock(x + nx * (R() * 4 - 2), y[i] - .05, z + nz * (R() * 4 - 2), .3 + R() * .45); });
    mesh(pos, uv, idx, run); if (fi.length) mesh(fp, fu, fi, foam); }
  { const m = pond, tick = { onBeforeRender() { const t = performance.now() / 1000; if (t === clock.t) return; clock.t = t; ft.offset.y = (t * .55) % 1; nm.offset.set(t * .008 % 1, t * .02 % 1); nm2.offset.y = t * .22 % 1; } }; scene.traverse(o => { if (o.isMesh && (o.material === foam || o.material === m || o.material === run)) o.onBeforeRender = tick.onBeforeRender; }); }
  // big boulders on the lawn and by the chapel
  for (const [x, z, s] of [[1196, -3522, 1.5], [1193.5, -3524.5, 1], [1250, -3569, 1.7], [1253.5, -3571, 1.1], [1206, -3500, 1.2]]) rock(x, T.heightAt(x, z) + s * .3, z, s);
  const rg = rockGeo(), mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), rm = new THREE.InstancedMesh(rg, M({ color: '#ffffff', roughness: .95, flatShading: true }), rocks.length), col = new THREE.Color(), cm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), M({ color: '#f8fafd', roughness: .95 }), caps.length);
  rocks.forEach(([x, y, z, s], i) => { q.setFromEuler(eu.set(R() * .5, R() * 6.28, R() * .5)); rm.setMatrixAt(i, mtx.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s * 1.1, s, s))); const v = .2 + R() * .16; rm.setColorAt(i, col.setRGB(v * 1.02, v, v * .94)); });
  caps.forEach(([x, y, z, s], i) => { q.setFromEuler(eu.set(0, R() * 6.28, 0)); cm.setMatrixAt(i, mtx.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s * 1.05, s * .5, s * .95))); }); rm.castShadow = rm.receiveShadow = cm.receiveShadow = true; scene.add(rm, cm); rm.computeBoundingSphere(); cm.computeBoundingSphere();

  // log railings and bridges
  const logs = [], log = (a, b, r) => logs.push([a, b, r]), V = (x, y, z) => new THREE.Vector3(x, y, z), wood = M({ color: '#7d5a3c', roughness: .85 }), dark = M({ color: '#5a3f2a' }), snow = M({ color: '#f8fafd', roughness: .95 });
  const rail = (L, yOf) => { const P = spline(L, 2.6).map(([x, z]) => V(x, (yOf || T.heightAt)(x, z), z)); P.forEach((p, i) => { log(p.clone().setY(p.y - .5), p.clone().setY(p.y + 1.15), .09); if (!i) return; const a = P[i - 1]; log(V(a.x, a.y + 1.08, a.z), V(p.x, p.y + 1.08, p.z), .08); log(V(a.x, a.y + .55, a.z), V(p.x, p.y + .55, p.z), .055); log(V(a.x, a.y + (i % 2 ? .1 : 1), a.z), V(p.x, p.y + (i % 2 ? 1 : .1), p.z), .05); }); };
  const bridge = (a, b, w) => { const ya = T.heightAt(a[0], a[1]), yb = T.heightAt(b[0], b[1]), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), g = new THREE.Group(), y = Math.max(ya, yb) + .12; g.position.set((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2); g.rotation.y = Math.atan2(dx, dz); for (const [m, h, yy, ww] of [[dark, .35, -.2, w], [snow, .14, .02, w - .5]]) { const o2 = new THREE.Mesh(new THREE.BoxGeometry(ww, h, L + 2), m); o2.position.y = yy; o2.castShadow = o2.receiveShadow = true; g.add(o2); } scene.add(g); T.buildings.push({ g, mode: 'open' });
    const nx = -dz / L * w / 2, nz = dx / L * w / 2; for (const s of [-1, 1]) { rail([[a[0] + nx * s - dx / L, a[1] + nz * s - dz / L], [b[0] + nx * s + dx / L, b[1] + nz * s + dz / L]], () => y); log(V(a[0] + nx * s * .8, y - .5, a[1] + nz * s * .8), V(b[0] + nx * s * .8, y - .5, b[1] + nz * s * .8), .22); } return y; };
  const cross = L => { let a = null, b = null; for (const p of spline(L, .5)) { const w = T.river.feat(p[0], p[1], {}).d < 1.6; if (w && !a) a = p; if (w) b = p; } return [a, b]; };
  for (const [k, w] of [['bridge', 5.6], ['east', 5.6]]) { const [a, b] = cross(LANES[k]); if (a) out[k] = { a, b, y: bridge(a, b, w) }; }
  const off = (L, d) => L.map((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / l * d, p[1] + (b[0] - a[0]) / l * d]; });
  { const { a, b } = out.bridge, br = lanes.bridge.L, i0 = br.findIndex(p => Math.hypot(p[0] - a[0], p[1] - a[1]) < 5), i1 = br.length - 1 - [...br].reverse().findIndex(p => Math.hypot(p[0] - b[0], p[1] - b[1]) < 5); for (const s of [-3.4, 3.4]) { rail(off(br.slice(Math.max(0, i0 - 5), i0), s)); rail(off(br.slice(i1 + 1, i1 + 5), s)); } }
  rail([[1258, -3512], [1256.5, -3500], [1257, -3486], [1259, -3470], [1257.5, -3452]]);
  { const n = 16, a = V(1249, T.heightAt(1249, -3516), -3516), b = V(1258, T.heightAt(1260, -3517), -3519), g = new THREE.Group(); for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); const s = new THREE.Mesh(new THREE.BoxGeometry(b.x - a.x > 0 ? .75 : .75, .3, 2), i % 2 ? stone() : snow); s.position.copy(p); s.receiveShadow = s.castShadow = true; g.add(s); } scene.add(g); for (const s of [-1.1, 1.1]) { const P = [0, .33, .66, 1].map(t => a.clone().lerp(b, t).add(V(0, 0, s))); P.forEach((p, i) => { log(p.clone().setY(p.y - .3), p.clone().setY(p.y + 1.2), .08); if (i) log(P[i - 1].clone().setY(P[i - 1].y + 1.12), p.clone().setY(p.y + 1.12), .07); }); } }
  function stone() { return M({ color: '#8b8781', roughness: .95 }); }
  // stone culverts where the river goes under the road and leaves the park
  const culvert = (x, y, z, ry) => { const g = new THREE.Group(), w = new THREE.Mesh(new THREE.BoxGeometry(11, 4.6, 1), stone()), s = new THREE.Mesh(new THREE.BoxGeometry(11.6, .35, 1.6), snow), h = new THREE.Shape(); h.moveTo(-2.4, 0); h.lineTo(-2.4, .8); h.absarc(0, .8, 2.4, Math.PI, 0, true); h.lineTo(2.4, 0); const a = new THREE.Mesh(new THREE.ShapeGeometry(h), new THREE.MeshBasicMaterial({ color: '#0b0f10' })); w.position.y = 1.4; s.position.y = 3.85; a.position.set(0, -.4, .53); g.add(w, s, a); g.position.set(x, y, z); g.rotation.y = ry; w.castShadow = w.receiveShadow = true; scene.add(g); };
  const road = z0 => { let i = 0; S1.forEach((p, k) => { if (Math.abs(p[1] - z0) < Math.abs(S1[i][1] - z0)) i = k; }); return [S1[i][0], l1[i], S1[i][1]]; }; culvert(...road(-3294), 0); culvert(...road(-3312), Math.PI); { const e = S2.length - 1, d = S2[e - 1]; culvert(S2[e][0], l2[e], S2[e][1], Math.atan2(d[0] - S2[e][0], d[1] - S2[e][1])); }
  { const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 7), wood, logs.length), up = V(0, 1, 0), d = V(0, 0, 0); logs.forEach(([a, b, r], i) => { d.subVectors(b, a); const l = d.length(); q.setFromUnitVectors(up, d.normalize()); im.setMatrixAt(i, mtx.compose(a.clone().add(b).multiplyScalar(.5), q, V(r, l, r))); }); im.castShadow = true; im.computeBoundingSphere(); scene.add(im); }
  return out;
}
