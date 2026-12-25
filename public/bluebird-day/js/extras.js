import * as THREE from 'three';
import { figure, rnd, dress } from './npc.js';
const M = (c, r = .5, m = 0, e) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...(e ? { emissive: e, emissiveIntensity: 0 } : {}) });

// ---------- Musala pin: always visible, sized in screen space ----------
export function makePeakPin(world, scene) {
  const pk = world.peaks.find(p => p.name === 'Musala'); if (!pk) return null;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 300; const g = cv.getContext('2d');
  g.fillStyle = '#e10600'; g.beginPath(); g.arc(256, 70, 56, Math.PI, 0); g.quadraticCurveTo(312, 120, 256, 200); g.quadraticCurveTo(200, 120, 200, 70); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(256, 72, 22, 0, 7); g.fill();
  g.fillStyle = '#1a1a1a'; g.fillRect(56, 214, 400, 80);
  g.fillStyle = '#fff'; g.font = '900 40px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('МУСАЛА · MUSALA', 256, 242, 380);
  g.fillStyle = '#C8F169'; g.font = '800 24px Inter, sans-serif'; g.fillText('2,925 m · highest in the Balkans', 256, 276, 380);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, fog: false, sizeAttenuation: false, transparent: true }));
  s.center.set(.5, .02); s.scale.set(.15, .15 * 300 / 512, 1); s.renderOrder = 10;
  const sm = scene.children.find(o => o.userData && o.userData.musala)?.userData.musala, top = world.musala ? world.musala.summit : sm ? sm.summit : [pk.x, (pk.ele - world.Y0) * world.WS, pk.z];
  s.position.set(top[0], top[1] + 8, top[2]); scene.add(s);
  return { s, update(t, cam) { s.position.y = top[1] + 14 + Math.sin(t * 2) * 3; if (cam) s.visible = Math.hypot(cam.x - top[0], cam.z - top[2]) > 1400 && cam.z < 2300; } };   // hidden once you're up there
}

// ---------- a push pin over a spot: big map pin with a label, sized in screen space, bobbing ----------
export function makeSpotPin(scene, x, y, z, title, sub, col = '#e10600', near = 6, far = 600) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 300; const g = cv.getContext('2d');
  g.fillStyle = col; g.beginPath(); g.arc(256, 70, 56, Math.PI, 0); g.quadraticCurveTo(312, 120, 256, 200); g.quadraticCurveTo(200, 120, 200, 70); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(256, 72, 22, 0, 7); g.fill();
  g.fillStyle = '#1a1a1a'; g.fillRect(76, 214, 360, 80);
  g.fillStyle = '#fff'; g.font = '900 40px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(title, 256, 244, 340);
  if (sub) { g.fillStyle = '#C8F169'; g.font = '800 24px Inter, sans-serif'; g.fillText(sub, 256, 278, 340); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, fog: false, sizeAttenuation: false, transparent: true }));
  s.center.set(.5, .02); s.scale.set(.15, .15 * 300 / 512, 1); s.renderOrder = 10; s.position.set(x, y + 4, z); scene.add(s);
  return { s, update(t, cam) { s.position.y = y + 3.5 + Math.sin(t * 2.4) * .6; if (cam) { const d = Math.hypot(cam.x - x, cam.z - z); s.visible = d > near && d < far; } } };
}

// ---------- ski patrol: a rogue Red Cross snowmobile racing up to a fallen skier ----------
function panelTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = '#f4f4f2'; g.beginPath(); g.roundRect(4, 4, 504, 152, 40); g.fill();
  g.fillStyle = '#e10600'; g.fillRect(40, 44, 24, 72); g.fillRect(16, 68, 72, 24);
  g.fillStyle = '#b5121b'; g.font = '900 64px Inter, sans-serif'; g.textBaseline = 'middle'; g.fillText('SKI PATROL', 110, 64, 380);
  g.fillStyle = '#1a1a1a'; g.font = '800 34px Inter, sans-serif'; g.fillText('ПЛАНИНСКА СПАСИТЕЛНА СЛУЖБА', 110, 118, 380);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const extrude = (pts, depth, bevel = .05, curve = 10) => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? (p.length > 2 ? s.quadraticCurveTo(p[0], p[1], p[2], p[3]) : s.lineTo(p[0], p[1])) : s.moveTo(p[0], p[1])); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: curve }); g.translate(0, 0, -depth / 2); g.rotateY(-Math.PI / 2); return g; };   // profile in (z, y), width along x
