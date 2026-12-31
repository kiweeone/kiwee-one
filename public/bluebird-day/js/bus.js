// The ski bus ride between the gondola and the Rila slope. Three shots, about as long as the gondola: getting on, along the village street, braking at the other stop.
import * as THREE from 'three';
import { bus } from './sitnyakovo.js';
const V3 = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// the way there and the way back, each ending exactly where the bus waits. The street in the middle is the real one.
export const WAYS = [
  [[1862, -4357.5], [1869, -4356], [1878, -4354.6], [1888, -4353.4], [1896, -4350.5], [1901, -4343], [1901.8, -4330], [1901.7, -4300], [1901.7, -4260], [1901.7, -4222], [1903.5, -4205], [1911, -4194.5], [1925, -4190], [1945, -4185.5], [1965, -4182], [1990, -4180], [2020, -4179.5], [2045, -4182.5], [2068, -4186.5], [2085, -4190.5], [2103, -4198.2], [2116, -4205], [2128, -4209], [2139, -4209.3], [2150, -4208]],
  [[2150, -4208], [2157, -4207.6], [2163.5, -4210.5], [2166, -4216.5], [2162, -4222.5], [2154, -4224], [2142, -4220], [2128, -4212.5], [2116, -4205], [2103, -4198.2], [2085, -4190.5], [2068, -4186.5], [2045, -4182.5], [2020, -4179.5], [1990, -4180], [1965, -4182], [1945, -4185.5], [1925, -4190], [1911, -4194.5], [1903.5, -4205], [1901.7, -4222], [1901.7, -4260], [1901.7, -4300], [1901.8, -4330], [1901.5, -4350], [1897, -4361], [1886, -4367], [1872, -4369.8], [1860, -4370.6], [1852, -4367.5], [1849.4, -4362.5], [1853, -4358.6], [1862, -4357.5]]];
const curve = w => new THREE.CatmullRomCurve3(w.map(p => new V3(p[0], 0, p[1])), false, 'centripetal');
// ploughed side roads for it, in the format of the car road: they start in the middle of the street
export const lanes = () => { const cut = (w, a, b) => { const c = curve(w), L = c.getLength(), n = Math.ceil((b - a) * L / 2.5), o = []; for (let i = 0; i <= n; i++) { const p = c.getPointAt(a + (b - a) * i / n); o.push([p.x, -1000, p.z]); } return o; }, at = (w, x, z) => { const c = curve(w); let b = 0, d = 1e9; for (let i = 0; i <= 600; i++) { const p = c.getPointAt(i / 600), q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; b = i / 600; } } return b; };
  return { w: 4.6, portals: [], lane: true, gaps: [[1864, -4355], [2152, -4205]], pieces: [cut(WAYS[0], 0, at(WAYS[0], 1901.7, -4336)), cut(WAYS[0], at(WAYS[0], 1902, -4214), 1), cut(WAYS[1], 0, at(WAYS[1], 2122, -4209)), cut(WAYS[1], at(WAYS[1], 1901.7, -4344), 1)] }; };

