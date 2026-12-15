import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Musala: the summit obelisk + weather station, the Everest shelter by the Ice Lake, Musala Hut, the frozen lakes,
// winter trail poles along the ridge hike, the freeride sign.  Buildings are life-size (terrain is at half scale).
const MT = o => new THREE.MeshStandardMaterial(Object.assign({ roughness: .85 }, o));
const colorGeo = (g, c) => { const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const box = (w, h, d, x = 0, y = 0, z = 0, c = '#fff') => colorGeo(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c).toNonIndexed();
const merge = parts => mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g));
const VC = (o = {}) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .8 }, o));
function tex(w, h, draw, rx = 1, ry = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; }
const shadows = g => { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };
function signTex(lines, bg = '#ffffff', fg = '#1a1a1a', w = 512, h = 256) {
  return tex(w, h, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const n = lines.length;
    lines.forEach(([t, f], i) => { g.font = f; g.fillText(t, W / 2, H * (i + .5) / n + 4, W - 24); }); });
}

// ---------- Musala Hut (Хижа „Мусала“, 2,389 m): long white wing with a row of dormers + the tall A-frame ----------
function musalaHut() {
  const g = new THREE.Group();
  // wing facade: three floors of brown-framed windows over a stone ground floor
  const facade = tex(1024, 256, (c, W, H) => {
    c.fillStyle = '#efece5'; c.fillRect(0, 0, W, H); const fl = 3, cols = 11, fh = H / fl;
    for (let f = 0; f < fl; f++) for (let k = 0; k < cols; k++) { const x = (k + .28) * W / cols, y = f * fh + fh * .24, ww = W / cols * .44, hh = fh * .5;
      c.fillStyle = '#5a3a22'; c.fillRect(x - 4, y - 4, ww + 8, hh + 8); c.fillStyle = '#2c3540'; c.fillRect(x, y, ww, hh); c.fillStyle = '#5a3a22'; c.fillRect(x + ww / 2 - 2, y, 4, hh); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x, y, ww * .4, hh); }
  });
  const stone = tex(256, 64, (c, W, H) => { c.fillStyle = '#7b756c'; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 16) for (let x = -(y % 32 ? 12 : 0); x < W; x += 26) { const v = 105 + Math.random() * 55 | 0; c.fillStyle = `rgb(${v},${v - 5},${v - 12})`; c.beginPath(); c.roundRect(x + 1.5, y + 1.5, 22 + Math.random() * 3, 13, 4); c.fill(); } }, 6, 1);
  const wall = MT({ color: '#efece5', roughness: .9 }), roofM = MT({ color: '#7f878f', roughness: .45, metalness: .35 }), stoneM = MT({ map: stone, roughness: .95 });
  // long wing: x -30..2, depth 13, eaves at 9.6, ridge at 14
  const wing = new THREE.Mesh(new THREE.BoxGeometry(32, 6.4, 13), [wall, wall, wall, wall, MT({ map: facade, roughness: .85 }), MT({ map: facade, roughness: .85 })]); wing.position.set(-14, 6.4, 0); g.add(wing);
  const base = new THREE.Mesh(new THREE.BoxGeometry(32.2, 3.2, 13.2), stoneM); base.position.set(-14, 1.6, 0); g.add(base);
  const doors = MT({ color: '#6b4526', roughness: .7 });
  for (let k = 0; k < 9; k++) { const d = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, .2), k % 3 === 1 ? doors : MT({ color: '#2c3540', roughness: .3 })); d.position.set(-28 + k * 3.4, 1.3, 6.62); g.add(d); }
  const rs = new THREE.Shape(); rs.moveTo(-7.4, 0); rs.lineTo(0, 4.4); rs.lineTo(7.4, 0); rs.lineTo(-7.4, 0);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: 33, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-30.5, 9.6, 0), roofM); g.add(roof);
  // the row of little triangular dormers on the front slope
  const dorm = []; for (let k = 0; k < 10; k++) { const x = -28.4 + k * 2.95, s = new THREE.Shape(); s.moveTo(-1.15, 0); s.lineTo(0, 2.3); s.lineTo(1.15, 0); s.lineTo(-1.15, 0);
    dorm.push(colorGeo(new THREE.ExtrudeGeometry(s, { depth: 2.6, bevelEnabled: false }).translate(x, 9.9, 3.4), '#848c94')); dorm.push(box(.8, 1.1, .1, x, 10.6, 6.02, '#2c3540')); }
  g.add(new THREE.Mesh(merge(dorm), VC({ roughness: .5, metalness: .3 })));
  // solar panels on a slope at the west end
  const pv = tex(256, 256, (c, W, H) => { c.fillStyle = '#1c2a55'; c.fillRect(0, 0, W, H); c.strokeStyle = '#9aa8c8'; c.lineWidth = 3; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * W / 8, 0); c.lineTo(i * W / 8, H); c.stroke(); c.beginPath(); c.moveTo(0, i * H / 8); c.lineTo(W, i * H / 8); c.stroke(); } });
  const sp = new THREE.Mesh(new THREE.BoxGeometry(12.8, .25, 13), MT({ map: pv, roughness: .25, metalness: .5 })); sp.position.set(-35, 4.8, 0); sp.rotation.z = .72; g.add(sp);
  const spb = new THREE.Mesh(new THREE.BoxGeometry(9, 4.2, 12.4), wall); spb.position.set(-33.4, 2.1, 0); g.add(spb);
  // the A-frame: x 2..21, apex 19.5, roof down to 1.6 m
  const ax0 = 2, ax1 = 21, ah = 19.5, am = (ax0 + ax1) / 2, as = new THREE.Shape(); as.moveTo(ax0 + .8, 1.6); as.lineTo(am, ah - .6); as.lineTo(ax1 - .8, 1.6); as.lineTo(ax1 - .8, 0); as.lineTo(ax0 + .8, 0); as.lineTo(ax0 + .8, 1.6);
  const gableTex = tex(512, 512, (c, W, H) => {
    c.fillStyle = '#efece5'; c.fillRect(0, 0, W, H);
    const rowsY = [.18, .34, .5, .66, .8], counts = [5, 4, 3, 3, 1];
    rowsY.forEach((ry, i) => { const n = counts[i], y = H * (1 - ry) - 30, spread = (1 - ry) * W * .62; for (let k = 0; k < n; k++) { const x = W / 2 + (n === 1 ? 0 : (k / (n - 1) - .5) * spread) - 20;
      c.fillStyle = '#5a3a22'; c.fillRect(x - 5, y - 5, 50, 62); c.fillStyle = '#2c3540'; c.fillRect(x, y, 40, 52); c.fillStyle = '#5a3a22'; c.fillRect(x + 18, y, 4, 52); } });
    c.fillStyle = '#7b756c'; c.fillRect(0, H - 52, W, 52); for (let k = 0; k < 7; k++) { c.fillStyle = '#6b4526'; c.fillRect(40 + k * 66, H - 46, 38, 44); }
  });
  const ag = new THREE.ExtrudeGeometry(as, { depth: 16, bevelEnabled: false }).translate(0, 0, -8);
  { const P = ag.attributes.position, uv = ag.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getX(i) - ax0) / (ax1 - ax0), P.getY(i) / ah); }
  const afr = new THREE.Mesh(ag, MT({ map: gableTex, roughness: .9 })); g.add(afr);
  const slopeL = Math.hypot(am - ax0, ah - 1.6), ang = Math.atan2(ah - 1.6, am - ax0);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(slopeL + 1.2, .35, 17.4), roofM); p.position.set(am - s * (am - ax0) / 2 - s * .2, (ah + 1.6) / 2 + .2, 0); p.rotation.z = s * ang; g.add(p); }
  // snow along the ridges, wooden annex on the far side
  const sn = MT({ color: '#f5f7fb', roughness: .95 });
  const rsnow = new THREE.Mesh(new THREE.BoxGeometry(32, .35, 1.2), sn); rsnow.position.set(-14, 14.05, 0); g.add(rsnow);
  const annex = new THREE.Mesh(new THREE.BoxGeometry(8, 3.4, 7), MT({ color: '#4a3424', roughness: .9 })); annex.position.set(25.5, 1.7, -2.5); g.add(annex);
  const annexR = new THREE.Mesh(new THREE.BoxGeometry(8.6, .3, 7.6), sn); annexR.position.set(25.5, 3.55, -2.5); g.add(annexR);
  // name board
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.6), MT({ map: signTex([['ХИЖА „МУСАЛА“', '900 92px Inter, sans-serif'], ['MUSALA HUT · 2,389 m', '800 54px Inter, sans-serif']], '#5a3a22', '#f5ecd8', 1024, 256) }));
  sg.position.set(-8, 8.3, 6.56); g.add(sg);
  return shadows(g);
}

