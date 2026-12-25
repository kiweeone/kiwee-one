// The half pipe on the floor of the gorge beside Haramiya. The gorge itself is left alone: the pipe is snow shaped on top of its floor.
// Centre line: down the south arm, round the bend, out to the west. s = metres along it, t = metres across (+ = outside of the bend).
import * as THREE from 'three';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const X = 547.5, Z = -1110, R = 38, CX = X - R, LEN1 = 10, ARC = R * Math.PI / 2, LEN2 = 47, L = LEN1 + ARC + LEN2;
export const PIPE = { L, W: 9, H: 6, flat: 2.4, deck: 3 };
const PH = 76 * Math.PI / 180, RY = PIPE.H / (1 - Math.cos(PH)), RX = (PIPE.W - PIPE.flat) / Math.sin(PH);

export function pipeShape(ground) {
  const o = { ...PIPE, cx: 520, cz: -1130 };
  // (x, z) -> s, t and the direction of the centre line there (tx, tz); across = (ax, az)
  o.at = (x, z, r = {}) => {
    if (x > CX && z > Z) { r.s = LEN1 + Z - z; r.t = x - X; r.tx = 0; r.tz = -1; r.ax = 1; r.az = 0; }
    else if (x > CX) { const dx = x - CX, dz = z - Z, d = Math.hypot(dx, dz) || 1e-6, a = Math.atan2(-dz, dx); r.s = LEN1 + a * R; r.t = d - R; r.ax = dx / d; r.az = dz / d; r.tx = r.az; r.tz = -r.ax; }
    else { r.s = LEN1 + ARC + CX - x; r.t = Z - R - z; r.tx = -1; r.tz = 0; r.ax = 0; r.az = -1; }
    return r; };
  o.point = (s, t) => { if (s < LEN1) return [X + t, Z + LEN1 - s]; if (s < LEN1 + ARC) { const a = (s - LEN1) / R; return [CX + Math.cos(a) * (R + t), Z - Math.sin(a) * (R + t)]; } return [CX - (s - LEN1 - ARC), Z - R - t]; };
  // The pipe runs gently downhill: its snow is 6 m deep at the head and thins out to the gorge floor at the mouth.
  const tilt = s => 6 * clamp(1 - s / L, 0, 1.1);
  const FY = []; for (let i = -10; i <= Math.ceil(L) + 10; i++) { const [x, z] = o.point(i, 0); FY.push(ground(x, z)); }
  const F2 = FY.map((_, i) => { let a = 0, n = 0; for (let k = -14; k <= 14; k++) { const v = FY[clamp(i + k, 0, FY.length - 1)]; a += v; n++; } return a / n + .35 + tilt(i - 10); });
  o.floor = s => { const f = clamp(s + 10, 0, F2.length - 1.001), i = f | 0; return F2[i] + (F2[i + 1] - F2[i]) * (f - i); };
  o.on = s => ss(-4, 9, s) * (1 - ss(L - 10, L + 3, s));                       // the walls grow out of the snow and sink back into it
  o.wall = t => { t = Math.abs(t); if (t <= PIPE.flat) return 0; const u = Math.min(1, (t - PIPE.flat) / (PIPE.W - PIPE.flat)) * Math.sin(PH); return RY * (1 - Math.sqrt(1 - u * u)); };
  o.tAt = h => { const c = 1 - clamp(h, 0, PIPE.H) / RY; return PIPE.flat + RX * Math.sqrt(1 - c * c); };   // how far out the wall is h metres high
  const q = {};
  o.near = (x, z) => { if (x < CX - LEN2 - 14 || x > X + 30 || z < Z - R - 32 || z > Z + LEN1 + 8) return null; o.at(x, z, q); return q.s < -4 || q.s > L + 3 || Math.abs(q.t) > 31 ? null : q; };
  o.inside = (x, z) => { const p = o.near(x, z); return p && Math.abs(p.t) <= PIPE.W + .3 && p.s > 7 && p.s < L - 8 ? p : null; };   // only where the walls stand at full height; the ends are ridden like any slope
  // ---- the drop-in: straight down the gorge's own wall, close to 70 degrees, with just enough snow to smooth the line and to bend it into the pipe at the bottom.
  const RT = -1039, RB = Z + LEN1 - 1, HWR = 4.6, prof = []; o.lane = z => { const u = z + 1101; return X + 8.5 / 62 * (u > 5 ? u : u < -5 ? 0 : (u + 5) * (u + 5) / 20); };   // one straight line from the gate to the head of the pipe
  { const n = Math.round((RT - RB) * 2), y1 = o.floor(0), M = 2.6, raw = z => Math.max(ground(o.lane(z) - 1.5, z), ground(o.lane(z), z), ground(o.lane(z) + 1.5, z)); let y = raw(RT) + .05, zb = 0;   // over the edge and down the wall, never flatter than it is
    const flat = z => y1 + (z - (Z + LEN1)) * .045, R0 = 13, ang = Math.atan(M), y2 = R0 * (1 - Math.cos(ang));   // the run-out along the floor, and the curve into it
    // where the steep line has to start so that the curve ends on the run-out: slide it until it just touches the wall
    const mk = zt => { const zc = zt - R0 * Math.sin(ang), base = flat(zc); return z => z >= zt ? base + y2 + (z - zt) * M : z > zc ? base + R0 - Math.sqrt(R0 * R0 - (z - zc) * (z - zc)) : flat(z); };
    let zt = RT - 6, f = mk(zt); for (let k = 0; k < 400; k++) { let ok = true; for (let z = RT - 8; z >= RB; z -= .5) if (f(z) < raw(z) - 1.1) { ok = false; break; } if (ok) break; zt -= .1; f = mk(zt); }
    const zc = zt - R0 * Math.sin(ang);
    for (let i = 0; i <= n; i++) { const z = RT - i / 2; prof.push(Math.min(f(z), raw(z) + (z > zt ? 1.6 : 99))); } for (let k = 0; k < 5; k++) for (let i = 1; i < n; i++) prof[i] = prof[i] * .5 + (prof[i - 1] + prof[i + 1]) * .25; o.rampSlope = M; o.rampFoot = zc; }
  o.rampY = z => { if (z <= RB) return o.floor(LEN1 + Z - z); const f = clamp((RT - z) * 2, 0, prof.length - 1.001), i = f | 0; return prof[i] + (prof[i + 1] - prof[i]) * (f - i); };
  o.rampT = (x, z) => z > RT + 1 || z < Z - 2 ? null : x - o.lane(z);          // metres off the middle of the ramp
  o.ramp = (x, z, g) => { const t = o.rampT(x, z); if (t === null || Math.abs(t) > 30) return g; const a = Math.abs(t), top = 1 - ss(RT - 9, RT + 1, z), berm = (.35 + .85 * ss(o.rampFoot + 16, o.rampFoot, z)) * top * (1 - ss(-4, 7, LEN1 + Z - z)), y = o.rampY(z) + berm * ss(HWR - 1.2, HWR + 1.2, a) - Math.max(0, a - HWR - 1.6) * 2.4 - (1 - top) * 3.2, d = y - g; return d > .8 ? y : d < -.8 ? g : g + (d + .8) * (d + .8) / 3.2; };   // steep sides: the gorge around it stays open
  // how far down the ramp (0..1) and the line to hold; null when not on it
  const rl = {}; o.onRamp = (x, z) => { const t = o.rampT(x, z); if (t === null || Math.abs(t) > HWR + 2.4 || z > RT - 3) return null; rl.t = t; rl.k = clamp((RT - z) / (RT - RB), 0, 1); const e = o.lane(z - 6); rl.h = Math.atan2(e - x, -6); return rl; };
  o.gate = { x: o.lane(RT), z: RT, hw: HWR + 1.6 };
  o.height = (x, z, g0) => { const g = o.ramp(x, z, g0), p = o.near(x, z); if (!p) return g; const k = o.on(p.s); if (k <= 0) return g; const a = Math.abs(p.t), f = o.floor(p.s);
    if (a <= PIPE.W) return g + (f + o.wall(a) - g) * k;
    const e = a - PIPE.W, d = f + PIPE.H - (e > PIPE.deck ? (e - PIPE.deck) * 1.1 : 0), m = Math.max(d, Math.min(g, f + PIPE.H + e * .1 + Math.max(0, e - PIPE.deck) * 6));   // a flat deck, then a bank down to the gorge floor, or straight into the gorge wall
    return g + (m - g) * k; };
  // how much lower the coarse terrain mesh is drawn under the pipe, so only the fine mesh shows
  o.sink = (x, z) => { const p = o.near(x, z); return p && p.s > -1 && p.s < L && Math.abs(p.t) < PIPE.W + 5 ? Math.max(4, ground(x, z) - o.floor(p.s) - o.wall(Math.min(PIPE.W, Math.abs(p.t))) * o.on(p.s) + 1.5) : 0; };
  o.mesh = (T, scene) => {
    const pos = [], idx = [], U = []; for (let i = 0; i <= 5; i++) U.push(PIPE.flat * i / 5); for (let i = 1; i <= 16; i++) U.push(PIPE.flat + RX * Math.sin(PH * i / 16)); U.push(PIPE.W + .02, PIPE.W + .5, PIPE.W + 1.5, PIPE.W + PIPE.deck, PIPE.W + 4.5, PIPE.W + 6.5, PIPE.W + 9, PIPE.W + 11.5, PIPE.W + 14, PIPE.W + 17, PIPE.W + 20);
    const row = [...U.slice(1).reverse().map(v => -v), ...U], M = row.length, N = Math.ceil((L + 7) / .8);
    for (let a = 0; a <= N; a++) { const s = -4 + (L + 7) * a / N; row.forEach((t, k) => { const [x, z] = o.point(s, t), out = Math.abs(t) > PIPE.W + 18, g = T.rawH(x, z), y = Math.abs(t) > PIPE.W + .01 && Math.abs(t) < PIPE.W + .1 ? T.heightAt(...o.point(s, Math.sign(t) * (PIPE.W + .05))) : T.heightAt(x, z);
      pos.push(x, y + (out ? -1.2 : y - g > .02 || Math.abs(t) < PIPE.W + 4 ? .02 : -.25), z); }); }
    for (let a = 0; a < N; a++) for (let k = 0; k < M - 1; k++) { const i = a * M + k; idx.push(i, i + M, i + 1, i + 1, i + M, i + M + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const n = g.attributes.normal; let up = 0; for (let i = 0; i < n.count; i++) up += n.getY(i); if (up < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, T.material); m.receiveShadow = m.castShadow = true; scene.add(m);
    // the ramp gets its own fine mesh, only where it lies on top of the mountain
    { const rp = [], ri = [], x0 = X - 34, nx = 86, z0 = RT + 1.5, nz = Math.ceil((z0 - (Z - 1)) / .8), up = []; for (let a = 0; a <= nz; a++) for (let b = 0; b <= nx; b++) { const x = x0 + b * .9, z = z0 - a * .8, r = T.rawH(x, z), y = T.pipe.ramp(x, z, r), q = T.pipe.near(x, z), hid = q && q.s > 0 && Math.abs(q.t) < 28; up.push(y - r > .015 && !hid); rp.push(x, (hid ? T.heightAt(x, z) - .4 : y) + (y - r > .015 ? .015 : -.3), z); }
      for (let a = 0; a < nz; a++) for (let b = 0; b < nx; b++) { const i = a * (nx + 1) + b, w = nx + 1; if (up[i] || up[i + 1] || up[i + w] || up[i + w + 1]) ri.push(i, i + 1, i + w, i + 1, i + w + 1, i + w); }
      const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setIndex(ri); rg.computeVertexNormals(); const nn = rg.attributes.normal; let s = 0; for (let i = 0; i < nn.count; i++) s += nn.getY(i); if (s < 0) { for (let i = 0; i < ri.length; i += 3) { const t = ri[i + 1]; ri[i + 1] = ri[i + 2]; ri[i + 2] = t; } rg.setIndex(ri); rg.computeVertexNormals(); }
      const rm = new THREE.Mesh(rg, T.material); rm.receiveShadow = rm.castShadow = true; scene.add(rm); }
    // a line of blue dye along each lip, as in a competition pipe
    const dye = new THREE.MeshStandardMaterial({ color: '#1640c8', roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide });
    for (const sd of [-1, 1]) { const dp = [], di = []; let c = 0; for (let z = RT - 2; z >= RB + 2; z -= 1) { for (const t of [HWR + .3, HWR + .62]) { const x = o.lane(z) + sd * t; dp.push(x, T.heightAt(x, z) + .07, z); } if (c) { const i = c * 2; di.push(i - 2, i - 1, i, i, i - 1, i + 1); } c++; } const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); dg.setIndex(di); dg.computeVertexNormals(); scene.add(new THREE.Mesh(dg, dye)); }   // and down both sides of the ramp
    for (const sd of [-1, 1]) { const dp = [], di = []; let c = 0; for (let s = 13; s <= L - 9; s += .8) { for (const t of [PIPE.W + .06, PIPE.W + .34]) { const [x, z] = o.point(s, t * sd); dp.push(x, T.heightAt(...o.point(s, (PIPE.W + .06) * sd)) + .06, z); } if (c) { const i = c * 2; di.push(i - 2, i - 1, i, i, i - 1, i + 1); } c++; }
      const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); dg.setIndex(di); dg.computeVertexNormals(); scene.add(new THREE.Mesh(dg, dye)); }
    return m; };
  return o;
}

