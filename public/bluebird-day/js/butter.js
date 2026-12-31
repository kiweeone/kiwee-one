// Butters: tricks on the snow, without a jump. The weight goes onto one end of the board (or the ski tips), the other end lifts, and
// from there you can turn round on it. Held as long as the button is held; let go and the board swings back into line by itself.
// Everything the body needs is S.bp: -1 = pressing the tail, 1 = pressing the nose, 0 = flat.
import { clamp } from './rig.js';
const TAU = Math.PI * 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), G = 9.81;
export const wants = i => !!i.butter && (!!i.press || Math.abs(i.steer) > .3);
const begin = (S, i) => { const back = S.switch ? -1 : 1; S.bu = { press: i.press, end: i.press * back, sw: S.switch, t: 0, acc: 0, w: 0, out: false }; S.brake = S.tuck = 0; S.events.push('press'); };
const done = (S, x = {}) => { const b = S.bu; S.bu = null; if (b) S.events.push({ butter: b.press > 0 ? 'nose' : b.press < 0 ? 'tail' : 'flat', t: b.t, spin: Math.floor(Math.abs(b.acc) / Math.PI + .3) * 180, dir: Math.sign(b.acc), sw: b.sw, ...x }); };
export function stop(S) { S.bu = S.bhop = null; S.bp = 0; }
// one step on the snow. n: the slope's normal. Gives back false when there is nothing to do and she simply rides
export function butter(dt, S, i, n, speed, pow) {
  if (!S.bu) { S.bp = Math.abs(S.bp || 0) < .01 ? 0 : S.bp - S.bp * Math.min(1, dt * 10); if (!wants(i) || speed < 1.2 || S.pm) return false; begin(S, i); }
  let b = S.bu; const flat = !b.press;
  if (!b.out) {
    if (!wants(i) || speed < .8) b.out = true;
    else if (flat && i.press) { b.press = i.press; b.end = i.press * (Math.cos(S.h - Math.atan2(S.vel.x, S.vel.z)) < 0 ? -1 : 1); }   // from a flat spin onto the nose or the tail
    else if (!flat && i.press && i.press !== b.press) { done(S); S.switch = Math.cos(S.h - Math.atan2(S.vel.x, S.vel.z)) < 0; begin(S, i); b = S.bu; }   // from the nose over to the tail: a new trick
  }
  // turning round on the pressed end; when it is let go, on to the nearest line, the way it was turning
  if (!b.out) b.w += (i.steer * 5.4 - b.w) * Math.min(1, dt * 7);
  else { let d = wrap(Math.atan2(S.vel.x, S.vel.z) - S.h); if (Math.abs(d) > Math.PI / 2) d -= Math.sign(d) * Math.PI; if (Math.abs(b.w) > 1.2 && d * b.w < 0 && Math.PI - Math.abs(d) < 2) d += Math.sign(b.w) * Math.PI; b.w = Math.sign(d) * clamp(Math.abs(d) * 9, 1.5, 7.5); if (Math.abs(d) < Math.abs(b.w) * dt) { b.w = d / dt; b.end2 = true; } }
  S.h += b.w * dt; b.acc += b.w * dt; if (Math.abs(S.h) > 1e4) S.h %= TAU;
  if (!b.out) b.t += dt; S.bp += ((b.out ? 0 : b.end) - S.bp) * Math.min(1, dt * (b.out ? 8 : 9));
  // the body keeps going where it was going: gravity, a little more friction than riding
  S.edge += (i.steer * .16 - S.edge) * Math.min(1, dt * 7); S.brake *= Math.max(0, 1 - dt * 8); S.skate = 0;
  const gx = G * n.y * n.x, gy = -G + G * n.y * n.y, gz = G * n.y * n.z; S.vel.x += gx * dt; S.vel.y += gy * dt; S.vel.z += gz * dt; S.vel.addScaledVector(n, -S.vel.dot(n));
  const v = S.vel.length(), side = Math.abs(Math.sin(S.h - Math.atan2(S.vel.x, S.vel.z))); if (v > .05) S.vel.multiplyScalar(Math.max(0, v - ((pow > .5 ? .06 : .042) * G * n.y + .0031 * v * v + side * .9) * dt) / v);
  if (b.end2) done(S); return true;
}
// off the snow while still pressing. Popped with a jump: the butter ends here. Over a bump: only a short hop belongs to the butter,
// it goes on after the landing; in the air for longer it was a take-off and the butter is counted
export const leave = (S, pop) => { if (!S.bu) return; if (pop) done(S, { pop }); else { S.bhop = S.bu; S.bu = null; } };
export const inAir = S => { if (S.bhop && S.airT > .45) { S.bu = S.bhop; S.bhop = null; done(S); } };
export const touch = S => { if (!S.bhop) return false; S.bu = S.bhop; S.bhop = null; S.bu.acc += S.spinAcc; return true; };
export const NAMES = { nose: ['Nose press', 'Nose butter'], tail: ['Tail press', 'Tail butter'], flat: ['', 'Flat spin'] };
export function score(e) { const k = e.spin / 180; if (e.t < .45 && !e.spin || e.butter === 'flat' && !e.spin) return null;
  const way = e.spin ? (e.dir > 0 ? 'Frontside ' : 'Backside ') : '', nm = NAMES[e.butter][e.spin ? 1 : 0], name = (e.sw ? 'Switch ' : '') + (e.sw || !e.spin ? '' : way) + (e.spin || e.sw ? nm.toLowerCase() : nm) + (e.spin ? ' ' + e.spin : '');
  return { name: name[0].toUpperCase() + name.slice(1), pts: Math.round((e.butter === 'flat' ? 0 : 50 + Math.min(4, e.t) * 70) + Math.min(k, 4) * 80 + Math.max(0, k - 4) * 25), n: e.spin }; }
