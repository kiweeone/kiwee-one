import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { V3, Q, clamp, ss, wpos, ik2, rotW, setW, makeHands } from './rig.js';
import { makeSkier } from './skier.js';
import { RIDERS } from './riders.js';
import { makeSwallowtail, skiArt } from './gear.js';
import { FALL, hits, fall, lay } from './crash.js';
import { butter, leave, inAir, touch, stop as stopButter } from './butter.js';

export async function makeRider(base, scene, { solo = false, small = false, first = solo ? ['maya'] : ['maya', 'viktor'] } = {}) {
  const loader = new GLTFLoader();
  const files = {}, file = n => files[n] || (files[n] = loader.loadAsync(base + `models/${n}${small ? '_m' : ''}.glb`).catch(e => { delete files[n]; throw e; })), need = w => Promise.all([w, ...(RIDERS[w].skis ? ['skis', 'poles'] : ['board'])].map(file));
  await Promise.all(first.map(need));   // the other riders are fetched when somebody picks them
  // root: x = toe side, y = up, z = nose / travel
  const root0 = new THREE.Group(), root2 = new THREE.Group(); let root = root0; scene.add(root0, root2); root2.visible = false;   // root2: the rider you didn't pick, on the title screen
  const tilt0 = new THREE.Group(), tilt2 = new THREE.Group(); let tilt = tilt0; root0.add(tilt0); root2.add(tilt2);           // edge roll + crouch-free stuff
  const BS = .76, deckTop = (.146 - .125) * BS + .01;
  const ANG = { front: 0, rear: 0 };
  // the Meshy board comes as deck + two Step On bindings (kept whole: no cutting, no ghost base plates).
  // Bindings sit at ±.415 (63 cm stance); bend the board lengthwise so they land at ±.33 (50 cm) while the tips stay put.
  const BIND = .33, warp = x => { const a = Math.abs(x), d = a <= .19 ? .085 * a / .19 : a <= .67 ? .085 : a <= .85 ? .085 * (1 - (a - .67) / .18) : 0; return x - Math.sign(x) * d; };
  // one snowboarder: a body on a board. The pose code below works on whichever one is in use.
  function makeBoarder(maya, board, { size = 1, own = null, lift = 0 } = {}) {
  const MG = new THREE.Group(), b = new THREE.Group(); b.scale.setScalar(BS); b.rotation.y = Math.PI / 2; b.position.y = .146 * BS; MG.add(b);
  const black = own && new THREE.MeshStandardMaterial({ color: '#1a1b1f', roughness: .62 }); if (own) b.add(own);
  board.scene.traverse(o => { if (!o.isMesh || own && o.name === 'deck') return; const g = o.geometry.clone(), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setX(i, warp(P.getX(i))); g.computeBoundingSphere(); if (own && g.index) { const I = g.index.array, k = []; for (let i = 0; i < I.length; i += 3) if (Math.max(P.getY(I[i]), P.getY(I[i + 1]), P.getY(I[i + 2])) > -.116 && Math.abs(P.getX(I[i])) < .56) k.push(I[i], I[i + 1], I[i + 2]); g.setIndex(k); }   /* scraps of the other board's deck stay off this one */ if (own) black.normalMap = o.material.normalMap; b.add(new THREE.Mesh(g, black || o.material)); });
  const binds = {};
  // model +x end becomes the tail after the +90° turn; foot anchors at the binding centres
  for (const [k, x] of [['rear', BIND], ['front', -BIND]]) { const piv = new THREE.Group(); piv.position.set(x, 0, 0); b.add(piv); binds[k] = piv; }
  b.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const m = maya.scene, B = {};
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; if (o.material) { o.material.envMapIntensity = .6; if (lift) o.material.color.setScalar(lift); } } if (o.isBone) B[o.name] = o; });
  m.rotation.y = Math.PI / 2; m.position.y = deckTop; m.scale.setScalar(size); MG.add(m);
  MG.updateMatrixWorld(true);
  const rest = Object.values(B).map(bn => [bn, bn.quaternion.clone(), bn.position.clone()]);
  const mq0 = m.getWorldQuaternion(new Q()).invert();
  const footRel = { Left: mq0.clone().multiply(B.LeftFoot.getWorldQuaternion(new Q())), Right: mq0.clone().multiply(B.RightFoot.getWorldQuaternion(new Q())) };
  const ankleH = wpos(B.LeftFoot).y - deckTop;
  const hipY = B.Hips.position.y, hipH = wpos(B.Hips).y, cm = 1 / B.Hips.parent.getWorldScale(new V3()).x;
  const handsM = makeHands(B), curl = {}; for (const s of ['Left', 'Right']) curl[s] = [['HandMiddle1', 1], ['HandMiddle2', 1.15], ['HandMiddle3', .8], ['HandThumb1', .3], ['HandThumb2', .5]].filter(([k]) => B[s + k]).map(([k, w]) => [B[s + k], w]);   // only bodies with finger bones can close their hands
  return { MG, b, binds, m, B, rest, footRel, ankleH, hipY, hipH, cm, handsM, curl, size };
  }
  let MG, b, binds, m, B, rest, footRel, ankleH, hipY, hipH, cm, handsM, curl, size; const use = x => ({ MG, b, binds, m, B, rest, footRel, ankleH, hipY, hipH, cm, handsM, curl, size } = x);
  const close = (s, a) => { if (!curl[s].length) return; const x = handsM.ax[s], ax = new V3().crossVectors(x.f, x.n).applyQuaternion(B[s + 'Hand'].getWorldQuaternion(new Q())).normalize(); for (const [bn, w] of curl[s]) rotW(bn, ax, a * w); };
  const bindPos = k => binds[k].localToWorld(new V3(0, -.096, -.01));
  // the drink at the finish: cocoa by default; beer, tea, grog or a hip flask of whiskey from the menu
  const mug = new THREE.Group(), drinks = {};
  const Mt = (c, r = .45, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o }), add = (g, geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };
  { const g = drinks.cocoa = new THREE.Group(), red = Mt('#c8352b');
    add(g, new THREE.CylinderGeometry(.045, .04, .1, 18), red); add(g, new THREE.CylinderGeometry(.041, .041, .005, 18), Mt('#5a3221', .3), 0, .046);
    const cr = add(g, new THREE.SphereGeometry(.03, 12, 8), Mt('#fbf5ea', .8), 0, .05); cr.scale.y = .5;
    const h = add(g, new THREE.TorusGeometry(.025, .007, 8, 14, Math.PI), red, .045); h.rotation.z = -Math.PI / 2; }
  { const g = drinks.beer = new THREE.Group(), glass = Mt('#f6f2e4', .05, { transparent: true, opacity: .2, depthWrite: false });          // tall pint glass, amber beer, foam head
    add(g, new THREE.CylinderGeometry(.046, .036, .17, 20, 1, true), glass, 0, .03); add(g, new THREE.CylinderGeometry(.043, .035, .13, 20), Mt('#c97f0a', .12), 0, .01);
    const f = add(g, new THREE.CylinderGeometry(.045, .044, .03, 20), Mt('#fffaf0', .9), 0, .09); add(g, new THREE.SphereGeometry(.044, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), Mt('#fffaf0', .9), 0, .104).scale.y = .35; }
  { const g = drinks.tea = new THREE.Group(), w = Mt('#f7f7f4', .3);                                                    // white cup, tea, a tag on a string
    add(g, new THREE.CylinderGeometry(.047, .034, .075, 20), w, 0, -.01); add(g, new THREE.CylinderGeometry(.044, .044, .004, 20), Mt('#8a4a12', .2), 0, .024);
    const h = add(g, new THREE.TorusGeometry(.022, .006, 8, 14, Math.PI), w, .046, -.01); h.rotation.z = -Math.PI / 2;
    add(g, new THREE.CylinderGeometry(.0012, .0012, .07, 4), Mt('#eeeeee'), -.04, .0, .0).rotation.z = .25; add(g, new THREE.BoxGeometry(.02, .025, .003), Mt('#f2c200', .6), -.05, -.035, 0); }
  { const g = drinks.grog = new THREE.Group(), glass = Mt('#ffffff', .05, { transparent: true, opacity: .18, depthWrite: false });          // glass mug of hot grog with an orange slice and cinnamon
    add(g, new THREE.CylinderGeometry(.044, .04, .11, 20, 1, true), glass); add(g, new THREE.CylinderGeometry(.041, .038, .09, 20), Mt('#7a1e0c', .12), 0, -.008);
    const h = add(g, new THREE.TorusGeometry(.027, .006, 8, 14, Math.PI), glass, .044); h.rotation.z = -Math.PI / 2;
    const o = add(g, new THREE.CylinderGeometry(.02, .02, .006, 16), Mt('#f39a1e', .5), -.03, .055, 0); o.rotation.x = Math.PI / 2;
    add(g, new THREE.CylinderGeometry(.004, .004, .09, 6), Mt('#7a3d1a', .8), .012, .06, .01).rotation.z = .35; }
  { const g = drinks.flask = new THREE.Group(), steel = Mt('#c3c8cd', .2, { metalness: .9 });                            // hip flask of whiskey
    const b = add(g, new THREE.CylinderGeometry(.04, .04, .1, 24), steel); b.scale.z = .35;
    add(g, new THREE.CylinderGeometry(.012, .012, .02, 12), steel, 0, .06); add(g, new THREE.CylinderGeometry(.014, .014, .012, 12), Mt('#2a2a2a', .4), 0, .074);
    const l = add(g, new THREE.BoxGeometry(.045, .03, .002), Mt('#6b3e1a', .7), 0, 0, .0145); }
  for (const k in drinks) { drinks[k].visible = k === 'cocoa'; mug.add(drinks[k]); }
  mug.userData.set = k => { for (const d in drinks) drinks[d].visible = d === k; };
  mug.scale.setScalar(1.35); mug.visible = false; mug.userData.changes = true; scene.add(mug);   // changes: its parts are switched on and off, so they must not be melted together

  const pack = new THREE.Mesh(new THREE.BoxGeometry(.17, .46, .3), new THREE.MeshStandardMaterial({ color: '#b8332a', roughness: .7 })); pack.position.set(-.21, 1.08, 0); pack.visible = false; pack.castShadow = true; tilt0.add(pack);
  const S = { grabType: 'indy', flip: 0, flipDir: 0, boost: 0, pos: new V3(), vel: new V3(), h: 0, edge: 0, crouch: 0, air: false, airT: 0, look: 0, charge: 0, wipe: 0, spin: 0, brake: 0, tuck: 0, grab: 0, grabT: 0, spinAcc: 0, switch: false, grounded: true, onPiste: true, mode: 'ride', sip: 0 };
  const up = new V3(0, 1, 0);

  // Body dynamics. Every part is a damped spring following the one below it: board, then hips, torso, arms. Weight drops into the
  // turn, comes up between turns, soaks up dips and landings. Nothing snaps from one pose to the next.
  const D = {}; let vy0 = 0, air0 = false, inp0 = 0;
  const spr = (k, tgt, w, z, dt) => { const s = D[k] || (D[k] = [tgt, 0]); const n = Math.max(1, Math.ceil(dt / .01)), h = dt / n; for (let i = 0; i < n; i++) { s[1] += (w * w * (tgt - s[0]) - 2 * z * w * s[1]) * h; s[0] += s[1] * h; } return s[0]; };
  const PUSHM = { start: 4.4, top: 5.3, kick: 4.6, stop: 5, /* m/s: 18 km/h, about as fast as you can kick along on one foot */ un: .62, go: .86, in: .58 }, PUSHV = { stop: 7.3, /* 25 km/h and a bit: he poles whenever he is slower than that */ start: 6.95, top: 7.3, kick: 6.2, un: .05, go: 1.02, in: .05 }; let PUSH = PUSHM;
  function dynamics(dt, input) {
    dt = Math.min(.05, Math.max(1e-4, dt)); const sp = Math.hypot(S.vel.x, S.vel.z), fast = ss(3, 24, sp), st = S.wipe > 0 ? 0 : clamp((input && input.steer) || 0) * (S.switch ? -1 : 1);
    D.st = spr('steer', st, 9, .8, dt); D.hp = spr('hip', S.edge, 13, .72, dt); D.to = spr('torso', S.edge, 8, .58, dt); D.ar = spr('arms', S.edge, 5.6, .45, dt);
    const ay = clamp((S.vel.y - vy0) / dt / 9.81, -1.2, 2.2); D.g = spr('gload', S.air ? 0 : ay, 16, 1, dt);
    if (air0 && !S.air) { const s = D.cmp || (D.cmp = [0, 0]); s[1] += clamp(-vy0 * .42, .6, 4.6); D.ld = [clamp(-vy0 / 9, .2, 1), 0]; }   // landing: the knees and arms take it
    if (!air0 && S.air) { const s = D.cmp || (D.cmp = [0, 0]); s[1] -= 1.3; }                                                                    // take-off: stand up into it
    vy0 = S.vel.y; air0 = S.air;
    const rate = Math.min(1, Math.abs(D.hip[1]) * .42), un = rate * (1 - ss(.12, .5, Math.abs(S.edge)));                                          // coming up between two turns
    const t0 = S.air ? .08 + .19 * ss(.12, .42, S.airT) : .125 + fast * .05 + ss(.1, .8, Math.abs(D.hp)) * (S.skis ? .1 : D.hp > 0 ? .045 : .13) - un * .1 + clamp(D.g, -.6, 1.2) * .06;
    D.c = clamp(spr('cmp', t0, 12, .5, dt), -.02, .38); D.fl = spr('float', S.air ? 1 : 0, 9, .55, dt); D.la = spr('ld', 0, 6, .6, dt);
    D.t = (D.t || 0) + dt; D.ch = S.air ? 0 : fast * (Math.sin(D.t * 31) * .5 + Math.sin(D.t * 47.3) * .5) * (S.onPiste ? .004 : .009); D.sw = Math.sin(D.t * 2.3) * .6 + Math.sin(D.t * 3.7 + 1) * .4; D.f = fast;
    { const w = D.h0 === undefined ? 0 : Math.abs(Math.atan2(Math.sin(S.h - D.h0), Math.cos(S.h - D.h0))) / dt; D.h0 = S.h; D.sp = clamp(spr('spinT', S.air && S.wipe <= 0 ? ss(1.8, 5, w) * ss(.22, .42, S.airT) : 0, S.air ? 11 : 16, .85, dt), 0, 1); }   // turning in the air: arms come in to the body, and open again to stop the spin
    D.foot = spr('footfree', S.pm === 'go' || (S.pm === 'un' && S.pt > PUSH.un * .6) || (S.pm === 'in' && S.pt < PUSH.in * .3) ? 1 : 0, 13, .85, dt);
    D.reach = spr('rch', !S.skis && (S.pm === 'un' && S.pt < PUSH.un * .62) || !S.skis && (S.pm === 'in' && S.pt > PUSH.in * .22 && S.pt < PUSH.in * .85) ? 1 : 0, 13, .85, dt);
  }
  // the pushing foot, as on a skateboard: swing forward, plant beside the front foot, sweep back, lift and come round again
  function stride(u) { const T1 = .22, T2 = .62; let z, y; if (u < T1) { const k = ss(0, T1, u); z = -.12 + .3 * k; y = .1 * (1 - k * k); } else if (u < T2) { const k = (u - T1) / (T2 - T1); z = .18 - .74 * k; y = 0; } else { const k = ss(T2, 1, u); z = -.56 + .44 * k; y = Math.sin((u - T2) / (1 - T2) * Math.PI) * .17 + .1 * k; } return { z, y, on: u >= T1 && u < T2, k: u < T1 ? 0 : u < T2 ? (u - T1) / (T2 - T1) : 1 - ss(T2, 1, u) }; }

  function pose(dt, input) { const g = team[who]; if (g.pose) { pack.visible = false; g.pose(dt, input); if (S.mode === 'cocoa') poseCocoa(g.model, g.bones, g.hands.orient); return; } use(g); poseMaya(dt, input); }
  function poseMaya(dt, input) {
    for (const [bn, q0, p0] of rest) { bn.quaternion.copy(q0); bn.position.copy(p0); }
    const K = S.mode;
    if (K === 'walk') { b.rotation.set(0, 0, Math.PI / 2); b.position.set(-.37, 1.02, 0); pack.visible = true; }   // hiking: board strapped to the backpack, bindings out
    else { b.rotation.set(0, Math.PI / 2, 0); b.position.set(K === 'sit' ? .43 : 0, .146 * BS, 0); pack.visible = false; }
    if (K === 'cocoa') { poseCocoa(m, B, handsM.orient); return; }
    S.waveT = (S.waveT || 0) + dt; const ride = K === 'ride'; if (ride) dynamics(dt, input);
    const F = ride && S.wipe > 0 ? fall(S) : null, pf = ride ? D.foot : 0, pr = ride ? D.reach : 0, pd = S.pk ? -1 : 1, P0 = stride(S.pu || 0);
    // crouch: lower hips (armature units are cm)
    const wph = S.walkPh || 0;
    const cr = F ? F.curl : K === 'walk' ? .035 + .018 * Math.abs(Math.cos(wph)) : K === 'sit' ? .44 : K === 'wave' ? .03 : K === 'stand' ? .015 : ride ? D.c + S.charge * .13 + (S.inPipe && !S.air ? (S.pl || 0) * .16 : 0) + S.tuck * .12 + Math.abs(S.bp || 0) * .07 + S.grab * .14 + (S.ftuck || 0) * .22 + pr * .3 + pf * (.05 + (P0.on ? Math.sin(P0.k * Math.PI) * .07 : 0)) : .045 + S.crouch * .07 + Math.abs(S.edge) * .055;
    const hh = hipH - cr, hd = clamp((hh - .34) / .1);   // however many crouches add up, the hips stay above the board
    B.Hips.position.y = hipY - (ride ? hipH - (hd >= 1 ? hh : hd <= -1 ? .34 : .34 + .1 * (hd + 1) * (hd + 1) / 4) : cr) * cm;
    if (ride) S.hipNow = hd >= 1 ? hh : hd <= -1 ? .34 : .34 + .1 * (hd + 1) * (hd + 1) / 4;
    if (!ride) B.Hips.position.x += S.edge * .06 * cm;
    root.updateMatrixWorld(true);
    const q = root.getWorldQuaternion(new Q()), tq = tilt.getWorldQuaternion(new Q());
    const X = new V3(1, 0, 0).applyQuaternion(tq), Z = new V3(0, 0, 1).applyQuaternion(tq), Y = new V3(0, 1, 0).applyQuaternion(tq);
    if (ride) {   // hips drop inside the turn and drive forward out of it; over the front foot while pushing
      const hv = X.clone().multiplyScalar(D.hp * (D.hp > 0 ? .1 : .15) - D.la * .05 - pr * .1).addScaledVector(Z, pd * (pf * .2 - pr * .12) + (S.switch ? -1 : 1) * (Math.abs(D.to) * .05 - S.brake * .04) + (S.bp || 0) * .17).addScaledVector(Y, D.ch), hq = B.Hips.parent.getWorldQuaternion(new Q()).invert(), hs = B.Hips.parent.getWorldScale(new V3()).x;
      B.Hips.position.addScaledVector(hv.applyQuaternion(hq), 1 / hs); root.updateMatrixWorld(true); }
    // upper body: open toward the nose, lean into toe/heel side
    const sw = S.switch ? -1 : 1; rotW(B.Hips, Y, -.16 * sw); rotW(B.Spine01, Y, -.14 * sw); rotW(B.Spine02, Y, -.1 * sw);
    if (K === 'walk') { rotW(B.Hips, Y, .16 * sw + Math.sin(wph) * .12); rotW(B.Spine01, Y, .14 * sw - Math.sin(wph) * .16); rotW(B.Spine02, Y, .1 * sw); rotW(B.Spine01, Z, -(S.lean ?? .1)); }
    else if (K === 'sit' || K === 'wave' || K === 'stand') { rotW(B.Hips, Y, .16 * sw); rotW(B.Spine01, Y, .14 * sw); rotW(B.Spine02, Y, .1 * sw); if (K === 'sit') { rotW(B.Hips, Z, .38); rotW(B.Spine01, Z, -.22); rotW(B.Spine02, Z, -.12); } else rotW(B.Spine02, X, .02); }
    else if (ride) {
      const e = D.to, sq = 1 - pf, tw = D.st * .34 * (S.air ? 1.5 : 1) * sq;   // shoulders lead into the turn, the hips and board follow
      rotW(B.Hips, Y, tw * .22 - pf * pd * .62); rotW(B.Spine01, Y, tw * .4 - pf * pd * .34); rotW(B.Spine02, Y, tw * .5 - pf * pd * .16);
      // angulation: the board and legs lean, the chest stays over the edge. Heel side sits back and folds forward.
      rotW(B.Hips, Z, e * (e > 0 ? .06 : .16) * sq - pr * .3); rotW(B.Spine01, Z, e * (e > 0 ? .16 : .3) * sq - .1 * sq - D.c * .5 - D.la * .25 - pr * .42); rotW(B.Spine02, Z, e * .2 * sq - .05 - pr * .22);
      rotW(B.Spine02, X, (.1 + D.f * .1 + S.tuck * .35 + S.charge * .2 + (S.ftuck || 0) * .55) * sw * (1 - pf) - pr * pd * .28 + pf * pd * .1); rotW(B.Spine01, X, pf * pd * (.16 + P0.k * .1) - D.fl * .03); if (S.bp) { rotW(B.Spine01, X, -S.bp * .16); rotW(B.Spine02, X, -S.bp * .14); } }   // butter: hips over the pressed end, shoulders stay level
    if (F) { const s = F.side, fold = -F.roll * .75 - F.rise * .7 + (s > 0 ? F.whip * .42 + F.lie * .1 : -F.whip * .5 - F.lie * .12 - F.tip * .25); rotW(B.Hips, Z, fold * .3); rotW(B.Spine01, Z, fold * .5); rotW(B.Spine02, Z, fold * .35); rotW(B.Spine02, Y, F.lie * .22 + F.tip * .2); rotW(B.Spine01, X, F.lie * .1); }
    if (!ride && !['walk', 'sit', 'wave', 'stand'].includes(K)) { rotW(B.Spine01, Z, S.edge * .25); rotW(B.Spine02, X, .12 + S.tuck * .35 + S.charge * .2 + (S.ftuck || 0) * .55); }
    if (S.grab > .05 && K === 'ride') { const g = S.grab, L = { nose: [.42, 0], tail: [-.4, 0], indy: [.05, -.32], method: [-.05, .3] }[S.grabType] || [0, 0]; rotW(B.Spine01, X, L[0] * g * .55); rotW(B.Spine02, X, L[0] * g * .45); rotW(B.Spine01, Z, L[1] * g * .6); rotW(B.Spine02, Z, L[1] * g * .4); }
    // legs to bindings
    for (const [side, k] of [['Right', 'front'], ['Left', 'rear']]) {
      const ph = wph + (side === 'Left' ? Math.PI : 0), fw = Math.sin(ph) * .3, lift = Math.max(0, Math.cos(ph)) * .14;
      const wp = K === 'walk' ? root.position.clone().addScaledVector(X, fw).addScaledVector(Z, side === 'Right' ? .11 : -.11) : null;
      if (wp) wp.y = (S.gnd ? S.gnd(wp.x, wp.z) : root.position.y) + ankleH + lift;
      const bp = wp ? wp : K === 'stand' ? root.position.clone().addScaledVector(Z, k === 'front' ? .12 : -.12).addScaledVector(X, -.02).addScaledVector(Y, ankleH) : bindPos(k).addScaledVector(Y, ankleH - .012).addScaledVector(X, -.02);
      const hip = wpos(B[side + 'UpLeg']), free = pf > .004 && k === (S.pk ? 'front' : 'rear');
      if (free) { const gp = root.position.clone().addScaledVector(X, .25).addScaledVector(Z, pd * (P0.z + .1)); const lift = P0.y + (1 - pf) * .1; gp.addScaledVector(Y, ankleH - .02 + lift + P0.k * P0.k * .05); bp.lerp(gp, pf).addScaledVector(Y, Math.sin(pf * Math.PI) * .1); }
      ik2(B[side + 'UpLeg'], B[side + 'Leg'], B[side + 'Foot'], bp, K === 'sit' ? hip.clone().addScaledVector(X, 1).addScaledVector(Y, .6) : pf > .004 && ride ? hip.clone().addScaledVector(X, 1 - pf * .72).addScaledVector(Z, pd * pf * 1.1 + (k === 'front' ? .34 : -.06) * (1 - pf)).addScaledVector(Y, -.1) : hip.clone().addScaledVector(X, 1).addScaledVector(Z, k === 'front' ? .34 : -.06).addScaledVector(Y, -.1));
      const want = tq.clone().multiply(new Q().setFromAxisAngle(new V3(0, 1, 0), Math.PI / 2 + ANG[k])).multiply(footRel[side]);
      if (free) want.premultiply(new Q().setFromAxisAngle(Y, -pd * 1.25 * pf)).premultiply(new Q().setFromAxisAngle(X, pd * pf * P0.k * P0.k * .75));   // toes ahead, heel up at the end of the push
      setW(B[side + 'Foot'], want);
    }
    // arms: front arm toward the nose, rear arm relaxed by the hip
    const arm = (n, t, pole) => ik2(B[n + 'Arm'], B[n + 'ForeArm'], B[n + 'Hand'], t, pole);
    const sh = wpos(B.RightArm), sl = wpos(B.LeftArm), flap = S.air ? .25 : 0;
    if (K === 'wave' && !S.still) {   // hello! right hand up, forearm swinging
      // a natural wave: upper arm stays put, a bit out to the side and below shoulder height (no over-the-head
      // shoulder twist), elbow bent ~90°, and only the forearm swings side to side about the elbow
      const w = Math.sin(S.waveT * 5.5), l1 = wpos(B.RightArm).distanceTo(wpos(B.RightForeArm)), l2 = wpos(B.RightForeArm).distanceTo(wpos(B.RightHand));
      const dE = Z.clone().multiplyScalar(.78).addScaledVector(Y, -.42).addScaledVector(X, .22).normalize(), E = sh.clone().addScaledVector(dE, l1);
      const a = .12 + w * .38, dF = Y.clone().multiplyScalar(Math.cos(a)).addScaledVector(Z, Math.sin(a)).addScaledVector(X, .12).normalize();
      arm('Right', E.clone().addScaledVector(dF, l2 * .995), sh.clone().addScaledVector(dE, l1 * 2.2));
      handsM.orient('Right', dF, X);
      arm('Left', sl.clone().addScaledVector(Y, -.5).addScaledVector(X, .1).addScaledVector(Z, -.12), sl.clone().addScaledVector(Y, -.6).addScaledVector(X, -.5));
    } else if (K === 'walk') {   // thumbs in the backpack straps, a little swing
      const sw2 = Math.sin(wph) * .04;
      arm('Right', sh.clone().addScaledVector(X, .17 + sw2).addScaledVector(Y, -.33).addScaledVector(Z, -.07), sh.clone().addScaledVector(Y, -.6).addScaledVector(X, -.35).addScaledVector(Z, .25));
      arm('Left', sl.clone().addScaledVector(X, .17 - sw2).addScaledVector(Y, -.33).addScaledVector(Z, .07), sl.clone().addScaledVector(Y, -.6).addScaledVector(X, -.35).addScaledVector(Z, -.25));
    } else if (K === 'stand' || K === 'wave') {   // relaxed, a little swing
      const sway = Math.sin(S.waveT * 1.1) * .02;
      arm('Right', sh.clone().addScaledVector(Y, -.56).addScaledVector(Z, .1).addScaledVector(X, .06 + sway), sh.clone().addScaledVector(Y, -.6).addScaledVector(X, -.5).addScaledVector(Z, .2));
      arm('Left', sl.clone().addScaledVector(Y, -.56).addScaledVector(Z, -.1).addScaledVector(X, .06 - sway), sl.clone().addScaledVector(Y, -.6).addScaledVector(X, -.5).addScaledVector(Z, -.2));
    } else if (K === 'sit') {   // hands on the thighs, or on the safety bar while it moves and once it's down
      const kr = wpos(B.RightLeg), kl = wpos(B.LeftLeg), rw = S.railC ? S.railW || 0 : 0, rail = (z, o) => rw > 0 ? o.lerp(S.railC.clone().addScaledVector(Z, z).addScaledVector(Y, .035), rw) : o;
      arm('Right', rail(.27, wpos(B.RightUpLeg).lerp(kr, .7).addScaledVector(Y, .1)), sh.clone().addScaledVector(Y, -.5).addScaledVector(X, -.4).addScaledVector(Z, .3));
      arm('Left', rail(-.27, wpos(B.LeftUpLeg).lerp(kl, .7).addScaledVector(Y, .1)), sl.clone().addScaledVector(Y, -.5).addScaledVector(X, -.4).addScaledVector(Z, -.3));
    } else if (K === 'drag' && S.barP) {   // rear hand on the J-bar, front arm loose
      arm('Left', S.barP.clone(), sl.clone().addScaledVector(Y, -.5).addScaledVector(Z, -.5));
      arm('Right', sh.clone().addScaledVector(Z, .3).addScaledVector(Y, -.45).addScaledVector(X, .15), sh.clone().addScaledVector(Y, -.6).addScaledVector(X, -.4));
    } else if (F) {   // falling: hands out to catch it, tucked in while tumbling, flung wide in the snow, then pushing up
      const s = F.side, w = [F.tip, F.roll, F.lie, Math.max(F.up, F.rise)], W = w[0] + w[1] + w[2] + w[3] || 1;
      for (const [n, o, z] of [['Right', sh, 1], ['Left', sl, -1]]) { const P = s > 0 ? [[.44, .08, .1], [.2, -.06, -.1], [.08, .24, .36], [.36, -.32, .06]] : [[-.26, -.3, .3], [.22, -.06, -.1], [-.05, .02, .48], [-.18, -.42, .16]], q = [0, 0, 0]; P.forEach((p, i) => p.forEach((v, j) => q[j] += v * w[i] / W)); const lag = Math.sin(F.t * 11 + z) * .05 * (F.tip + F.roll);
        arm(n, o.clone().addScaledVector(X, q[0]).addScaledVector(Y, q[1] + lag).addScaledVector(Z, z * q[2]), o.clone().addScaledVector(Z, z * .5).addScaledVector(Y, -.3).addScaledVector(X, -.35)); close(n, .25); }
    } else if (S.grab > .05) {   // grabs: indy (rear hand, toe edge) · nose (front hand) · tail (rear hand) · method (front hand, heel edge)
      const tuck = (t, o, z) => t.lerp(o.clone().addScaledVector(X, .2).addScaledVector(Y, -.2).addScaledVector(Z, z), D.sp * .6), g = S.grab, gt = S.grabType, bf = bindPos('front'), br = bindPos('rear'), mid = br.clone().lerp(bf, .5), along = bf.clone().sub(br).normalize();
      if (gt === 'nose') {
        arm('Right', sh.clone().lerp(bf.clone().addScaledVector(along, .3).addScaledVector(Y, .06), g), sh.clone().addScaledVector(Y, -.4).addScaledVector(X, .6));
        arm('Left', tuck(sl.clone().addScaledVector(Z, -.4).addScaledVector(Y, .25).addScaledVector(X, -.1), sl, .04), sl.clone().addScaledVector(Y, -.6).addScaledVector(X, -.4));
      } else if (gt === 'tail') {
        arm('Left', sl.clone().lerp(br.clone().addScaledVector(along, -.3).addScaledVector(Y, .06), g), sl.clone().addScaledVector(Y, -.4).addScaledVector(X, .6));
        arm('Right', tuck(sh.clone().addScaledVector(Z, .4).addScaledVector(Y, .25).addScaledVector(X, -.1), sh, -.04), sh.clone().addScaledVector(Y, -.6).addScaledVector(X, -.4));
      } else if (gt === 'method') {
        arm('Right', sh.clone().lerp(mid.clone().addScaledVector(X, -.17).addScaledVector(Y, .05), g), sh.clone().addScaledVector(Y, -.3).addScaledVector(X, -.6));
        arm('Left', tuck(sl.clone().addScaledVector(Z, -.35).addScaledVector(Y, .35).addScaledVector(X, .1), sl, .04), sl.clone().addScaledVector(Y, -.6).addScaledVector(X, -.4));
      } else {
        arm('Left', sl.clone().lerp(mid.clone().addScaledVector(X, .16).addScaledVector(Y, .05), g), sl.clone().addScaledVector(Y, -.4).addScaledVector(X, .6));
        arm('Right', tuck(sh.clone().addScaledVector(Z, .35).addScaledVector(Y, .1).addScaledVector(X, .2), sh, -.04), sh.clone().addScaledVector(Y, -.6).addScaledVector(X, -.4));
      }
    } else {
      // the arm on the nose side leads, the other trails by the hip. Riding switch the nose is on her left, so the
      // LEFT arm leads – each hand stays on its own side of the body (no arms crossed in an X)
      const lead = sw > 0 ? 'Right' : 'Left', trail = sw > 0 ? 'Left' : 'Right', ls = sw > 0 ? sh : sl, ts = sw > 0 ? sl : sh, Zn = Z.clone().multiplyScalar(sw);
      if (!ride) { arm(lead, ls.clone().addScaledVector(Zn, .42).addScaledVector(Y, -.3).addScaledVector(X, .12), ls.clone().addScaledVector(Y, -.6).addScaledVector(X, -.4)); arm(trail, ts.clone().addScaledVector(Zn, -.3).addScaledVector(Y, -.44).addScaledVector(X, .14), ts.clone().addScaledVector(Y, -.6).addScaledVector(X, -.5)); }
      else {
        // arms float out for balance and arrive last: the inside hand drops toward the snow, the outside one comes up
        const e = D.ar, te = Math.max(0, e), he = Math.max(0, -e), tk = S.tuck + (S.ftuck || 0), up2 = D.fl * .26 + Math.abs(S.bp || 0) * .13 + D.la * .2 + clamp(D.g, -.4, .8) * -.06, wv = D.sw * .025 * (1 - D.f * .4);
        const L = ls.clone().addScaledVector(Zn, .4 - tk * .22 - D.st * .05).addScaledVector(Y, -.27 + up2 + wv - te * .2 + he * .14).addScaledVector(X, .16 + te * .16 - he * .2 + D.st * .08);
        const R = ts.clone().addScaledVector(Zn, -.36 + tk * .16 - te * .12 + he * .1).addScaledVector(Y, -.33 + up2 - wv + te * .14 - he * .1 - tk * .1).addScaledVector(X, .08 - te * .02 + he * .26);
        const pL = ls.clone().addScaledVector(Y, -.6).addScaledVector(X, -.4), pR = ts.clone().addScaledVector(Y, -.6).addScaledVector(X, -.5);
        if (pf > .004) { const a = (P0.on ? P0.k * 2 - 1 : P0.k * 2 - 1) * .26, f1 = ls.clone().addScaledVector(Zn, -a + .1).addScaledVector(Y, -.42).addScaledVector(X, -.16), f2 = ts.clone().addScaledVector(Zn, a + .12).addScaledVector(Y, -.4).addScaledVector(X, .16);
          L.lerp(f1, pf); R.lerp(f2, pf); pL.lerp(ls.clone().addScaledVector(Zn, -.6).addScaledVector(Y, -.4), pf); pR.lerp(ts.clone().addScaledVector(Zn, -.6).addScaledVector(Y, -.4), pf); }
        if (pr > .004) { const bk = bindPos(S.pk ? 'front' : 'rear').addScaledVector(Y, .12).addScaledVector(X, .06); R.lerp(bk, pr); L.lerp(ls.clone().addScaledVector(Zn, .34).addScaledVector(Y, -.12).addScaledVector(X, .1), pr); }   // down to the straps
        const st = S.arms || RIDERS[who].arms, calm = st ? Math.max(0, 1 - D.fl * .75 - D.la * .6 - pf - pr - (S.wipe > 0 ? 1 : 0)) : 0;   // how the arms hang while cruising; in the air, on landings and in a crash they still fly out
        // riding straight and slowly for a moment, the back hand finds the pocket; any turn, push, brake or speed brings it out again
        const v = Math.hypot(S.vel.x, S.vel.z), lazy = st === 'mix' && !S.air && !S.rail && !S.inPipe && v > 1.5 && v < (D.pkt > .5 ? 12.5 : 11) && Math.abs(D.st) < .2 && Math.abs(S.edge) < .16 && !S.charge && !(S.brake > .1) && S.tuck < .1 && calm > .9;
        D.lazy = lazy ? (D.lazy || 0) + dt : 0; D.pkt = st === 'pocket' ? 1 : st === 'mix' ? clamp(spr('pocket', D.lazy > 1.1 ? 1 : 0, D.lazy > 1.1 ? 4.5 : 9, 1, dt), 0, 1) : 0; const pk = D.pkt;
        if (calm > .01) { const k = .55, o = (s, z, y, x) => s.clone().addScaledVector(Zn, z).addScaledVector(Y, y).addScaledVector(X, x), P = {
          easy: [o(ls, .25, -.33, .2), o(ts, -.27, -.35, .17), o(ls, .5, -.42, -.3), o(ts, -.58, -.38, -.28)],
          surf: [o(ls, .37, -.27, .12), o(ts, -.27, -.33, -.05), o(ls, .1, -.55, -.35), o(ts, -.2, -.45, -.5)],
          pocket: [o(ls, .25, -.35, .16), wpos(B.Hips).addScaledVector(Zn, -.15).addScaledVector(Y, .06).addScaledVector(X, .13), o(ls, .22, -.5, -.45), o(ts, -.6, -.35, -.15)] }; if (st === 'mix') P.mix = P.surf.map((a, i) => a.lerp(P.pocket[i], pk)); const F = P[st];
          F[0].addScaledVector(Y, (wv + up2 - te * .16 + he * .1) * k).addScaledVector(X, (te * .1 - he * .12) * k); F[1].addScaledVector(Y, (up2 - wv + te * .12 - he * .06) * k * (1 - pk)).addScaledVector(X, he * .16 * k * (1 - pk));
          L.lerp(F[0], calm); R.lerp(F[1], calm); pL.lerp(F[2], calm); pR.lerp(F[3], calm); }
        if (D.sp > .004) { const k = D.sp * (1 - pf), C = wpos(B.Spine01);   // spinning: both hands in front of the belly, elbows at the ribs
          L.lerp(C.clone().addScaledVector(X, .22).addScaledVector(Y, .0).addScaledVector(Zn, .05), k); R.lerp(C.clone().addScaledVector(X, .25).addScaledVector(Y, -.08).addScaledVector(Zn, -.05), k);
          pL.lerp(ls.clone().addScaledVector(Y, -.6).addScaledVector(X, -.1).addScaledVector(Zn, .16), k); pR.lerp(ts.clone().addScaledVector(Y, -.6).addScaledVector(X, -.1).addScaledVector(Zn, -.16), k); }
        arm(lead, L, pL); arm(trail, R, pR);
        if (st) for (const s of [lead, trail]) { const f = wpos(B[s + 'Hand']).sub(wpos(B[s + 'ForeArm'])).normalize(), n = X.clone().multiplyScalar(s === trail ? -.35 + .15 * pk : -.35).addScaledVector(Zn, s === lead ? -.75 : .75).addScaledVector(Y, -.45 - D.fl * .5); handsM.orient(s, f.addScaledVector(Y, -.12).normalize(), n); close(s, .5 - D.fl * .25); }
      }
    }
    // head: look along travel
    const want = K === 'walk' ? clamp(S.lookAt || 0, -.5, .5) : K === 'stand' ? clamp(S.lookAt || 0, -.55, .55) : K === 'wave' || K === 'sit' ? .1 * Math.sin(S.waveT * .6) : S.switch ? clamp(.95 + S.edge * .25, .5, 1.2) : clamp(-.95 + S.edge * .25 + (ride ? D.st * .3 + pf * .75 : 0), -1.2, -.1);
    S.look += (want - S.look) * Math.min(1, dt * 6);
    if (K === 'stand' || K === 'walk') { rotW(B.Spine02, Y, S.look * .25); rotW(B.neck, Y, S.look * .4); rotW(B.Head, Y, S.look * .35); }   // spread the turn so the face never twists
    else { rotW(B.neck, Y, S.look * .45); rotW(B.Head, Y, S.look * .5); }
    if (F && F.side > 0) { rotW(B.neck, Z, F.lie * .35 + F.tip * .3); rotW(B.Head, Y, F.lie * .5); }
    if (ride) { rotW(B.Head, Z, D.to * .18 * (1 - pf) + D.c * .4 + pr * .1); rotW(B.Head, X, -pf * pd * .12); }   // eyes stay level and ahead
    rotW(B.Head, X, .1);
  }
  function poseCocoa(m, B, orientHand) {
    root.updateMatrixWorld(true);
    const tq = m.getWorldQuaternion(new Q()), F = new V3(0, 0, 1).applyQuaternion(tq), Lf = new V3(1, 0, 0).applyQuaternion(tq), Up = new V3(0, 1, 0);
    const arm = (n, t, pole) => ik2(B[n + 'Arm'], B[n + 'ForeArm'], B[n + 'Hand'], t, pole);
    const Hd = wpos(B.Head), Ch = wpos(B.Spine02), sip = S.sip;
    rotW(B.Spine02, Lf, .06); rotW(B.Head, Lf, .08 - sip * .12);
    // mug in front of the chest; lifted to the lips on each sip
    const rest = Ch.clone().addScaledVector(F, .29).addScaledVector(Up, .2), lips = Hd.clone().addScaledVector(F, .14).addScaledVector(Up, -.075);
    const M0 = rest.lerp(lips, sip);
    mug.position.copy(M0); mug.quaternion.setFromAxisAngle(Lf, -sip * .55);
    const side = Lf.clone();               // model left (her left hand side)
    // both hands cup the mug: palms on its sides, fingers forward and up around it
    for (const [s, sg] of [['Right', -1], ['Left', 1]]) {
      const fW = F.clone().multiplyScalar(.8).addScaledVector(Up, .12 + sip * .35).addScaledVector(side, -sg * .45).normalize(), nW = side.clone().multiplyScalar(-sg).addScaledVector(Up, .25 * (1 - sip)).normalize();
      const palm = M0.clone().addScaledVector(side, sg * .1).addScaledVector(Up, -.01), wrist = palm.addScaledVector(fW, -.075);
      arm(s, wrist, wpos(B[s + 'Arm']).addScaledVector(Up, -.9).addScaledVector(side, sg * .45).addScaledVector(F, -.05));
      orientHand(s, fW, nW);
    }
  }
  // ---------------- physics ----------------
  const tmp = new V3(), n = new V3(), fwd = new V3(), gS = new V3(), G = 9.81;
  function step(dt, T, input, trees) {
    const gAt = (x, z) => T.groundAt ? T.groundAt(x, z, S.pos.y) : T.heightAt(x, z), nAt = (x, z, o) => T.surfNormal ? T.surfNormal(x, z, S.pos.y, o) : T.normalAt(x, z, o), px = S.pos.x, pz = S.pos.z;
    if (S.wipe > 0) {   // falling: carried on by the speed, then braked by the snow
      S.pm = null; S.wipe -= dt; const F = fall(S), gy = gAt(S.pos.x, S.pos.z), low = S.pos.y <= gy + .12, f = Math.max(0, 1 - dt * (F.down && low ? 2.3 : .35)); S.down = F.down && low; S.edge *= Math.max(0, 1 - dt * 7); S.brake = S.tuck = S.charge = S.grab = 0;
      S.vel.x *= f; S.vel.z *= f; S.vel.y -= G * dt; S.pos.addScaledVector(S.vel, dt); const g1 = gAt(S.pos.x, S.pos.z); if (S.pos.y <= g1 || F.t > .3 && S.pos.y < g1 + .3) { S.pos.y = g1; S.vel.y = Math.min(0, (g1 - gy) / dt); }   // hugs the slope once it is down
      const want = S.fh - F.side * Math.PI / 2; S.h += Math.atan2(Math.sin(want - S.h), Math.cos(want - S.h)) * Math.min(1, dt * 10);   // the board swings across, the body goes over it
      hits(F.n).forEach((h, k) => { if (F.t - dt < h && F.t >= h) S.events.push({ smack: clamp((k ? .55 : .7) + Math.hypot(S.vel.x, S.vel.z) * .025, 0, 1.2), first: k === 0 }); });
      if (S.wipe <= 0) { S.wipe = 0; S.down = false; S.events.push('up'); } return; }
    if (S.rail) { railStep(dt, T, input); return; }
    const py0 = S.pos.y;
    nAt(S.pos.x, S.pos.z, n);
    const groom = T.sample(T.groom, S.pos.x, S.pos.z) / 255, pow = T.powAt ? T.powAt(S.pos.x, S.pos.z) : 0; S.pow = pow; S.onPiste = groom > .25 || pow > .5;
    fwd.set(Math.sin(S.h), 0, Math.cos(S.h));
    const speed = S.vel.length();
    if (speed > 1.5 && !S.air) S.switch = (S.vel.x * fwd.x + S.vel.z * fwd.z) < 0;
    const P = T.pipe && !S.onRoof ? T.pipe.inside(S.pos.x, S.pos.z) : null; S.inPipe = !!P;
    if (P && !S.air && !S.pm && speed > 1 && !(speed < 3 && Math.abs(P.t) < 3 && (input.push || input.tuck))) { pipeStep(dt, T, input, P); return; }
    const RP = T.pipe && !S.air && !S.onRoof ? T.pipe.onRamp(S.pos.x, S.pos.z) : null; S.ramp = !!RP;
    if (S.hole && (S.hole.t -= dt) <= 0) S.hole = null;
    // still on the snow of the drop-in after deciding to leave it: hop again until she is over the edge
    if (S.hole && S.hole.r && !S.hole.done && RP && RP.t > -1 && S.pos.z > -1100) { S.vel.x = 7; S.vel.y = 4.8; S.vel.z *= .4; S.pos.y += .15; S.air = true; S.airT = 0; S.hole.t = Math.max(S.hole.t, 2); }
    // straight over the cliff right of the gate: a clean drop into the hole
    if (T.pipe && !S.air && !S.hole && !RP && S.vel.z < -2.5 && S.pos.z < T.pipe.gate.z - 6 && S.pos.z > T.pipe.gate.z - 22) { const t = T.pipe.rampT(S.pos.x, S.pos.z); if (t !== null && t > 6.8 && t < 24 && S.pos.y > T.pipe.floor(0) + 22) { S.hole = { t: 4.5, r: true, st: Math.sign(input.steer) }; S.vel.y += 2.4; S.pos.y += .1; S.air = true; S.airT = 0; S.spinAcc = 0; S.flip = 0; S.flipDir = 0; S.pa = null; S.events.push('pop'); } }
    if (RP && !S.hole && (S.rampOn || speed > .6 && Math.abs(RP.t) < 5)) { S.rampOn = true; rampStep(dt, T, input); return; } S.rampOn = S.rampOn2 = false;
    if (!S.air && S.wipe <= 0 && S.mode === 'ride' && butter(dt, S, input, n, speed, pow)) {   // pressing the nose or the tail
      S.pos.addScaledVector(S.vel, dt); const h2 = gAt(S.pos.x, S.pos.z);
      if (S.pos.y > h2 + .06 && S.vel.y > -.5) { leave(S); S.air = true; S.airT = 0; S.spinAcc = 0; S.flip = 0; S.flipDir = 0; S.onRoof = false; } else { S.pos.y = h2; S.onRoof = h2 > T.heightAt(S.pos.x, S.pos.z) + .3; }
      if (input.pop && !S.air) { leave(S, true); S.vel.addScaledVector(n, 4 + S.charge * 2.3); S.air = true; S.airT = 0; S.spinAcc = 0; S.flip = 0; S.flipDir = 0; S.pos.y += .05; S.charge = 0; S.events.push('pop'); } input.pop = false;
      S.grab = Math.max(0, S.grab - dt * 6); if (S.ftuck) S.ftuck = Math.max(0, S.ftuck - dt * 5);
    } else if (!S.air) {
      // edge angle follows steering; lower max edge at low speed
      const maxE = .35 + .6 * ss(2, 12, speed);
      const sgn = S.switch ? -1 : 1;   // riding switch: the other edge turns you the same way, so she leans into the turn
      S.edge += (input.steer * maxE * sgn - S.edge) * Math.min(1, dt * (input.steer ? 7 : 5));
      // board yaw: carve radius ~ v² / (g tan edge); pivot when slow
      const carveW = sgn * G * Math.tan(S.edge) / Math.max(speed, 3.5);
      const pivot = input.steer * 1.6 * (1 - ss(2, 7, speed));
      S.h += (clamp(carveW, -2.3, 2.3) + pivot) * dt;
      // braking: swing the board across the fall line on the heel edge
      S.brake += ((input.brake ? 1 : 0) - S.brake) * Math.min(1, dt * 6);
      // each press takes the other edge: heel side (facing down the hill), then toe side (facing up it)
      if (input.brake && !S.brk) { S.brk = true; S.bside = -(S.bside || 1); } else if (!input.brake) S.brk = false;
      if (S.brake > .05 && speed > .5) { const v0 = Math.atan2(S.vel.x, S.vel.z);
        if (input.brake) { let d = v0 + Math.PI / 2 * S.bside - S.h; d = Math.atan2(Math.sin(d), Math.cos(d)); S.h += d * Math.min(1, dt * 5 * S.brake); S.edge += (.5 * S.bside - S.edge) * Math.min(1, dt * 8 * S.brake); }
        else { let d = v0 - S.h; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > Math.PI * .75) d -= Math.sign(d) * Math.PI; S.h += d * Math.min(1, dt * 8); }   // let go: the board swings back down the line
      }
      fwd.set(Math.sin(S.h), 0, Math.cos(S.h));
      // gravity along the surface
      gS.set(0, -G, 0); gS.addScaledVector(n, -gS.dot(n));
      S.vel.addScaledVector(gS, dt);
      S.vel.addScaledVector(n, -S.vel.dot(n));
      // grip: rotate velocity toward the board direction; slip scrubs speed
      const fp = fwd.clone().addScaledVector(n, -fwd.dot(n)).normalize();
      const v = S.vel.length();
      if (v > .05) {
        const vd = S.vel.clone().divideScalar(v), cos = clamp(vd.dot(fp)), back = cos < -.2;
        const target = back ? fp.clone().negate() : fp;   // riding switch is allowed
        const ang = Math.acos(clamp(vd.dot(target)));
        const grip = (S.brake > .1 ? .35 : 5.5 + Math.abs(S.edge) * 7) * (pow > .5 ? .85 : S.onPiste ? 1 : .7);   // powder: a looser, surfier carve
        const k = Math.min(1, grip * dt / Math.max(ang, 1e-3));
        vd.lerp(target, k).normalize();
        const slip = Math.sin(Math.min(ang, Math.PI / 2));
        let nv = v - (slip * 2.2 + S.brake * 7.5) * dt * Math.min(v, 12) * .35;
        // snow friction + air drag
        const mu = pow > .5 ? .046 : S.onPiste ? .032 : .09;
        const loss = (mu * G * n.y + (S.tuck > .5 ? .00185 : .0029) * nv * nv) * dt;
        if (S.boost > 0) { S.boost -= dt; const k2 = Math.min(1, S.boost); nv += .25 * dt * k2 - loss * (1 - k2) * .6 - loss * .4; } else nv -= loss;
        S.vel.copy(vd).multiplyScalar(Math.max(0, Math.min(nv, S.boost > 0 ? 38 : pow > .5 ? 28 : 36)));
      }
      // push: strap out, kick along like on a skateboard, let go and she straps back in
      if (input.push && !S.pm && speed < PUSH.start && !input.brake && S.mode === 'ride' && !S.onRoof) { S.pm = 'un'; S.pt = 0; S.pu = 0; S.pk = S.switch && speed > 3; }
      if (S.pm) {   // uphill: the free foot holds her, every kick climbs a little; the steeper it is, the slower
        const f = fwd.clone().addScaledVector(n, -fwd.dot(n)).normalize().multiplyScalar(S.pk ? -1 : 1), up = Math.max(0, -gS.dot(f)), grade = up / G; S.pg = grade;
        if (grade > .01 && grade < .42) { const cap = Math.max(1.5, PUSH.top - grade * (S.skis ? 19 : 13)); if (speed > cap) S.vel.multiplyScalar(1 - dt * 1.6); S.vel.addScaledVector(f, up * dt); const a = S.vel.dot(f); if (a < 0) S.vel.addScaledVector(f, -a * Math.min(1, dt * 14)); }
        S.pt += dt; const quit = !input.push || input.brake || speed > PUSH.stop;
        if (S.pm === 'un' && S.pt > PUSH.un) { S.pm = 'go'; S.pt = 0; S.pu = 0; if (!S.skis) S.events.push('unstrap'); }
        else if (S.pm === 'go') { const u0 = S.pu; S.pu += dt / PUSH.go; const st = stride(S.pu); if (st.on && speed < Math.max(1.9, PUSH.top - S.pg * (S.skis ? 18 : 12))) { const f = fwd.clone().addScaledVector(n, -fwd.dot(n)).normalize().multiplyScalar(S.pk ? -1 : 1); S.vel.addScaledVector(f, PUSH.kick * Math.max(.42, 1 - S.pg * 1.7) * Math.sin(st.k * Math.PI) * dt); } if (stride(u0).on !== st.on && st.on) S.events.push('kick');
          if (S.pu >= 1) { if (quit) { S.pu = 0; S.pm = 'in'; S.pt = 0; } else S.pu -= 1; } }
        else if (S.pm === 'in' && S.pt > PUSH.in) { S.pm = null; if (!S.skis) S.events.push('strap'); } }
      if (speed < 6.5 && !input.brake && S.mode === 'ride') { const fp2 = fwd.clone().addScaledVector(n, -fwd.dot(n)).normalize(); if (S.vel.dot(fp2) < -1.2) fp2.negate(); S.vel.addScaledVector(fp2, (S.pm ? .5 : speed < 3 ? 2.4 : 1.4) * dt); S.skate = 1; } else S.skate = 0;
      S.pos.addScaledVector(S.vel, dt);
      const h2 = gAt(S.pos.x, S.pos.z);
      if (S.pos.y > h2 + .06 && (S.vel.y > -.5 || (T.pipe && T.pipe.inside(S.pos.x, S.pos.z) && S.pos.y > h2 + .3))) { S.pa = null; S.air = true; S.airT = 0; S.spinAcc = 0; S.flip = 0; S.flipDir = 0; S.onRoof = false; }
      else { S.pos.y = h2; S.onRoof = h2 > T.heightAt(S.pos.x, S.pos.z) + .3; }
      // ollie
      if (input.pop && S.pm) { if (S.skis) S.pm = null; else input.pop = false; }   // one foot out: no ollie (Viktor just jumps)
      if (input.pop) { S.vel.addScaledVector(n, 3.6 + S.charge * 2.3); S.air = true; S.airT = 0; S.spinAcc = 0; S.flip = 0; S.flipDir = 0; S.pos.y += .05; input.pop = false; S.charge = 0; S.events.push('pop'); }
      S.grab = Math.max(0, S.grab - dt * 6); if (S.ftuck) S.ftuck = Math.max(0, S.ftuck - dt * 5);
    } else {
      S.airT += dt; if (S.pm) S.pm = null; inAir(S); if (S.bp && !S.bhop) S.bp -= S.bp * Math.min(1, dt * 8);
      S.ftuck = (S.ftuck || 0) + ((S.flipDir ? 1 : 0) - (S.ftuck || 0)) * Math.min(1, dt * 12);   // flipping: tucked up tight, which keeps the speed
      S.vel.y -= G * .75 * dt; if (S.pa) { S.pa.t += dt; S.h += S.pa.turn * dt / S.pa.T; S.pa.top = Math.max(S.pa.top, S.pos.y); } else S.vel.multiplyScalar(1 - .0035 * (1 - .8 * S.ftuck) * S.vel.length() * dt);   // floaty game air: more hang time for grabs
      if (T.pipe && !S.pa && !S.hole && S.pos.z < T.pipe.gate.z - 1 && S.pos.z > -1080) { const t = T.pipe.rampT(S.pos.x, S.pos.z); if (t !== null && t > 6.8 && t < 26 && S.pos.y > T.pipe.floor(0) + 6) S.hole = { t: 4, r: true, st: Math.sign(input.steer) }; }   // jumped in right of the gate
      if (S.hole && S.hole.r && !S.pa) { const k = Math.min(1, dt * 2.6); S.vel.x += (clamp((568 - S.pos.x) * 1.3, -6, 7) - S.vel.x) * k; S.vel.z += (clamp((-1071 - S.pos.z) * 1.1, -9, 1.5) - S.vel.z) * k; if (S.vel.y < -24) S.vel.y = -24; }
      if (T.pipe && !S.pa && !S.hole && S.vel.z < 0) { const t = T.pipe.rampT(S.pos.x, S.pos.z); if (t !== null && Math.abs(t) < 14 && S.pos.z < T.pipe.gate.z + 2) { const vx = clamp((T.pipe.lane(S.pos.z - 8) - S.pos.x) * 1.1, -6, 6); S.vel.x += (vx - S.vel.x) * Math.min(1, dt * 2.6); if (S.vel.z < -15) S.vel.z += (-15 - S.vel.z) * Math.min(1, dt * 1.7); if (S.vel.y < -24) S.vel.y = -24; } }   // jumped off the drop-in: drift back over the ramp
      input.pop = false;
      S.edge *= Math.max(0, 1 - dt * 2);
      if (S.pa && S.pa.st && (Math.sign(input.steer) !== S.pa.st || S.airT > .28)) S.pa.st = 0; if (S.hole && S.hole.st && (Math.sign(input.steer) !== S.hole.st || S.airT > 1.6)) S.hole.st = 0; const spinW = S.pa && S.pa.st || S.hole && S.hole.st ? 0 : input.steer * 7.2; S.h += spinW * dt; S.spinAcc += spinW * dt;   // spins
      // flips: hold ↓/↑ (FLIP pad) to rotate, let go and the flip finishes itself before the landing
      const hg0 = Math.max(0, S.pos.y - T.heightAt(S.pos.x, S.pos.z)), tl0 = (S.vel.y + Math.sqrt(Math.max(0, S.vel.y * S.vel.y + 2 * G * .75 * hg0))) / (G * .75);
      if (input.flip && S.airT > .06 && S.wipe <= 0 && (tl0 > (S.pa && !S.flipDir ? .85 : .4) || (!S.flipDir && !S.pa))) { if (!S.flipDir) S.flipDir = input.flip; S.flipHold = true; } else S.flipHold = false;   // close to the snow she stops adding rotation and finishes the flip
      if (S.flipDir) { const TAU = Math.PI * 2;
        if (S.flipHold) S.flip += 7.2 * dt;
        else { const tgt = Math.max(TAU, Math.ceil(S.flip / TAU - .12) * TAU), rest = tgt - S.flip;
          if (rest > 0) { const hg = Math.max(0, S.pos.y - T.heightAt(S.pos.x, S.pos.z)), g = G * .75, tl = (S.vel.y + Math.sqrt(Math.max(0, S.vel.y * S.vel.y + 2 * g * hg))) / g;   // time to the ground
            S.flip = Math.min(tgt, S.flip + Math.min(26, Math.max(7.2, rest / Math.max(.1, tl - .1))) * dt); } } }
      if (input.grab && S.airT > .12 && S.grab < .05) S.grabType = input.grabType || 'indy';
      S.grab += ((input.grab && S.airT > .12 ? 1 : 0) - S.grab) * Math.min(1, dt * 9); if (S.grab > .6) S.grabT += dt;
      S.pos.addScaledVector(S.vel, dt);
      const h2 = gAt(S.pos.x, S.pos.z);
      if (S.pos.y <= h2) {
        S.pos.y = h2; S.air = false; nAt(S.pos.x, S.pos.z, n); S.onRoof = h2 > T.heightAt(S.pos.x, S.pos.z) + .3;
        const vn = S.vel.dot(n); S.vel.addScaledVector(n, -vn); if (T.pipe && S.vel.z < 0 && S.vel.length() < 16 && T.pipe.onRamp(S.pos.x, S.pos.z)) S.vel.setLength(16);   // landed on the drop-in: straight on into the pipe
        const vd = pipeDir(T, S.vel) || S.vel.clone().setY(0).normalize(), f2 = new V3(Math.sin(S.h), 0, Math.cos(S.h)), soft = S.hole && S.hole.r && S.pos.x > 559, off = soft ? 0 : Math.abs(vd.x * f2.z - vd.z * f2.x);  // sin of board/velocity angle
        const turns = Math.round(Math.abs(S.spinAcc) / Math.PI), spin = turns * 180;
        const TAU = Math.PI * 2, flips = S.flipDir ? Math.round(S.flip / TAU) : 0, flipOff = S.flipDir ? Math.abs(S.flip - flips * TAU) : 0;
        const clean = off < .5 && flipOff < .5, sketchy = !clean && off < .82 && flipOff < 1.35;   // a flip landed up to ~75° off is sketchy (speed loss), not a crash
        const hop = !S.flipDir && touch(S); S.flip = 0; const fdir = S.flipDir; S.flipDir = 0;
        if (hop) { /* a bump in the middle of a butter */ } else if (!clean && !sketchy && (S.vel.length() > 6 || flipOff >= 1.35)) wipeout();
        else {
          if (sketchy) S.vel.multiplyScalar(.75);
          // snap the board to the nearest line with the velocity (regular or switch)
          const vh = Math.atan2(vd.x, vd.z); let d = vh - S.h; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > Math.PI / 2) d = d - Math.sign(d) * Math.PI; S.h += d * (clean ? 1 : .6);
          if (S.airT > .35 || spin >= 180 || S.grabT > .2 || flips) S.events.push({ land: S.airT, hard: -vn, spin, dir: Math.sign(S.spinAcc), grab: S.grabT > .2 ? (S.grabType || 'indy') : null, clean, flips, fdir, up: S.pa ? S.pa.top - S.pa.lip : 0 });
        }
        if (soft) { S.hole.done = true; S.vel.multiplyScalar(.35); S.hole.t = Math.min(S.hole.t, .5); }   // deep snow down there
        S.grab = 0; S.grabT = 0; S.spinAcc = 0; S.pa = null; S.pl = 0;
      }
    }
    // walls of the park buildings: riding into one is a crash
    S.offRoofT = S.onRoof ? 0 : (S.offRoofT ?? 9) + dt; if (S.bushT > 0) S.bushT -= dt;
    if (T.wallAt && T.wallAt(S.pos.x, S.pos.z, S.pos.y)) { const nx = S.pos.x, nz = S.pos.z; S.pos.x = px; S.pos.z = pz;
      if (S.offRoofT < .9) { S.vel.x *= .5; S.vel.z *= .5; }   // dropping off a roof edge: slide down the wall, no crash
      else {   // glancing: slide along the wall; head-on: crash
        let lost; if (!T.wallAt(nx, pz, S.pos.y)) { S.pos.x = nx; lost = Math.abs(S.vel.z); S.vel.z = 0; S.vel.x *= .85; }
        else if (!T.wallAt(px, nz, S.pos.y)) { S.pos.z = nz; lost = Math.abs(S.vel.x); S.vel.x = 0; S.vel.z *= .85; }
        else { lost = Math.hypot(S.vel.x, S.vel.z); S.vel.x *= -.25; S.vel.z *= -.25; }
        if (lost > 6.5) { S.events.push('wall'); wipeout(); } } }
    // trees: trunk collision
    if (trees) for (const t of trees.nearby(S.pos.x, S.pos.z)) {
      const dx = S.pos.x - t.x, dz = S.pos.z - t.z, r = t.dwarf ? .9 * t.s + .3 : .26 * t.s + .22;   // only the trunk itself is solid, the branches brush past
      if (t.dwarf) { if (dx * dx + dz * dz < r * r && !S.air && S.wipe <= 0 && (S.bushT || 0) <= 0) { const sp = Math.hypot(S.vel.x, S.vel.z);   // snowy dwarf pine: a bumpy kicker, not a crash
          S.vel.y = Math.max(S.vel.y, 0) + 3 + sp * .16; S.vel.x *= .94; S.vel.z *= .94; S.air = true; S.airT = 0; S.spinAcc = 0; S.flip = 0; S.flipDir = 0; S.onRoof = false; S.pos.y += .05; S.bushT = .3; S.events.push('bush'); }
        continue; }
      if (dx * dx + dz * dz < r * r && S.pos.y < t.y + 8 * t.s) { if (S.vel.length() > 5) wipeout(); else { const d = Math.hypot(dx, dz) || 1; S.pos.x = t.x + dx / d * r; S.pos.z = t.z + dz / d * r; } }
    }
    if (T.rails && S.wipe <= 0 && (S.railCool || 0) <= 0) for (const r of T.rails) {   // boxes, the container and the pipe: drop or ride onto one and she locks into a slide
      const dx = r.bx - r.ax, dz = r.bz - r.az, L = r.L, t = ((S.pos.x - r.ax) * dx + (S.pos.z - r.az) * dz) / (L * L); if (t < 0 || t > 1) continue;
      const lat = ((S.pos.x - r.ax) * dz - (S.pos.z - r.az) * dx) / L; if (Math.abs(lat) > r.w) continue;
      const top = r.ya + (r.yb - r.ya) * t; if (S.pos.y > top + .15 || Math.max(py0, S.pos.y) < top - .45) continue;
      const along = (S.vel.x * dx + S.vel.z * dz) / L; if (Math.abs(along) < 2.2 || (S.air && S.vel.y > 1.5)) continue;
      const dir = Math.sign(along), rh = Math.atan2(dx * dir, dz * dir); let rel = S.h - rh; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      const side = Math.abs(Math.sin(rel)) > .62;   // board across the rail: boardslide; along it: 50-50
      S.h = side ? rh + Math.sign(rel || 1) * Math.PI / 2 : (Math.abs(rel) > Math.PI / 2 ? rh + Math.PI : rh);
      const air = S.air;
      S.rail = { r, t, dir, spd: Math.abs(along), side, time: 0, fromAir: air, spin: Math.round(Math.abs(S.spinAcc) / Math.PI) * 180 };
      S.air = false; S.onRoof = false; S.edge = 0; S.flip = 0; S.flipDir = 0; S.grab = 0; S.spinAcc = 0; S.pos.y = top; S.events.push('railOn'); break;
    }
    if (S.railCool > 0) S.railCool -= dt;
  }
  function railStep(dt, T, input) {
    const R = S.rail, r = R.r, dx = (r.bx - r.ax) / r.L, dz = (r.bz - r.az) / r.L, slope = (r.yb - r.ya) / r.L * R.dir;
    R.time += dt; R.spd += (-G * slope - (side => side ? 1.1 : .55)(R.side)) * dt; R.t += R.dir * R.spd * dt / r.L;
    const t = Math.min(1, Math.max(0, R.t)); S.pos.set(r.ax + (r.bx - r.ax) * t, r.ya + (r.yb - r.ya) * t, r.az + (r.bz - r.az) * t);
    S.vel.set(dx * R.dir * R.spd, -slope * R.spd, dz * R.dir * R.spd); S.edge *= .8;
    S.wobble = Math.sin(R.time * 9) * .06;   // a little balance wobble
    const end = R.t <= 0 || R.t >= 1, stall = R.spd < .6, pop = input.pop;
    if (end || stall || pop) {
      S.rail = null; S.railCool = .35; S.air = true; S.airT = 0; S.spinAcc = 0; S.flip = 0; S.flipDir = 0; S.wobble = 0;
      S.vel.y = Math.max(S.vel.y, 0) + (pop ? 3.4 : .8); if (stall) { S.vel.x += dz * 1.5; S.vel.z -= dx * 1.5; }
      if (R.side) S.h = Math.atan2(dx * R.dir, dz * R.dir);   // boardslide: swing back to the riding line on the way off
      S.pos.y += .06; input.pop = false; S.charge = 0;
      S.events.push({ rail: R.time, kind: r.kind, name: r.name, side: R.side, spin: R.spin, clean: !stall });
    }
  }
  // ---------------- the drop-in ----------------
  // Down the gorge wall and out along the floor, on a straight line. Left / right only moves the rider sideways on it: no swinging between the edges, no speed lost.
  // Coming back from the pipe it is ridden the other way: up the wall until the speed is gone, and down again.
  function rampStep(dt, T, input) {
    const Q = T.pipe, d = .6, z = S.pos.z, hy = (zz, t) => T.heightAt(Q.lane(zz) + t, zz); let t = S.pos.x - Q.lane(z);
    const sl = (hy(z - d, t) - hy(z + d, t)) / (2 * d), lx = (Q.lane(z - d) - Q.lane(z + d)) / (2 * d), len = Math.hypot(1, sl, lx);   // per metre north: height gained, metres east
    let w = S.rampW; if (!S.rampOn2) { w = (-S.vel.z + S.vel.x * lx + S.vel.y * sl) / len; w = Math.sign(w || 1) * Math.max(Math.abs(w), S.vel.length() * .92); S.rampV = 0; }   // coming in at an angle costs almost nothing S.onPiste = true; S.pow = 0; S.pm = null;
    S.brake += ((input.brake ? 1 : 0) - S.brake) * Math.min(1, dt * 6);
    w += -G * sl / len * dt; const k = clamp((Q.gate.z - z) / 62, 0, 1), cap = 28 - 9.5 * ss(.42, 1, k); if (w > cap) w -= Math.min(.5 * w, (w - cap) * 3.4 * dt);
    if (w < 7 && w > -1) w += (input.push || input.tuck ? 3 : .6) * dt;
    w -= Math.sign(w) * Math.min(Math.abs(w), (.012 * G + .0008 * w * w + S.brake * 7) * dt);
    const side = Math.sign(w), M = 3.3; let want = -input.steer * side * Math.min(5, Math.abs(w) * .45); if (Math.abs(t) > M) want = -Math.sign(t) * Math.min(6, (Math.abs(t) - M) * 4) + (want * t < 0 ? want : 0); else if (want * t > 0) want *= clamp((M - Math.abs(t)) / 1.1, 0, 1);
    // a tap only moves her sideways; keep steering at the edge and she goes over it, down to the yeti
    const out = -input.steer * side; S.overT = Math.abs(input.steer) > .5 && out * t > 0 && Math.abs(t) > M - 1.2 ? (S.overT || 0) + dt : 0;
    if (S.overT > .14 && z < Q.gate.z - 3 && T.heightAt(Q.lane(z) + Math.sign(t) * 8.5, z) < T.heightAt(S.pos.x, z) + .5) { S.overT = 0; S.rampOn = S.rampOn2 = false; S.hole = { t: 3.5, r: t > 0, st: Math.sign(input.steer) }; S.vel.x = Math.sign(t) * 7; if (Math.abs(sl) < .9) { S.vel.y = 4.8; S.vel.z *= .3; } else S.vel.y += 4.2; S.pos.y += .15; S.air = true; S.airT = 0; S.spinAcc = 0; S.flip = 0; S.flipDir = 0; S.pa = null; S.events.push('pop'); return; }
    S.rampV += (want - S.rampV) * Math.min(1, dt * 7); S.rampOn2 = true; S.rampW = w; t += S.rampV * dt;
    const z1 = z - w / len * dt; S.vel.set(lx * w / len + S.rampV, sl * w / len, -w / len); S.pos.set(Q.lane(z1) + t, 0, z1); S.pos.y = T.heightAt(S.pos.x, z1);
    const f2 = Math.atan2(S.vel.x, S.vel.z); let a = f2 - S.h; a = Math.atan2(Math.sin(a), Math.cos(a)); S.switch = Math.abs(a) > Math.PI / 2; if (S.switch) a -= Math.sign(a) * Math.PI; S.h += a * Math.min(1, dt * 7);
    S.edge += (clamp(input.steer * .4, -.5, .5) * (S.switch ? -1 : 1) - S.edge) * Math.min(1, dt * 7); S.skate = 0; S.crouchP = 0; S.grab = Math.max(0, S.grab - dt * 6); if (S.ftuck) S.ftuck = Math.max(0, S.ftuck - dt * 5);
    if (input.pop) { nAt2(T, n); if (Math.abs(S.rampV) > 2.5 && S.rampV * t > 0 && Math.abs(t) > 1.5) S.hole = { t: 3.5, r: t > 0, st: Math.sign(input.steer) }; S.vel.addScaledVector(n, 3.6 + S.charge * 2.3); S.air = true; S.airT = 0; S.spinAcc = 0; S.flip = 0; S.flipDir = 0; S.pa = null; S.pos.y += .05; input.pop = false; S.charge = 0; S.events.push('pop'); }
  }
  const nAt2 = (T, o) => T.normalAt(S.pos.x, S.pos.z, o);
  // ---------------- half pipe ----------------
  // Speed is split into along the pipe (vs) and across it, up and down the walls (vc). Gravity swaps vc for height and back.
  // Pumping: get low on the way down (hold push or jump), stand up on the way up. Each good pump adds speed, so every wall goes higher.
  const eS = new V3(), eC = new V3();
  function frame3(T, x, z, nn) { const P = T.pipe.inside(x, z); if (!P) return null; T.normalAt(x, z, nn); eS.set(P.tx, 0, P.tz); eS.addScaledVector(nn, -eS.dot(nn)).normalize(); eC.set(P.ax, 0, P.az); eC.addScaledVector(nn, -eC.dot(nn)).addScaledVector(eS, -eC.dot(eS)).normalize(); return P; }
  function pipeDir(T, v) { if (!T.pipe) return null; const P = frame3(T, S.pos.x, S.pos.z, n); if (!P) return null; const a = v.dot(eS), c = v.dot(eC); return new V3(P.tx * a + P.ax * c, 0, P.tz * a + P.az * c).normalize(); }
  function pipeStep(dt, T, input, P0) {
    const Q = T.pipe; let P = frame3(T, S.pos.x, S.pos.z, n), s0 = P.s, t0 = P.t; S.onPiste = true; S.pow = 0;
    let vs = S.vel.dot(eS), vc = S.vel.dot(eC);
    const gs = -G * eS.y * .25, gc = -G * eC.y; vs += gs * dt; vc += gc * dt;
    const hgt = Q.wall(t0) * Q.on(s0), up = vc * t0 > 0, a = Math.abs(t0), hold = !!(input.push || input.tuck || S.charge > .02), E = .5 * vc * vc + G * hgt, EL = G * Q.H;
    // steering bends the line; let go and she follows it
    // hold the turn and she comes all the way round, back up the pipe toward the drop-in. Turning alone costs no speed.
    if (input.steer && !input.brake) { const v = Math.hypot(vs, vc), an = input.steer * (v > 3 ? 1.75 : 1) * dt, c = Math.cos(an), q = Math.sin(an), v1 = vs * c + vc * q; vc = vc * c - vs * q; vs = v1; }
    // pump
    S.pl = S.pl || 0; let add = 0;
    if (hold && (!up || a < Q.flat + 1.2)) S.pl = Math.min(1, S.pl + dt * 2.4);
    const lipK = ss(Q.flat, Q.W * .92, a);
    if (up && S.pl > 0 && a > Q.flat && (!hold || a > Q.W * .6)) { const use = Math.min(S.pl, dt * 7); if (!S.pq) { S.pq = hold ? .95 : .62 + .5 * lipK; if (S.pl > .5) S.events.push('pump'); } S.pl -= use; add = use * 32 * S.pq; }
    if (!up) { S.pq = 0; if (!hold) S.pl = Math.max(0, S.pl - dt * .8); }
    // Straight stays straight: only the player's own steering turns the line. While steering up a wall, some of the speed along the pipe goes up it too, so a hard turn at full speed still gives a big air.
    const climb = -(input.steer || 0) * Math.sign(vs || 1) * Math.sign(vc || t0 || 1), lim = 8.5;
    if (climb > .15 && !input.brake && Math.abs(vs) > lim && Math.abs(vc) > 1 && E < EL + G * .75 * 5.5) { const v1 = Math.sign(vs) * (Math.abs(vs) - (Math.abs(vs) - lim) * Math.min(1, 1.6 * Math.min(1, climb) * dt)); add += .5 * (vs * vs - v1 * v1); vs = v1; }
    const cap = EL + G * .75 * 9.5, e1 = Math.min(Math.max(cap, E - 12 * dt), E + add), v2 = Math.max(0, vc * vc + 2 * (e1 - E)); vc = Math.sign(vc || (t0 >= 0 ? 1 : -1)) * Math.sqrt(v2);
    // very little friction on polished snow; braking still brakes
    S.brake += ((input.brake ? 1 : 0) - S.brake) * Math.min(1, dt * 6); const v = Math.hypot(vs, vc) || 1e-6, nv = Math.max(0, v - (.007 * G + .0005 * v * v + S.brake * 9) * dt); vs *= nv / v; vc *= nv / v;
    S.vel.copy(eS).multiplyScalar(vs).addScaledVector(eC, vc);
    // the board points where she is going (or the other way round, riding switch)
    if (nv > .8) { const hd = Math.atan2(P0.tx * vs + P0.ax * vc, P0.tz * vs + P0.az * vc); let d = hd - S.h; d = Math.atan2(Math.sin(d), Math.cos(d)); S.switch = Math.abs(d) > Math.PI / 2; if (S.switch) d -= Math.sign(d) * Math.PI; S.h += d * Math.min(1, dt * 9); }
    const lean = clamp((input.steer || 0) * .5, -.6, .6) * (S.switch ? -1 : 1); S.edge += (lean - S.edge) * Math.min(1, dt * 7);
    S.crouchP = S.pl; S.skate = 0; S.grab = Math.max(0, S.grab - dt * 6); if (S.ftuck) S.ftuck = Math.max(0, S.ftuck - dt * 5);
    S.pos.addScaledVector(S.vel, dt);
    // JUMP: let go on the way up. She always makes it over the lip; right at the lip goes highest.
    if (S.popT != null) S.popT += dt; if (!up) S.popT = null;
    if (input.pop && up && a > Q.flat + .6) { input.pop = false; S.charge = 0; S.popT = 0; const need = 2 * G * Math.max(0, Q.H - Q.wall(t0)) + 9; if (Math.abs(vc) > 2 && vc * vc < need) S.vel.addScaledVector(eC, vc * (Math.sqrt(need) / Math.abs(vc) - 1)); S.events.push('popup'); }
    if (input.pop) { input.pop = false; S.charge = 0; if (a < Q.flat + .6) { S.vel.addScaledVector(n, 3.6); S.air = true; S.airT = 0; S.spinAcc = 0; S.flip = 0; S.flipDir = 0; S.pa = null; S.pos.y += .05; S.events.push('pop'); return; } }
    P = Q.at(S.pos.x, S.pos.z, {}); const sd = Math.sign(t0);
    if (Math.abs(P.t) >= Q.W - .02 && up && P.s > 7 && P.s < Q.L - 8) {   // over the lip: straight up, and back down onto the same wall
      if (Math.abs(vs) > 3) vs = Math.sign(vs) * (3 + (Math.abs(vs) - 3) * .45);   // mostly straight up: the air should not carry her out of the pipe
      const pop = S.popT == null ? 0 : S.popT < .16 ? 1.7 : S.popT < .4 ? 1 : .4, g = G * .75, vy = Math.max(1.2, Math.min(Math.sqrt(2 * g * 9.5), Math.abs(vc) * .99 + pop)), lip = T.heightAt(...Q.point(P.s, sd * (Q.W - .03))), dn = 1.7, fall = Q.floor(P.s) - Q.floor(clamp(P.s + vs * vy / g * 2, 7, Q.L - 8)), T1 = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(.2, dn + fall))) / g; S.popT = null; if (pop) S.events.push(pop > 1.5 ? 'popPerfect' : 'popLip');
      const [x0, z0] = Q.point(P.s, sd * (Q.W - .05)); S.pos.set(x0, lip + .03, z0);
      const s1 = clamp(P.s + vs * T1, 7.5, Q.L - 8.5), [x1, z1] = Q.point(s1, sd * Q.tAt(Q.H - dn)), R1 = Q.at(x1, z1, {}), v1 = (s1 - P.s) / T1;
      S.vel.set((x1 - x0) / T1, vy, (z1 - z0) / T1);
      const h1 = Math.atan2(R1.tx * (v1 || .01) - R1.ax * sd * vy, R1.tz * (v1 || .01) - R1.az * sd * vy) + (S.switch ? Math.PI : 0); let turn = h1 - S.h; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      S.pa = { st: Math.sign(input.steer || 0), t: 0, T: T1, turn, lip, top: lip, ax: -P.ax * sd, az: -P.az * sd }; S.air = true; S.airT = 0; S.spinAcc = 0; S.flip = 0; S.flipDir = 0; S.grabT = 0; S.edge = 0; S.events.push('lip'); return; }
    S.pos.y = T.heightAt(S.pos.x, S.pos.z);
  }
  function wipeout() { if (S.wipe > 0) return; S.pa = null; S.rail = null; const sp = Math.hypot(S.vel.x, S.vel.z), fh = S.fh = sp > 1 ? Math.atan2(S.vel.x, S.vel.z) : S.h, w = a => Math.abs(Math.atan2(Math.sin(a - S.h), Math.cos(a - S.h)));
    S.spin = (w(fh - Math.PI / 2) <= w(fh + Math.PI / 2) ? 1 : -1) * (sp > 11 ? 2 : 1); S.wipe = FALL; stopButter(S); S.air = false; S.flip = 0; S.flipDir = 0; S.grab = 0; S.spinAcc = 0; S.vel.y = (S.airT > .3 && S.vel.y < 0 ? S.vel.y * .5 : S.vel.y) + 1.1; S.events.push('wipe'); }

  function sync(dt, T) {
    const n2 = S.onRoof && T.surfNormal ? T.surfNormal(S.pos.x, S.pos.z, S.pos.y + .05, new V3()) : T.normalAt(S.pos.x, S.pos.z, new V3(), 1.2);
    const pk = S.air && S.pa ? Math.sin(Math.PI * clamp(S.pa.t / S.pa.T, 0, 1)) : 0;
    const upv = S.air && S.pa ? new V3(S.pa.ax, .28 + pk * .75, S.pa.az).normalize() : S.rail ? new V3(0, 1, 0) : S.air ? new V3(0, 1, 0).lerp(n2, ss(.6, 0, S.airT) * .6 + .4) : n2;
    const yaw = new Q().setFromAxisAngle(up, S.h);
    const align = new Q().setFromUnitVectors(up, upv);
    root.quaternion.slerp(align.multiply(yaw), Math.min(1, dt * (S.bu || S.bhop ? 60 : 14)));   // turning on the snow the board must stay on the slope, so no lagging behind
    root.position.copy(S.pos); if (S.pow > .5 && !S.air && S.mode === 'ride') root.position.y -= .13;   // the board rides a little under the powder
    tilt.rotation.set(0, 0, 0); tilt.rotation.z = -S.edge * .84 + (S.rail ? S.wobble || 0 : 0);
    if (S.air && S.grab > .05) { const g = S.grab, tw = { nose: [.22, 0], tail: [-.26, 0], indy: [0, -.18], method: [0, S.skis ? .1 : .45] }[S.grabType] || [0, 0]; tilt.rotation.x += tw[0] * g; tilt.rotation.z += tw[1] * g; }
    if (S.wipe > 0) lay(S, tilt, fall(S), S.hipNow);
    else if (S.bp && !S.flipDir) { const a = S.bp * (S.skis ? .21 : .27); tilt.rotation.x += a; tilt.position.set(0, (S.skis ? .62 : .56) * Math.sin(Math.abs(a)), 0); }   // the pressed end stays on the snow, the other one comes up
    else if (S.air && S.flipDir) { const a = -S.flip * S.flipDir, hp = .9; tilt.rotation.x += a; tilt.position.set(0, hp * (1 - Math.cos(a)), -hp * Math.sin(a)); }   // flip around the hips, not the feet
    else tilt.position.set(0, 0, 0);
  }
  function setStart(T, p, h) { stopButter(S); S.pm = null; S.pa = null; S.pl = 0; S.pu = 0; S.boost = 0; S.flip = 0; S.flipDir = 0; S.rail = null; S.railCool = 0; S.onRoof = false; S.pos.copy(p); S.pos.y = T.heightAt(p.x, p.z); S.vel.set(0, 0, 0); S.h = h; S.edge = 0; S.air = false; S.wipe = 0; S.down = false; S.switch = false; S.spinAcc = 0; S.grab = 0; S.look = -.95; sync(1, T); }
  S.events = [];
  // ---------------- two riders, one set of physics ----------------
  const ctx = { get root() { return root; }, get tilt() { return tilt; } }; let who = first[0];
  const team = {};   // everyone who has been fetched so far
  const grp = w => team[w].group || team[w].MG;
  async function ensure(w) { if (team[w]) return team[w]; const [me, ...kit] = await need(w); if (team[w]) return team[w]; const o = RIDERS[w];
    return team[w] = o.skis ? makeSkier({ viktor: me, skis: kit[0], poles: kit[1], ctx, S, D, spr, stride, dynamics, own: o.own ? skiArt(small) : null, size: o.size || 1 }) : makeBoarder(me, kit[0], { size: o.size || 1, own: o.own ? makeSwallowtail(small) : null, lift: o.lift }); }
  for (const w of first) await ensure(w);
  // who waits next to you on the title screen: your usual partner, or anyone who is there
  const mate = w => [RIDERS[w].mate, ...Object.keys(team)].find(k => k && k !== w && team[k]) || null;
  function setWho(w) { if (solo || !team[w]) w = team[w] ? w : first[0]; for (const k in team) grp(k).removeFromParent(); who = w; S.skis = !!RIDERS[w].skis; PUSH = S.skis ? PUSHV : PUSHM; S.pm = null; tilt0.add(grp(w)); const o = mate(w); if (o) tilt2.add(grp(o)); if (!S.skis) use(team[w]); setGear(true); }
  function setGear(v) { for (const k in team) { const g = team[k]; if (g.setGear) g.setGear(v); else { g.b.visible = v; g.binds.front.visible = g.binds.rear.visible = v; } } }
  setWho(who);
  // the other rider waiting next to you on the title screen
  function poseIdle(dt, p, h, y, nrm) { const w0 = who, o = mate(w0); if (!o) return; const k = { skis: S.skis, mode: S.mode, still: S.still, look: S.look, look2: S.look2, waveT: S.waveT }; root = root2; tilt = tilt2; who = o; S.skis = !!RIDERS[o].skis; root2.visible = true; root2.position.set(p.x, y, p.z); root2.quaternion.setFromUnitVectors(up, nrm).multiply(new Q().setFromAxisAngle(up, h)); tilt2.rotation.set(0, 0, 0); tilt2.position.set(0, 0, 0);
    S.mode = 'wave'; S.still = true; S.look = idle.look; S.look2 = idle.look2; S.waveT = idle.t; pose(dt, null); idle.look = S.look; idle.look2 = S.look2; idle.t = S.waveT; Object.assign(S, k); root = root0; tilt = tilt0; who = w0; }
  const idle = { look: 0, look2: 0, t: 2 };
  const planted = () => { if (team[who].planted) return team[who].planted(); use(team[who]); const g = new THREE.Group(), c = b.clone(true); c.visible = true; c.position.set(0, .45, 0); c.rotation.set(0, 0, Math.PI / 2 - .12); if (RIDERS[who].own) { c.rotation.set(0, Math.PI, 0); c.rotateZ(-Math.PI / 2 - .12); } g.add(c); return g; };   // Zhelyo's board has a nose and a tail: nose up
  return { S, crash: wipeout, fallen() { if (S.wipe > 0) lay(S, tilt0, fall(S), S.hipNow); }, root: root0, root2, tilt: tilt0, mug, pose, step, sync, setStart, setWho, setGear, poseIdle, planted, deckTop, D, ensure, team, get VK() { return team.viktor || null; }, get mate() { return mate(who); }, get who() { return who; }, get model() { return team[who].model || team[who].m; }, get bones() { return team[who].bones || team[who].B; } };
}
