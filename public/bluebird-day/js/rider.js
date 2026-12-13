import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeStepOn } from './stepon.js';

const V3 = THREE.Vector3, Q = THREE.Quaternion;
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wpos = b => b.getWorldPosition(new V3());
function aim(bone, fromW, toW) {
  const o = wpos(bone), cur = fromW.clone().sub(o).normalize(), des = toW.clone().sub(o).normalize();
  const dq = new Q().setFromUnitVectors(cur, des), bq = bone.getWorldQuaternion(new Q()), pq = bone.parent.getWorldQuaternion(new Q()).invert();
  bone.quaternion.copy(pq.multiply(dq.multiply(bq))); bone.updateMatrixWorld(true);
}
function ik2(up, mid, end, target, pole) {
  const A = wpos(up), Bm = wpos(mid), C = wpos(end), l1 = A.distanceTo(Bm), l2 = Bm.distanceTo(C), d = Math.max(.01, Math.min(A.distanceTo(target), l1 + l2 - 1e-3));
  const dir = target.clone().sub(A).normalize(), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), pv = pole.clone().sub(A);
  pv.sub(dir.clone().multiplyScalar(pv.dot(dir))).normalize();
  aim(up, Bm, A.clone().addScaledVector(dir, a).addScaledVector(pv, h)); aim(mid, wpos(end), A.clone().addScaledVector(dir, d));
}
const rotW = (b, ax, an) => { const qa = new Q().setFromAxisAngle(ax, an), bq = b.getWorldQuaternion(new Q()), pq = b.parent.getWorldQuaternion(new Q()).invert(); b.quaternion.copy(pq.multiply(qa.multiply(bq))); b.updateMatrixWorld(true); };
const setW = (b, wq) => { const pq = b.parent.getWorldQuaternion(new Q()).invert(); b.quaternion.copy(pq.multiply(wq)); b.updateMatrixWorld(true); };