// ---------- summit: the concrete pillar with its sign inside a steel frame ----------
function summitPillar() {
  const g = new THREE.Group(), conc = MT({ color: '#b9b6ae', roughness: .95 }), steel = MT({ color: '#a9aeb4', roughness: .45, metalness: .6 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 2.6), conc); plinth.position.y = .65; g.add(plinth);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 1.5), conc); shaft.position.y = 2.5; g.add(shaft);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.25, .8, 4, 1).rotateY(Math.PI / 4), conc); cap.position.y = 4.1; g.add(cap);
  const capb = new THREE.Mesh(new THREE.BoxGeometry(1.8, .22, 1.8), conc); capb.position.y = 3.72; g.add(capb);
  const hole = new THREE.Mesh(new THREE.BoxGeometry(.7, .55, 1.6), MT({ color: '#3c3b38' })); hole.position.y = 1.55; g.add(hole);
  const plate = signTex([['ВРЪХ', '900 70px Inter, sans-serif'], ['МУСАЛА', '900 88px Inter, sans-serif'], ['Н.В. 2925.40 м', '800 46px Inter, sans-serif']], '#f4f4f0', '#1a1a1a', 320, 400);
  for (const r of [0, Math.PI]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.78, .98), MT({ map: plate, roughness: .6 })); p.position.set(Math.sin(r) * .76, 2.7, Math.cos(r) * .76); p.rotation.y = r; g.add(p); }
  // steel frame: four corner posts, rails, X-braces, a pyramid on top
  const parts = [], tube = (a, b, r = .05) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), c = new THREE.CylinderGeometry(r, r, L, 6); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); c.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); parts.push(c); };
  const q = 1.45, top = 4.4, C = [[q, q], [-q, q], [-q, -q], [q, -q]];
  for (const [x, z] of C) tube([x, 0, z], [x, top, z]);
  for (const y of [1.3, 3.0, top]) for (let i = 0; i < 4; i++) tube([C[i][0], y, C[i][1]], [C[(i + 1) % 4][0], y, C[(i + 1) % 4][1]]);
  for (let i = 0; i < 4; i++) { const a = C[i], b = C[(i + 1) % 4]; tube([a[0], .1, a[1]], [b[0], 1.3, b[1]], .04); tube([b[0], .1, b[1]], [a[0], 1.3, a[1]], .04); tube([a[0], top, a[1]], [0, top + 1.6, 0], .045); }
  g.add(new THREE.Mesh(mergeGeometries(parts.map(p => p.toNonIndexed())), steel));
  return shadows(g);
}
// weather station on the summit (the observatory is a squat stone block with a tower, masts and a radome)
function summitStation() {
  const g = new THREE.Group(), plaster = MT({ color: '#d9d6cf', roughness: .95 }), sn = MT({ color: '#f5f7fb', roughness: .95 }), steel = MT({ color: '#b5bac0', metalness: .6, roughness: .4 });
  const winT = tex(512, 128, (c, W, H) => { c.fillStyle = '#d9d6cf'; c.fillRect(0, 0, W, H); for (let f = 0; f < 2; f++) for (let k = 0; k < 8; k++) { c.fillStyle = '#2c3540'; c.fillRect(k * 64 + 16, f * 64 + 16, 32, 30); } }, 1, 1);
  const body = new THREE.Mesh(new THREE.BoxGeometry(18, 6.4, 9), [plaster, plaster, plaster, plaster, MT({ map: winT }), MT({ map: winT })]); body.position.y = 3.2; g.add(body);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(18.6, .6, 9.6), sn); roof.position.y = 6.7; g.add(roof);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(4.5, 11, 4.5), plaster); tower.position.set(6, 5.5, 0); g.add(tower);
  const troof = new THREE.Mesh(new THREE.BoxGeometry(5, .5, 5), sn); troof.position.set(6, 11.2, 0); g.add(troof);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.7, 20, 12), MT({ color: '#f6f6f2', roughness: .5 })); dome.position.set(6, 12.9, 0); g.add(dome);
  for (const [x, h] of [[-5, 9], [-7.5, 7]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.08, .12, h, 6), steel); m.position.set(x, 6.9 + h / 2, -2); g.add(m); const a = new THREE.Mesh(new THREE.BoxGeometry(1.8, .06, .06), steel); a.position.set(x, 6.9 + h - .4, -2); g.add(a); }
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, .9), MT({ color: '#eeeeea', roughness: .4, side: THREE.DoubleSide })); dish.rotation.x = -1.2; dish.position.set(-2, 7.8, 2.5); g.add(dish);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(6, 1), MT({ map: signTex([['МУСАЛА · НИМХ', '900 84px Inter, sans-serif']], '#1d4f8c', '#ffffff', 768, 128) })); sg.position.set(-3, 5.4, 4.53); g.add(sg);
  return shadows(g);
}
// the little Everest shelter by the Ice Lake (Ledenoto ezero)
function shelter() {
  const g = new THREE.Group(), st = MT({ color: '#8d877d', roughness: .95 }), sn = MT({ color: '#f5f7fb', roughness: .95 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(7, 3, 5), st); b.position.y = 1.5; g.add(b);
  const rs = new THREE.Shape(); rs.moveTo(-3.1, 0); rs.lineTo(0, 2.2); rs.lineTo(3.1, 0); rs.lineTo(-3.1, 0);
  const r = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: 7.6, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-3.8, 3, 0), sn); g.add(r);
  const d = new THREE.Mesh(new THREE.BoxGeometry(1, 1.9, .1), MT({ color: '#a33a24' })); d.position.set(1.8, .95, 2.52); g.add(d);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .7), MT({ map: signTex([['ЗАСЛОН „ЕВЕРЕСТ“', '900 64px Inter, sans-serif']], '#f2c200', '#1a1a1a', 640, 128) })); sg.position.set(-1, 2.3, 2.53); g.add(sg);
  return shadows(g);
}
function freerideSign() {
  const g = new THREE.Group(), t = signTex([['⚠ MUSALA FREERIDE', '900 66px Inter, sans-serif'], ['unmarked · ungroomed · powder', '700 38px Inter, sans-serif'], ['Мусала · фрийрайд', '800 40px Inter, sans-serif']], '#f08a00', '#1a1a1a', 640, 280);
  const b = new THREE.Mesh(new THREE.BoxGeometry(3, 1.3, .08), [MT({ color: '#1a1a1a' }), MT({ color: '#1a1a1a' }), MT({ color: '#1a1a1a' }), MT({ color: '#1a1a1a' }), MT({ map: t, roughness: .7 }), MT({ map: t, roughness: .7 })]); b.position.y = 2.2; g.add(b);
  for (const s of [-1.2, 1.2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.06, .07, 2.4, 6), MT({ color: '#2a2a2a' })); p.position.set(s, 1.2, -.06); g.add(p); }
  return shadows(g);
}