// ---------- the pin, and the warning ring round the top of the gorge ----------
export function gorgeWarnings(T, scene) {
  const P = T.pipe, h = (x, z) => T.heightAt(x, z);
  // walk outward from the pipe on every bearing: the rim is where the wall stops climbing
  const rim = []; const add = (x0, z0, a) => { const ux = Math.cos(a), uz = Math.sin(a), y0 = h(x0, z0); for (let d = 12; d < 100; d += 1) { const x = x0 + ux * d, z = z0 + uz * d, y = h(x, z); if (y - y0 < 14) continue; if ((h(x + ux * 5, z + uz * 5) - y) / 5 < .42) { rim.push({ x: x + ux * 4, z: z + uz * 4, ux, uz, drop: y - y0 }); return; } } };
  for (let a = -55; a <= 200; a += 5) add(549.5, -1100, a * Math.PI / 180);   // round the head of the gorge
  for (let x = 535; x >= 490; x -= 5) add(x, -1150, Math.PI / 2);             // and along its long south side
  const GT = P.gate, clear = r => (Math.abs(r.x - GT.x) > 9 || Math.abs(r.z - GT.z) > 14) && P.ramp(r.x, r.z, T.rawH(r.x, r.z)) - T.rawH(r.x, r.z) < .1; for (let i = rim.length; i--;) if (!clear(rim[i])) rim.splice(i, 1);   // the drop-in is the one way down that is not a warning
  // keep them in order round the rim and about 9 m apart
  rim.sort((p, q) => Math.atan2(p.z + 1105, p.x - 545) - Math.atan2(q.z + 1105, q.x - 545));
  const spots = []; for (const r of rim) if (spots.every(q => Math.hypot(q.x - r.x, q.z - r.z) > 9)) spots.push(r);
  // crossed poles, yellow and black: the mountain sign for "stop, danger"
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 128; const c = cv.getContext('2d'); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#141414' : '#ffc400'; c.fillRect(0, i * 16, 16, 16); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const pm = new THREE.MeshStandardMaterial({ map: tex, roughness: .55 }), pg = new THREE.CylinderGeometry(.055, .055, 2.7, 8), n = spots.length;
  const A = new THREE.InstancedMesh(pg, pm, n * 2), m4 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0), F = new THREE.Vector3(0, 0, 1);
  spots.forEach((r, i) => { const yaw = new THREE.Quaternion().setFromAxisAngle(Y, Math.atan2(r.ux, r.uz)), y = h(r.x, r.z); for (const k of [0, 1]) m4.compose(new THREE.Vector3(r.x, y + .95, r.z), yaw.clone().multiply(new THREE.Quaternion().setFromAxisAngle(F, k ? .62 : -.62)), one), A.setMatrixAt(i * 2 + k, m4); });
  A.castShadow = true; A.frustumCulled = false; scene.add(A);
  // signs facing uphill, one every third spot
  const sc = document.createElement('canvas'); sc.width = 512; sc.height = 384; const g = sc.getContext('2d'); g.fillStyle = '#ffc400'; g.fillRect(0, 0, 512, 384); g.strokeStyle = '#141414'; g.lineWidth = 14; g.strokeRect(12, 12, 488, 360);
  g.fillStyle = '#141414'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 92px Inter, sans-serif'; g.fillText('BIG DROP', 256, 84, 450); g.beginPath(); g.moveTo(256, 150); g.lineTo(330, 236); g.lineTo(286, 236); g.lineTo(286, 268); g.lineTo(226, 268); g.lineTo(226, 236); g.lineTo(182, 236); g.closePath(); g.save(); g.translate(0, 418); g.scale(1, -1); g.fill(); g.restore(); g.font = '900 54px Inter, sans-serif'; g.fillText('HALF PIPE BELOW', 256, 322, 450);
  const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace; st.anisotropy = 4; const face = new THREE.MeshStandardMaterial({ map: st, roughness: .6 }), back = new THREE.MeshStandardMaterial({ color: '#8d9299', roughness: .6 }), post = new THREE.MeshStandardMaterial({ color: '#5b6066', roughness: .6 });
  const bg = new THREE.BoxGeometry(2, 1.5, .06), po = new THREE.CylinderGeometry(.05, .05, 2.6, 6);
  spots.forEach((r, i) => { if (i % 3 !== 1) return; const s = new THREE.Group(), b = new THREE.Mesh(bg, [back, back, back, back, face, back]); b.position.y = 2.25; s.add(b); for (const x of [-.7, .7]) { const q = new THREE.Mesh(po, post); q.position.set(x, 1.1, -.06); s.add(q); }
    const x = r.x + r.ux * 5, z = r.z + r.uz * 5; s.position.set(x, h(x, z) - .1, z); s.rotation.y = Math.atan2(r.ux, r.uz); s.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(s); });
  // true while she heads for the edge from above, near enough to need telling
  dropGate(T, scene);
  const heads = S => { if (Math.abs(S.pos.x - GT.x) < 8 && Math.abs(S.vel.x) < Math.abs(S.vel.z) * .5 + 1) return false; if (S.air || P.near(S.pos.x, S.pos.z)) return false; for (const r of spots) { const dx = r.x - S.pos.x, dz = r.z - S.pos.z, d = Math.hypot(dx, dz), v = Math.hypot(S.vel.x, S.vel.z); if (d < 14 + v * 1.6 && dx * r.ux + dz * r.uz < 0 && v > 2 && (S.vel.x * dx + S.vel.z * dz) > .3 * v * d) return true; } return false; };
  return { spots, heads };
}

