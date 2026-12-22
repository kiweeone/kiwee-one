// The survey data is stored at half scale. K = 2 puts the mountain at its true size (1 unit = 1 m), like Maya, the trees and the buildings already are.
export const K = 2;
export function scaleWorld(w) {
  if (w.scaled) return w; w.scaled = true; const P = p => { p[0] *= K; p[1] *= K; p[2] *= K; if (p.length > 3) p[3] *= K; return p; };
  // keep the same number of points per metre along runs, roads and the hike (smooth midpoints)
  const dense = a => { a.forEach(P); const o = []; for (let i = 0; i < a.length; i++) { o.push(a[i]); if (i < a.length - 1) { const p = a[Math.max(0, i - 1)], q = a[i], r = a[i + 1], s = a[Math.min(a.length - 1, i + 2)]; const m = [0, 1, 2].map(k => (9 * (q[k] + r[k]) - p[k] - s[k]) / 16); if (q.length > 3) m.push((q[3] + r[3]) / 2); o.push(m); } } return o; };
  w.WS *= K;
  const g = w.grid; g.x0 *= K; g.z0 *= K; g.step *= K; g.yq *= K; w.lakeStep = g.step;
  // p[3] = half the groomed width at that point, in metres, measured on satellite images; r.w = typical half width; minor = narrow forest road
  for (const r of w.runs) { r.pts = dense(r.pts); r.w *= r.id === 'musala_freeride' ? 1.5 : K; r.minor = r.link && !/992158|99543|659859|93964[56]/.test(r.id); for (const p of r.pts) if (p.length < 4) p.push(r.w); }
  for (const l of Object.values(w.lifts)) l.path.forEach(P);
  for (const r of w.roads || []) { r.pieces = r.pieces.map(dense); for (const p of r.portals) { p.x *= K; p.z *= K; p.y *= K; p.top *= K; } }
  for (const n of Object.values(w.nodes)) P(n);
  for (const p of w.peaks) { p.x *= K; p.z *= K; }
  const b = w.backdrop; for (const k of ['x0', 'z0', 'dx', 'dz']) b[k] *= K; b.y = b.y.map(v => v * K);
  const m = w.musala; if (m) { P(m.summit); for (const o of [m.station, m.hut, m.shelter]) { o.x *= K; o.z *= K; o.y *= K; } m.hut.s = 1; m.hike = dense(m.hike); for (const l of m.lakes) { l.c = l.c.map(v => v * K); l.y *= K; l.x0 *= K; l.z0 *= K; } }
  return w;
}