export async function makeRider(base, scene) {
  const loader = new GLTFLoader();
  const [maya, board] = await Promise.all([loader.loadAsync(base + 'models/maya.glb'), loader.loadAsync(base + 'models/board.glb')]);
  // root: x = toe side, y = up, z = nose / travel
  const root = new THREE.Group(); scene.add(root);
  const tilt = new THREE.Group(); root.add(tilt);           // edge roll + crouch-free stuff
  const BS = .78, deckTop = (.16 - .139) * BS + .005;
  const b = board.scene; b.scale.setScalar(BS); b.rotation.y = -Math.PI / 2; b.position.y = .16 * BS; tilt.add(b);
  const STANCE = .315, ANG = { front: -.26, rear: .1 };
  const binds = {};
  for (const [k, z] of [['front', STANCE], ['rear', -STANCE]]) { const s = makeStepOn(); s.position.set(0, deckTop, z); s.rotation.y = Math.PI / 2 + ANG[k]; tilt.add(s); binds[k] = s; }
  b.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const m = maya.scene, B = {};
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; if (o.material) { o.material.envMapIntensity = .6; } } if (o.isBone) B[o.name] = o; });
  m.rotation.y = Math.PI / 2; m.position.y = deckTop; tilt.add(m);
  root.updateMatrixWorld(true);
  const rest = Object.values(B).map(bn => [bn, bn.quaternion.clone(), bn.position.clone()]);
  const mq0 = m.getWorldQuaternion(new Q()).invert();
  const footRel = { Left: mq0.clone().multiply(B.LeftFoot.getWorldQuaternion(new Q())), Right: mq0.clone().multiply(B.RightFoot.getWorldQuaternion(new Q())) };
  const ankleH = wpos(B.LeftFoot).y - root.position.y - deckTop;
  const hipY = B.Hips.position.y;
  // a cocoa mug for the finish scene
  const mug = new THREE.Group();
  { const body = new THREE.Mesh(new THREE.CylinderGeometry(.045, .04, .1, 18), new THREE.MeshStandardMaterial({ color: '#c8352b', roughness: .45 })); mug.add(body);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(.041, .041, .005, 18), new THREE.MeshStandardMaterial({ color: '#5a3221', roughness: .3 })); top.position.y = .046; mug.add(top);
    const cream = new THREE.Mesh(new THREE.SphereGeometry(.03, 12, 8), new THREE.MeshStandardMaterial({ color: '#fbf5ea', roughness: .8 })); cream.scale.y = .5; cream.position.y = .05; mug.add(cream);
    const h = new THREE.Mesh(new THREE.TorusGeometry(.025, .007, 8, 14, Math.PI), body.material); h.rotation.z = -Math.PI / 2; h.position.x = .045; mug.add(h); }
  mug.visible = false; scene.add(mug);

  const S = { pos: new V3(), vel: new V3(), h: 0, edge: 0, crouch: 0, air: false, airT: 0, look: 0, charge: 0, wipe: 0, spin: 0, brake: 0, tuck: 0, grounded: true, onPiste: true, mode: 'ride', sip: 0 };
  const up = new V3(0, 1, 0);

  function pose(dt, input) {
    for (const [bn, q0, p0] of rest) { bn.quaternion.copy(q0); bn.position.copy(p0); }
    const K = S.mode;
    if (K === 'cocoa') { poseCocoa(); return; }
    // crouch: lower hips (armature units are cm)
    const cr = .1 + S.crouch * .12 + Math.abs(S.edge) * .1 + S.charge * .12 + S.tuck * .14 + (S.air ? -.03 : 0);
    B.Hips.position.y = hipY - cr * 100;
    B.Hips.position.x += S.edge * 6;      // hips toward the turn
    root.updateMatrixWorld(true);
    const q = root.getWorldQuaternion(new Q()), tq = tilt.getWorldQuaternion(new Q());
    const X = new V3(1, 0, 0).applyQuaternion(tq), Z = new V3(0, 0, 1).applyQuaternion(tq), Y = new V3(0, 1, 0).applyQuaternion(tq);
    // upper body: open toward the nose, lean into toe/heel side
    rotW(B.Hips, Y, -.32); rotW(B.Spine01, Y, -.12); rotW(B.Spine02, Y, -.08);
    rotW(B.Spine01, Z, S.edge * .25); rotW(B.Spine02, X, .12 + S.tuck * .35 + S.charge * .2);
    // legs to bindings
    for (const [side, k] of [['Right', 'front'], ['Left', 'rear']]) {
      const bp = binds[k].getWorldPosition(new V3()).addScaledVector(Y, ankleH + .02).addScaledVector(X, -.035);
      const hip = wpos(B[side + 'UpLeg']);
      ik2(B[side + 'UpLeg'], B[side + 'Leg'], B[side + 'Foot'], bp, hip.clone().addScaledVector(X, 1).addScaledVector(Z, k === 'front' ? .45 : -.45));
      const want = tq.clone().multiply(new Q().setFromAxisAngle(new V3(0, 1, 0), Math.PI / 2 + ANG[k])).multiply(footRel[side]);
      setW(B[side + 'Foot'], want);
    }
    // arms: front arm toward the nose, rear arm relaxed by the hip
    const arm = (n, t, pole) => ik2(B[n + 'Arm'], B[n + 'ForeArm'], B[n + 'Hand'], t, pole);
    const sh = wpos(B.RightArm), sl = wpos(B.LeftArm), flap = S.air ? .25 : 0;
    arm('Right', sh.clone().addScaledVector(Z, .42 + S.tuck * -.2).addScaledVector(Y, -.28 + flap + S.edge * -.12).addScaledVector(X, .12 + S.edge * .1), sh.clone().addScaledVector(Y, -.6).addScaledVector(X, -.4));
    arm('Left', sl.clone().addScaledVector(Z, -.3).addScaledVector(Y, -.42 + flap).addScaledVector(X, .14 - S.edge * .12), sl.clone().addScaledVector(Y, -.6).addScaledVector(X, -.5));
    // head: look along travel
    const want = clamp(-.95 + S.edge * .25, -1.2, -.5);
    S.look += (want - S.look) * Math.min(1, dt * 6);
    rotW(B.neck, Y, S.look * .45); rotW(B.Head, Y, S.look * .55); rotW(B.Head, X, .1);
  }
  function poseCocoa() {
    root.updateMatrixWorld(true);
    const tq = m.getWorldQuaternion(new Q()), F = new V3(0, 0, 1).applyQuaternion(tq), Lf = new V3(1, 0, 0).applyQuaternion(tq), Up = new V3(0, 1, 0);
    const arm = (n, t, pole) => ik2(B[n + 'Arm'], B[n + 'ForeArm'], B[n + 'Hand'], t, pole);
    const Hd = wpos(B.Head), Ch = wpos(B.Spine02), R0 = wpos(B.RightArm), L0 = wpos(B.LeftArm), sip = S.sip;
    const t0 = Ch.clone().addScaledVector(F, .3).addScaledVector(Lf, -.06).addScaledVector(Up, -.05), t1 = Hd.clone().addScaledVector(F, .13).addScaledVector(Up, -.12).addScaledVector(Lf, -.02);
    arm('Right', t0.lerp(t1, sip), R0.clone().addScaledVector(Up, -1).addScaledVector(Lf, -.7).addScaledVector(F, -.2));
    arm('Left', Ch.clone().addScaledVector(F, .26).addScaledVector(Lf, .02).addScaledVector(Up, -.08).lerp(Hd.clone().addScaledVector(F, .1).addScaledVector(Up, -.16), sip * .6), L0.clone().addScaledVector(Lf, .9).addScaledVector(F, -.3));
    rotW(B.Head, Lf, -.05 + sip * .05);
    const w = wpos(B.RightHand); mug.position.copy(w).addScaledVector(F, .05).addScaledVector(Lf, .06).addScaledVector(Up, .01);
    mug.quaternion.setFromAxisAngle(Lf, -sip * .6).multiply(new Q().setFromUnitVectors(new V3(1, 0, 0), Lf.clone().negate()));
  }

  // ---------------- physics ----------------
  const tmp = new V3(), n = new V3(), fwd = new V3(), gS = new V3(), G = 9.81;
  function step(dt, T, input, trees) {
    if (S.wipe > 0) { S.wipe -= dt; S.vel.multiplyScalar(Math.max(0, 1 - dt * 3)); S.pos.addScaledVector(S.vel, dt); S.pos.y = Math.max(S.pos.y + S.vel.y * dt, T.heightAt(S.pos.x, S.pos.z)); S.spin += dt * 7 * Math.max(.2, S.wipe); return; }
    T.normalAt(S.pos.x, S.pos.z, n);
    const ground = T.heightAt(S.pos.x, S.pos.z);
    const groom = T.sample(T.groom, S.pos.x, S.pos.z) / 255; S.onPiste = groom > .25;
    fwd.set(Math.sin(S.h), 0, Math.cos(S.h));
    const speed = S.vel.length();
    if (!S.air) {
      // edge angle follows steering; lower max edge at low speed
      const maxE = .35 + .6 * ss(2, 12, speed);
      S.edge += (input.steer * maxE - S.edge) * Math.min(1, dt * (input.steer ? 7 : 5));
      // board yaw: carve radius ~ v² / (g tan edge); pivot when slow
      const carveW = G * Math.tan(S.edge) / Math.max(speed, 3.5);
      const pivot = input.steer * 1.6 * (1 - ss(2, 7, speed));
      S.h += (clamp(carveW, -2.3, 2.3) + pivot) * dt;
      // braking: swing the board across the fall line on the heel edge
      S.brake += ((input.brake ? 1 : 0) - S.brake) * Math.min(1, dt * 6);
      if (S.brake > .05 && speed > .5) {   // heelside skid: swing the nose to the toe side of travel
        const vh = Math.atan2(S.vel.x, S.vel.z) + Math.PI / 2; let d = vh - S.h; d = Math.atan2(Math.sin(d), Math.cos(d));
        S.h += d * Math.min(1, dt * 5 * S.brake); S.edge += (-.45 - S.edge) * Math.min(1, dt * 6 * S.brake);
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
        const grip = (S.brake > .1 ? .35 : 5.5 + Math.abs(S.edge) * 7) * (S.onPiste ? 1 : .7);
        const k = Math.min(1, grip * dt / Math.max(ang, 1e-3));
        vd.lerp(target, k).normalize();
        const slip = Math.sin(Math.min(ang, Math.PI / 2));
        let nv = v - (slip * 2.2 + S.brake * 7.5) * dt * Math.min(v, 12) * .35;
        // snow friction + air drag
        const mu = S.onPiste ? .045 : .1;
        nv -= (mu * G * n.y + (S.tuck > .5 ? .0028 : .0042) * nv * nv) * dt;
        S.vel.copy(vd).multiplyScalar(Math.max(0, Math.min(nv, 27)));
      }
      if (speed < 3.2 && !input.brake && S.mode === 'ride') { const fp2 = fwd.clone().addScaledVector(n, -fwd.dot(n)).normalize(); S.vel.addScaledVector(fp2, 1.6 * dt); S.skate = 1; } else S.skate = 0;
      S.pos.addScaledVector(S.vel, dt);
      const h2 = T.heightAt(S.pos.x, S.pos.z);
      if (S.pos.y > h2 + .06 && S.vel.y > -.5) { S.air = true; S.airT = 0; }
      else { S.pos.y = h2; }
      // ollie
      if (input.pop) { S.vel.addScaledVector(n, 3.4 + S.charge * 2.2); S.air = true; S.airT = 0; S.pos.y += .05; input.pop = false; S.charge = 0; S.events.push('pop'); }
    } else {
      S.airT += dt;
      S.vel.y -= G * dt; S.vel.multiplyScalar(1 - .0035 * S.vel.length() * dt);
      S.edge *= Math.max(0, 1 - dt * 2); S.h += input.steer * 1.2 * dt;     // small air steering
      S.pos.addScaledVector(S.vel, dt);
      const h2 = T.heightAt(S.pos.x, S.pos.z);
      if (S.pos.y <= h2) {
        S.pos.y = h2; S.air = false; T.normalAt(S.pos.x, S.pos.z, n);
        const vn = S.vel.dot(n); S.vel.addScaledVector(n, -vn);
        const vd = S.vel.clone().normalize(), f2 = new V3(Math.sin(S.h), 0, Math.cos(S.h)), bad = Math.abs(vd.x * f2.z - vd.z * f2.x);
        if (S.airT > .35) S.events.push({ land: S.airT, hard: -vn });
        if (bad > .85 && S.vel.length() > 6) wipeout();
      }
    }
    // trees: trunk collision
    if (trees) for (const t of trees.nearby(S.pos.x, S.pos.z)) {
      const dx = S.pos.x - t.x, dz = S.pos.z - t.z, r = (t.dwarf ? .9 : .45) * t.s + .3;
      if (dx * dx + dz * dz < r * r && S.pos.y < t.y + 8 * t.s) { if (S.vel.length() > 5) wipeout(); else { const d = Math.hypot(dx, dz) || 1; S.pos.x = t.x + dx / d * r; S.pos.z = t.z + dz / d * r; } }
    }
  }
  function wipeout() { S.wipe = 1.6; S.vel.y += 2.5; S.events.push('wipe'); }

  function sync(dt, T) {
    const n2 = T.normalAt(S.pos.x, S.pos.z, new V3(), 1.2);
    const upv = S.air ? new V3(0, 1, 0).lerp(n2, ss(.6, 0, S.airT) * .6 + .4) : n2;
    const yaw = new Q().setFromAxisAngle(up, S.h);
    const align = new Q().setFromUnitVectors(up, upv);
    root.quaternion.slerp(align.multiply(yaw), Math.min(1, dt * 14));
    root.position.copy(S.pos);
    tilt.rotation.set(0, 0, 0); tilt.rotation.z = -S.edge * .72;
    if (S.wipe > 0) { tilt.rotation.x = Math.sin(S.spin) * .8; tilt.rotation.z = Math.cos(S.spin * .7) * 1.2; tilt.position.y = .3 * Math.abs(Math.sin(S.spin)); }
    else tilt.position.y = 0;
  }
  function setStart(T, p, h) { S.pos.copy(p); S.pos.y = T.heightAt(p.x, p.z); S.vel.set(0, 0, 0); S.h = h; S.edge = 0; S.air = false; S.wipe = 0; sync(1, T); }
  S.events = [];
  return { S, root, tilt, model: m, board: b, binds, mug, pose, step, sync, setStart, bones: B, deckTop };
}