// the gate at the top of the ramp: two posts, a banner you ride under, a few flags leading in
function dropGate(T, scene) {
  const { x, z, hw } = T.pipe.gate, g = new THREE.Group(), blue = new THREE.MeshStandardMaterial({ color: '#1640c8', roughness: .5 }), w = hw + 1.4, y = Math.max(T.heightAt(x - w, z), T.heightAt(x + w, z));
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 6.4, 10), blue); p.position.set(s * w, 2.6 + T.heightAt(x + s * w, z) - y, 0); g.add(p); }
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192; const c = cv.getContext('2d'); c.fillStyle = '#1640c8'; c.fillRect(0, 0, 1024, 192); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 108px Inter, sans-serif'; c.fillText('↓ DROP IN', 330, 100, 560); c.font = '900 60px Inter, sans-serif'; c.fillStyle = '#ffd34d'; c.fillText('HALF PIPE', 800, 100, 360);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const f = new THREE.MeshStandardMaterial({ map: t, roughness: .6 }), b = new THREE.Mesh(new THREE.BoxGeometry(w * 2, 1.9, .14), [blue, blue, blue, blue, f, f]); b.position.y = 4.9; g.add(b);
  g.position.set(x, y, z); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g);
  const pg = new THREE.CylinderGeometry(.03, .03, 1.7, 6), fg = new THREE.PlaneGeometry(.62, .4); fg.translate(.33, .6, 0); const pm = new THREE.MeshStandardMaterial({ color: '#f4f6fa' }), fm = new THREE.MeshStandardMaterial({ color: '#ffd34d', side: THREE.DoubleSide });
  for (let i = 1; i <= 4; i++) for (const s of [-1, 1]) { const px = x + s * (w + i * 1.5), pz = z + i * 6, q = new THREE.Group(); q.add(new THREE.Mesh(pg, pm), new THREE.Mesh(fg, fm)); q.position.set(px, T.heightAt(px, pz) + .75, pz); scene.add(q); }
}