export function makeBusRide({ T, scene, rider, cam, trees, stops, puff, sound, sunDir }) {
  const P = WAYS.map(w => { const c = curve(w); c.arcLengthDivisions = 900; return { c, L: c.getLength() }; }), g = bus(true), U = g.userData; g.visible = false; U.changes = true; scene.add(g);
  const st = { on: false, i: 0, t: 0, s: 0, v: 0, h: 0, pitch: 0, roll: 0, steer: 0, shot: 0, out: 0 }, p = new V3(), q = new V3(), f = new V3(), side = new V3(), from = new V3(), want = new V3(), look = new V3(), lk = new V3(), c0 = new V3(), door = new V3(), W = new V3(), Y = new V3(0, 1, 0); let gear = null, h0 = 0, q0 = new THREE.Quaternion(), fov0 = 60;
  const T1 = 4.9, T2 = 8.9, T3 = 13.2, END = 14.2, V = 11, G0 = 1, GO = 1.75, A = 2.5, STOP = 3.4;   // seconds of the three shots, cruising speed, on board, moving off, braking time
  function place(dt) { const w = P[st.i], u = clamp(st.s / w.L, 0, 1); w.c.getPointAt(u, p); const e = 2.9, a = w.c.getPointAt(clamp((st.s + e) / w.L, 0, 1), f.clone()), b = w.c.getPointAt(clamp((st.s - e) / w.L, 0, 1), q.clone());
    const end = st.i ? stops[0] : stops[1], start = st.i ? stops[1] : stops[0]; let h = Math.atan2(a.x - b.x, a.z - b.z); if (st.s < 4) h = start.g.rotation.y + wrap(h - start.g.rotation.y) * ss(0, 4, st.s); else if (w.L - st.s < 4) h = end.g.rotation.y + wrap(h - end.g.rotation.y) * ss(0, 4, w.L - st.s);
    const fx = Math.sin(h), fz = Math.cos(h), H = (x, z) => T.heightAt(x, z), y1 = H(p.x + fx * e, p.z + fz * e), y0 = H(p.x - fx * e, p.z - fz * e), yl = H(p.x + fz * 1.1, p.z - fx * 1.1), yr = H(p.x - fz * 1.1, p.z + fx * 1.1), k = dt ? Math.min(1, dt * 7) : 1, dh = wrap(h - st.h); st.steer += (clamp(dt ? dh / Math.max(dt, .004) * .55 * (st.v > .3 ? 6 / Math.max(3, st.v) : 0) : 0, -.55, .55) - st.steer) * Math.min(1, dt * 6); st.h = h;
    st.pitch += (-Math.atan2(y1 - y0, 2 * e) - st.pitch) * k; st.roll += (Math.atan2(yl - yr, 2.2) - st.roll) * k; const br = st.brk || 0, tt = st.t;
    g.position.set(p.x, (y0 + y1) / 2 + .02, p.z); g.rotation.set(st.pitch, h, st.roll * .8, 'YXZ'); U.cab.rotation.set(br * .035 + Math.sin(tt * 11) * .0018 * Math.min(1, st.v / 4), 0, -st.steer * st.v * .006 + Math.sin(tt * 7.3) * .004 * Math.min(1, st.v / 6)); U.cab.position.y = Math.sin(tt * 23) * .004 + Math.sin(tt * 9.1) * .008 * Math.min(1, st.v / 5);
    U.wheels.forEach((w, i) => { w.children[0].rotation.x = st.s / .5; if (w.position.z > 0) w.rotation.y = st.steer; }); g.updateMatrixWorld(true); f.set(fx, 0, fz); side.set(-fz, 0, fx); }   // side: to the right of the bus, where the doors are
  const local = (x, y, z, o) => U.cab.localToWorld(o.set(x, y, z));
  function setDoor(k) { U.doors.forEach((d, i) => { d.rotation.y = (i ? 1 : -1) * k * 1.45; }); }
  function sit(dt) { const S = rider.S; S.mode = 'sit'; S.railW = 0; S.vel.set(0, 0, 0); local(-.62 * st.lit, 1.4, 1.06, W); rider.root.position.copy(W); rider.root.quaternion.setFromAxisAngle(Y, st.h - Math.PI / 2); rider.tilt.rotation.set(0, 0, 0); rider.tilt.position.set(0, 0, 0); S.pos.copy(W); rider.pose(dt, { steer: 0 }); }
  const o = { st, g, get pos() { return g.position; } };
  o.start = i => { const S = rider.S; Object.assign(st, { on: true, i, t: 0, s: 0, v: 0, shot: 0, out: 0, brk: 0, steer: 0, snd: 0, off: false }); { const w = P[i], s2 = (i ? w.L - 126 - 46 : 47) + 22; w.c.getTangentAt(s2 / w.L, f); st.lit = sunDir.x * -f.z + sunDir.z * f.x > 0 ? 1 : -1; }   // the street is filmed from the sunny side, and that is where the rider sits
    st.h = stops[i].g.rotation.y; for (const x of stops) x.g.visible = false; g.visible = true; place(0); setDoor(1); from.copy(S.pos); h0 = S.h; S.vel.set(0, 0, 0); S.edge = S.brake = S.charge = 0; S.air = false; S.mode = 'ride'; S.switch = false; c0.copy(cam.position); q0.copy(cam.quaternion); fov0 = cam.fov; sound.start(); };
  o.skip = () => { if (st.on && st.t > .8 && st.t < T3 - .2 && !st.out) st.out = .001; };
  function finish() { st.on = false; g.visible = false; for (const x of stops) x.g.visible = true; if (gear) { gear.parent && gear.parent.remove(gear); gear = null; } setDoor(0); sound.stop(); rider.setGear(true); rider.root.visible = true; rider.S.mode = 'ride'; }
  o.stop = finish;
  // returns how dark the picture is (0..1), or 'done' when the rider stands at the other stop
  o.update = (dt, exit) => { const S = rider.S, w = P[st.i], tall = innerWidth < innerHeight; st.t += dt; const t = st.t; let dark = 0;
    if (st.out) { st.out += dt; if (st.out > .4) { finish(); return 'done'; } dark = Math.min(1, st.out / .36); }
    // where it is
    if (t < T1) { const u = Math.max(0, t - GO); st.v = Math.min(V, A * u); st.s = .5 * A * u * u; st.brk = u > 0 ? -.5 * ss(0, .4, u) * (1 - ss(1.4, 2.6, u)) : 0; st.sh = 1; }
    else if (t < T2) { if (st.sh !== 2) { st.sh = 2; st.fresh = true; } st.v = V; st.s = (st.i ? w.L - 126 - 46 : 47) + (t - T1) * V; st.brk = 0; }
    else { if (st.sh !== 3) { st.sh = 3; st.fresh = true; } const D = STOP, dist = V * D / 2 + .0, u = Math.min(D, t - T2), a = V / D; st.v = V - a * u; st.s = w.L - dist + V * u - .5 * a * u * u; st.brk = u < D ? ss(0, .5, u) : Math.max(0, 1 - (t - T2 - D) * 4) * Math.cos((t - T2 - D) * 9); }
    if (st.fresh) { st.steer = 0; trees.update(w.c.getPointAt(clamp(st.s / w.L, 0, 1), q).x, q.z, true); } place(st.fresh ? 0 : dt); trees.update(g.position.x, g.position.z);
    const near = T3 - .55; setDoor(t < G0 ? 1 : t < GO ? 1 - ss(G0, GO - .1, t) : t > T2 + STOP ? ss(T2 + STOP, near + .1, t) : 0);
    // the rider: over to the door, a seat by the window, out again
    local(-1.7, 0, 3.35, door);
    if (t < G0) { const k = ss(0, .85, t), dh = wrap(Math.atan2(-side.x, -side.z) - h0); S.pos.lerpVectors(from, door, k); S.pos.y = T.heightAt(S.pos.x, S.pos.z); S.h = h0 + dh * ss(0, .6, t); S.vel.set(Math.sin(S.h), 0, Math.cos(S.h)).multiplyScalar(2 * (1 - k)); rider.sync(dt, T); rider.pose(dt, { steer: 0 }); }
    else if (t < near) { if (!st.off) { st.off = true; if (gear) gear.parent.remove(gear); gear = rider.planted(); rider.setGear(false); U.cab.add(gear); gear.position.set(rider.S.skis ? .25 : .1, .85, -5.02); gear.rotation.set(0, rider.S.skis ? Math.PI : Math.PI / 2, 0); sound.door(); } if (!st.snd && t > GO - .15) { st.snd = 1; sound.horn(); } sit(dt); }
    else { if (st.off) { st.off = false; if (gear) { gear.parent.remove(gear); gear = null; } rider.setGear(true); S.mode = 'ride'; sound.door(); } const k = ss(near, END - .1, t); W.copy(door).lerp(exit.p, k); S.pos.copy(W); S.pos.y = T.heightAt(W.x, W.z); const h1 = Math.atan2(side.x, side.z); S.h = h1 + wrap(exit.h - h1) * ss(.25, 1, k); S.vel.set(Math.sin(S.h), 0, Math.cos(S.h)).multiplyScalar(1.6 * Math.sin(Math.PI * k)); rider.sync(dt, T); rider.pose(dt, { steer: 0 }); }
    // wheels throw a little snow, the exhaust smokes in the cold
    if (st.v > 2 && Math.random() < dt * 34) for (const x of [-1.1, 1.1]) puff(g.localToWorld(W.set(x, .12, -3.5)).clone(), new V3(-f.x * st.v * .1, .5 + Math.random() * .5, -f.z * st.v * .1), 1, .5, .9, .5);
    if (Math.random() < dt * (st.v < 1 ? 7 : 12)) puff(g.localToWorld(W.set(.95, .5, -4.85)).clone(), new V3(-f.x * (1 + st.v * .15), .35, -f.z * (1 + st.v * .15)), 1, .15, 1.1, .4);
    sound.engine(st.v, t > GO - .3 && st.brk <= 0 ? 1 : 0);
    // the camera
    const B = g.position; let fov = tall ? 62 : 46;
    if (st.sh === 1) { const k = tall ? 1.25 : 1; want.copy(stops[st.i].g.position).addScaledVector(o.F0 || f, 0); const a = stops[st.i].g.rotation.y; want.x += -Math.cos(a) * 9.8 * k + Math.sin(a) * 7.6 * k; want.z += Math.sin(a) * 9.8 * k + Math.cos(a) * 7.6 * k; want.y = Math.max(T.heightAt(want.x, want.z) + 1.7, B.y + 1.5); lk.copy(B).addScaledVector(f, .8).setY(B.y + 1.55);
      if (t < 1.1) { const u = ss(0, 1.1, t); cam.position.lerpVectors(c0, want, u); cam.position.y = Math.max(cam.position.y, T.heightAt(cam.position.x, cam.position.z) + 1.2); cam.lookAt(lk); const e = cam.quaternion.clone(); cam.quaternion.slerpQuaternions(q0, e, ss(0, .7, t)); fov = fov0 + (fov - fov0) * u; look.copy(lk); }
      else { cam.position.copy(want); look.lerp(lk, Math.min(1, dt * 5)); cam.lookAt(look); fov -= ss(3, T1, t) * 7; } }
    else if (st.sh === 2) { const u = (t - T1) / (T2 - T1); want.copy(B).addScaledVector(side, st.lit * ((tall ? 6.6 : 5.2) - u * 1.1)).addScaledVector(f, 4.4 - u * 2.4).setY(B.y + 2.35 - u * .1); want.y = Math.max(want.y, T.heightAt(want.x, want.z) + 1.1); cam.position.copy(want); cam.position.y += Math.sin(t * 7) * .008; lk.copy(B).addScaledVector(f, 1.15 + (1 - u) * .3).addScaledVector(side, .4 * st.lit).setY(B.y + 2.12); cam.lookAt(lk); fov = tall ? 56 : 44; }
    else { const E = stops[1 - st.i].g, a = E.rotation.y, k = tall ? 1.2 : 1; want.set(E.position.x - Math.cos(a) * 7.4 * k + Math.sin(a) * 9 * k, 0, E.position.z + Math.sin(a) * 7.4 * k + Math.cos(a) * 9 * k); want.y = Math.max(T.heightAt(want.x, want.z) + 1.9, E.position.y + 1.6); lk.copy(B).addScaledVector(f, 1.6 * ss(T2 + 1.5, T3 - 1, t)).setY(B.y + 1.5); const out = ss(near, END, t); if (out > 0) { lk.lerp(W.copy(S.pos).setY(S.pos.y + 1), out); } if (st.fresh) look.copy(lk); look.lerp(lk, Math.min(1, dt * (out > 0 ? 11 : 6))); cam.position.copy(want);
      if (out > 0) { q.set(S.pos.x - Math.sin(exit.h) * 5.4, 0, S.pos.z - Math.cos(exit.h) * 5.4); q.y = Math.max(S.pos.y + 2.4, T.heightAt(q.x, q.z) + 1.4); cam.position.lerp(q, ss(.1, 1, out) * .55); } cam.lookAt(look); fov = tall ? 60 : 48; }
    cam.fov = fov; cam.updateProjectionMatrix(); st.fresh = false;
    if (t >= END && !st.out) { finish(); return 'done'; }
    return dark; };
  return o;
}
