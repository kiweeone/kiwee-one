import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const rnd = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const colorGeo = (g, c) => { const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const tint = (g, snow = .55) => {  // white snow on upward faces
  const n = g.attributes.normal, c = g.attributes.color;
  for (let i = 0; i < n.count; i++) { const k = THREE.MathUtils.smoothstep(n.getY(i), snow, snow + .25); c.setXYZ(i, c.getX(i) * (1 - k) + .93 * k, c.getY(i) * (1 - k) + .95 * k, c.getZ(i) * (1 - k) + .99 * k); }
  return g;
};

// ---------- trees ----------
function spruceGeo(detail) {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(.18, .32, 3, 6); trunk.translate(0, 1.5, 0); parts.push(colorGeo(trunk, '#4a3426'));
  const layers = detail ? 6 : 3;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1), r = 2.7 * (1 - t * .82), h = 4.4 * (1 - t * .45), y = 1.6 + t * 10.2;
    const cone = new THREE.ConeGeometry(r, h, detail ? 9 : 6, 1, false); cone.translate(0, y + h / 2, 0);
    if (detail) { const p = cone.attributes.position; for (let k = 0; k < p.count; k++) { if (p.getY(k) < y + .1) { const a = Math.atan2(p.getZ(k), p.getX(k)); const s = 1 + .14 * Math.sin(a * 5 + i * 2); p.setX(k, p.getX(k) * s); p.setZ(k, p.getZ(k) * s); p.setY(k, p.getY(k) - .35 * Math.abs(Math.sin(a * 4.5 + i))); } } cone.computeVertexNormals(); }
    parts.push(tint(colorGeo(cone, i % 2 ? '#1d3a2c' : '#21402f'), .45));
  }
  return mergeGeometries(parts.map(g => g.toNonIndexed()));
}
function pineGeo() { // dwarf pine (klek) clump
  const parts = [];
  for (let i = 0; i < 4; i++) { const s = new THREE.IcosahedronGeometry(1 + i * .15, 0); s.scale(1.5, .7, 1.3); s.translate(Math.cos(i * 1.7) * 1.2, .5, Math.sin(i * 1.7) * 1.1); parts.push(tint(colorGeo(s, '#2b4a33'), .35)); }
  return mergeGeometries(parts.map(g => g.toNonIndexed()));
}
export function makeTrees(T, scene) {
  const G = T.G, R = rnd(42), list = [];
  for (let i = 1; i < G.rows - 1; i++) for (let j = 1; j < G.cols - 1; j++) {
    const d = T.dens[i * G.cols + j] / 255; if (d < .04) continue;
    if (R() > d * .42) continue;
    const x = G.x0 + (j + R() - .5) * G.step, z = G.z0 + (i + R() - .5) * G.step, y = T.rawH(x, z);
    const real = y / 0.5 + 1250, dwarf = real > 1990 + R() * 90;
    list.push({ x, y, z, s: dwarf ? .7 + R() * .6 : .55 + R() * .75 + d * .25, r: R() * 6.28, dwarf });
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, flatShading: false });
  const near = new THREE.InstancedMesh(spruceGeo(true), mat, 5000), far = new THREE.InstancedMesh(spruceGeo(false), mat, 26000), dw = new THREE.InstancedMesh(pineGeo(), mat, 6000);
  for (const m of [near, far, dw]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
  near.castShadow = true; dw.castShadow = true; near.receiveShadow = true;
  // spatial hash for collisions + fast rebuilds
  const cell = 64, hash = new Map();
  for (const t of list) { const k = ((t.x / cell) | 0) + ',' + ((t.z / cell) | 0); (hash.get(k) || hash.set(k, []).get(k)).push(t); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3();
  let lx = 1e9, lz = 1e9;
  function update(px, pz, force) {
    if (!force && Math.hypot(px - lx, pz - lz) < 25) return; lx = px; lz = pz;
    let a = 0, b = 0, c = 0;
    for (const t of list) {
      const d2 = (t.x - px) ** 2 + (t.z - pz) ** 2;
      if (d2 > 950 * 950) continue;
      q.setFromAxisAngle(up, t.r); v.set(t.x, t.y - .3, t.z);
      if (t.dwarf) { if (d2 < 520 * 520 && c < 6000) { sc.set(t.s, t.s, t.s); dw.setMatrixAt(c++, m4.compose(v, q, sc)); } continue; }
      sc.set(t.s, t.s * (1 + (t.r % 1) * .2), t.s);
      if (d2 < 240 * 240 && a < 5000) near.setMatrixAt(a++, m4.compose(v, q, sc));
      else if (b < 26000) far.setMatrixAt(b++, m4.compose(v, q, sc));
    }
    near.count = a; far.count = b; dw.count = c;
    for (const m of [near, far, dw]) m.instanceMatrix.needsUpdate = true;
  }
  function nearby(x, z) { const out = [], ci = (x / cell) | 0, cj = (z / cell) | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = hash.get((ci + a) + ',' + (cj + b)); if (l) out.push(...l); } return out; }
  return { list, update, nearby };
}