function snowmobile() {
  const g = new THREE.Group(), red = M('#b5121b', .42, .15), white = M('#efefed', .5), dark = M('#1b1d21', .75), rub = M('#101114', .9), grey = M('#a9aeb5', .35, .7);
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
  // swoopy hood + side pods (profile z→y)
  add(extrude([[-.05, .3], [1.25, .3], [1.85, .36, 1.9, .5], [1.55, .74, 1.05, .86], [.72, .95], [.55, .9], [.38, .62], [-.05, .58]], .86, .07), red);
  add(extrude([[.1, .26], [1.3, .26], [1.6, .3, 1.66, .38], [1.2, .5], [.1, .5]], 1.06, .04), white);   // lower side skirts
  // tunnel + rear bumper
  add(extrude([[-1.55, .3], [0, .3], [0, .52], [-1.45, .52], [-1.62, .44, -1.55, .3]], .74, .03), M('#2a2d33', .5, .4));
  add(new THREE.TorusGeometry(.38, .025, 6, 20, Math.PI), grey, 0, .46, -1.6, 0, 0, Math.PI / 2).rotation.set(Math.PI / 2, 0, Math.PI / 2);
  // seat: padded, stepped
  add(extrude([[-1.2, .52], [.5, .52], [.6, .6, .5, .74], [-.3, .74], [-.45, .8, -.8, .8], [-1.15, .78, -1.2, .66]], .5, .05), dark);
  // track: stadium with lugs
  const tr = new THREE.Shape(); tr.absarc(-1.3, .2, .2, Math.PI / 2, Math.PI * 1.5, false); tr.lineTo(.15, 0); tr.absarc(.15, .2, .2, -Math.PI / 2, Math.PI / 2, false); tr.closePath();
  const tg = new THREE.ExtrudeGeometry(tr, { depth: .5, bevelEnabled: false, curveSegments: 12 }); tg.translate(0, 0, -.25); tg.rotateY(-Math.PI / 2); add(tg, rub);
  for (let i = 0; i < 9; i++) add(new THREE.BoxGeometry(.52, .035, .05), rub, 0, .005, -1.25 + i * .17);
  // skis with upturned tips, spindles, A-arms
  for (const s of [-.46, .46]) {
    add(extrude([[1.0, .02], [1.85, .02], [2.08, .05, 2.08, .24], [2.0, .25], [1.95, .1, 1.8, .07], [1.0, .07]], .13, .015), dark, s, 0, 0);
    add(new THREE.CylinderGeometry(.03, .03, .42, 8), grey, s, .26, 1.45, 0, 0, .05);
    add(new THREE.CylinderGeometry(.018, .018, .5, 6), grey, s * .7, .36, 1.4, 0, 0, s > 0 ? 1.3 : -1.3);
    add(new THREE.SphereGeometry(.07, 12, 8), M('#fff8e0', .2, 0, '#fff4c8'), s * .55, .62, 1.72).material.emissiveIntensity = 1;   // headlights
  }
  // windshield (curved, tinted) + handlebars with hand guards + mirrors
  const ws = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .42, 24, 1, true, -.9, 1.8), new THREE.MeshStandardMaterial({ color: '#7fb4e0', transparent: true, opacity: .45, roughness: .05, side: THREE.DoubleSide })); ws.position.set(0, 1.02, .58); ws.rotation.x = -.45; ws.scale.set(1, 1, .55); g.add(ws);
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-.42, 1.02, .38], [-.2, .97, .46], [.2, .97, .46], [.42, 1.02, .38]].map(p => new THREE.Vector3(...p))), 16, .02, 6), grey);
  for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(.03, .03, .13, 8), rub, s * .4, 1.02, .38, 0, 0, Math.PI / 2); add(new THREE.SphereGeometry(.08, 10, 6, 0, Math.PI), red, s * .43, 1.04, .44, 0, s * Math.PI / 2, 0).scale.set(1, .7, .5); }
  // decals: SKI PATROL panel with red cross on both pods
  const pt = panelTex(); for (const s of [-1, 1]) { const p = add(new THREE.PlaneGeometry(.78, .245), new THREE.MeshStandardMaterial({ map: pt, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }), s * .505, .56, .88, -.08 * s * 0, s * Math.PI / 2, 0); p.castShadow = false; }
  // light bar on a mast behind the seat
  add(new THREE.CylinderGeometry(.022, .022, .7, 8), grey, 0, 1.12, -1.15);
  const lb = new THREE.Group(); lb.position.set(0, 1.5, -1.15); g.add(lb);
  const blue = new THREE.Mesh(new THREE.CapsuleGeometry(.06, .14, 4, 10), new THREE.MeshStandardMaterial({ color: '#2a5bff', emissive: '#2a5bff', emissiveIntensity: 0, roughness: .2 })), red2 = new THREE.Mesh(new THREE.CapsuleGeometry(.06, .14, 4, 10), new THREE.MeshStandardMaterial({ color: '#ff2a2a', emissive: '#ff2a2a', emissiveIntensity: 0, roughness: .2 }));
  blue.rotation.z = red2.rotation.z = Math.PI / 2; blue.position.x = -.13; red2.position.x = .13; lb.add(blue, red2);
  // driver: a seated patroller in red
  const d = figure(rnd(31), false); d.fig.remove(d.fig.children[1]); d.arms.forEach(a => a.pole && a.el.remove(a.pole)); dress(d, '#d01f1f', '#1a1a1a');
  d.pelvis.position.y = .0; d.chest.rotation.set(.32, 0, 0); d.head.rotation.set(-.2, 0, 0);
  d.legs.forEach(({ hip, kn, s }) => { hip.rotation.set(-1.45, 0, s * .18); kn.rotation.set(1.35, 0, 0); });
  d.arms.forEach(({ sh, el, s }) => { sh.rotation.set(-1.05, 0, s * .32); el.rotation.set(-.35, 0, 0); });
  d.fig.position.set(0, .82, -.35); g.add(d.fig);
  // orange rescue sled (akja) on a tow bar
  const ak = new THREE.Group(); ak.position.set(0, 0, -3.1); g.add(ak);
  const tub = new THREE.Mesh(new THREE.CapsuleGeometry(.4, 1.1, 4, 16, 1), M('#ff7a1a', .45)); tub.rotation.x = Math.PI / 2; tub.scale.set(1, 1, .5); tub.position.y = .2; tub.castShadow = true; ak.add(tub);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, .03, 6, 40), M('#1a1a1a', .5)); rim.rotation.x = Math.PI / 2; rim.scale.set(.4, .95, 1); rim.position.y = .43; ak.add(rim);
  add(new THREE.CylinderGeometry(.025, .025, 1.0, 6), grey, 0, .32, -1.68, Math.PI / 2);
  const pat = figure(rnd(77), false); pat.fig.remove(pat.fig.children[1]); pat.arms.forEach(a => a.pole && a.el.remove(a.pole)); dress(pat, '#3447e8');
  pat.fig.rotation.x = -Math.PI / 2; pat.fig.position.set(0, .42, .8); pat.fig.scale.setScalar(.92); pat.fig.visible = false; ak.add(pat.fig);
  g.userData = { blue, red: red2, patient: pat.fig };
  return g;
}
function fallenSkier() {
  const g = new THREE.Group();
  const f = figure(rnd(77), false); f.arms.forEach(a => a.pole && a.el.remove(a.pole)); dress(f, '#3447e8');
  const skis = f.fig.children[1]; f.fig.remove(skis);
  f.fig.rotation.set(-Math.PI / 2 + .12, 0, .2); f.fig.position.set(0, .2, .9);
  f.legs.forEach(({ hip, kn, s }) => { hip.rotation.set(-.2, 0, s * .35); kn.rotation.set(.5 + s * .3, 0, 0); });
  f.arms.forEach(({ sh, el, s }) => { sh.rotation.set(-.4, 0, s * 1.1); el.rotation.set(-.6, 0, 0); });
  f.head.rotation.set(.3, .5, 0); g.add(f.fig);
  // one ski lost downhill, the other and the poles planted crossed uphill: the classic "skier down" signal
  const sm = M('#E8C66A', .4); const s1 = new THREE.Mesh(new THREE.BoxGeometry(.085, .03, 1.7), sm); s1.position.set(-.9, .03, -.3); s1.rotation.y = .7; s1.castShadow = true; g.add(s1);
  const x = new THREE.Group(); x.position.set(0, 0, -3.2); g.add(x);
  for (const s of [-1, 1]) { const ski = new THREE.Mesh(new THREE.BoxGeometry(.09, 1.7, .03), M('#C8F169', .4)); ski.position.y = .7; ski.rotation.z = s * .45; ski.castShadow = true; x.add(ski); }
  return g;
}
export function makePatrol(T, world, scene, emit) {
  const sm = snowmobile(), down = fallenSkier(); sm.visible = down.visible = false; scene.add(sm, down);
  const st = { phase: 'idle', wait: 28 + Math.random() * 20, path: null, d: 0, t: 0, dTarget: 0, siren: 0 };
  const runs = world.runs, v = new THREE.Vector3(), v2 = new THREE.Vector3();
  const pathOf = r => { const s = [0]; for (let i = 1; i < r.pts.length; i++) s.push(s[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][2] - r.pts[i - 1][2])); return { r, s, L: s[s.length - 1] }; };
  const at = (P, d, out, lat = 0) => { d = Math.max(0, Math.min(P.L - .01, d)); let i = 1; while (i < P.s.length - 1 && P.s[i] < d) i++; const a = P.r.pts[i - 1], b = P.r.pts[i], t = (d - P.s[i - 1]) / ((P.s[i] - P.s[i - 1]) || 1), dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1; out.set(a[0] + dx * t - dz / L * lat, 0, a[2] + dz * t + dx / L * lat); out.y = T.heightAt(out.x, out.z); return Math.atan2(dx, dz); };
  function spawn(S) {
    const rid = T.sample(T.runId, S.pos.x, S.pos.z) - 1, r = runs[rid]; if (!r || r.link || r.free || r.w < 12) return false;
    const P = pathOf(r); let bi = 0, bd = 1e9; P.r.pts.forEach((p, i) => { const d = (p[0] - S.pos.x) ** 2 + (p[2] - S.pos.z) ** 2; if (d < bd) { bd = d; bi = i; } });
    const dMe = P.s[bi], dDown = dMe + 170; if (dDown > P.L - 120) return false;
    st.path = P; st.dTarget = dDown; st.side = r.w * .45 * (Math.random() < .5 ? -1 : 1); st.d = Math.min(P.L - 1, dDown + 260); st.phase = 'up'; st.t = 0;
    const h = at(P, dDown, v, st.side); down.position.copy(v); down.rotation.y = h + 2.2; down.visible = true; sm.visible = true; sm.userData.patient.visible = false; sm.userData.q0 = false;
    return true;
  }
  function update(dt, t, S, riding) {
    const ud = sm.userData;
    if (st.phase === 'idle') { if (riding) { st.wait -= dt; if (st.wait < 0) { if (!spawn(S)) st.wait = 8; } } return null; }
    st.t += dt; let speed = 0, h;
    if (st.phase === 'up') { speed = -15; st.d += speed * dt; if (st.d <= st.dTarget + 9) { st.d = st.dTarget + 9; st.phase = 'help'; st.t = 0; } }
    else if (st.phase === 'help') { if (st.t > 5) { down.visible = false; ud.patient.visible = true; st.phase = 'down'; st.t = 0; } }
    else if (st.phase === 'down') { speed = 13; st.d += speed * dt; if (st.d > st.path.L - 2 || st.t > 40) { sm.visible = false; st.phase = 'idle'; st.wait = 70 + Math.random() * 50; return null; } }
    const weave = st.phase === 'up' ? Math.sin(st.t * 1.7) * 3.5 : st.phase === 'down' ? Math.sin(st.t * 1.2) * 2 : 0;
    h = at(st.path, st.d, v, st.side + weave); at(st.path, st.d + (speed < 0 ? -2 : 2), v2, st.side + weave);
    // sit on the snow surface and lie flat on the slope (pitch + roll), instead of hovering level at the run's centre-line height
    let yaw = st.phase === 'help' ? h + Math.PI : Math.atan2(v2.x - v.x, v2.z - v.z);
    sm.position.set(v.x, T.heightAt(v.x, v.z) + .02 + (speed ? Math.abs(Math.sin(t * 9)) * .04 : 0), v.z);
    const nrm = T.normalAt(v.x, v.z, new THREE.Vector3()).clone(), fw = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    fw.addScaledVector(nrm, -fw.dot(nrm)).normalize(); const rt = new THREE.Vector3().crossVectors(nrm, fw).normalize();
    const want = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(rt, nrm, fw));
    if (!ud.q0) { ud.q0 = true; sm.quaternion.copy(want); } else sm.quaternion.slerp(want, Math.min(1, dt * 8));
    const on = Math.sin(t * 14) > 0; ud.blue.material.emissiveIntensity = on ? 1.8 : .1; ud.red.material.emissiveIntensity = on ? .1 : 1.8;
    if (speed && Math.random() < .7) emit(sm.position.clone().add(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(-1.6)), new THREE.Vector3(0, 1.4, 0), 2, 1.6);
    return { pos: sm.position, phase: st.phase, dist: sm.position.distanceTo(S.pos), fresh: st.phase === 'up' && st.t < dt * 1.5 };
  }
  return { update, sm, down, st };
}

