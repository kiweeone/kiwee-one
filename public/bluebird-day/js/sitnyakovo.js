// The Sitnyakovo side: the King's Cottage on the ridge, the look-out at the top of the chair, the big hotel in the forest,
// a second cocoa hut at the foot of the Rila slope, and the ski bus between the two valley stations.
// Outlines traced from OpenStreetMap ((c) OpenStreetMap contributors).
import * as THREE from 'three';
const M = o => new THREE.MeshStandardMaterial({ roughness: .8, ...o }), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const mesh = (g, geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
export const BUS = { a: [1838, -4366], b: [2150, -4208] };   // gondola base, foot of the Rila slope
export const COCOA2 = { hut: [2203, -4160], ry: -Math.PI / 2 - .35 };

function signTex(lines, bg, fg) { const c = document.createElement('canvas'); c.width = 768; c.height = 128 * lines.length; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = fg; g.lineWidth = 7; g.strokeRect(10, 10, c.width - 20, c.height - 20); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((t, i) => { g.font = `900 ${i ? 58 : 78}px Inter, sans-serif`; g.fillText(t, 384, 128 * i + 68, 700); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
export function board(lines, bg = '#3a2413', fg = '#f0d999', w = 4.6) { const g = new THREE.Group(), wd = M({ color: '#4a2f1c' }), h = w / 6 * lines.length, t = new THREE.MeshStandardMaterial({ map: signTex(lines, bg, fg), roughness: .7 }); for (const x of [-w / 2 + .1, w / 2 - .1]) mesh(g, box(.18, 2.6 + h, .18), wd, x, 1.3 + h / 2, 0); const b = mesh(g, box(w, h, .12), [wd, wd, wd, wd, t, t], 0, 2.1 + h / 2, 0); b.userData.noSolid = true; return g; }

// one wing of the royal lodge: rough stone below, white plaster, dark half-timbering and a steep red roof with an open gable
function wing(w, d, h, o = {}) {
  const g = new THREE.Group(), st = M({ color: '#9a9184' }), pl = M({ color: '#f3ecdc' }), tb = M({ color: '#4b2e1c' }), red = M({ color: o.roof || '#a5402c' }), sn = M({ color: '#f7f9fc', roughness: .95 }), gl = new THREE.MeshStandardMaterial({ color: '#2c3a46', roughness: .15, metalness: .4, emissive: '#ffb75a', emissiveIntensity: .12 });
  mesh(g, box(w + .3, 6.4, d + .3), st, 0, -1.6, 0); mesh(g, box(w, h - 1.6, d), pl, 0, 1.6 + (h - 1.6) / 2, 0);
  for (const y of [1.65, h * .58, h - .12]) for (const s of [-1, 1]) { mesh(g, box(w + .12, .2, .1), tb, 0, y, s * (d / 2 + .03)); mesh(g, box(.1, .2, d + .12), tb, s * (w / 2 + .03), y, 0); }
  const n = Math.max(2, Math.round(w / 3)); for (const s of [-1, 1]) { for (let i = 0; i <= n; i++) mesh(g, box(.18, h - 1.6, .1), tb, -w / 2 + i * w / n, 1.6 + (h - 1.6) / 2, s * (d / 2 + .03));
    for (let i = 0; i < n; i++) for (const y of h > 6 ? [h * .36, h * .79] : [h * .62]) { const x = -w / 2 + (i + .5) * w / n; mesh(g, box(1.2, 1.35, .1), tb, x, y, s * (d / 2 + .04)); mesh(g, box(.95, 1.1, .12), gl, x, y, s * (d / 2 + .05)); mesh(g, box(.07, 1.1, .14), pl, x, y, s * (d / 2 + .05)); } }
  const rh = d * .5, ov = 1.1, sh = (k, t) => { const p = new THREE.Shape(); p.moveTo(-d / 2 - ov, k - .55); p.lineTo(0, rh + k); p.lineTo(d / 2 + ov, k - .55); p.lineTo(d / 2 + ov, k - .55 - t); p.lineTo(0, rh + k - t); p.lineTo(-d / 2 - ov, k - .55 - t); p.closePath(); return p; };
  const ex = (p, L, m, y) => { const e = new THREE.ExtrudeGeometry(p, { depth: L, bevelEnabled: false }); e.translate(0, 0, -L / 2); e.rotateY(Math.PI / 2); return mesh(g, e, m, 0, y, 0); };
  ex(sh(0, .3), w + 2, red, h); ex(sh(.24, .24), w + 1.5, sn, h + .02);
  for (const s of [-1, 1]) { const t = new THREE.Shape(); t.moveTo(-d / 2, 0); t.lineTo(0, rh - .1); t.lineTo(d / 2, 0); t.closePath(); mesh(g, new THREE.ShapeGeometry(t), M({ color: '#6b432a', side: THREE.DoubleSide }), s * (w / 2 - .02), h - .35, 0, s * Math.PI / 2); mesh(g, box(.1, 1.1, .9), gl, s * (w / 2 + .02), h + rh * .32, 0); }
  if (o.chim) { mesh(g, box(1, rh + 2, 1), st, w * .24, h + rh * .5 + .6, -d * .16); mesh(g, box(1.2, .22, 1.2), sn, w * .24, h + rh + 1.7, -d * .16); }
  if (o.balcony) { mesh(g, box(w * .6, .16, 1.7), tb, 0, h * .56, d / 2 + .85); mesh(g, box(w * .6, .12, .1), tb, 0, h * .56 + 1.05, d / 2 + 1.65); for (let x = -w * .3; x <= w * .3 + .01; x += .45) mesh(g, box(.07, 1, .06), tb, x, h * .56 + .5, d / 2 + 1.65); for (const x of [-w * .28, 0, w * .28]) mesh(g, box(.2, h * .56 + 3, .2), tb, x, h * .28 - 1.5, d / 2 + 1.55); }
  if (o.tower) { const tx = -w / 2 + 1.2, tz = d / 2 - .4; mesh(g, new THREE.CylinderGeometry(2.3, 2.3, h + 6, 10), pl, tx, (h + 6) / 2 - 3, tz); mesh(g, new THREE.CylinderGeometry(2.42, 2.42, 5, 10), st, tx, -.6, tz); mesh(g, new THREE.CylinderGeometry(2.4, 2.4, .25, 10), tb, tx, h + 2.9, tz); mesh(g, new THREE.ConeGeometry(3.1, 4.6, 10), red, tx, h + 5.3, tz); mesh(g, new THREE.ConeGeometry(1.7, 2.5, 10), sn, tx, h + 6.5, tz); mesh(g, new THREE.CylinderGeometry(.04, .04, 1.6, 5), M({ color: '#d8a83a', metalness: .5 }), tx, h + 8.3, tz);
    for (let k = 0; k < 5; k++) { const a = k * 1.256 + .3; const q = mesh(g, box(.8, 1.2, .1), gl, tx + Math.sin(a) * 2.24, h + 1.2, tz + Math.cos(a) * 2.24, a); q.castShadow = false; } }
  g.userData.still = true; return g;
}
function bus() { const g = new THREE.Group(), y = M({ color: '#f2b51d', roughness: .45 }), dk = M({ color: '#1f252b' }), gl = M({ color: '#2b3945', roughness: .12, metalness: .5 }), w = M({ color: '#f6f8fb' });
  mesh(g, box(2.5, 1.5, 9.4), y, 0, 1.25, 0); mesh(g, box(2.44, 1.05, 9.2), gl, 0, 2.45, 0); mesh(g, box(2.5, .28, 9.4), y, 0, 3.05, 0); mesh(g, box(2.4, .2, 9), w, 0, 3.28, 0); for (let z = -3.6; z <= 3.7; z += 1.8) mesh(g, box(2.52, 1.05, .12), y, 0, 2.45, z); mesh(g, box(2.54, .16, 9.42), dk, 0, .78, 0);
  for (const x of [-1.12, 1.12]) for (const z of [-2.9, 2.9]) { const c = mesh(g, new THREE.CylinderGeometry(.5, .5, .32, 18), dk, x, .5, z); c.rotation.z = Math.PI / 2; } for (const x of [-.85, .85]) mesh(g, box(.35, .22, .06), new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#ffb75a', emissiveIntensity: .12 }), x, 1.1, 4.72);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(4.6, .74), new THREE.MeshStandardMaterial({ map: signTex(['СКИ БУС · SKI BUS'], '#f2b51d', '#1a1a1a'), roughness: .5 })); p.position.set(s * 1.262, 1.4, 0); p.rotation.y = s * Math.PI / 2; g.add(p); }
  for (let i = 0; i < 7; i++) { mesh(g, box(.12, 1.7, .05), M({ color: ['#e43b2c', '#2a6ad6', '#2fb38a', '#ff8a1e'][i % 4] }), -.7 + i * .23, 1.7, -4.8); }
  g.userData.still = true; return g; }

export function makeSitnyakovo(T, world, scene, { chalet, hotel, put }) {
  const out = {}, spots = T.village || (T.village = []), P = []; for (const r of world.runs) for (const p of r.pts) if (p[0] > 1700) P.push(p);
  // keep every house out of the pistes: step back from the nearest edge until there is room
  const free = (x, z, r) => { for (let k = 0; k < 40; k++) { let b = null, bd = 1e9; for (const p of P) { const d = Math.hypot(p[0] - x, p[2] - z) - p[3] - r; if (d < bd) { bd = d; b = p; } } if (bd >= 1.5) break; const L = Math.hypot(x - b[0], z - b[2]) || 1; x += (x - b[0]) / L * (1.7 - bd); z += (z - b[2]) / L * (1.7 - bd); } return [x, z]; };
  const at = (o, x, z, ry = 0, r = 8, keep) => { if (!keep) [x, z] = free(x, z, r); spots.push([x, z, r + 5]); const q = put(o, x, z, ry); T.clearings = T.clearings || []; T.clearings.push([x, z, r + 7]); return q; };
  const deep = (o, w, d) => { const f = new THREE.Mesh(box(w + .1, 10, d + .1), M({ color: '#a8a094' })); f.position.y = -4.8; f.castShadow = true; o.add(f); return o; };
  const Z = (x, z) => T.heightAt(x, z);
  // --- the King's Cottage: a house with two wings round a yard, the long guest house and two small ones, all along the path
  { const [cx, cz] = free(2703, -1842, 15), g = new THREE.Group(), a = .72, y = Math.max(Z(cx, cz), (Z(cx + 9, cz) + Z(cx - 9, cz) + Z(cx, cz + 9) + Z(cx, cz - 9)) / 4 - .4);
    const w1 = wing(19, 9, 7.2, { chim: 1, balcony: 1, tower: 1 }); g.add(w1); const w2 = wing(11, 7, 5.6, {}); w2.position.set(-6.4, 0, -8.2); w2.rotation.y = Math.PI / 2; g.add(w2); const w3 = wing(11, 7, 5.6, {}); w3.position.set(6.4, 0, -8.2); w3.rotation.y = Math.PI / 2; g.add(w3);
    g.position.set(cx, y, cz); g.rotation.y = a; scene.add(g); T.buildings.push({ g, mode: 'box' }); T.clearings = T.clearings || []; T.clearings.push([cx, cz, 26]); out.cottage = { x: cx, z: cz };
    at(wing(17, 8, 5.4, { roof: '#7d8288', chim: 1 }), 2742, -1853, -.55, 9.5); at(wing(9, 7, 4.6, { roof: '#c23a26' }), 2768, -1872, -.9, 6); at(wing(12, 7, 4.4, { roof: '#7d8288' }), 2790, -1897, -1.1, 7.5);
    const [sx, sz] = free(cx - 20, cz - 22, 3), s = board(['СИТНЯКОВО · 1904', "THE KING'S COTTAGE"], '#5b1420', '#f3d27a'); s.position.set(sx, Z(sx, sz) - .2, sz); s.rotation.y = a + .5; scene.add(s); }
  // --- top of the chair: the look-out hut with a terrace, 1,780 m
  { const [x, z] = free(2404, -2196, 9), h = at(chalet(13, 9, 6.6, '#8a5a34', true, { sign: 'СИТНЯКОВО 1780 m', roof: '#5a3a24', shutter: '#8a2b1f' }), x, z, .15, 9, true); out.top = [x, z]; h.userData.kind = 'top'; }
  { const r = world.runs.find(q => q.id === 'sitnyakovo_1').pts, a = r[1], b = r[6], l = Math.hypot(b[0] - a[0], b[2] - a[2]), ux = (b[0] - a[0]) / l, uz = (b[2] - a[2]) / l, x = a[0] + ux * 21 - uz * 3.6, z = a[2] + uz * 21 + ux * 3.6, s = board(["THE KING'S COTTAGE", '↩ behind you · 600 m'], '#5b1420', '#f3d27a', 5.2); s.position.set(x, Z(x, z) - .2, z); s.rotation.y = Math.atan2(-ux, -uz); scene.add(s); }   // you start with your back to it
  // --- Martinovi Baraki top: a small operator's hut on the clearing
  at(chalet(7, 5, 3.6, '#7a5232', false, { sign: 'МАРТИНОВИ БАРАКИ' }), 2128, -2940, -1.4, 5);
  // --- the big hotel in the forest: three wings from one corner
  { const W = '#e6d9c2', G = '#33485a', c = [1932, -3768]; for (const [x, z, w, d, f, ry] of [[1961, -3795, 74, 17, 5, -.77], [1921, -3751, 34, 18, 6, 1.08], [1917, -3787, 40, 17, 6, .95]]) { const o = deep(hotel(w, d, f, W, G), w, d); put(o, x, z, ry); T.clearings.push([x, z, w * .45 + 8]); } out.hotel = c; }
  // --- second cocoa hut
  { const [x, z] = COCOA2.hut; out.cafe2 = put(deep(chalet(13, 10, 7, '#6e4b2e', true, { sign: 'HOT COCOA ☕', roof: '#8a3524', shutter: '#1f5a4a' }), 13, 10), x, z, COCOA2.ry); T.clearings.push([x, z, 22]); }
  // --- the bars and shops at the foot of the slope (invented names)
  { const N = ['BAR & GRILL', 'ПИЦА · PIZZA', 'МЕХАНА', 'SKI RENTAL', 'APRÈS SKI', 'ПАЛАЧИНКИ', 'SKI SCHOOL', 'ГЛЮВАЙН', 'BURGERS', 'СКИ ГАРДЕРОБ', 'CAFÉ', 'СУВЕНИРИ', 'TEA HOUSE', 'WAFFLES'], WL = ['#7a5232', '#8a5a34', '#6e4b2e', '#5f4630'], RF = ['#a8432e', '#4a3424', '#b0412c', '#2f5a4a'], done = [];
    [[2135, -4143], [2120, -4164], [2128, -4193], [2108, -4186], [2096, -4211], [2090, -4172], [2065, -4204], [2069, -4129], [2091, -4142], [2050, -4106], [2029, -4132], [2018, -4154]].forEach(([x, z], i) => { const w = 9 + i % 3 * 1.6, d = 7 + i % 2; [x, z] = free(x, z, 6.4); if (done.some(q => Math.hypot(q[0] - x, q[1] - z) < 12)) return; done.push([x, z]); at(deep(chalet(w, d, 4.8 + i % 3 * .6, WL[i % 4], i % 2 === 0, { sign: N[i % N.length], roof: RF[i % 4], shutter: '#3a2a1c' }), w, d), x, z, Math.atan2(2140 - x, -4060 - z) + (i % 3 - 1) * .25, 6.4, true); });
    for (let i = 0; i < 9; i++) { const a = i / 8, x = 2064 - 52 * a, z = -4226 - 40 * a, k = put(deep(chalet(5.6, 5, 3.4, WL[(i + 1) % 4], false, { sign: N[(i + 3) % N.length], roof: RF[(i + 2) % 4] }), 5.6, 5), x, z, .75); T.clearings.push([x, z, 9]); } }
  // --- the ski bus: one waits at each end
  out.bus = [BUS.a, BUS.b].map((p, i) => { const g = bus(), ry = i ? 1.45 : -.55, y = Z(...p), e = 3.4, sx = Math.sin(ry), cz = Math.cos(ry); g.position.set(p[0], y - .05, p[1]); g.rotation.set(-Math.atan2(Z(p[0] + sx * e, p[1] + cz * e) - Z(p[0] - sx * e, p[1] - cz * e), 2 * e), ry, 0, 'YXZ'); scene.add(g); T.buildings.push({ g, mode: 'box' }); T.clearings.push([p[0], p[1], 12]); const s = board(['СКИ БУС · SKI BUS', i ? '→ GONDOLA' : '→ SITNYAKOVO'], '#f2b51d', '#1a1a1a', 3.6), bx = p[0] + cz * 4.2, bz = p[1] - sx * 4.2; s.position.set(bx, Z(bx, bz) - .15, bz); s.rotation.y = ry + Math.PI / 2; scene.add(s); return { g, p: new THREE.Vector3(bx, 0, bz) }; });
  return out;
}