// ---------- lifts ----------
const M = (c, r = .6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
export function cabinGeo() {
  const body = new THREE.BoxGeometry(1.7, 1.75, 1.45, 2, 2, 2); { const p = body.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 - .16 * (y / .875) ** 2; p.setXYZ(i, x * k, y, z * k); } body.computeVertexNormals(); }
  const roof = new THREE.SphereGeometry(.9, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); roof.scale(.95, .38, .8); roof.translate(0, .86, 0);
  const win = new THREE.BoxGeometry(1.74, .62, 1.3); win.translate(0, .28, 0);
  const winS = new THREE.BoxGeometry(1.4, .62, 1.49); winS.translate(0, .28, 0);
  const arm = new THREE.CylinderGeometry(.05, .05, 2.4, 6); arm.translate(0, 2.1, 0);
  const grip = new THREE.BoxGeometry(.5, .25, .25); grip.translate(0, 3.3, 0);
  return mergeGeometries([colorGeo(body, '#ff7a1a'), colorGeo(roof, '#ff8a2a'), colorGeo(win, '#1d2a36'), colorGeo(winS, '#1d2a36'), colorGeo(arm, '#9aa0a8'), colorGeo(grip, '#6e737a')].map(g => g.index ? g.toNonIndexed() : g));
}
function chairGeo() {
  const seat = new THREE.BoxGeometry(2.3, .1, .55); seat.translate(0, 0, .1);
  const back = new THREE.BoxGeometry(2.3, .7, .08); back.translate(0, .4, -.18);
  const bar = new THREE.CylinderGeometry(.03, .03, 2.3, 5); bar.rotateZ(Math.PI / 2); bar.translate(0, .65, .5);
  const hang = new THREE.CylinderGeometry(.045, .045, 2.6, 6); hang.translate(0, 1.45, -.15);
  const grip = new THREE.BoxGeometry(.4, .22, .25); grip.translate(0, 2.8, -.15);
  return mergeGeometries([colorGeo(seat, '#2a2f37'), colorGeo(back, '#2a2f37'), colorGeo(bar, '#c8ccd2'), colorGeo(hang, '#8d939b'), colorGeo(grip, '#5d6168')].map(g => g.index ? g.toNonIndexed() : g));
}
function towerGeo(h) {
  const leg = new THREE.CylinderGeometry(.35, .55, h, 8); leg.translate(0, h / 2, 0);
  const cross = new THREE.BoxGeometry(6.4, .45, .55); cross.translate(0, h, 0);
  const sheaveA = new THREE.BoxGeometry(1.6, .3, .3); sheaveA.translate(2.6, h + .1, 0); const sheaveB = sheaveA.clone(); sheaveB.translate(-5.2, 0, 0);
  return mergeGeometries([colorGeo(leg, '#8c949c'), colorGeo(cross, '#7d858d'), colorGeo(sheaveA, '#3a3f45'), colorGeo(sheaveB, '#3a3f45')].map(g => g.index ? g.toNonIndexed() : g));
}
function station(w, d, h, wall, roof) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(wall, .8)); b.position.y = h / 2; g.add(b);
  const r = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, .5, d + 1.2), M(roof, .7)); r.position.y = h + .25; g.add(r);
  const snow = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, .25, d + 1.1), M('#f4f7fb', .9)); snow.position.y = h + .6; g.add(snow);
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true });
  return g;
}
function chalet(w, d, h, wall = '#6b4a30', stone = false) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, h * .45, d), M(stone ? '#8a8580' : '#7d776f', .95)); base.position.y = h * .22; g.add(base);
  const top = new THREE.Mesh(new THREE.BoxGeometry(w, h * .55, d), M(wall, .85)); top.position.y = h * .45 + h * .275; g.add(top);
  const roofS = new THREE.Shape(); roofS.moveTo(-w / 2 - 1, 0); roofS.lineTo(0, h * .55); roofS.lineTo(w / 2 + 1, 0); roofS.lineTo(-w / 2 - 1, 0);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofS, { depth: d + 1.6, bevelEnabled: false }), M('#f2f5f9', .9)); roof.position.set(0, h, -d / 2 - .8); g.add(roof);
  for (let i = -1; i <= 1; i++) { const wdw = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, .1), M('#ffd98a', .4)); wdw.material.emissive = new THREE.Color('#ffb24a'); wdw.material.emissiveIntensity = .25; wdw.position.set(i * w / 3.2, h * .7, d / 2 + .06); g.add(wdw); }
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true });
  return g;
}