// ---------- a brown bear ambling across the Musala pathway (upper forest) ----------
function taper(r1, r2, len, mat) {
  const pts = [], N = 6;
  for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + i / N * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r2, -len + Math.sin(a) * r2)); }
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r1, Math.sin(a) * r1)); }
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 12), mat); m.castShadow = true; return m;
}
// voxel bear: every part is a cloud of little cubes sampled from simple shapes – chunky, pixel-art look
export function voxels(inside, [x0, x1, y0, y1, z0, z1], vs, color) {
  const pts = [];
  for (let x = x0; x <= x1; x += vs) for (let y = y0; y <= y1; y += vs) for (let z = z0; z <= z1; z += vs) if (inside(x, y, z)) pts.push([x, y, z]);
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(vs, vs, vs), new THREE.MeshStandardMaterial({ roughness: .9 }), pts.length), mt = new THREE.Matrix4(), c = new THREE.Color();
  pts.forEach((q, i) => { mt.makeTranslation(q[0], q[1], q[2]); m.setMatrixAt(i, mt); m.setColorAt(i, c.set(color(q[0], q[1], q[2]))); });
  m.castShadow = true; m.receiveShadow = true; return m;
}
function bearModel() {
  const g = new THREE.Group(), vs = .1, hash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
  const furs = ['#5a3a20', '#4e321c', '#634127', '#563820'], fur = (x, y, z) => furs[(hash(x, y, z) * 4) | 0];
  const E = (cx, cy, cz, rx, ry, rz) => (x, y, z) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1;
  const body = new THREE.Group(); body.position.y = .95; g.add(body);
  const torso = E(0, 0, -.05, .46, .42, .8), hump = E(0, .2, .42, .44, .38, .38);
  body.add(voxels((x, y, z) => torso(x, y, z) || hump(x, y, z), [-.5, .5, -.45, .6, -.9, .85], vs, (x, y, z) => y < -.25 ? '#3e2716' : fur(x, y, z)));
  body.add(voxels((x, y, z) => Math.abs(x) < .06 && Math.abs(y - .1) < .06 && Math.abs(z + .88) < .06, [-.1, .1, 0, .2, -.95, -.8], vs, () => '#3e2716'));   // stub tail
  const head = new THREE.Group(); head.position.set(0, .14, .92); body.add(head);
  const skull = E(0, 0, 0, .27, .25, .26);
  head.add(voxels((x, y, z) => skull(x, y, z) || (Math.abs(x) < .12 && y > -.16 && y < .04 && z > .1 && z < .42) || (Math.abs(Math.abs(x) - .18) < .07 && y > .16 && y < .32 && Math.abs(z + .02) < .06),
    [-.3, .3, -.3, .35, -.3, .45], vs, (x, y, z) => z > .3 && y > -.06 ? '#141010' : z > .14 && y < .05 && Math.abs(x) < .14 ? '#9a7650' : y > .16 && Math.abs(Math.abs(x) - .18) < .05 ? '#3e2716' : (y > .02 && y < .12 && Math.abs(Math.abs(x) - .12) < .05 && z > .17 ? '#0d0b0a' : fur(x, y, z))));
  const legs = [];
  for (const [x, z, fr] of [[-.27, .45, 1], [.27, .45, 1], [-.28, -.58, 0], [.28, -.58, 0]]) {
    const piv = new THREE.Group(); piv.position.set(x, .9, z); g.add(piv);
    piv.add(voxels((px, py, pz) => py > -.9 && py <= .05 && (px * px + pz * pz) <= (.16 - (-py) * .05) ** 2 * 1.2 || (py > -.95 && py <= -.8 && Math.abs(px) < .14 && pz > -.12 && pz < .22), [-.2, .2, -.95, .1, -.2, .25], vs, (px, py, pz) => py < -.75 ? '#2f1e12' : fur(px + x, py, pz + z)));
    legs.push({ piv, fr, ph: (x < 0) === !!fr ? 0 : Math.PI });
  }
  g.userData = { legs, body, head };
  return g;
}
export function makeBear(T, world, scene) {
  const r = world.runs.find(r => r.id === 'musala_pathway'); if (!r) return { update() {} };
  // first stretch of real forest along the pathway, a little way in
  let i0 = r.pts.findIndex(p => T.sample(T.dens, p[0], p[2]) > 120); if (i0 < 0) i0 = r.pts.length >> 2; const ic = Math.min(r.pts.length - 2, i0 + 18);
  const c = r.pts[ic], c2 = r.pts[ic + 1], dx = c2[0] - c[0], dz = c2[2] - c[2], L = Math.hypot(dx, dz) || 1, across = new THREE.Vector3(-dz / L, 0, dx / L);
  const center = new THREE.Vector3(c[0], 0, c[2]), bear = bearModel(); bear.visible = false; scene.add(bear);
  const S0 = -(r.w + 9), S1 = r.w + 2.5;                       // from the forest on one side to a watching spot just off the other edge
  const st = { phase: 'wait', t: 0, s: S0, bumped: false, gave: false, thanks: 0 };
  // a jar of honey she holds in her mouth while she watches, and a speech bubble
  const jar = new THREE.Group(), glass = new THREE.MeshStandardMaterial({ color: '#e0a21a', roughness: .15, metalness: .1, transparent: true, opacity: .92 });
  jar.add(new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .17, 16), glass)); const lid = new THREE.Mesh(new THREE.CylinderGeometry(.105, .105, .04, 16), M('#c0392b', .5)); lid.position.y = .1; jar.add(lid);
  const lab = new THREE.Mesh(new THREE.CylinderGeometry(.102, .102, .07, 16, 1, true), M('#f4ecd8', .8)); jar.add(lab);
  jar.position.set(0, -.12, .5); jar.visible = false; bear.userData.head.add(jar);
  const bubble = (txt) => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 200; const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 6; g.beginPath(); g.roundRect(8, 8, 496, 140, 36); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(220, 145); g.lineTo(256, 194); g.lineTo(290, 145); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(222, 138, 66, 12);
    g.fillStyle = '#1a1a1a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 40px Inter, sans-serif';
    const ln = txt.split('|'); ln.forEach((l, i) => g.fillText(l, 256, 78 + (i - (ln.length - 1) / 2) * 46, 470));
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return tx; };
  const texAsk = bubble('Come closer :)|I have a surprise!'), texThanks = bubble('Enjoy! 🍯');
  const bub = new THREE.Sprite(new THREE.SpriteMaterial({ map: texAsk, transparent: true, depthWrite: false, depthTest: false })); bub.renderOrder = 9; bub.scale.set(2.6, 1.02, 1); bub.center.set(.5, 0); bub.visible = false; scene.add(bub);
  return {
    center, bear,
    reset() { st.phase = 'wait'; st.bumped = false; st.gave = false; st.thanks = 0; bear.visible = false; bub.visible = false; jar.visible = false; },
    update(dt, t, S, onPathway) {
      const toC = Math.hypot(S.pos.x - center.x, S.pos.z - center.z);
      if (st.phase === 'wait') { if (onPathway && toC < 150 && toC > 25) { st.phase = 'walk'; st.s = S0; st.t = 0; bear.visible = true; return 'spawn'; } return null; }
      st.t += dt; const walking = st.phase === 'walk';
      if (walking) { st.s += 1.7 * dt; if (st.s >= S1) { st.s = S1; st.phase = 'watch'; } }
      const p = center.clone().addScaledVector(across, st.s); p.y = T.heightAt(p.x, p.z);
      bear.position.copy(p);
      const face = walking ? Math.atan2(across.x, across.z) : Math.atan2(-across.x, -across.z);      // once across, it turns round to watch the skiers
      let dy = face - bear.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); bear.rotation.y += dy * Math.min(1, dt * 3);
      const { legs, body, head } = bear.userData, w = t * 4.2;
      for (const l of legs) l.piv.rotation.x = walking || Math.abs(dy) > .1 ? Math.sin(w + l.ph) * .45 : l.piv.rotation.x * .9;
      body.position.y = .95 + (walking ? Math.abs(Math.sin(w)) * .04 : Math.sin(t * 1.4) * .012); body.rotation.z = walking ? Math.sin(w) * .04 : 0;
      const look = Math.atan2(S.pos.x - p.x, S.pos.z - p.z) - bear.rotation.y, ly = Math.atan2(Math.sin(look), Math.cos(look));
      head.rotation.y = toC < 120 ? Math.max(-1, Math.min(1, ly)) : Math.sin(t * .7) * .3; head.rotation.x = .12 + Math.sin(t * 1.3) * .05;
      // once she's across: hold up the honey, ask Maya to come closer, give it when she's right there
      const toB = Math.hypot(S.pos.x - p.x, S.pos.z - p.z), watching = st.phase === 'watch';
      jar.visible = watching && !st.gave;
      if (st.thanks > 0) st.thanks -= dt;
      bub.visible = watching && ((!st.gave && toB < 70) || st.thanks > 0);
      if (bub.visible) { bub.material.map = st.gave ? texThanks : texAsk; bub.position.set(p.x, p.y + 2.1 + Math.sin(t * 2) * .05, p.z); }
      if (watching && !st.gave && toB < 6) { st.gave = true; st.thanks = 4; return 'honey'; }
      if (walking && !st.bumped && toC < 2.4) { st.bumped = true; return 'bump'; }    // only while it is on the piste, and only once
      return null;
    }
  };
}