export function makeMusala(T, world, scene) {
  const W = world.musala; if (!W) return null;
  const out = { lakes: [], group: new THREE.Group() }; scene.add(out.group);
  const put = (o, x, z, yaw, dy = -.3) => { o.position.set(x, T.heightAt(x, z) + dy, z); o.rotation.y = yaw; out.group.add(o); return o; };
  const [sx, sy, sz] = W.summit;
  out.pillar = put(summitPillar(), sx, sz, Math.PI + .5, -.2);
  out.station = put(summitStation(), W.station.x, W.station.z, -W.station.yaw, -.4);
  { const h = musalaHut(); h.scale.setScalar(W.hut.s || .75); out.hut = put(h, W.hut.x, W.hut.z, -W.hut.yaw, -.5); }
  out.shelter = put(shelter(), W.shelter.x, W.shelter.z, -W.shelter.yaw - Math.PI / 2, -.3);
  T.buildings = T.buildings || []; for (const g of [out.hut, out.station, out.shelter]) T.buildings.push({ g, mode: 'box' });
  // freeride sign a few metres down from the summit, beside the line
  { const r = world.runs.find(q => q.free), a = r.pts[2], b = r.pts[5], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), x = a[0] - dz / L * 7, z = a[2] + dx / L * 7;
    out.sign = put(freerideSign(), x, z, Math.atan2(dx, dz) + Math.PI, -.2); }
  // boulders around the summit
  { const parts = [], R = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(5), st0 = world.grid.step;
    // rocks poking out of the snow round the lake shores, so the frozen lakes read from the slope above
    for (const L of W.lakes) { const rx = L.cols * st0 / 2 / 1.25, rz = L.rows * st0 / 2 / 1.25, n = Math.round((rx + rz) * .45);
      for (let i = 0; i < n; i++) { const a = R() * 6.28, k = 1.02 + R() * .22, x = L.c[0] + Math.cos(a) * rx * k, z = L.c[1] + Math.sin(a) * rz * k; if (world.runs.find(q => q.free).pts.some(p => Math.hypot(p[0] - x, p[2] - z) < 14)) continue;
        const g = new THREE.IcosahedronGeometry(.4 + R() * 1.1, 1); g.scale(1, .45 + R() * .3, 1 + R() * .5); g.rotateY(R() * 6); g.translate(x, L.y + .05, z); parts.push(g.toNonIndexed()); } }
    const fr = world.runs.find(q => q.free);
    for (let i = 0; i < 30; i++) { const a = R() * 6.28, r = 8 + R() * 30, x = sx + Math.cos(a) * r, z = sz + Math.sin(a) * r; if (Math.hypot(x - W.station.x, z - W.station.z) < 15 || fr.pts.slice(0, 14).some(p => Math.hypot(p[0] - x, p[2] - z) < 9)) continue;
      const g = new THREE.IcosahedronGeometry(.35 + R() * .7, 1); g.scale(1, .6 + R() * .4, 1 + R() * .4); g.rotateY(R() * 6); g.translate(x, T.heightAt(x, z) + .1, z); parts.push(g.toNonIndexed()); }
    const g = mergeGeometries(parts); g.computeVertexNormals(); const n = g.attributes.normal, c = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) { const k = THREE.MathUtils.smoothstep(n.getY(i), .25, .55); c[i * 3] = .45 + .5 * k; c[i * 3 + 1] = .44 + .52 * k; c[i * 3 + 2] = .43 + .57 * k; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(g, VC({ roughness: .95, flatShading: true })); m.castShadow = m.receiveShadow = true; out.group.add(m); }
  // frozen, snowed-over lakes: a white skin with wind-scoured blue ice
  const h21 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); return (h21(i, j) * (1 - u) + h21(i + 1, j) * u) * (1 - v) + (h21(i, j + 1) * (1 - u) + h21(i + 1, j + 1) * u) * v; };
  const lakeMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: .35, metalness: .05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const st = world.grid.step;
  for (const L of W.lakes) {
    const pos = [], col = [], idx = [], C = L.cols, Rr = L.rows;
    for (let i = 0; i < Rr; i++) for (let j = 0; j < C; j++) {
      const x = L.x0 + j * st, z = L.z0 + i * st, m = L.m[i * C + j] / 9; pos.push(x, L.y + .06, z);
      const ice = THREE.MathUtils.smoothstep(vn(x * .05, z * .05) * .6 + vn(x * .18, z * .18) * .4, .42, .6) * THREE.MathUtils.smoothstep(m, .6, 1);   // wind-scoured blue ice between drifts
      col.push(.94 - .42 * ice, .96 - .28 * ice, .99 - .14 * ice, THREE.MathUtils.smoothstep(m, 0, .6) * (.5 + .5 * ice));
    }
    for (let i = 0; i < Rr - 1; i++) for (let j = 0; j < C - 1; j++) { const a = i * C + j; if (L.m[a] + L.m[a + 1] + L.m[a + C] + L.m[a + C + 1] === 0) continue; idx.push(a, a + C, a + 1, a + 1, a + C, a + C + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, lakeMat); m.receiveShadow = true; m.renderOrder = 1; out.group.add(m);
    out.lakes.push({ ...L, mesh: m });
  }
  // winter trail poles (yellow/black) along the ridge hike
  { const pole = mergeGeometries([colorGeo(new THREE.CylinderGeometry(.06, .07, 1.6, 6).translate(0, .8, 0), '#1a1a1a').toNonIndexed(), colorGeo(new THREE.CylinderGeometry(.065, .065, .8, 6).translate(0, 2, 0), '#f2c200').toNonIndexed(), colorGeo(new THREE.CylinderGeometry(.065, .065, .4, 6).translate(0, 2.6, 0), '#1a1a1a').toNonIndexed()]);
    const H = W.hike, list = []; let acc = 0;
    for (let i = 1; i < H.length - 2; i++) { acc += Math.hypot(H[i][0] - H[i - 1][0], H[i][2] - H[i - 1][2]); if (acc < 24) continue; acc = 0; const dx = H[i + 1][0] - H[i - 1][0], dz = H[i + 1][2] - H[i - 1][2], L = Math.hypot(dx, dz) || 1, x = H[i][0] + dz / L * 2.4, z = H[i][2] - dx / L * 2.4; list.push(new THREE.Vector3(x, T.heightAt(x, z) - .2, z)); }
    const im = new THREE.InstancedMesh(pole, VC({ roughness: .6 }), list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    list.forEach((p, i) => im.setMatrixAt(i, m4.compose(p, q, one))); im.castShadow = true; out.group.add(im); }
  out.lakeAt = (x, z) => { for (const L of out.lakes) { const j = Math.round((x - L.x0) / st), i = Math.round((z - L.z0) / st); if (i >= 0 && j >= 0 && i < L.rows && j < L.cols && L.m[i * L.cols + j] > 5) return L; } return null; };
  return out;
}