export function makeLifts(T, world, scene) {
  const lifts = {}; const tmp = new THREE.Vector3();
  for (const [k, l] of Object.entries(world.lifts)) {
    const path = l.path.map(p => new THREE.Vector3(p[0], p[1], p[2]));
    // towers at interior path vertices + every ~120 m on long spans
    const towers = []; const tall = k === 'gondola' ? 11 : k === 'yastrebets_express' || k === 'markudjik_2' ? 9 : 6;
    const pts = [path[0]];
    for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], n = Math.max(1, Math.round(a.distanceTo(b) / (k === 'gondola' ? 120 : 70))); for (let s = 1; s <= n; s++) pts.push(a.clone().lerp(b, s / n)); }
    for (const p of pts) p.y = T.heightAt(p.x, p.z);
    const top = pts.map((p, i) => new THREE.Vector3(p.x, p.y + (i === 0 || i === pts.length - 1 ? 5.5 : tall), p.z));
    const dir = path[path.length - 1].clone().sub(path[0]); dir.y = 0; dir.normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    if (k !== 'markudjik_carpet') {
      const tg = towerGeo(tall), tmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .3 });
      const im = new THREE.InstancedMesh(tg, tmat, pts.length); let c = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), side);
      for (let i = 1; i < pts.length - 1; i++) im.setMatrixAt(c++, m4.compose(pts[i], q, new THREE.Vector3(1, 1, 1)));
      im.count = c; im.castShadow = true; scene.add(im);
    }
    // cable polylines with sag (two lines: up / down)
    const sag = (a, b, t) => -Math.sin(t * Math.PI) * a.distanceTo(b) * .012;
    const line = off => { const out = []; for (let i = 0; i < top.length - 1; i++) for (let s = 0; s < 8; s++) { const t = s / 8, p = top[i].clone().lerp(top[i + 1], t); p.y += sag(top[i], top[i + 1], t); out.push(p.addScaledVector(side, off)); } out.push(top[top.length - 1].clone().addScaledVector(side, off)); return out; };
    const gap = k === 'gondola' ? 2.6 : 2.2;
    const up = line(gap), down = line(-gap).reverse();
    if (k !== 'markudjik_carpet' && !/markudjik_[013]/.test(k)) for (const c of [up, down]) scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(c), new THREE.LineBasicMaterial({ color: '#30343a' })));
    // arc-length helpers
    const mk = c => { const s = [0]; for (let i = 1; i < c.length; i++) s.push(s[i - 1] + c[i].distanceTo(c[i - 1])); return { c, s, L: s[s.length - 1] }; };
    const U = mk(up), Dn = mk(down);
    const at = (P, d, out) => { d = ((d % P.L) + P.L) % P.L; let i = 1; while (i < P.s.length - 1 && P.s[i] < d) i++; const t = (d - P.s[i - 1]) / (P.s[i] - P.s[i - 1] || 1); return out.copy(P.c[i - 1]).lerp(P.c[i], t); };
    // vehicles
    let veh = null;
    if (k === 'gondola' || k === 'yastrebets_express' || k === 'markudjik_2') {
      const geo = k === 'gondola' ? cabinGeo() : chairGeo(), spacing = k === 'gondola' ? 34 : 16;
      const n = Math.floor(U.L / spacing);
      veh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .15 }), n * 2);
      veh.castShadow = true; scene.add(veh); veh.userData = { n, spacing, drop: k === 'gondola' ? 3.3 : 2.8 };
    }
    // stations
    const st = [];
    if (k === 'gondola') {
      for (const [i, w, d, h, wall, roof] of [[0, 16, 12, 7, '#dfe3e8', '#3b4652'], [-1, 14, 11, 6.5, '#d8dde3', '#3b4652']]) { const s = station(w, d, h, wall, roof), p = pts.at(i); s.position.set(p.x, p.y - .3, p.z); s.rotation.y = Math.atan2(dir.x, dir.z); scene.add(s); st.push(s); }
      const mid = world.nodes.gondola_mid, s = station(12, 10, 6, '#d8dde3', '#3b4652'); s.position.set(mid[0], T.heightAt(mid[0], mid[2]) - .3, mid[2]); s.rotation.y = Math.atan2(dir.x, dir.z); scene.add(s);
    } else if (k === 'yastrebets_express' || k === 'markudjik_2') {
      for (const i of [0, -1]) { const s = station(9, 8, 4.5, '#e4e7ea', '#c2462c'), p = pts.at(i); s.position.set(p.x, p.y - .3, p.z); s.rotation.y = Math.atan2(dir.x, dir.z); scene.add(s); }
    }
    lifts[k] = { name: l.name, path, pts, top, U, D: Dn, at, veh, side, dir, t: Math.random() * 100 };
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), p2 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  function update(dt) {
    for (const l of Object.values(lifts)) {
      if (!l.veh) continue; l.t += dt * (l.veh.userData.spacing > 20 ? 4.5 : 5);
      const { n, spacing, drop } = l.veh.userData; let c = 0;
      for (const [P, sgn] of [[l.U, 1], [l.D, -1]]) for (let i = 0; i < n; i++) {
        const d = i * spacing + l.t; l.at(P, d, p); l.at(P, d + 1, p2);
        const yaw = Math.atan2(p2.x - p.x, p2.z - p.z) + Math.PI / 2; q.setFromAxisAngle(Y, yaw);
        p.y -= drop; l.veh.setMatrixAt(c++, m4.compose(p, q, one));
      }
      l.veh.instanceMatrix.needsUpdate = true;
    }
  }
  return { lifts, update };
}

