// Crazy Downhill: the straight narrow line from below the Yastrebets hut down to the Musala pathway.
import * as THREE from 'three';
const PTS = [[56, 97], [92, 95], [150, 90], [230, 90], [330, 80], [430, 86], [530, 78], [630, 74], [720, 64], [800, 56], [868, 44], [922, 24], [962, -2], [992, -36], [1012, -70]], HW = 5.2;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function addCrazy(world) { const c = new THREE.CatmullRomCurve3(PTS.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal'), n = Math.round(c.getLength() / 7); world.runs.push({ id: 'crazy', key: 'crazy', name: 'Crazy Downhill', name_bg: 'Лудото спускане', color: 'black', link: false, w: HW, pts: c.getSpacedPoints(n).map(v => [v.x, 0, v.z, HW]) }); }
// level the line across the slope and take the small bumps out along it; the big rolls stay
export function shapeCrazy(H, G, world) {
  const run = world.runs.find(r => r.id === 'crazy'), P = run.pts, C = G.cols, at = (x, z) => { const fj = (x - G.x0) / G.step, fi = (z - G.z0) / G.step, j = fj | 0, i = fi | 0, u = fj - j, v = fi - i, q = i * C + j; return (H[q] * (1 - u) + H[q + 1] * u) * (1 - v) + (H[q + C] * (1 - u) + H[q + C + 1] * u) * v; };
  const h = P.map(p => at(p[0], p[2])), y = h.map((_, i) => { const w = Math.min(2, i, P.length - 1 - i); let a = 0; for (let k = -w; k <= w; k++) a += h[i + k]; return a / (2 * w + 1); }); P.forEach((p, i) => p[1] = y[i]);
  const j0 = Math.floor((30 - G.x0) / G.step), j1 = Math.ceil((1050 - G.x0) / G.step), i0 = Math.floor((-110 - G.z0) / G.step), i1 = Math.ceil((130 - G.z0) / G.step), cells = [];
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const x = G.x0 + j * G.step, z = G.z0 + i * G.step; let b = 1e9, a = 0, s = 0; for (let k = 0; k < P.length - 1; k++) { const p = P[k], q = P[k + 1]; if (Math.abs(p[0] - x) > 30) continue; const dx = q[0] - p[0], dz = q[2] - p[2], t = Math.min(1, Math.max(0, ((x - p[0]) * dx + (z - p[2]) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - p[0] - dx * t, z - p[2] - dz * t); if (d < b) { b = d; a = y[k] + (y[k + 1] - y[k]) * t; s = k + t; } }
    if (b > 22) continue; const k = i * C + j, w = (1 - ss(HW, 17, b)) * ss(0, 3, s) * (1 - ss(P.length - 9, P.length - 3, s)); H[k] += (a - H[k]) * w; if (b < HW + 1) cells.push(k); }
  return { maps(runId, dens) { const id = world.runs.indexOf(run) + 1; for (const k of cells) { if (!runId[k]) runId[k] = id; dens[k] = 0; } } };
}
