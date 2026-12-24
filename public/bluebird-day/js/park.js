import * as THREE from 'three';
import { addSolids } from './solids.js';

// Bluebird Park: kickers that launch you onto lift-station roofs, blue boost flakes to bring the speed,
// and a little snow park on the straight on the lower part of Yastrebets 1, before the bends down to the gondola.
// Roofs you land on become rideable (T.roofs) and their walls solid (T.walls): riding into a wall is a crash.
export function flakeTex(col, light) {   // small, crisp, high-contrast flake: dark rim, neon arms, white core
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.translate(64, 64); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [c, lw] of [['#0b1020', 15], [col, 9], [light, 3]]) { g.strokeStyle = c; g.lineWidth = lw; g.save(); for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -48); g.moveTo(0, -28); g.lineTo(-13, -41); g.moveTo(0, -28); g.lineTo(13, -41); g.stroke(); } g.restore(); }
  g.fillStyle = '#0b1020'; g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function makePark(T, world, scene) {
  const out = { kickers: [], landings: [], boosts: [], picked: [], dbg: [] }; 
  const inRect = (r, x, z, pad = 0) => { const dx = x - r.cx, dz = z - r.cz, u = dx * r.ux + dz * r.uz, v = -dx * r.uz + dz * r.ux; return Math.abs(u) <= r.hu + pad && Math.abs(v) <= r.hv + pad; };
  // ---------- kicker (snow ramp in the height field) + its look ----------
  const dyeM = new THREE.MeshStandardMaterial({ color: '#1640c8', roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 });
  const wandG = new THREE.CylinderGeometry(.035, .035, 1.1, 6), wandM = new THREE.MeshStandardMaterial({ color: '#1f5fd6', roughness: .5 });
  const poleM = wandM, pipeM = new THREE.MeshStandardMaterial({ color: '#c9d3df', roughness: .25, metalness: .85 });
  // a sculpted snow kicker: curved transition up to the lip, a steep knuckle behind it, shoulders shaped down to the snow, a dye line on the lip
  function kicker(cx, cz, ux, uz, len, wid, hgt) {
    const back = Math.max(1.4, hgt * 1.1), side = Math.max(1.3, hgt * .8);
    const f = (x, z) => { const s = (x - cx) * ux + (z - cz) * uz, t = Math.abs((x - cx) * -uz + (z - cz) * ux); if (s < -len || s > back || t > wid + side) return 0;
      const h = s < 0 ? hgt * (1 + s / len) ** 1.6 : hgt * (1 - s / back) ** 1.25;
      return h * (1 - ss(wid, wid + side, t)) * ss(-len, -len + 1.5, s); };
    T.bumps.push({ f });
    const L = len + back + 2, Wd = (wid + side + .8) * 2, g = new THREE.PlaneGeometry(L, Wd, Math.ceil(L / .45), Math.ceil(Wd / .5)); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const s = p.getX(k) + L / 2 - len - 1, t = p.getZ(k), x = cx + ux * s - uz * t, z = cz + uz * s + ux * t; p.setXYZ(k, x, T.heightAt(x, z) + .03, z); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, T.material); m.receiveShadow = m.castShadow = true; scene.add(m);
    { // blue dye line painted across the lip, lying on the snow
      const dg = new THREE.PlaneGeometry(.42, wid * 2 - .6, 2, 12); dg.rotateX(-Math.PI / 2); const q = dg.attributes.position;
      for (let k = 0; k < q.count; k++) { const s2 = q.getX(k) - .24, t = q.getZ(k), x = cx + ux * s2 - uz * t, z = cz + uz * s2 + ux * t; q.setXYZ(k, x, T.heightAt(x, z) + .05, z); }
      dg.computeVertexNormals(); scene.add(new THREE.Mesh(dg, dyeM)); }
    for (const sd of [-1, 1]) { const x = cx - uz * sd * (wid + side * .5), z = cz + ux * sd * (wid + side * .5), q = new THREE.Mesh(wandG, wandM); q.position.set(x, T.heightAt(x, z) + .55, z); scene.add(q); }
    return { x: cx, z: cz, ux, uz, len, wid, hgt, back };
  }
  // ---------- blue boost flakes ----------
  const tex = flakeTex('#00a2ff', '#7fd4ff');
  const bmat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
  function boosts(k, dists) { for (const d of dists) { const x = k.x - k.ux * d, z = k.z - k.uz * d, s = new THREE.Sprite(bmat); s.layers.set(1); s.scale.set(1.05, 1.05, 1); s.position.set(x, T.heightAt(x, z) + 1.1, z); scene.add(s); const b = { s, x, z, got: false, ph: d * .4, back: 0 }; out.boosts.push(b); (k.bs || (k.bs = [])).push(b); } }
  // a landing ramp: a long wedge of snow, highest at the knuckle (s = 0), down to nothing at s = LL
  function landRamp(lx, lz, ux, uz, LL, LH, W) {
    const lf = (x, z) => { const s = (x - lx) * ux + (z - lz) * uz, t = (x - lx) * -uz + (z - lz) * ux; if (s < -3 || s > LL || Math.abs(t) > W) return 0; return LH * ss(-3, 1.5, s) * (1 - s / LL) ** 1.3 * (1 - ss(W - 2, W, Math.abs(t))); };
    T.bumps.push({ f: lf });
    const g = new THREE.PlaneGeometry(LL + 4, W * 2, 30, 12); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const sx = p.getX(k) + (LL + 4) / 2 - 3.5, t = p.getZ(k), x = lx + ux * sx - uz * t, z = lz + uz * sx + ux * t; p.setXYZ(k, x, T.heightAt(x, z) + .03, z); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, T.material); m.receiveShadow = true; scene.add(m);
    const r = { x: lx, z: lz, ux, uz, len: LL, wid: W, hgt: LH, landing: true }; out.landings.push(r); return r;
  }
  // ---------- pick a launch spot in front of each building ----------
  const lifts = Object.values(world.lifts).map(l => l.path);
  const nearLift = (x, z) => { for (const P of lifts) for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b[0] - a[0], dz = b[2] - a[2], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / L2)); if (Math.hypot(a[0] + dx * t - x, a[2] + dz * t - z) < 6) return true; } return false; };
  const avoid = [...Object.entries(world.nodes || {}).filter(([k]) => k !== 'express_base').map(([, n]) => [n[0], n[2], 9]), ...world.runs.filter(r => r.id === 'haramia' || r.id === 'link_646083').map(r => [r.pts[1][0], r.pts[1][2], 12])];   // keep clear of run starts, the café, the finish
  const blocked = (x, z, self, s = 0) => (s <= 12 && avoid.some(([ax, az, r]) => (ax - x) ** 2 + (az - z) ** 2 < r * r)) || T.sample(T.dens, x, z) > 40 || T.roofs.some(r => r !== self && inRect(r, x, z, 4)) || (T.parkCand || []).some(c => c.r !== self && c.g.position.distanceToSquared(new THREE.Vector3(x, c.g.position.y, z)) < 12 * 12) || nearLift(x, z) || out.kickers.some(k => Math.hypot(k.x - x, k.z - z) < 25);
  function bestSpot(r, hgt, maxD = 7.5, appr = 44, minFall = -1.5) {
    const topW = (x, z) => { const u = (x - r.cx) * r.ux + (z - r.cz) * r.uz, v = -(x - r.cx) * r.uz + (z - r.cz) * r.ux; return Math.abs(u) <= r.hu && Math.abs(v) <= r.hv ? r.top(u, v) : -Infinity; };
    const C = { x: r.hi.x, z: r.hi.z }, yR = r.hi.y; let best = null;
    const reach = (dx, dz) => { let e = 0; while (e < 60 && Math.abs(topW(C.x + dx * (e + .5), C.z + dz * (e + .5)) - yR) < 1.6) e += .5; return e; };   // how far the main roof goes in a direction
    for (let i = 0; i < 24; i++) for (const gap of [7.5, 10, 12.5]) {
      const a = i / 24 * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), e = reach(-dx, -dz), eF = reach(dx, dz);
      if (e + eF < 3) continue;
      const kx = C.x - dx * (e + gap), kz = C.z - dz * (e + gap), lipY = T.heightAt(kx, kz) + hgt, inside = Math.min(e + eF, 9) * .5;
      const tx = C.x - dx * (e - inside), tz = C.z - dz * (e - inside), ty = topW(tx, tz), D = ty - lipY;
      if (!(D >= -2.5 && D <= maxD)) { if (r.dbg) out.dbg.push([i, 'D', +D.toFixed(1)]); continue; }
      let ok = true, why = ''; for (let s = 0; s <= appr && ok; s += 4) { const x = kx - dx * s, z = kz - dz * s; if (blocked(x, z, r, s) || T.wallAt(x, z, T.heightAt(x, z) + .1)) { ok = false; why = s + (T.wallAt(x, z, T.heightAt(x, z) + .1) ? ':wall' : T.sample(T.dens, x, z) > 40 ? ':trees' : T.roofs.some(q => q !== r && inRect(q, x, z, 4)) ? ':roof ' + (T.roofs.find(q => q !== r && inRect(q, x, z, 4)).g.userData.name || '') : nearLift(x, z) ? ':lift' : avoid.some(([ax, az, rr]) => (ax - x) ** 2 + (az - z) ** 2 < rr * rr) ? ':avoid ' + avoid.findIndex(([ax, az, rr]) => (ax - x) ** 2 + (az - z) ** 2 < rr * rr) : (T.parkCand || []).some(c => c.r !== r && c.g.position.distanceToSquared(new THREE.Vector3(x, c.g.position.y, z)) < 144) ? ':cand' : ':kick'); } }
      if (!ok) { if (r.dbg) out.dbg.push([i, 'blocked', why]); continue; }
      const fall = T.heightAt(kx - dx * (appr - 4), kz - dz * (appr - 4)) - T.heightAt(kx, kz); if (fall < minFall) { if (r.dbg) out.dbg.push([i, 'fall', +fall.toFixed(1)]); continue; }
      let side = 0; for (const s of [10, 25]) side = Math.max(side, Math.abs(T.heightAt(kx - dx * s - dz * 4, kz - dz * s + dx * 4) - T.heightAt(kx - dx * s + dz * 4, kz - dz * s - dx * 4)));
      const groom = T.sample(T.groom, kx - dx * 20, kz - dz * 20) / 255;
      const score = -Math.abs(D - Math.min(2.5, maxD - 2)) * .6 + Math.min(fall, 8) * .25 + groom * 1.5 - side * .4 + Math.min(e + eF, 12) * .05 - (gap - 7.5) * .12;
      const edgeY = topW(C.x - dx * (e - .3), C.z - dz * (e - .3));
      if (!best || score > best.score) best = { score, kx, kz, ux: dx, uz: dz, tx, ty, tz, D, fall, depth: e + eF, edgeY, gap };
    }
    return best;
  }
  const want = { gtop: 1, term: 2, xbase: 1, hut: 2 }, got = {}, KH = { hut: 1.5, term: 1.9, xbase: 1.9, gtop: 2.8 }, KL = { hut: 7.5, term: 9, xbase: 9, gtop: 12 };
  const roofOf = g => T.roofs.find(q => q.g === g);
  const cands = T.parkCand || [];
  // try every candidate, keep the best ones of each kind
  const trial = [];
  for (const c of cands) { const r = roofOf(c.g); c.r = r; if (!r || c.kind === 'gtop') continue; r.dbg = c.kind === 'gtop'; const sp = bestSpot(r, KH[c.kind], ...(c.kind === 'gtop' ? [11.5, 30, -4] : [])); if (sp) trial.push({ c, sp }); }
  trial.sort((a, b) => b.sp.score - a.sp.score);
  for (const { c } of trial) {
    if ((got[c.kind] || 0) >= want[c.kind] && !(c.kind === 'term' && /Markudjik 2/.test(c.name))) continue;
    const r = c.r, sp = bestSpot(r, KH[c.kind], ...(c.kind === 'gtop' ? [11.5, 30, -4] : [])); if (!sp) continue;
    got[c.kind] = (got[c.kind] || 0) + 1;
    const k = kicker(sp.kx, sp.kz, sp.ux, sp.uz, KL[c.kind], c.kind === 'gtop' ? 4 : 3.4, KH[c.kind]);
    k.target = new THREE.Vector3(sp.tx, sp.ty, sp.tz); k.edge = sp.gap; k.depth = sp.depth; k.edgeY = sp.edgeY; k.name = c.name; out.kickers.push(k); out.picked.push({ name: c.name, D: +sp.D.toFixed(2), fall: +sp.fall.toFixed(1), k: [Math.round(sp.kx), Math.round(sp.kz)] });
    boosts(k, [10, 19, 28]);
  }
  // ---------- Gondola top: two kickers from the back onto the roof, a landing off the front beside the cable cars ----------
  const gc = cands.find(c => c.kind === 'gtop');
  if (gc && gc.r) {
    const G = gc.g, Lw = (x, z) => G.localToWorld(new THREE.Vector3(x, 0, z)), o = Lw(0, 0), f = Lw(0, 1).sub(o), fx = f.x / Math.hypot(f.x, f.z), fz = f.z / Math.hypot(f.x, f.z);   // local +z: toward the cable-car bay
    const top = (x, z) => T.groundAt(x, z, 1e4), ZB = -32, ZF = -4, GAP = 9;
    for (const lx of [-4.3, 4.3]) {
      const lip = Lw(lx, ZB - GAP), edge = Lw(lx, ZB + .3), tg = Lw(lx, ZB + 8);
      const k = kicker(lip.x, lip.z, fx, fz, 12, 2.6, 2.8);
      k.target = new THREE.Vector3(tg.x, top(tg.x, tg.z), tg.z); k.edge = GAP; k.depth = ZF - ZB; k.edgeY = top(edge.x, edge.z); k.name = 'Gondola top';
      out.kickers.push(k); boosts(k, [15, 23, 31]);   // the run-in passes between the White House and its neighbour
      out.picked.push({ name: 'Gondola top (back ' + (lx < 0 ? 'east' : 'west') + ')', D: +(k.target.y - T.heightAt(lip.x, lip.z) - 2.8).toFixed(1), k: [Math.round(lip.x), Math.round(lip.z)] });
    }
    // roof → bay roof → off the front, landing on a ramp beside the cable cars (east of the portal tower)
    const lz0 = Lw(-9.5, 9.5), lr = landRamp(lz0.x, lz0.z, fx, fz, 32, 4.5, 6.5); lr.name = 'Gondola top landing'; out.gLand = { lr, Lw, fx, fz };
    out.picked.push({ name: 'Gondola top landing', k: [Math.round(lz0.x), Math.round(lz0.z)] });
  }
  // ---------- Bluebird Park: the straight on the lower part of Yastrebets 1, before the bends down to the gondola ----------
  const run = world.runs.find(q => q.id === 'yastrebets_1_lower');
  if (run) {
    const P = run.pts, cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]));
    const L = cum[cum.length - 1], at = (sFromEnd, off) => { const s = L - sFromEnd; let i = 1; while (i < P.length - 1 && cum[i] < s) i++; const a = P[i - 1], b = P[i], t = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
      return { x: a[0] + dx * t + uz * off, z: a[2] + dz * t - ux * off, ux, uz }; };
    let top = 0, bd = 1e9; P.forEach((p, i) => { const d = Math.hypot(p[0] - 1366, p[2] + 3945); if (d < bd) { bd = d; top = L - cum[i]; } });   // the straight past the water treatment plant
    // entrance sign
    { const q = at(top + 4, -9), g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 1024; cv.height = 360; const c = cv.getContext('2d');
      c.fillStyle = '#1f5fd6'; c.fillRect(0, 0, 1024, 360); c.fillStyle = '#ff7a00'; c.fillRect(0, 300, 1024, 60); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '900 150px Inter, sans-serif'; c.fillText('BLUEBIRD', 512, 160); c.font = '900 110px Inter, sans-serif'; c.fillText('PARK', 512, 270);
      c.fillStyle = '#1a1a1a'; c.font = '800 40px Inter, sans-serif'; c.fillText('kickers · container · pipe · magic carpet', 512, 343);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const b = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.9), new THREE.MeshStandardMaterial({ map: t, roughness: .6 }));
      b.position.y = 3.1; g.add(b); const bb = b.clone(); bb.rotation.y = Math.PI; g.add(bb); for (const s of [-2.4, 2.4]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.09, .1, 4, 8), new THREE.MeshStandardMaterial({ color: '#2a2a2a' })); p.position.set(s, 2, 0); g.add(p); }
      g.position.set(q.x, T.heightAt(q.x, q.z) - .1, q.z); g.rotation.y = Math.atan2(q.ux, q.uz) + Math.PI; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); }
    // the park lane: one straight line down the right half of the run, every feature on it, in riding order
    const A = at(top, 4), B = at(top - 200, 4), LL = Math.hypot(B.x - A.x, B.z - A.z), lux = (B.x - A.x) / LL, luz = (B.z - A.z) / LL;
    const lane = (d, off = 0) => ({ x: A.x + lux * d - luz * off, z: A.z + luz * d + lux * off, ux: lux, uz: luz });   // d = metres from the top of the lane
    out.lane = { A, B, lux, luz, L: LL };
    out.entry = { x: lane(-28).x, z: lane(-28).z, h: Math.atan2(lux, luz) };
    // jump line: small, medium, large, each with a shaped landing
    for (const [d, len, hgt, gap, nm] of [[24, 7, 1.1, 3, 'Park kicker S'], [64, 8.5, 1.5, 3.5, 'Park kicker M'], [108, 10, 2, 4, 'Park kicker L']]) {
      const q = lane(d), k = kicker(q.x, q.z, lux, luz, len, 2.6, hgt); k.name = 'Bluebird Park'; k.label = nm; out.kickers.push(k); boosts(k, [11]);
      const LLn = 10 + hgt * 5, l = lane(d + k.back + gap); landRamp(l.x, l.z, lux, luz, LLn, hgt * .85, 3.6); k.land = { d: k.back + gap + LLn * .4 };
    }
    // jib line: a half-buried container you ride up onto, then the pipe
    out.rails = [];
    const rideOn = (d, h, len, w) => { const q = lane(d); T.bumps.push({ f: (x, z) => { const s2 = (x - q.x) * lux + (z - q.z) * luz, t = Math.abs((x - q.x) * -luz + (z - q.z) * lux); if (s2 < -len || s2 > .2 || t > w + 1.2) return 0; return h * ((s2 + len) / len) ** 1.15 * (1 - ss(w, w + 1.2, t)); } });
      const g = new THREE.PlaneGeometry(len + 1.6, (w + 1.6) * 2, Math.ceil(len / .5), 8); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const s2 = p.getX(k) - len / 2 + .4, t = p.getZ(k), x = q.x + lux * s2 - luz * t, z = q.z + luz * s2 + lux * t; p.setXYZ(k, x, T.heightAt(x, z) + .03, z); }
      g.computeVertexNormals(); const m = new THREE.Mesh(g, T.material); m.receiveShadow = true; scene.add(m); };
    { const d0 = 150, a = lane(d0), b = lane(d0 + 12.2), c = lane(d0 + 6.1), gy = Math.min(T.heightAt(a.x, a.z), T.heightAt(b.x, b.z)) - 1.15;   // sunk 1.15 m: the deck sits ~1.6 m above the snow
      const box = container(); box.position.set(c.x, gy, c.z); box.rotation.y = Math.atan2(lux, luz) - Math.PI / 2; scene.add(box);
      const top = gy + 2.76; rideOn(d0, top - T.heightAt(a.x - lux * 7, a.z - luz * 7) - .04, 7, 1.1);
      out.rails.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, ya: top, yb: top, L: 12.2, w: 1.15, kind: 'box', name: 'Container' });
      const k = { x: a.x, z: a.z, ux: lux, uz: luz, len: 7, wid: 1.2, hgt: top - T.heightAt(a.x, a.z), name: 'Park container', label: 'Container (slide)', jib: true, bs: [] }; out.kickers.push(k); boosts(k, [12]); }
    { const d0 = 186, a = lane(d0), b = lane(d0 + 10), ha = T.heightAt(a.x, a.z) + 1.05, hb = T.heightAt(b.x, b.z) + 1.05, R = .32;   // round pipe on two snow saddles
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 10, 20, 1), pipeM); pipe.rotation.order = 'YXZ'; pipe.rotation.y = Math.atan2(lux, luz); pipe.rotation.x = Math.PI / 2 + Math.atan2(ha - hb, 10);
      pipe.position.set((a.x + b.x) / 2, (ha + hb) / 2 - R, (a.z + b.z) / 2); pipe.castShadow = true; scene.add(pipe);
      for (const [q, h] of [[a, ha], [b, hb], [lane(d0 + 5), (ha + hb) / 2]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1.05, 6), poleM); leg.position.set(q.x, h - R - .5, q.z); scene.add(leg); }
      rideOn(d0, 1.05 - .04, 5.5, .8);
      out.rails.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, ya: ha, yb: hb, L: 10, w: .6, kind: 'pipe', name: 'Pipe' });
      const k = { x: a.x, z: a.z, ux: lux, uz: luz, len: 5.5, wid: .8, hgt: 1.05, name: 'Bluebird Park', label: 'Pipe (slide)', jib: true, bs: [] }; out.kickers.push(k); boosts(k, [9]); }
    T.rails = out.rails;
    // magic carpet: from the bottom of the park back up to the top, beside the lane
    { const pts = []; for (let d = 198; d >= -20; d -= 6) { const q = lane(d, 11); pts.push([q.x, T.heightAt(q.x, q.z) + .18, q.z]); }
      const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
      const belt = new THREE.MeshStandardMaterial({ color: '#2b2f36', roughness: .8 }), rail = new THREE.MeshStandardMaterial({ color: '#e9eef5', roughness: .5 }), roof = new THREE.MeshStandardMaterial({ color: '#2f7bff', roughness: .35, transparent: true, opacity: .45, side: THREE.DoubleSide });
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]), h = Math.atan2(b[0] - a[0], b[2] - a[2]), pitch = Math.atan2(b[1] - a[1], l);
        const seg = new THREE.Mesh(new THREE.BoxGeometry(1.1, .22, l + .05), belt); seg.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - .1, (a[2] + b[2]) / 2); seg.rotation.order = 'YXZ'; seg.rotation.y = h; seg.rotation.x = -pitch; seg.receiveShadow = true; scene.add(seg);
        const cover = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, l + .05, 14, 1, true, Math.PI / 2, Math.PI), roof); cover.rotation.order = 'YXZ'; cover.rotation.y = h; cover.rotation.x = Math.PI / 2 - pitch; cover.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); scene.add(cover);
        const arch = new THREE.Mesh(new THREE.TorusGeometry(1.27, .045, 6, 16, Math.PI), rail); arch.rotation.order = 'YXZ'; arch.rotation.y = h; arch.position.set(a[0], a[1], a[2]); scene.add(arch); }   // ribs across the tunnel, not along it
      const sg = (q, txt) => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160; const c = cv.getContext('2d'); c.fillStyle = '#2f7bff'; c.fillRect(0, 0, 512, 160); c.fillStyle = '#fff'; c.font = '900 64px Inter, sans-serif'; c.textAlign = 'center'; c.fillText(txt, 256, 102);
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .8), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide })); m.position.set(q[0], q[1] + 2.1, q[2]); m.rotation.y = Math.atan2(lux, luz); scene.add(m); };
      sg(pts[0], 'MAGIC CARPET ↑');
      // people stand and ski clear of the carpet
      const cd = (x, z) => { let m = 1e9, nx = 0, nz = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[2] - a[2], l2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / l2)), qx = x - a[0] - dx * t, qz = z - a[2] - dz * t, d = Math.hypot(qx, qz); if (d < m) { m = d; nx = qx / (d || 1); nz = qz / (d || 1); if (!d) { const l = Math.sqrt(l2); nx = -dz / l; nz = dx / l; } } } return [m, nx, nz]; };
      T.carpetDist = cd; T.pushOff = (x, z, r = 3.4) => { const [d, nx, nz] = cd(x, z); return d < r ? [x + nx * (r - d), z + nz * (r - d)] : [x, z]; };
      out.carpet = { pts, cum, L: cum[cum.length - 1], spd: 15,
        at(s) { s = Math.min(this.L, Math.max(0, s)); let i = 1; while (i < this.pts.length - 1 && this.cum[i] < s) i++; const a = this.pts[i - 1], b = this.pts[i], t = (s - this.cum[i - 1]) / ((this.cum[i] - this.cum[i - 1]) || 1);
          return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t + .1, z: a[2] + (b[2] - a[2]) * t, h: Math.atan2(b[0] - a[0], b[2] - a[2]) }; },
        exit: lane(-24, 3) };
    }
    out.spect = [[lane(40, -10).x, lane(40, -10).z, 3], [lane(95, -9).x, lane(95, -9).z, 4], [lane(160, -8).x, lane(160, -8).z, 3], [lane(200, -8).x, lane(200, -8).z, 4]];
  }
  // ---------- Musala Hut big air: a huge kicker on the uphill side, a landing on the far side ----------
  const mh = world.musala && world.musala.hut;
  if (mh) {
    const gx = T.heightAt(mh.x - 25, mh.z) - T.heightAt(mh.x + 25, mh.z), gz = T.heightAt(mh.x, mh.z - 25) - T.heightAt(mh.x, mh.z + 25), gl = Math.hypot(gx, gz) || 1, ux = gx / gl, uz = gz / gl;
    let d0 = 1e9, d1 = -1e9; for (let d = -40; d <= 40; d += .5) for (const o of [-4, 0, 4]) { const x = mh.x + ux * d - uz * o, z = mh.z + uz * d + ux * o; if (T.groundAt(x, z, 1e4) - T.heightAt(x, z) > 1) { d0 = Math.min(d0, d); d1 = Math.max(d1, d); } }
    if (d0 < d1) {
      // landing: a long snow ramp that starts just past the hut
      const L0 = d1 + 3; landRamp(mh.x + ux * L0, mh.z + uz * L0, ux, uz, 34, 3.2, 7.5);
      const kd = d0 - 10, k = kicker(mh.x + ux * kd, mh.z + uz * kd, ux, uz, 16, 4.6, 3.4);
      const td = d1 + 11, tx = mh.x + ux * td, tz = mh.z + uz * td;
      k.target = new THREE.Vector3(tx, T.heightAt(tx, tz), tz); k.name = 'Musala Hut'; k.big = true; k.minV = 7;
      k.prof = []; for (let d = d0 - 1.5; d <= d1 + 1.5; d += .75) for (const o of [-1.5, 1.5]) { const x = mh.x + ux * d - uz * o, z = mh.z + uz * d + ux * o; k.prof.push([x, z, T.groundAt(x, z, 1e4)]); }
      out.kickers.push(k); boosts(k, [12, 22, 32, 42]); out.hutKick = k;
      out.picked.push({ name: 'Musala Hut big air', k: [Math.round(k.x), Math.round(k.z)], over: +(Math.max(...k.prof.map(q => q[2])) - T.heightAt(k.x, k.z)).toFixed(1) });
    }
  }
  // ---------- Fonfon big air: the bump left of the gondola mid station, landing on the blue path below ----------
  { const blue = world.runs.find(q => q.id === 'link_939646'); if (blue) { const lx = 803, lz = -2054, tp = blue.pts.reduce((a, b) => Math.abs(b[2] + 2178) < Math.abs(a[2] + 2178) ? b : a), k = kicker(lx, lz, 0, -1, 14, 5, 4);
    k.target = new THREE.Vector3(tp[0], T.heightAt(tp[0], tp[2]), tp[2]); k.name = 'Fonfon big air'; k.big = true; k.minV = 8; k.secret = true; const dx = tp[0] - lx, dz = tp[2] - lz, D = Math.hypot(dx, dz);
    k.prof = []; for (let d = 6; d < D - 14; d += 5) { const x = lx + dx * d / D, z = lz + dz * d / D; k.prof.push([x, z, T.heightAt(x, z) + 1]); }
    out.kickers.push(k); boosts(k, [16, 34, 54, 74, 94]); out.fonfon = k; } }
  // ---------- launch assist: off a roof kicker with enough speed, she flies to the roof ----------
  const g2 = 9.81 * .75;
  out.launch = (S, atLip) => {
    for (const k of out.kickers) {
      if (!k.target) continue; const dx = S.pos.x - k.x, dz = S.pos.z - k.z, s = dx * k.ux + dz * k.uz, t = -dx * k.uz + dz * k.ux;
      if ((atLip ? s < -1 : s < -k.len) || s > 1.5 || Math.abs(t) > k.wid + .5) continue;
      const vh = Math.hypot(S.vel.x, S.vel.z); if (vh < (k.minV || 8.5) || (S.vel.x * k.ux + S.vel.z * k.uz) / vh < .8) return null;
      const tx = k.target.x - S.pos.x, tz = k.target.z - S.pos.z, Dh = Math.hypot(tx, tz); let v = Math.min(Math.max(vh, 11), 16), vy = 0;
      if (k.prof) {   // big air over an obstacle: the flattest arc that clears it by a good margin and comes down on the landing
        const dy = k.target.y - S.pos.y, ex = tx / Dh, ez = tz / Dh; let best = null;
        for (let w = 22; w >= 7 && !best; w -= .25) { const tt = Dh / w, wy = (dy + .5 * g2 * tt * tt) / tt; if (wy > 18) continue;
          if (k.prof.every(([x, z, y]) => { const d = (x - S.pos.x) * ex + (z - S.pos.z) * ez; if (d <= 0 || d >= Dh) return true; const t = d / w; return S.pos.y + wy * t - .5 * g2 * t * t > y + 1.6; })) best = [w, wy]; }
        if (!best) best = [9, 16];
        S.vel.set(ex * best[0], best[1], ez * best[0]); return k; }
      const de = Math.max(0, (k.edge || 7.5) - Math.max(0, (S.pos.x - k.x) * k.ux + (S.pos.z - k.z) * k.uz));
      const dy = k.target.y - S.pos.y;
      for (; v >= 7; v -= .5) {   // clear the roof edge, come down on the roof (just before the target if that clears it), never past the far end
        const tt = Dh / v, te = de / v; vy = (dy - .35 + .5 * g2 * tt * tt) / tt;
        if (te > 0) vy = Math.max(vy, ((k.edgeY ?? k.target.y) - S.pos.y + .2 + .5 * g2 * te * te) / te);
        const disc = vy * vy - 2 * g2 * (dy - .2); if (disc < 0 || vy > 16) continue;
        if (v * (vy + Math.sqrt(disc)) / g2 <= (k.edge || 7.5) + (k.depth || 6) - 1.5) break; }   // come down onto the roof just before the target; big roofs need a higher, slower arc
      S.vel.set(tx / Dh * v, Math.min(vy, 15), tz / Dh * v); return k;
    }
    return null;
  };
  // the lip: the height field smooths a sharp lip away, so launch her explicitly when she rides over it
  out.lip = (S, px, pz) => {
    if (S.air || S.wipe > 0 || S.rail) return null;
    for (const k of out.kickers) { if (k.jib) continue;
      const dx = S.pos.x - k.x, dz = S.pos.z - k.z; if (dx * dx + dz * dz > 400) continue;
      const s1 = dx * k.ux + dz * k.uz, s0 = (px - k.x) * k.ux + (pz - k.z) * k.uz, t = -dx * k.uz + dz * k.ux;
      if (Math.abs(t) > k.wid - .3 || !(s0 < -.12 && s1 >= -.12)) continue;
      const vh = Math.hypot(S.vel.x, S.vel.z); if (vh < 3) return null;
      S.air = true; S.airT = 0; S.spinAcc = 0; S.onRoof = false; S.pos.y += .05; S.vel.y = vh * 1.7 * k.hgt / k.len;   // leave along the ramp
      if (k.land) {   // park kickers: speed control, so the flight comes down in the sweet spot of its landing whatever speed she brought
        const D = k.land.d, tx = k.x + k.ux * D, tz = k.z + k.uz * D, yT = T.heightAt(tx, tz), g = 9.81 * .75, vy = S.vel.y, tf = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * (S.pos.y - yT)))) / g;
        const want = Math.min(vh * 1.25, Math.max(vh * .55, D / tf)); S.vel.x = k.ux * want; S.vel.z = k.uz * want; }
      if (k.target) out.launch(S, true);
      return k;
    }
    return null;
  };
  out.update = (t, S, dt) => { for (const b of out.boosts) { if (b.got && (b.back -= dt) <= 0) { b.got = false; b.s.visible = true; } if (!b.got) { b.s.position.y = T.heightAt(b.x, b.z) + 1.25 + Math.sin(t * 3 + b.ph) * .12; b.s.material.rotation = Math.sin(t * 2 + b.ph) * .3; } } };
  out.reset = () => { for (const b of out.boosts) { b.got = false; b.s.visible = true; } };
  return out;
}

function container() {
  const g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const c = cv.getContext('2d');
  c.fillStyle = '#ff7a00'; c.fillRect(0, 0, 1024, 256); for (let x = 0; x < 1024; x += 22) { c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x, 0, 6, 256); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x + 8, 0, 3, 256); }
  c.fillStyle = '#fff'; c.font = '900 120px Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BLUEBIRD PARK', 512, 132);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshStandardMaterial({ map: t, roughness: .55, metalness: .2 }), plain = new THREE.MeshStandardMaterial({ color: '#e46c00', roughness: .55, metalness: .2 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(12.2, 2.6, 2.44), [plain, plain, plain, plain, side, side]); b.position.y = 1.3; g.add(b);
  const snow = new THREE.Mesh(new THREE.BoxGeometry(12.1, .16, 2.36), new THREE.MeshStandardMaterial({ color: '#f6f9fd', roughness: .95 })); snow.position.y = 2.68; g.add(snow);
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return g;
}