// ---------- buildings: huts at the top, café at the base, village blocks ----------
export function makeBuildings(T, world, scene) {
  const n = world.nodes, put = (o, x, z, ry = 0) => { o.position.set(x, T.heightAt(x, z) - .4, z); o.rotation.y = ry; scene.add(o); return o; };
  const out = {};
  out.tea = put(chalet(9, 7, 6, '#7a5232'), n.tea_house_top[0] + 14, n.tea_house_top[2] + 4, .4);
  out.hut = put(chalet(16, 11, 7.5, '#6a4a2e', true), n.yastrebets_hut[0] + 8, n.yastrebets_hut[2] + 16, .2);
  out.cafe = put(chalet(12, 9, 6.5, '#8a5a34'), n.cocoa_spot[0] + 12, n.cocoa_spot[2] - 6, -.5);
  out.expressHut = put(chalet(10, 8, 6, '#6e4b2e'), n.express_base[0] - 22, n.express_base[2] + 8, .3);
  // village: a few hotels near the base
  const R = rnd(9);
  for (let i = 0; i < 14; i++) {
    const a = R() * 6.28, r = 70 + R() * 120, x = n.finish_gondola_base[0] + 40 + Math.cos(a) * r, z = n.finish_gondola_base[2] - 40 + Math.sin(a) * r * .8;
    if (T.sample(T.groom, x, z) > 30) continue;
    const h = put(chalet(14 + R() * 10, 10 + R() * 6, 9 + R() * 8, ['#8a6a4a', '#d9d2c6', '#b88b5e'][i % 3]), x, z, R() * 3);
  }
  // café terrace: tables + umbrellas
  const terrace = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .06, 16), M('#6b4a30', .8)); t.position.set((i % 2) * 2.6 - 1.3, .95, (i >> 1) * 2.6); terrace.add(t);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .95, 6), M('#2a2a2a')); leg.position.set(t.position.x, .47, t.position.z); terrace.add(leg);
    const um = new THREE.Mesh(new THREE.ConeGeometry(1.4, .5, 8, 1, true), M(i % 2 ? '#c8352b' : '#f3efe6', .8)); um.material.side = THREE.DoubleSide; um.position.set(t.position.x, 2.6, t.position.z); terrace.add(um);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 2.4, 6), M('#ddd')); pole.position.set(t.position.x, 1.3, t.position.z); terrace.add(pole);
  }
  terrace.traverse(o => { if (o.isMesh) o.castShadow = true });
  out.terrace = put(terrace, n.cocoa_spot[0] + 3, n.cocoa_spot[2] + 3, -.5);
  return out;
}