// ---------- the birthday heart, tucked into the forest on Yastrebets 1 ----------
export function makeHeart(T, world, scene) {
  const r = world.runs.find(r => r.id === 'yastrebets_1'); if (!r) return { update() {} };
  const idx = r.pts.map((p, i) => i).filter(i => i > r.pts.length * .3 && T.sample(T.dens, r.pts[i][0], r.pts[i][2]) > 150);
  const ic = idx.length ? idx[(idx.length * .5) | 0] : (r.pts.length * .55) | 0, c = r.pts[ic], c2 = r.pts[Math.min(r.pts.length - 1, ic + 1)];
  const dx = c2[0] - c[0], dz = c2[2] - c[2], L = Math.hypot(dx, dz) || 1, side = r.w * .32;
  const pos = new THREE.Vector3(c[0] - dz / L * side, 0, c[2] + dx / L * side); pos.y = T.heightAt(pos.x, pos.z);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const g = cv.getContext('2d');
  const heart = (cx, cy, s) => { g.beginPath(); g.moveTo(cx, cy + s * .35); g.bezierCurveTo(cx, cy, cx - s * .5, cy - s * .1, cx - s * .5, cy + s * .3); g.bezierCurveTo(cx - s * .5, cy + s * .62, cx - s * .1, cy + s * .8, cx, cy + s); g.bezierCurveTo(cx + s * .1, cy + s * .8, cx + s * .5, cy + s * .62, cx + s * .5, cy + s * .3); g.bezierCurveTo(cx + s * .5, cy - s * .1, cx, cy, cx, cy + s * .35); g.closePath(); };
  heart(256, 30, 470); g.fillStyle = '#e10600'; g.fill(); g.lineWidth = 10; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 74px Inter, sans-serif'; g.fillText('Love you!', 256, 225, 330);
  g.font = '900 50px Inter, sans-serif'; g.fillText('Happy', 256, 300, 300); g.fillText('Birthday!', 256, 355, 300);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true })); s.scale.set(4.2, 4.2, 1); s.center.set(.5, 0); scene.add(s);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 3, 8), M('#e8c66a', .3, .6)); pole.position.copy(pos).add(new THREE.Vector3(0, 1.5, 0)); pole.castShadow = true; scene.add(pole);
  // little hearts that burst out when she passes
  const pc = document.createElement('canvas'); pc.width = pc.height = 64; const pg = pc.getContext('2d'); const h2 = (cx, cy, sz) => { pg.beginPath(); pg.moveTo(cx, cy + sz * .35); pg.bezierCurveTo(cx, cy, cx - sz * .5, cy - sz * .1, cx - sz * .5, cy + sz * .3); pg.bezierCurveTo(cx - sz * .5, cy + sz * .62, cx - sz * .1, cy + sz * .8, cx, cy + sz); pg.bezierCurveTo(cx + sz * .1, cy + sz * .8, cx + sz * .5, cy + sz * .62, cx + sz * .5, cy + sz * .3); pg.bezierCurveTo(cx + sz * .5, cy - sz * .1, cx, cy, cx, cy + sz * .35); pg.fill(); };
  pg.fillStyle = '#ff2d55'; h2(32, 4, 56);
  const ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace; const bits = [];
  for (let i = 0; i < 26; i++) { const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: ptex, transparent: true, depthWrite: false })); b.visible = false; scene.add(b); bits.push({ b, v: new THREE.Vector3(), t: 9 }); }
  let shown = false, prevAlong = null; const tdir = [dx / L, dz / L];
  return {
    pos,
    reset() { shown = false; prevAlong = null; },
    update(dt, t, S) {
      s.position.copy(pos).add(new THREE.Vector3(0, 3 + Math.sin(t * 1.6) * .25, 0)); const k = 1 + Math.sin(t * 4) * .05; s.scale.set(4.2 * k, 4.2 * k, 1);
      for (const p of bits) if (p.t < 2.2) { p.t += dt; p.v.y -= 2.5 * dt; p.b.position.addScaledVector(p.v, dt); p.b.material.opacity = 1 - p.t / 2.2; } else p.b.visible = false;
      // trigger when she passes the heart anywhere across the piste (the run is ~50 m wide, the heart stands at one side)
      const ax = S.pos.x - pos.x, az = S.pos.z - pos.z, along = ax * tdir[0] + az * tdir[1], dist = Math.hypot(ax, az);
      const crossed = prevAlong !== null && prevAlong < 0 && along >= 0; prevAlong = dist < r.w + 30 ? along : null;
      if (shown && dist > r.w + 45) shown = false;          // re-arm once she has ridden away, so it opens every time she comes back
      if (!shown && dist < r.w + 14 && (Math.abs(along) < 6 || crossed)) {
        shown = true;
        for (const p of bits) { p.t = 0; p.b.visible = true; p.b.position.copy(pos).add(new THREE.Vector3(0, 4, 0)); p.v.set((Math.random() - .5) * 7, 3 + Math.random() * 4, (Math.random() - .5) * 7); const sz = .35 + Math.random() * .4; p.b.scale.set(sz, sz, 1); }
        return true;
      }
      return false;
    }
  };
}

