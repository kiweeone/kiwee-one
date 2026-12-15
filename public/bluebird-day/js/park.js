import * as THREE from 'three';

// Bluebird Park: kickers that launch you onto lift-station roofs, blue boost flakes to bring the speed,
// and a little snow park on the last stretch of Yastrebets 1 above the gondola base.
// Roofs you land on become rideable (T.roofs) and their walls solid (T.walls): riding into a wall is a crash.
const SPEC = {   // local roof + walls per building kind (life-size; the hut is scaled by its group)
  gtop: { roof: [-7.3, 7.3, -32.3, -3.7, () => 11.23], walls: [[-7, 7, -32, -4, 11.23]] },
  term: { roof: [-5.7, 5.7, -6.2, 6.2, () => 7.47], walls: [[-4.5, 4.5, -5, -1, 4.5]] },
  xbase: { roof: [-3.9, 3.9, -4.4, 3.5, x => { const a = Math.abs(x); return a < 2.7 ? 7.5 : 6.1 + Math.sqrt(Math.max(0, 1.3 - (a - 2.7) ** 2)); }], walls: [[-.7, .7, -2.1, -.3, 4]] },
  hut: { roof: [-3.7, 3.7, -3.3, 3.3, x => 3.05 + 1.6 * (1 - Math.abs(x) / 3.7)], walls: [[-2.3, 2.3, -1.9, 1.9, 3]] },
  box: { roof: [-6.1, 6.1, -1.22, 1.22, () => 2.75], walls: [[-6.1, 6.1, -1.22, 1.22, 2.75]] },
};
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function makePark(T, world, scene) {
  const out = { kickers: [], boosts: [], picked: [], dbg: [] };
  // ---------- register a building's roof + walls in world space ----------
  function register(g, kind) {
    g.updateMatrixWorld(true); const sp = SPEC[kind], s = g.getWorldScale(new THREE.Vector3()).x, o = g.getWorldPosition(new THREE.Vector3());
    const ax = new THREE.Vector3(1, 0, 0).transformDirection(g.matrixWorld); const ux = ax.x, uz = ax.z, n = Math.hypot(ux, uz);
    const rect = (x0, x1, z0, z1) => { const c = new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2).applyMatrix4(g.matrixWorld); return { cx: c.x, cz: c.z, ux: ux / n, uz: uz / n, hu: (x1 - x0) / 2 * s, hv: (z1 - z0) / 2 * s, lcx: (x0 + x1) / 2, lcz: (z0 + z1) / 2 }; };
    const [x0, x1, z0, z1, top] = sp.roof, r = rect(x0, x1, z0, z1);
    r.top = (u, v) => o.y + s * top(r.lcx + u / s, r.lcz + v / s); r.kind = kind; T.roofs.push(r);
    for (const [a, b, c, d, y1] of sp.walls) { const w = rect(a, b, c, d); w.y0 = -1e4; w.y1 = o.y + s * y1; T.walls.push(w); }
    return r;
  }
  const inRect = (r, x, z, pad = 0) => { const dx = x - r.cx, dz = z - r.cz, u = dx * r.ux + dz * r.uz, v = -dx * r.uz + dz * r.ux; return Math.abs(u) <= r.hu + pad && Math.abs(v) <= r.hv + pad; };
  // ---------- kicker (snow ramp in the height field) + its look ----------
  const lipM = new THREE.MeshStandardMaterial({ color: '#ff7a00', roughness: .6 }), poleM = new THREE.MeshStandardMaterial({ color: '#1f5fd6', roughness: .5 });
  function kicker(cx, cz, ux, uz, len, wid, hgt) {
    const f = (x, z) => { const s = (x - cx) * ux + (z - cz) * uz, t = (x - cx) * -uz + (z - cz) * ux; if (s < -len || s > .7 || Math.abs(t) > wid) return 0;
      const ramp = s < 0 ? (1 + s / len) ** 1.7 * hgt : hgt * (1 - s / .7); return ramp * (1 - ss(wid - 1.3, wid, Math.abs(t))); };
    T.bumps.push({ f });
    const g = new THREE.PlaneGeometry(len + 2.4, wid * 2 + 1.6, 24, 10); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const s = p.getX(k) - len / 2 + .5, t = p.getZ(k), x = cx + ux * s - uz * t, z = cz + uz * s + ux * t; p.setXYZ(k, x, T.heightAt(x, z) + .03, z); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, T.material); m.receiveShadow = m.castShadow = true; scene.add(m);
    // orange lip stripe + blue marker poles, like a real park
    const y = T.heightAt(cx - ux * .15, cz - uz * .15), lip = new THREE.Mesh(new THREE.BoxGeometry(wid * 2 - 1.4, .06, .35), lipM);
    lip.position.set(cx - ux * .2, y + .02, cz - uz * .2); lip.rotation.y = Math.atan2(ux, uz); lip.rotation.x = -Math.atan(1.7 * hgt / len) * 0; scene.add(lip);
    for (const sd of [-1, 1]) { const q = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.6, 6), poleM), x = cx - uz * sd * (wid + .3), z = cz + ux * sd * (wid + .3); q.position.set(x, T.heightAt(x, z) + .8, z); scene.add(q); }
    return { x: cx, z: cz, ux, uz, len, wid, hgt };
  }
  // ---------- blue boost flakes ----------
  const tex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.translate(64, 64);
    const gr = g.createRadialGradient(0, 0, 6, 0, 0, 62); gr.addColorStop(0, 'rgba(60,170,255,.6)'); gr.addColorStop(.55, 'rgba(30,110,255,.25)'); gr.addColorStop(1, 'rgba(30,110,255,0)'); g.fillStyle = gr; g.fillRect(-64, -64, 128, 128);
    g.lineCap = 'round'; for (const [col, lw] of [['#1d6bff', 10], ['#43a6ff', 6], ['#d9f1ff', 2.5]]) { g.strokeStyle = col; g.lineWidth = lw; g.save(); for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -44); g.moveTo(0, -26); g.lineTo(-11, -37); g.moveTo(0, -26); g.lineTo(11, -37); g.stroke(); } g.restore(); }
    g.fillStyle = '#1d6bff'; g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fill(); g.fillStyle = '#bfe6ff'; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const bmat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  function boosts(k, dists) { for (const d of dists) { const x = k.x - k.ux * d, z = k.z - k.uz * d, s = new THREE.Sprite(bmat); s.scale.set(1.8, 1.8, 1); s.position.set(x, T.heightAt(x, z) + 1.25, z); scene.add(s); out.boosts.push({ s, x, z, got: false, ph: d * .4, back: 0 }); } }
  // ---------- pick a launch spot in front of each building ----------
  const lifts = Object.values(world.lifts).map(l => l.path);
  const nearLift = (x, z) => { for (const P of lifts) for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b[0] - a[0], dz = b[2] - a[2], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / L2)); if (Math.hypot(a[0] + dx * t - x, a[2] + dz * t - z) < 6) return true; } return false; };
  const avoid = [...Object.entries(world.nodes || {}).filter(([k]) => k !== 'express_base').map(([, n]) => [n[0], n[2], 14]), ...world.runs.filter(r => !r.free).map(r => [r.pts[1][0], r.pts[1][2], 16])];   // keep clear of run starts, the café, the finish
  const blocked = (x, z, self, s = 0) => (s <= 12 && avoid.some(([ax, az, r]) => (ax - x) ** 2 + (az - z) ** 2 < r * r)) || T.sample(T.dens, x, z) > 40 || T.roofs.some(r => r !== self && inRect(r, x, z, 4)) || (T.parkCand || []).some(c => c.r !== self && c.g.position.distanceToSquared(new THREE.Vector3(x, c.g.position.y, z)) < 12 * 12) || nearLift(x, z) || out.kickers.some(k => Math.hypot(k.x - x, k.z - z) < 25);
  function bestSpot(r, hgt, maxD = 7.5, appr = 44, minFall = -1.5) {
    const C = { x: r.cx, z: r.cz }, yC = r.top(0, 0); let best = null;
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), du = dx * r.ux + dz * r.uz, dv = -dx * r.uz + dz * r.ux;
      const e = Math.min(Math.abs(du) > 1e-3 ? r.hu / Math.abs(du) : 1e9, Math.abs(dv) > 1e-3 ? r.hv / Math.abs(dv) : 1e9), gap = 7.5;
      const kx = C.x - dx * (e + gap), kz = C.z - dz * (e + gap), lipY = T.heightAt(kx, kz) + hgt, inside = Math.min(e, 4.5);
      const tx = C.x - dx * (e - inside * (e > 6 ? 1.6 : 1)), tz = C.z - dz * (e - inside), [tu, tv] = [(tx - r.cx) * r.ux + (tz - r.cz) * r.uz, -(tx - r.cx) * r.uz + (tz - r.cz) * r.ux], ty = r.top(tu, tv), D = ty - lipY;
      if (D < -2.5 || D > maxD) { if (r.kind === 'gtop') out.dbg.push([i, 'D', +D.toFixed(1)]); continue; }
      let ok = true, why = ''; for (let s = 0; s <= appr && ok; s += 4) { const x = kx - dx * s, z = kz - dz * s; if (blocked(x, z, r, s)) { ok = false; why = [s, T.sample(T.dens, x, z) > 40 ? 'trees' : T.roofs.some(q => q !== r && inRect(q, x, z, 4)) ? 'roof' : nearLift(x, z) ? 'lift' : out.kickers.some(k => Math.hypot(k.x - x, k.z - z) < 25) ? 'kicker' : 'cand'].join(':'); } }
      if (!ok) { if (r.kind === 'gtop') out.dbg.push([i, 'blocked', why]); continue; }
      const fall = T.heightAt(kx - dx * (appr - 4), kz - dz * (appr - 4)) - T.heightAt(kx, kz); if (fall < minFall) { if (r.kind === 'gtop') out.dbg.push([i, 'fall', +fall.toFixed(1)]); continue; }
      let side = 0; for (const s of [10, 25]) side = Math.max(side, Math.abs(T.heightAt(kx - dx * s - dz * 4, kz - dz * s + dx * 4) - T.heightAt(kx - dx * s + dz * 4, kz - dz * s - dx * 4)));
      const groom = T.sample(T.groom, kx - dx * 20, kz - dz * 20) / 255;
      const score = -Math.abs(D - Math.min(2.5, maxD - 2)) * .6 + Math.min(fall, 8) * .25 + groom * 1.5 - side * .4;
      const ex = C.x - dx * e * .97, ez = C.z - dz * e * .97, edgeY = r.top((ex - r.cx) * r.ux + (ez - r.cz) * r.uz, -(ex - r.cx) * r.uz + (ez - r.cz) * r.ux);
      if (!best || score > best.score) best = { score, kx, kz, ux: dx, uz: dz, tx, ty, tz, D, fall, depth: 2 * e, edgeY };
    }
    return best;
  }
  const want = { gtop: 1, term: 1, xbase: 1, hut: 2 }, got = {}, KH = { hut: 1.5, term: 1.9, xbase: 1.9, gtop: 2.8 }, KL = { hut: 7.5, term: 9, xbase: 9, gtop: 12 };
  const cands = T.parkCand || [];
  // try every candidate, keep the best ones of each kind
  const trial = [];
  for (const c of cands) { const r = register(c.g, c.kind); c.r = r; const sp = bestSpot(r, KH[c.kind], ...(c.kind === 'gtop' ? [11.5, 30, -4] : [])); T.roofs.pop(); T.walls.splice(T.walls.length - SPEC[c.kind].walls.length); if (sp) trial.push({ c, sp }); }
  trial.sort((a, b) => b.sp.score - a.sp.score);
  for (const { c } of trial) {
    if ((got[c.kind] || 0) >= want[c.kind]) continue;
    const r = register(c.g, c.kind); c.r = r; const sp = bestSpot(r, KH[c.kind], ...(c.kind === 'gtop' ? [11.5, 30, -4] : [])); if (!sp) { T.roofs.pop(); T.walls.splice(T.walls.length - SPEC[c.kind].walls.length); continue; }
    got[c.kind] = (got[c.kind] || 0) + 1;
    const k = kicker(sp.kx, sp.kz, sp.ux, sp.uz, KL[c.kind], c.kind === 'gtop' ? 4 : 3.4, KH[c.kind]);
    k.target = new THREE.Vector3(sp.tx, sp.ty, sp.tz); k.edge = 7.5; k.depth = sp.depth; k.edgeY = sp.edgeY; k.name = c.name; out.kickers.push(k); out.picked.push({ name: c.name, D: +sp.D.toFixed(2), fall: +sp.fall.toFixed(1), k: [Math.round(sp.kx), Math.round(sp.kz)] });
    boosts(k, c.kind === 'gtop' ? [8, 12.5, 17, 21.5, 26] : [9, 15, 21, 27]);
  }
  // ---------- Bluebird Park: the last stretch of Yastrebets 1 above the gondola base ----------
  const run = world.runs.find(q => q.id === 'yastrebets_1_lower');
  if (run) {
    const P = run.pts, cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]));
    const L = cum[cum.length - 1], at = (sFromEnd, off) => { const s = L - sFromEnd; let i = 1; while (i < P.length - 1 && cum[i] < s) i++; const a = P[i - 1], b = P[i], t = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
      return { x: a[0] + dx * t + uz * off, z: a[2] + dz * t - ux * off, ux, uz }; };
    // entrance sign
    { const q = at(266, -9), g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 1024; cv.height = 360; const c = cv.getContext('2d');
      c.fillStyle = '#1f5fd6'; c.fillRect(0, 0, 1024, 360); c.fillStyle = '#ff7a00'; c.fillRect(0, 300, 1024, 60); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '900 150px Inter, sans-serif'; c.fillText('BLUEBIRD', 512, 160); c.font = '900 110px Inter, sans-serif'; c.fillText('PARK', 512, 270);
      c.fillStyle = '#1a1a1a'; c.font = '800 40px Inter, sans-serif'; c.fillText('blue flakes = speed · kickers · roof', 512, 343);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const b = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.9), new THREE.MeshStandardMaterial({ map: t, roughness: .6 }));
      b.position.y = 3.1; g.add(b); const bb = b.clone(); bb.rotation.y = Math.PI; g.add(bb); for (const s of [-2.4, 2.4]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.09, .1, 4, 8), new THREE.MeshStandardMaterial({ color: '#2a2a2a' })); p.position.set(s, 2, 0); g.add(p); }
      g.position.set(q.x, T.heightAt(q.x, q.z) - .1, q.z); g.rotation.y = Math.atan2(q.ux, q.uz) + Math.PI; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); }
    // three kickers, small → large, on the right half of the run, then a kicker onto a container
    for (const [sEnd, len, hgt] of [[236, 7, 1.15], [200, 8, 1.55], [164, 9, 1.95]]) { const q = at(sEnd, 3.2), k = kicker(q.x, q.z, q.ux, q.uz, len, 3.2, hgt); k.name = 'Bluebird Park'; out.kickers.push(k); boosts(k, [9, 15, 21]); }
    { const q = at(96, 9.5), box = container(); box.position.set(q.x, Math.min(T.heightAt(q.x - q.ux * 6, q.z - q.uz * 6), T.heightAt(q.x + q.ux * 6, q.z + q.uz * 6)) - .15, q.z); box.rotation.y = Math.atan2(q.ux, q.uz) - Math.PI / 2; scene.add(box);
      const r = register(box, 'box'); const kq = at(96 + 6.1 + 7.5, 9.5), k = kicker(kq.x, kq.z, kq.ux, kq.uz, 8, 3.2, 1.6);
      k.target = new THREE.Vector3(q.x - q.ux * 2.5, r.top(0, 0), q.z - q.uz * 2.5); k.edge = 7.5; k.depth = 12.2; k.name = 'Park container'; out.kickers.push(k); boosts(k, [9, 15, 21, 27]); out.picked.push({ name: 'Park container', D: +(r.top(0, 0) - T.heightAt(kq.x, kq.z) - 1.6).toFixed(2) }); }
  }
  // ---------- launch assist: off a roof kicker with enough speed, she flies to the roof ----------
  const g2 = 9.81 * .75;
  out.launch = (S, atLip) => {
    for (const k of out.kickers) {
      if (!k.target) continue; const dx = S.pos.x - k.x, dz = S.pos.z - k.z, s = dx * k.ux + dz * k.uz, t = -dx * k.uz + dz * k.ux;
      if ((atLip ? s < -1 : s < -k.len) || s > 1.5 || Math.abs(t) > k.wid + .5) continue;
      const vh = Math.hypot(S.vel.x, S.vel.z); if (vh < 8.5 || (S.vel.x * k.ux + S.vel.z * k.uz) / vh < .8) return null;
      const tx = k.target.x - S.pos.x, tz = k.target.z - S.pos.z, Dh = Math.hypot(tx, tz); let v = Math.min(Math.max(vh, 11), 16), vy = 0;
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
    if (S.air || S.wipe > 0) return null;
    for (const k of out.kickers) {
      const dx = S.pos.x - k.x, dz = S.pos.z - k.z; if (dx * dx + dz * dz > 400) continue;
      const s1 = dx * k.ux + dz * k.uz, s0 = (px - k.x) * k.ux + (pz - k.z) * k.uz, t = -dx * k.uz + dz * k.ux;
      if (Math.abs(t) > k.wid - .3 || !(s0 < -.12 && s1 >= -.12)) continue;
      const vh = Math.hypot(S.vel.x, S.vel.z); if (vh < 3) return null;
      S.air = true; S.airT = 0; S.spinAcc = 0; S.onRoof = false; S.pos.y += .05; S.vel.y = vh * 1.7 * k.hgt / k.len;   // leave along the ramp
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