// ---------- piste furniture: marker poles, signs, kickers, flakes ----------
const RUNCOL = { green: '#2e9e44', blue: '#1f5fd6', red: '#d42b2b', black: '#111111' };
export function makePisteStuff(T, world, scene) {
  const poles = [], pm = new THREE.Matrix4(), q = new THREE.Quaternion();
  const poleGeo = mergeGeometries([colorGeo(new THREE.CylinderGeometry(.035, .035, 1.8, 5).translate(0, .9, 0), '#f2f2f2').toNonIndexed(), colorGeo(new THREE.CylinderGeometry(.04, .04, .45, 5).translate(0, 1.6, 0), '#ffffff').toNonIndexed()]);
  const byColor = {};
  for (const r of world.runs) {
    if (r.link && r.w < 14) continue;
    const pts = r.pts; let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[2] - a[2]); acc += d; if (acc < 38) continue; acc = 0;
      const nx = -(b[2] - a[2]) / d, nz = (b[0] - a[0]) / d;
      for (const s of [-1, 1]) { const x = b[0] + nx * s * (r.w * 1.05 + 2), z = b[2] + nz * s * (r.w * 1.05 + 2); (byColor[r.color] ||= []).push(new THREE.Vector3(x, T.heightAt(x, z) - .1, z)); }
    }
  }
  for (const [c, list] of Object.entries(byColor)) {
    const g = poleGeo.clone(); const col = g.attributes.color, cc = new THREE.Color(RUNCOL[c]);
    for (let i = 0; i < col.count; i++) if (g.attributes.position.getY(i) > 1.37) col.setXYZ(i, cc.r, cc.g, cc.b);
    const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), list.length);
    list.forEach((p, i) => im.setMatrixAt(i, pm.compose(p, q, new THREE.Vector3(1, 1, 1)))); im.castShadow = true; scene.add(im); poles.push(im);
  }
  // run name signs at run starts
  for (const r of world.runs) {
    if (!r.name || r.id.includes('_1') && r.key !== 'yastrebets_1' && r.key !== 'markudjik_1') continue;
    const p = r.pts[Math.min(3, r.pts.length - 1)], a = r.pts[0], b = r.pts[Math.min(6, r.pts.length - 1)];
    const nx = -(b[2] - a[2]), nz = b[0] - a[0], L = Math.hypot(nx, nz) || 1, x = p[0] + nx / L * (r.w + 4), z = p[2] + nz / L * (r.w + 4);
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
  const spots = [['haramia', .35], ['haramia', .7], ['yastrebets_3', .3], ['yastrebets_3', .62], ['markudjik_1', .45], ['popangelov', .5], ['yastrebets_1', .55], ['suhar', .5]];
  const kmat = new THREE.MeshStandardMaterial({ color: '#f6f9fd', roughness: .7 });
  for (const [key, f] of spots) {
    const r = world.runs.find(rr => rr.id === key); if (!r) continue;
    const i = Math.floor(r.pts.length * f), a = r.pts[i - 1], b = r.pts[i + 1]; if (!a || !b) continue;
    const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, cx = r.pts[i][0], cz = r.pts[i][2];
    const len = 9, wid = 3.6, hgt = 1.15;
    const f2 = (x, z) => { const s = (x - cx) * ux + (z - cz) * uz, t = (x - cx) * -uz + (z - cz) * ux; if (s < -len || s > .6 || Math.abs(t) > wid) return 0; const ramp = s < 0 ? (1 + s / len) ** 1.6 * hgt : hgt * (1 - s / .6); const side = 1 - THREE.MathUtils.smoothstep(Math.abs(t), wid - 1.2, wid); return Math.max(0, ramp) * side; };
    T.bumps.push({ f: f2 });
    const g = new THREE.PlaneGeometry(len + 2.6, wid * 2 + 2, 22, 10); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const s = p.getX(k) - len / 2 + .3, t = p.getZ(k), x = cx + ux * s - uz * t, z = cz + uz * s + ux * t; p.setXYZ(k, x, T.heightAt(x, z) + .02, z); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, T.material); m.receiveShadow = m.castShadow = true; scene.add(m);
    kickers.push({ x: cx, z: cz, ux, uz });
  }
  // collectible snowflakes ✻ along runs
  const flakeTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.translate(64, 64); const gr = g.createRadialGradient(0, 0, 4, 0, 0, 62); gr.addColorStop(0, 'rgba(255,240,170,.95)'); gr.addColorStop(.35, 'rgba(255,210,90,.45)'); gr.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = gr; g.fillRect(-64, -64, 128, 128); g.strokeStyle = '#fff6d6'; g.lineWidth = 6; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -40); g.moveTo(0, -24); g.lineTo(-10, -34); g.moveTo(0, -24); g.lineTo(10, -34); g.stroke(); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const flakes = []; const R = rnd(5); const fmat = new THREE.SpriteMaterial({ map: flakeTex, transparent: true, depthWrite: false });
  for (const r of world.runs) {
    if (r.link && r.w < 14) continue; const every = r.key === 'musala_pathway' ? 34 : 26;
    for (let i = 8; i < r.pts.length - 4; i += every) {
      const a = r.pts[i - 1], b = r.pts[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), o = (R() - .5) * r.w * 1.1;
      const x = r.pts[i][0] - dz / L * o, z = r.pts[i][2] + dx / L * o, s = new THREE.Sprite(fmat); s.scale.set(1.5, 1.5, 1);
      s.position.set(x, T.heightAt(x, z) + 1.3, z); scene.add(s); flakes.push({ s, x, z, got: false, ph: R() * 6 });
    }
  }
  return { kickers, flakes };
}