// ---------- red squirrels hopping across the Musala pathway and Yastrebets 1 (harmless, just for fun) ----------
function squirrelModel() {
  const g = new THREE.Group(), vs = .03, hash = (x, y, z) => { const h = Math.sin(x * 157.3 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
  const fur = (x, y, z) => ['#b4521e', '#c2622a', '#a3481a'][(hash(x, y, z) * 3) | 0], E = (cx, cy, cz, rx, ry, rz) => (x, y, z) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1;
  const body = E(0, .13, 0, .075, .085, .14), head = E(0, .22, .14, .065, .06, .07);
  g.add(voxels((x, y, z) => body(x, y, z) || head(x, y, z) || (Math.abs(Math.abs(x) - .04) < .016 && y > .26 && y < .32 && Math.abs(z - .13) < .016),
    [-.1, .1, 0, .34, -.16, .22], vs, (x, y, z) => z > .19 && y > .2 && y < .24 && Math.abs(Math.abs(x) - .035) < .015 ? '#111' : z > .205 && y < .22 ? '#2a1a10' : (y < .1 || (z > .05 && y < .18)) && Math.abs(x) < .05 ? '#f1dfc2' : fur(x, y, z)));
  const tail = new THREE.Group(); tail.position.set(0, .12, -.12); g.add(tail);
  const curve = t => [0, Math.sin(t * 2.2) * .26 + t * .1, -.05 - Math.sin(t * 1.6) * .12 + t * t * .1];          // bushy tail curling up over the back
  tail.add(voxels((x, y, z) => { for (let t = 0; t <= 1.0001; t += .08) { const [cx, cy, cz] = curve(t), r = .05 + Math.sin(t * Math.PI) * .035; if ((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 < r * r) return true; } return false; },
    [-.1, .1, -.05, .4, -.25, .12], vs, (x, y, z) => fur(x, y, z)));
  const feet = []; for (const [x, z] of [[-.05, .08], [.05, .08], [-.05, -.08], [.05, -.08]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(.035, .06, .06), M('#8a3a14', .9)); f.position.set(x, .03, z); g.add(f); feet.push(f); }
  g.userData = { tail, feet }; g.scale.setScalar(1.7); g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
export function makeSquirrels(T, world, scene) {
  const R = rnd(4242), list = [];
  const spotsOn = (ids, n) => {
    const r = world.runs.filter(q => ids.includes(q.id)); const pts = []; r.forEach(q => q.pts.forEach((p, i) => { if (i > 1 && i < q.pts.length - 2) pts.push({ q, i }); }));
    const forest = pts.filter(({ q, i }) => T.sample(T.dens, q.pts[i][0], q.pts[i][2]) > 60 && i > 2 && i < q.pts.length - 3);
    const pick = forest.length >= n ? forest : pts; const out = [];
    for (let k = 0; k < n; k++) out.push(pick[Math.floor((k + .5) / n * pick.length)]); return out;
  };
  for (const s of [...spotsOn(['musala_pathway'], 8), ...spotsOn(['yastrebets_1', 'yastrebets_1_direct', 'yastrebets_1_lower'], 7), ...spotsOn(['yastrebets_3_lower', 'popangelov_lower', 'popangelov_path'], 3), ...spotsOn(['fonfon'], 2)]) {
    if (!s) continue; const { q, i } = s, a = q.pts[i - 1], b = q.pts[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1;
    const across = new THREE.Vector3(-dz / L, 0, dx / L).multiplyScalar(R() < .5 ? 1 : -1), c = new THREE.Vector3(q.pts[i][0], 0, q.pts[i][2]);
    const m = squirrelModel(); m.visible = false; scene.add(m);
    list.push({ m, c, across, run: q, S0: -(q.w + 5), S1: q.w + 4, s: 0, ph: 'wait', t: 0 });
  }
  return {
    list,
    reset() { for (const o of list) { o.ph = 'wait'; o.m.visible = false; } },
    update(dt, t, S, runKey) {
      for (const o of list) {
        const toC = Math.hypot(S.pos.x - o.c.x, S.pos.z - o.c.z);
        if (o.ph === 'wait') { if (runKey === o.run.key && toC < 70 && toC > 14) { o.ph = 'hop'; o.s = o.S0; o.t = 0; o.m.visible = true; } else continue; }
        o.t += dt;
        if (o.ph === 'hop') { o.s += 4.2 * dt; if (o.s >= o.S1) { o.ph = 'sit'; o.t = 0; } }
        else if (o.ph === 'sit' && o.t > 3.5) { o.ph = 'away'; o.t = 0; }
        else if (o.ph === 'away') { o.s += 3.5 * dt; if (o.t > 1.6) { o.ph = 'done'; o.m.visible = false; } }
        if (o.ph === 'done') continue;
        const p = o.c.clone().addScaledVector(o.across, o.s), moving = o.ph !== 'sit', hop = moving ? Math.abs(Math.sin(o.t * 9)) : 0;
        o.m.position.set(p.x, T.heightAt(p.x, p.z) + hop * .45, p.z);
        o.m.rotation.y = moving ? Math.atan2(o.across.x, o.across.z) : Math.atan2(S.pos.x - p.x, S.pos.z - p.z);
        o.m.rotation.x = moving ? -Math.cos(o.t * 9) * Math.sign(Math.sin(o.t * 9)) * .25 : -.35;          // nose up when it sits and watches
        o.m.userData.tail.rotation.x = Math.sin(t * (moving ? 12 : 3)) * (moving ? .25 : .08);
      }
    }
  };
}
