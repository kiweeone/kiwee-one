import * as THREE from 'three';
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
  s.position.set(pk.x, (pk.ele - world.Y0) * world.WS + 6, pk.z); scene.add(s);
  return { s, update(t) { s.position.y = (pk.ele - world.Y0) * world.WS + 6 + Math.sin(t * 2) * 3; } };
}

// ---------- ski patrol: a rogue Red Cross snowmobile racing up to a fallen skier ----------
function crossTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e10600'; g.fillRect(48, 16, 32, 96); g.fillRect(16, 48, 96, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function snowmobile() {
  const g = new THREE.Group(), red = M('#d01f1f', .35, .2), dark = M('#1b1d21', .7), grey = M('#9aa0a8', .4, .5);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
  add(new THREE.BoxGeometry(.9, .32, 2.6), dark, 0, .26, -.2);                       // track tunnel
  for (const z of [-1.2, -.6, 0, .6]) add(new THREE.CylinderGeometry(.18, .18, .82, 10), dark, 0, .2, z, 0, 0, Math.PI / 2);
  add(new THREE.BoxGeometry(1.0, .38, 1.5), red, 0, .55, .75);                       // body
  add(new THREE.BoxGeometry(.96, .3, .9), red, 0, .55, 1.55, -.45);                  // sloped hood
  add(new THREE.BoxGeometry(.8, .42, .06), new THREE.MeshStandardMaterial({ color: '#9fc6e8', transparent: true, opacity: .55, roughness: .1 }), 0, .95, 1.02, -.5);
  add(new THREE.BoxGeometry(.56, .18, 1.25), dark, 0, .82, -.15);                    // seat
  add(new THREE.CylinderGeometry(.025, .025, .9, 6), grey, 0, 1.02, .85, 0, 0, Math.PI / 2);   // bars
  for (const s of [-.42, .42]) { add(new THREE.BoxGeometry(.12, .04, 1.3), dark, s, .03, 1.4); add(new THREE.CylinderGeometry(.03, .03, .45, 6), grey, s, .26, 1.45); }
  const ct = crossTex(); for (const s of [-.505, .505]) { const p = add(new THREE.PlaneGeometry(.34, .34), new THREE.MeshBasicMaterial({ map: ct }), s, .55, .7, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2); p.castShadow = false; }
  // light bar
  const lb = new THREE.Group(); lb.position.set(0, 1.3, -.95); g.add(lb);
  add(new THREE.CylinderGeometry(.02, .02, .55, 6), grey, 0, 1.03, -.95);
  const blue = new THREE.Mesh(new THREE.BoxGeometry(.18, .1, .12), new THREE.MeshStandardMaterial({ color: '#2a5bff', emissive: '#2a5bff', emissiveIntensity: 0 })), red2 = new THREE.Mesh(new THREE.BoxGeometry(.18, .1, .12), new THREE.MeshStandardMaterial({ color: '#ff2a2a', emissive: '#ff2a2a', emissiveIntensity: 0 }));
  blue.position.x = -.11; red2.position.x = .11; lb.add(blue, red2);
  // driver
  const jacket = M('#e10600', .7), pants = M('#1a1a1a', .8);
  add(new THREE.CapsuleGeometry(.2, .35, 4, 10), jacket, 0, 1.33, -.05, -.25);
  add(new THREE.SphereGeometry(.15, 14, 10), M('#f4f4f4', .3), 0, 1.78, .02);
  add(new THREE.BoxGeometry(.22, .07, .04), M('#222', .2, .6), 0, 1.78, .16);
  for (const s of [-.17, .17]) { add(new THREE.CapsuleGeometry(.08, .45, 4, 8), pants, s, .98, .2, 1.3); add(new THREE.CapsuleGeometry(.065, .4, 4, 8), jacket, s * 1.6, 1.3, .38, 1.1); }
  // orange rescue sled (akja) on a tow bar
  const ak = new THREE.Group(); ak.position.set(0, 0, -2.9); g.add(ak);
  const tub = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 2.0, 12, 1, true, Math.PI / 2, Math.PI), M('#ff7a1a', .5)); tub.material.side = THREE.DoubleSide; tub.rotation.x = Math.PI / 2; tub.position.y = .42; tub.castShadow = true; ak.add(tub);
  add(new THREE.CylinderGeometry(.025, .025, 1.0, 6), grey, 0, .3, -1.6, Math.PI / 2);
  const patient = new THREE.Mesh(new THREE.CapsuleGeometry(.17, 1.0, 4, 8), M('#3447e8', .7)); patient.rotation.x = Math.PI / 2; patient.position.y = .38; patient.visible = false; ak.add(patient);
  g.userData = { blue, red: red2, patient };
  return g;
}
function fallenSkier() {
  const g = new THREE.Group(), suit = M('#3447e8', .7);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
  add(new THREE.CapsuleGeometry(.18, .5, 4, 10), suit, 0, .2, 0, Math.PI / 2 - .1);
  add(new THREE.SphereGeometry(.14, 12, 8), M('#f2f2f2', .3), 0, .22, .55);
  for (const s of [-.12, .12]) add(new THREE.CapsuleGeometry(.08, .55, 4, 8), M('#222', .8), s, .14, -.6, Math.PI / 2 + .15, 0, s);
  add(new THREE.BoxGeometry(.09, .03, 1.7), M('#E8C66A', .4), -.5, .03, -.4, 0, .5);
  // crossed skis planted uphill: the classic "skier down" signal
  const x = new THREE.Group(); x.position.set(0, 0, -4.2); g.add(x);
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
    const rid = T.sample(T.runId, S.pos.x, S.pos.z) - 1, r = runs[rid]; if (!r || r.link || r.w < 16) return false;
    const P = pathOf(r); let bi = 0, bd = 1e9; P.r.pts.forEach((p, i) => { const d = (p[0] - S.pos.x) ** 2 + (p[2] - S.pos.z) ** 2; if (d < bd) { bd = d; bi = i; } });
    const dMe = P.s[bi], dDown = dMe + 170; if (dDown > P.L - 120) return false;
    st.path = P; st.dTarget = dDown; st.side = r.w * .45 * (Math.random() < .5 ? -1 : 1); st.d = Math.min(P.L - 1, dDown + 260); st.phase = 'up'; st.t = 0;
    const h = at(P, dDown, v, st.side); down.position.copy(v); down.rotation.y = h + 2.2; down.visible = true; sm.visible = true; sm.userData.patient.visible = false;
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
    sm.position.copy(v); sm.position.y += .02 + (speed ? Math.abs(Math.sin(t * 9)) * .06 : 0);
    sm.rotation.set(0, Math.atan2(v2.x - v.x, v2.z - v.z), 0);
    if (st.phase === 'help') sm.rotation.y = h + Math.PI;
    const on = Math.sin(t * 14) > 0; ud.blue.material.emissiveIntensity = on ? 3 : 0; ud.red.material.emissiveIntensity = on ? 0 : 3;
    if (speed && Math.random() < .7) emit(sm.position.clone().add(new THREE.Vector3(Math.sin(sm.rotation.y), 0, Math.cos(sm.rotation.y)).multiplyScalar(-1.6)), new THREE.Vector3(0, 1.4, 0), 2, 1.6);
    return { pos: sm.position, phase: st.phase, dist: sm.position.distanceTo(S.pos), fresh: st.phase === 'up' && st.t < dt * 1.5 };
  }
  return { update, sm, down, st };
}
