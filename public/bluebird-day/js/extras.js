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
  s.position.set(pk.x, (pk.ele - world.Y0) * world.WS + 6, pk.z); scene.add(s);
  return { s, update(t) { s.position.y = (pk.ele - world.Y0) * world.WS + 6 + Math.sin(t * 2) * 3; } };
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
    const on = Math.sin(t * 14) > 0; ud.blue.material.emissiveIntensity = on ? 1.8 : .1; ud.red.material.emissiveIntensity = on ? .1 : 1.8;
    if (speed && Math.random() < .7) emit(sm.position.clone().add(new THREE.Vector3(Math.sin(sm.rotation.y), 0, Math.cos(sm.rotation.y)).multiplyScalar(-1.6)), new THREE.Vector3(0, 1.4, 0), 2, 1.6);
    return { pos: sm.position, phase: st.phase, dist: sm.position.distanceTo(S.pos), fresh: st.phase === 'up' && st.t < dt * 1.5 };
  }
  return { update, sm, down, st };
}
