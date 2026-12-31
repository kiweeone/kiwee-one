// A real fall. The board catches, the body tips over it in the direction of travel and smacks into the snow; at speed it goes
// head over heels once more. Then it slides, lies there for a moment, pushes itself up and stands again.
// Everything follows from two numbers, so a friend's phone can draw the same fall: S.wipe (seconds left) and S.spin (side × (1 + tumbles)).
import { clamp, ss } from './rig.js';
export const FALL = 2.15, T1 = [.36, .3], T2 = 1.02, UP = 1.42;
const H90 = Math.PI / 2, TAU = Math.PI * 2;
export function fall(S) {
  const t = clamp(FALL - S.wipe, 0, FALL), side = S.spin < 0 ? -1 : 1, n = Math.abs(S.spin) >= 1.5 ? 1 : 0, t1 = T1[n], end = H90 + n * TAU;
  let a, tip = 0, roll = 0;
  if (t < t1) { const u = t / t1; a = H90 * u * u; tip = 1; }
  else if (n && t < T2) { const u = (t - t1) / (T2 - t1); a = H90 + TAU * (1 - (1 - u) ** 1.55); roll = Math.sin(Math.PI * u) ** .6; }
  else { const q = t - (n ? T2 : t1); a = end - .16 * Math.exp(-7 * q) * Math.abs(Math.sin(q * 10)); }
  const up = ss(UP, FALL - .06, t); a -= H90 * up;
  const rise = t > UP ? Math.sin(Math.PI * clamp((t - UP) / (FALL - .06 - UP))) : 0, q = Math.max(0, t - t1), whip = Math.exp(-6 * q) * Math.cos(q * 13) * (t > t1 ? 1 : 0);
  return { t, side, n, a, tip, roll, up, rise, whip, lie: clamp(1 - tip - roll - Math.max(up, rise)), curl: tip ? .1 - .08 * (t / t1) : .13 + roll * .24 + rise * .3 - up * .02, down: t >= t1 && t < UP + .25 };
}
export const hits = n => n ? [T1[1], T1[1] + .361 * (T2 - T1[1]), T2] : [T1[0]];   // when the body meets the snow: chest, back, chest
// lay the body down around the hips. hp = how high the hips are above the board right now
export function lay(S, tilt, F, hp = .74) {
  const s = Math.sin(F.a), c = Math.cos(F.a), h = .15 + (c > 0 ? hp - .15 : .36) * Math.abs(c) ** 1.25, k = 1 - ss(.25, 1.1, F.t);   // first the feet stay and the body goes over them, later the feet come in under the body
  tilt.rotation.set(0, 0, -F.side * F.a); tilt.position.set(F.side * hp * s * (k - 1) + 0, h - hp * c, 0);
}
