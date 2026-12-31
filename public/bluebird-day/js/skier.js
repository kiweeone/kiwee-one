// Viktor: the second rider, on skis. Same physics as the snowboard, his own body, skis, poles and way of moving.
import * as THREE from 'three';
import { steps } from './dance.js';
import { fall } from './crash.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, Q, clamp, ss, wpos, ik2, rotW, setW, makeHands } from './rig.js';

const UP = new V3(0, 1, 0), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const LEN = 1.79 / 1.905, TOP = .008 * LEN + .03, STANCE = .115;      // ski length 1.79 m, boot sole height above the snow, half the distance between the skis

export function makeSkier({ viktor, skis, poles, ctx, S, D, spr, stride, dynamics, own = null, size = 1 }) {
  // V: x = his left, y = up, z = where he faces
  const V = new THREE.Group(), m = viktor.scene, B = {}; V.name = 'viktor';
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; o.material.envMapIntensity = .6; } if (o.isBone) B[o.name] = o; });
  m.scale.setScalar(size); V.add(m); V.updateMatrixWorld(true);
  const rest = Object.values(B).map(b => [b, b.quaternion.clone(), b.position.clone()]), ws = B.Hips.parent.getWorldScale(new V3()).x, hipY = B.Hips.position.y;
  const ankleH = wpos(B.LeftFoot).y, H = makeHands(B), footRel = {};
  for (const s of ['Left', 'Right']) { const a = wpos(B[s + 'Foot']), t = wpos(B[s + 'ToeBase']); footRel[s] = new Q().setFromAxisAngle(UP, -Math.atan2(t.x - a.x, t.z - a.z)).multiply(B[s + 'Foot'].getWorldQuaternion(new Q())); }   // boots straightened to point along the ski
  // closed fists round the grips
  const fist = {};
  for (const s of ['Left', 'Right']) { const a = H.ax[s], hq = B[s + 'Hand'].getWorldQuaternion(new Q()), S1 = new V3().crossVectors(a.f, a.n).applyQuaternion(hq).normalize(); fist[s] = [];
    for (const [k, w] of [['HandMiddle1', 1.2], ['HandMiddle2', 1.35], ['HandMiddle3', .8], ['HandThumb1', .35], ['HandThumb2', .5]]) { const b = B[s + k]; if (!b) continue; rotW(b, S1, w); fist[s].push([b, b.quaternion.clone()]); } }
  for (const [b, q0] of rest) b.quaternion.copy(q0);
  const grip = s => { for (const [b, q0] of fist[s]) b.quaternion.copy(q0); };

  // ---- skis: tips forward, graphic up, each with a toe and a heel binding ----
  const by = (scene, n) => { let r; scene.updateMatrixWorld(true); scene.traverse(o => { if (o.isMesh && (o.name === n || o.parent.name === n)) r = o; }); return r; };
  const artM = own && new THREE.MeshStandardMaterial({ map: own, roughness: .36, envMapIntensity: .7 });
  const lay = (src, cx) => { const g = src.geometry.clone().applyMatrix4(src.matrixWorld), P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i) - cx, y = P.getY(i), z = P.getZ(i); P.setXYZ(i, -x * .92, (z + .008) * LEN, y * LEN); if (N) { const a = N.getX(i), b = N.getY(i), c = N.getZ(i); N.setXYZ(i, -a, c, b); } }
    if (g.attributes.tangent) g.deleteAttribute('tangent'); if (own) { const U = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { U[i * 2] = P.getX(i) / .13 + .5; U[i * 2 + 1] = P.getZ(i) / 1.8 + .5; } g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); } g.computeBoundingSphere(); return new THREE.Mesh(g, artM || src.material); };
  const dark = new THREE.MeshStandardMaterial({ color: '#23262b', roughness: .5 }), lime = new THREE.MeshStandardMaterial({ color: own ? '#f4511e' : '#c8f169', roughness: .5 }), skin = new THREE.MeshStandardMaterial({ color: '#ff7a1a', roughness: .95 }), steel = new THREE.MeshStandardMaterial({ color: '#a9b0b8', roughness: .35, metalness: .6 });
  const box = (g, w, h, l, x, y, z, mt) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mt); o.position.set(x, y, z); g.add(o); return o; };
  const ski = {}, SK = {}, skins = {};
  for (const [s, n, cx, sx] of [['Right', 'L', .085, -1], ['Left', 'R', -.085, 1]]) { const g = new THREE.Group(), k = lay(by(skis.scene, n), cx); g.add(k);
    box(g, .075, .022, .09, 0, .022, .1, dark); box(g, .075, .022, .1, 0, .022, -.13, dark);                                            // base plates
    if (!own) { box(g, .07, .045, .05, 0, .052, .168, dark); box(g, .05, .012, .035, 0, .08, .168, lime); }                                          // toe piece
    box(g, .06, .085, .055, 0, .075, -.142, dark); box(g, .044, .02, .06, 0, .118, -.15, lime); box(g, .088, .008, .012, 0, .034, -.07, steel);   // heel piece and brake
    const sk = new THREE.Group(); box(sk, .094, .007, 1.3, 0, -.001, 0, skin); box(sk, .03, .02, .05, 0, .012, .86, skin); box(sk, .03, .02, .04, 0, .012, -.86, skin); sk.visible = false; g.add(sk); skins[s] = sk;   // climbing skins, on for the way up
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); V.add(g); ski[s] = g; SK[s] = sx; }

  // ---- a small touring backpack for the way up ----
  const bag = new THREE.Group(), cloth = new THREE.MeshStandardMaterial({ color: '#2f4a46', roughness: .85 }), rb = (w, h, d, r, x, y, z, mt) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), mt); o.position.set(x, y, z); o.castShadow = true; bag.add(o); return o; };
  rb(.27, .43, .15, .06, 0, 1.2, -.235, cloth); rb(.2, .2, .07, .03, 0, 1.12, -.325, dark); rb(.25, .09, .16, .04, 0, 1.4, -.23, dark); rb(.012, .3, .012, .004, -.07, 1.22, -.313, lime); rb(.012, .3, .012, .004, .07, 1.22, -.313, lime);
  for (const x of [-.115, .115]) { const c = new THREE.CatmullRomCurve3([[x, 1.36, -.17], [x * 1.05, 1.45, -.09], [x * 1.05, 1.44, .02], [x * 1.08, 1.33, .115], [x * 1.25, 1.18, .12], [x * 1.55, 1.06, .02], [x * 1.1, 1.03, -.17]].map(p => new V3(...p))), t = new THREE.Mesh(new THREE.TubeGeometry(c, 28, .014, 6), dark); t.castShadow = true; bag.add(t); }
  bag.visible = false; V.add(bag); V.updateMatrixWorld(true); B.Spine01.attach(bag);

  // ---- poles: 1.2 m, held in the fists ----
  const PL = 1.2, pole = {}, still = {};
  for (const [s, n, cx, sx] of [['Left', 'L', .1625, -1], ['Right', 'R', -.1625, 1]]) { const src = by(poles.scene, n), g = src.geometry.clone().applyMatrix4(src.matrixWorld), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const t = .9525 - P.getY(i), y = t < .36 ? t * .4 : .144 + (t - .36) * (PL - .144) / 1.545; P.setXYZ(i, (P.getX(i) - cx) * .42, .072 - y, P.getZ(i) * .42); }
    if (g.attributes.tangent) g.deleteAttribute('tangent'); g.computeVertexNormals(); g.computeBoundingSphere();
    const o = pole[s] = new THREE.Mesh(g, src.material), a = H.ax[s], f = a.f.clone().normalize(), nn = a.n.clone().addScaledVector(f, -a.n.dot(f)).normalize(), S1 = new V3().crossVectors(f, nn), y = S1.multiplyScalar(s === 'Right' ? 1 : -1), x = f.clone().multiplyScalar(sx), z = new V3().crossVectors(x, y);
    o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); o.position.copy(f).multiplyScalar(.082 / ws).addScaledVector(nn, .03 / ws); o.scale.setScalar(1 / ws); o.castShadow = true; o.frustumCulled = false; B[s + 'Hand'].add(o);
    const q = still[s] = new THREE.Mesh(g, src.material); q.castShadow = true; q.visible = false; V.add(q); }
  let gear = true;

  const axes = () => { const q = V.getWorldQuaternion(new Q()); return { q, X: new V3(1, 0, 0).applyQuaternion(q), Y: new V3(0, 1, 0).applyQuaternion(q), Z: new V3(0, 0, 1).applyQuaternion(q) }; };
  // hold a pole so that it points along d (from grip to tip), fingers roughly along f
  function hold(s, d, f) { const S1 = d.clone().normalize().multiplyScalar(s === 'Right' ? -1 : 1), F = f.clone().addScaledVector(S1, -f.dot(S1)).normalize(), N = new V3().crossVectors(S1, F); H.orient(s, F, N); }
  const tw = { v: 0 }; let st0 = 0, plant = 0, pSide = 1;

  function pose(dt, input) {
    for (const [b, q0, p0] of rest) { b.quaternion.copy(q0); b.position.copy(p0); }
    const K = S.mode === 'stand' && S.belt ? 'belt' : S.mode, ride = K === 'ride', side = K === 'ride' || K === 'drag' || K === 'belt' ? 0 : Math.PI / 2;
    bag.visible = K === 'walk'; V.rotation.y = side; m.position.set(0, 0, 0); if (S.mode === 'walk') ctx.root.updateMatrixWorld(true);
    S.waveT = (S.waveT || 0) + dt; if (ride) dynamics(dt, input);
    const wph = S.walkPh || 0, pf = ride ? D.foot : 0, P0 = stride(S.pu || 0), g = ride ? S.grab : 0, gt = S.grabType, ft = S.ftuck || 0, tk = ride ? S.tuck : 0, onSki = K !== 'walk' && !(K === 'stand') && K !== 'cocoa';
    const e = ride ? D.hp : 0, et = ride ? D.to : 0, br = ride ? S.brake : 0, f = ride ? D.f : 0, fl = ride ? D.fl : 0, wipe = ride && S.wipe > 0, F = wipe ? fall(S) : null, tuckA = ride ? D.sp || 0 : 0;
    // where he is going, seen from the skis: the chest keeps facing down the hill while the skis turn under it
    const sp = Math.hypot(S.vel.x, S.vel.z); let rel = ride && !S.air && sp > 1.5 && !S.rail ? wrap(Math.atan2(S.vel.x, S.vel.z) - S.h) : S.rail && S.rail.side && ride ? wrap(Math.atan2(S.vel.x, S.vel.z) - S.h) : 0; if (Math.abs(rel) > Math.PI * .6) rel = wrap(rel + Math.PI);
    tw.v = ride ? spr('skitw', clamp(rel, -1.25, 1.25) - (S.air ? 0 : D.st * .16), 10, .8, Math.min(.05, dt)) : 0; const T = tw.v;
    if (ride && !S.air && !pf && sp > 5) { const s1 = Math.abs(D.st) > .35 ? Math.sign(D.st) : 0; if (s1 && s1 !== st0) { st0 = s1; plant = 1; pSide = s1; } } plant = Math.max(0, plant - dt * 2.6); const pk = Math.sin(Math.PI * plant) * (1 - tk) * (S.air || g > .05 ? 0 : 1);   // a pole plant starts every turn

    const dn = K === 'stand' && S.dnc > 0 ? steps(S.dnc - 1) : null;   // dancing (dance.js)
    // hips
    let cr = K === 'walk' ? .07 + .02 * Math.abs(Math.cos(wph)) : K === 'sit' ? .45 : K === 'wave' || K === 'stand' || K === 'cocoa' ? .02 : K === 'drag' ? .07 : K === 'belt' ? .05
      : D.c * 1.05 + S.charge * .15 + (S.inPipe && !S.air ? (S.pl || 0) * .16 : 0) + tk * .17 + ft * .1 + br * .05 + g * .04 + Math.abs(S.bp || 0) * .06 + pf * (P0.on ? Math.sin(P0.k * Math.PI) * .09 : .02);
    if (wipe) cr = F.curl; if (dn) cr = .05 + (1 - dn.up) * .035 + dn.squat * (.36 + dn.up * -.05);
    B.Hips.position.y = hipY - cr / ws;
    B.Hips.position.z += (ride ? -.05 - D.c * .28 - tk * .14 - br * .06 - pf * (P0.on ? P0.k * .1 : 0) + D.la * -.04 + (S.bp || 0) * .13 : K === 'drag' ? -.03 : K === 'sit' ? 0 : 0) / ws;
    B.Hips.position.x += (e * .13 + (br > .05 ? S.edge * .16 * br : 0)) / ws; if (ride) B.Hips.position.y += D.ch / ws;
    // skis
    const lean = ride && !wipe ? clamp(-ctx.tilt.rotation.z, -.95, .95) : 0, lf = Math.max(ft * .22, g > .05 ? g * .2 : 0) + fl * .02; let skiTop = 0;
    for (const s of ['Left', 'Right']) { const k = ski[s], sx = SK[s]; k.visible = gear; k.rotation.set(0, 0, 0); skins[s].visible = K === 'walk';
      if (K === 'walk') {   // skinning: the skis never leave the snow, one glides ahead while he stands on the other
        const z = Math.sin(wph + (sx > 0 ? Math.PI : 0)) * .4 + .06, w = V.localToWorld(new V3(sx * .125, 0, z)), fw = new V3(0, 0, 1).transformDirection(V.matrixWorld), G = S.gnd || (() => ctx.root.position.y), h0 = G(w.x - fw.x * .7, w.z - fw.z * .7), h1 = G(w.x + fw.x * .7, w.z + fw.z * .7);
        k.position.set(sx * .125, (h0 + h1) / 2 - ctx.root.position.y + .012, z); k.rotation.x = -Math.atan2(h1 - h0, 1.4); continue; }
      if (K === 'sit') { k.position.set(sx * .13, 0, .47); k.rotation.x = -.05 + Math.sin(S.waveT * 1.3 + sx) * .025; continue; }
      const xx = sx * (STANCE + Math.abs(lean) * .02 + br * .02 + (S.rail && S.rail.side ? .1 : 0) + pf * .01), inside = sx * Math.sign(lean) > 0 ? 1 : 0;
      let y = -xx * Math.tan(-lean) * (S.air ? 0 : 1) + lf, z = (inside ? 1 : -1) * Math.min(.09, Math.abs(lean) * .12) - ft * .05; k.rotation.set(-fl * .1 * (1 - ft), 0, 0);   // both edges on the snow, the inside ski a little ahead
      if (S.air && ride) { k.rotation.y = sx * -.02; if (S.airT > .25) z += sx * .03 * Math.sin(S.airT * 3); }
      if (g > .05) { if (gt === 'nose') { k.rotation.x = -g * .5; y += g * .06; z += g * .12; } else if (gt === 'tail') { k.rotation.x = g * .42; y += g * .04; z -= g * .14; } else if (gt === 'method') { k.rotation.y = -sx * g * .3; k.rotation.x = -g * .1; y += sx > 0 ? g * .05 : 0; z += g * .05; } else { k.rotation.y = g * .22; k.rotation.z = g * .2; y += g * .02; } }
      if (wipe) { const w = 1 - Math.max(F.up, 0); k.rotation.set((sx > 0 ? .16 : -.12) * w * F.lie + Math.sin(F.t * 9 + sx) * .12 * F.roll, sx * .22 * w * (F.lie + F.roll * .6), 0); }
      k.position.set(xx, y, z); if (!wipe) skiTop = Math.max(skiTop, y); }
    if (ride) {   // crouch, landing, pump, grab and flip all add up: however hard they push, the hips stay a squat's height above the skis
      const low = .5 - .07 * Math.max(g, ft), h = hipY * ws - cr + D.ch - skiTop, w = .1, d = clamp((h - low) / w, -1, 1); B.Hips.position.y = (skiTop + (d >= 1 ? h : d <= -1 ? low : low + w * (d + 1) * (d + 1) / 4)) / ws; }
    if (ride) S.hipNow = B.Hips.position.y * ws;
    ctx.root.updateMatrixWorld(true); const { q, X, Y, Z } = axes();

    // spine: forward over the boots, tipped out of the turn, chest down the hill
    const bend = K === 'walk' ? (S.lean ?? .1) : K === 'sit' ? -.05 : K === 'drag' ? .1 : K === 'belt' ? .08 : !ride ? 0 : .3 + D.c * .9 + f * .06 + tk * .62 + D.la * .2 + S.charge * .22 + ft * .75 + g * (gt === 'tail' ? .15 : .55) + (F ? F.roll * .9 + F.rise * .5 + F.whip * .35 - .2 * F.lie : 0) + pf * (P0.on ? .1 + P0.k * .55 : .12) + br * .08 - (ride ? (S.bp || 0) * .12 : 0);
    const fold = bend > .9 ? .9 + .42 * (1 - Math.exp(-(bend - .9) / .42)) : bend;   // the back folds over the knees, never through them
    rotW(B.Hips, X, K === 'sit' ? -.32 : fold * .4); rotW(B.Spine02, X, K === 'sit' ? .16 : fold * .2); rotW(B.Spine01, X, K === 'sit' ? .1 : fold * .24); rotW(B.Spine, X, fold * .16);
    if (dn) { const w = dn.side * dn.up; rotW(B.Hips, Z, w * .09); rotW(B.Spine02, Z, w * -.1); rotW(B.Spine01, Z, w * -.12); rotW(B.Spine01, Y, w * .16); rotW(B.Spine01, X, dn.squat * .16); }
    if (K === 'walk') { rotW(B.Hips, Y, Math.sin(wph) * .12); rotW(B.Spine01, Y, -Math.sin(wph) * .18); }
    if (ride) { rotW(B.Hips, Y, T * .3); rotW(B.Spine02, Y, T * .2); rotW(B.Spine01, Y, T * .22); rotW(B.Spine, Y, T * .16);
      const out = et * .5 + S.edge * br * .3; rotW(B.Spine02, Z, out * .35); rotW(B.Spine01, Z, out * .4); rotW(B.Spine, Z, out * .25);
      if (g > .05 && (gt === 'indy' || gt === 'nose' || gt === 'tail')) { rotW(B.Spine01, Z, g * .25); rotW(B.Spine, Y, gt === 'tail' ? -g * .45 : g * .15); } else if (g > .05) rotW(B.Spine, Y, g * .35);
      if (S.air && g < .05) rotW(B.Spine01, Y, clamp((input && input.steer) || 0) * .35); }

    // legs
    for (const s of ['Left', 'Right']) { const sx = SK[s], k = ski[s], hip = wpos(B[s + 'UpLeg']); let tgt, want;
      if (K === 'walk') { const a = Math.max(0, -Math.sin(wph + (sx > 0 ? Math.PI : 0))) * .62;      // free heel: the boot turns on its toe as the leg goes back
        tgt = k.localToWorld(new V3(0, ankleH, -.2).applyAxisAngle(new V3(1, 0, 0), a).add(new V3(0, TOP, .145))); want = k.getWorldQuaternion(new Q()).multiply(new Q().setFromAxisAngle(new V3(1, 0, 0), a)).multiply(footRel[s]); }
      else if (K === 'stand' || K === 'cocoa') { const ph = wph + (sx > 0 ? Math.PI : 0), w = K === 'walk'; tgt = ctx.root.position.clone().addScaledVector(X, sx * .12).addScaledVector(Z, w ? Math.sin(ph) * .32 : sx * .03 - .03); tgt.y = (w && S.gnd ? S.gnd(tgt.x, tgt.z) : ctx.root.position.y) + ankleH + (w ? Math.max(0, Math.cos(ph)) * .14 : 0);
        const fr = dn && (sx > 0 ? 1 : -1) !== dn.side ? dn.up : 0; if (dn) tgt.addScaledVector(Z, fr * (.1 + dn.squat * .62)).addScaledVector(X, sx * (.03 + dn.squat * .05)).addScaledVector(Y, fr * (.17 + dn.squat * .06));
        want = q.clone().multiply(new Q().setFromAxisAngle(UP, w ? 0 : sx * .22)).multiply(footRel[s]); if (fr) want.premultiply(new Q().setFromAxisAngle(X, fr * (.35 - dn.squat * 1.05))); if (w) want.premultiply(new Q().setFromAxisAngle(X, Math.max(0, -Math.sin(ph)) * .45)); }
      else { tgt = k.localToWorld(new V3(0, TOP + ankleH, -.055)); want = k.getWorldQuaternion(new Q()).multiply(footRel[s]); }
      ik2(B[s + 'UpLeg'], B[s + 'Leg'], B[s + 'Foot'], tgt, hip.clone().addScaledVector(Z, 1).addScaledVector(X, sx * .1 + (ride ? e * .25 : 0)).addScaledVector(Y, K === 'sit' ? .5 : -.1 + 1.1 * Math.max(g, ft))); setW(B[s + 'Foot'], want); }

    // arms and poles
    const arm = (s, t, p) => ik2(B[s + 'Arm'], B[s + 'ForeArm'], B[s + 'Hand'], t, p), sh = { Left: wpos(B.LeftArm), Right: wpos(B.RightArm) }, tq = new Q().setFromAxisAngle(Y, ride ? T * .85 : 0), Xa = X.clone().applyQuaternion(tq), Za = Z.clone().applyQuaternion(tq), off = (o, x, y, z) => o.clone().addScaledVector(Xa, x).addScaledVector(Y, y).addScaledVector(Za, z);   // the arms belong to the chest, not to the skis
    const show = { Left: gear, Right: gear }; for (const s in still) still[s].visible = false;
    const stick = (s, x, z, rx = 0, rz = 0) => { const p = still[s]; p.visible = true; show[s] = false; p.position.set(x, PL - .15, z); p.rotation.set(rx, s === 'Left' ? 0 : 0, rz); };
    if (K === 'cocoa') { show.Left = show.Right = false; pole.Left.visible = pole.Right.visible = false; return; }
    const wT = Math.sin(S.waveT * 5.5);
    if (K === 'wave' && !S.still) {      // one pole stuck in the snow, the free hand says hello
      const o = sh.Right, l1 = o.distanceTo(wpos(B.RightForeArm)), l2 = wpos(B.RightForeArm).distanceTo(wpos(B.RightHand)), dE = off(new V3(), -.78, -.42, .22).normalize(), a = .12 + wT * .38, dF = off(new V3(), -Math.sin(a), Math.cos(a), .12).normalize();
      arm('Right', o.clone().addScaledVector(dE, l1).addScaledVector(dF, l2 * .995), o.clone().addScaledVector(dE, l1 * 2.2)); H.orient('Right', dF, Z); if (gear) stick('Right', -.5, .22, .04, .05);
      grip('Left'); arm('Left', off(sh.Left, .2, -.4, .24), off(sh.Left, .5, -.6, -.4)); hold('Left', off(new V3(), .1, -1, .05), Z);
    } else if (K === 'wave' || K === 'belt') {   // both hands on the poles, tips in the snow
      const b = Math.sin(S.waveT * 1.3) * .008; for (const s of ['Left', 'Right']) { const sx = SK[s]; grip(s); arm(s, off(sh[s], sx * .19, -.4 + b, .25), off(sh[s], sx * .5, -.6, -.4)); hold(s, off(new V3(), sx * .1, -1, .06), Z); }
    } else if (dn) {   // hands on the hips, then up in the air, snapping the fingers
      const hp = wpos(B.Hips); for (const s of ['Left', 'Right']) { const sx = SK[s], w = dn.arms, sn = Math.sin(S.dnc * 18.85 + (sx > 0 ? 0 : 1.2)) * .05; show[s] = false; const lo = off(hp, sx * .215, .1, .03), hi = off(sh[s], sx * (.34 + sn), .4 + dn.up * .05, .1), e0 = off(sh[s], sx * .75, -.32, -.22), e1 = off(sh[s], sx * .75, .02, -.05); arm(s, lo.lerp(hi, w).addScaledVector(Xa, sx * .16 * Math.sin(Math.PI * w)), e0.lerp(e1, w)); if (w > .5) H.orient(s, off(new V3(), sx * .1, 1, .1).normalize(), Z.clone().multiplyScalar(1)); }
    } else if (K === 'stand') {
      const b = Math.sin(S.waveT * 1.1) * .02; for (const s of ['Left', 'Right']) { const sx = SK[s]; show[s] = false; arm(s, off(sh[s], sx * .13, -.55, .07 + b * sx), off(sh[s], sx * .2, -.6, -.5)); }
    } else if (K === 'walk') {           // hiking with the poles: opposite arm and leg
      for (const s of ['Left', 'Right']) { const sx = SK[s], sw = Math.sin(wph + (sx > 0 ? 0 : Math.PI)); grip(s); arm(s, off(sh[s], sx * .16, -.36 + Math.max(0, sw) * .1, .2 + sw * .24), off(sh[s], sx * .4, -.6, -.5)); hold(s, off(new V3(), sx * .05, -1, -.3 - sw * .18), Z); }
    } else if (K === 'sit') {            // hands on the thighs or on the safety bar, poles hanging down between the skis
      const rw = S.railC ? S.railW || 0 : 0; for (const s of ['Left', 'Right']) { const sx = SK[s], t = wpos(B[s + 'UpLeg']).lerp(wpos(B[s + 'Leg']), .75).addScaledVector(Y, .13); if (rw > 0) t.lerp(S.railC.clone().addScaledVector(X, sx * .27).addScaledVector(Y, .05), rw); grip(s); arm(s, t, off(sh[s], sx * .35, -.5, -.4)); hold(s, off(new V3(), sx * -.05, -.8, .6), off(new V3(), 0, -.5, .8)); }
    } else if (K === 'drag' && S.barP) { // left hand on the J-bar, right one with the pole
      grip('Left'); arm('Left', S.barP.clone(), off(sh.Left, .3, -.5, -.4)); show.Left = false; grip('Right'); arm('Right', off(sh.Right, -.12, -.38, .3), off(sh.Right, -.4, -.6, -.4)); hold('Right', off(new V3(), -.1, -.9, -.35), Z);
    } else {
      const sway = ride ? D.sw * .02 : 0, ar = ride ? D.ar : 0, la = ride ? D.la : 0;
      for (const s of ['Left', 'Right']) { const sx = SK[s]; grip(s);
        // ready position: hands in front and apart, where he can see them
        let t = off(sh[s], sx * (.2 + fl * .2 + la * .1 + Math.abs(ar) * .05), -.32 + fl * .16 + la * .1 + sway * sx + ar * sx * -.1, .33 - fl * .05), el = off(sh[s], sx * .55, -.5, -.35), d = off(new V3(), sx * (.2 + fl * .25), -.62, -.72 - f * .15);
        if (tk > .01) { t.lerp(off(sh[s], sx * -.05, -.2, .42), tk); el.lerp(off(sh[s], sx * .3, -.6, .1), tk); d.lerp(off(new V3(), sx * .06, .02, -1), tk); }
        if (pk > .01 && sx === pSide) { t.lerp(off(sh[s], sx * .24, -.24, .5), pk); d.lerp(off(new V3(), sx * .12, -1, .28), pk); }      // reach and touch the snow
        if (br > .05 && !S.air) t.addScaledVector(Y, br * .1).addScaledVector(X, sx * br * .08);
        if (pf > .01) { const u = P0.on ? P0.k : S.pu < .3 ? 0 : P0.k, k = P0.on ? P0.k : S.pu < .22 ? 0 : 1 - ss(.62, 1, S.pu || 0), h = off(sh[s], sx * .16, -.16 - k * .4, .46 - k * .72); t.lerp(h, pf); el.lerp(off(sh[s], sx * .5, -.3, -.6), pf);   // double poling: plant, drive back, swing round again
          const tip = V.localToWorld(new V3(sx * .34, P0.on ? 0 : .12 + .25 * Math.sin(Math.PI * k), .28 - k * 1.25)).sub(t).normalize(); d.normalize().lerp(tip, pf); }
        if (ft > .05) { t.lerp(off(wpos(B[s + 'Leg']), sx * .1, .05, .06), ft * .8); d.lerp(off(new V3(), sx * .5, -.2, -.8), ft); }
        if (g > .05) { const sR = ski.Right, L = ski.Left;
          if (s === 'Right') { const to = gt === 'nose' ? sR.localToWorld(new V3(-.05, .07, .52)) : gt === 'tail' ? sR.localToWorld(new V3(-.05, .07, -.5)) : gt === 'method' ? L.localToWorld(new V3(.04, .07, .3)) : sR.localToWorld(new V3(-.1, .06, -.02)); t.lerp(to, g); el.lerp(off(sh[s], sx * .7, -.2, gt === 'tail' ? -.4 : .2), g); d.lerp(off(new V3(), gt === 'method' ? .7 : -.75, .1, -.6), g); }
          else { t.lerp(off(sh[s], .5, .22, gt === 'tail' ? .3 : -.1), g); d.lerp(off(new V3(), .6, -.25, -.75), g); } }
        if (tuckA > .01) { t.lerp(off(sh[s], sx * -.03, -.3, .24), tuckA * (1 - g * (s === 'Right' ? 1 : .4))); el.lerp(off(sh[s], sx * .22, -.6, -.1), tuckA); d.lerp(off(new V3(), sx * .1, -.12, -1), tuckA); }   // spinning: poles under the arms, hands in
        if (wipe) { const w = [F.tip, F.roll, F.lie, Math.max(F.up, F.rise)], W = w[0] + w[1] + w[2] + w[3] || 1, q = [0, 0, 0]; [[.34, .02, .3], [-.02, -.12, .24], [.42, .2, .14], [.16, -.4, .26]].forEach((p, i) => p.forEach((v, j) => q[j] += v * w[i] / W)); t = off(sh[s], sx * q[0] + F.side * .06, q[1] + Math.sin(F.t * 11 + sx) * .05 * (F.tip + F.roll), q[2]); el = off(sh[s], sx * .55, -.35, -.3); d = off(new V3(), sx * .7, -.15, -.6 + F.up * .2); }
        arm(s, t, el); hold(s, d, off(new V3(), sx * -.12, -.12, 1)); }
    }
    pole.Left.visible = show.Left; pole.Right.visible = show.Right;
    // head: level, eyes where he is going
    const want = K === 'walk' ? clamp(S.lookAt || 0, -.5, .5) : K === 'stand' ? clamp(S.lookAt || 0, -.55, .55) : !ride ? .12 * Math.sin(S.waveT * .6) : S.switch ? 1.1 * (S.edge >= 0 ? 1 : -1) : clamp((rel - T * .88) + D.st * .3, -1, 1);
    S.look2 = (S.look2 || 0) + (want - (S.look2 || 0)) * Math.min(1, dt * 6); if (K === 'stand' || K === 'walk') { rotW(B.Spine01, Y, S.look2 * .25); }
    rotW(B.neck, Y, S.look2 * .45); rotW(B.Head, Y, S.look2 * .5); if (ride) { rotW(B.neck, X, -fold * .32); rotW(B.Head, X, -fold * .34 + ft * .4); rotW(B.Head, Z, -et * .12 - lean * -.25); } else if (K === 'walk') rotW(B.Head, X, -fold * .6);
  }
  // the skis and poles stuck in the snow beside him while he looks around
  function planted() { const g = new THREE.Group(); for (const s of ['Left', 'Right']) { skins[s].visible = false; const k = ski[s].clone(true); k.visible = true; k.position.set(SK[s] * .09, .72, 0); k.rotation.set(-Math.PI / 2 + .1, 0, 0); k.rotateZ(Math.PI); k.rotateY(SK[s] * -.04); g.add(k); const p = still[s].clone(); p.visible = true; p.position.set(SK[s] * .3, PL - .2, .05); p.rotation.set(.04, 0, SK[s] * -.06); g.add(p); } return g; }
  return { group: V, model: m, bones: B, hands: H, pose, planted, skis: ski, setGear: v => { gear = v; for (const s in ski) ski[s].visible = v; }, get gear() { return gear; } };
}
