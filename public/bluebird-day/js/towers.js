// Steel lattice towers of the Yastrebets gondola, after the photo of the one at the top station: four legs with cross bracing, a truss across the line,
// a row of wheels under each cable, small frames over them, a ladder. Every tower is built to its own height, so nothing is stretched.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), A = new THREE.Vector3(), B = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3(), N0 = new THREE.Vector3();
export function kit() {   // collects plain steel bars and wheels into one light mesh
  const P = [], N = [], C = [], c = new THREE.Color(); let mx = new THREE.Matrix4(); const p = new THREE.Vector3();
  const tri = (a, b, d, n) => { for (const q of [a, b, d]) { P.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z); C.push(c.r, c.g, c.b); } };
  const o = {
    at(m) { mx = m; return o; },
    bar(a, b, w, col = '#747c83', h = w) {   // a bar from a to b with a w × h section
      c.set(col); A.copy(a).applyMatrix4(mx); B.copy(b).applyMatrix4(mx); const d = B.clone().sub(A); if (d.lengthSq() < 1e-6) return o; U.crossVectors(d, Math.abs(d.y) > .95 * d.length() ? N0.set(1, 0, 0).transformDirection(mx) : N0.set(0, 1, 0)).normalize(); W.crossVectors(U, d).normalize();
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => U.clone().multiplyScalar(i * w / 2).addScaledVector(W, j * h / 2)); for (let k = 0; k < 4; k++) { const a0 = q[k], b0 = q[(k + 1) % 4], n = a0.clone().add(b0).normalize(), a1 = A.clone().add(a0), a2 = A.clone().add(b0), b1 = B.clone().add(a0), b2 = B.clone().add(b0); if (new THREE.Vector3().crossVectors(a2.clone().sub(a1), b1.clone().sub(a1)).dot(n) > 0) { tri(a1, a2, b1, n); tri(a2, b2, b1, n); } else { tri(a1, b1, a2, n); tri(a2, b1, b2, n); } } return o; },
    wheel(x, y, z, r, th = .1, seg = 10, col = '#c3c9ce', rim = '#2c3035') {   // turns about x: a light disc with a dark rubber rim
      const R = [], ax = N0.set(1, 0, 0).transformDirection(mx).clone(); for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2; R.push([Math.cos(a) * r, Math.sin(a) * r]); } const pt = (dx, u) => p.set(x + dx, y + u[0], z + u[1]).clone().applyMatrix4(mx), O = pt(0, [0, 0]);
      for (let k = 0; k < seg; k++) { const a = R[k], b = R[(k + 1) % seg]; c.set(rim); const n = pt(0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]).sub(O).normalize(); tri(pt(-th / 2, a), pt(-th / 2, b), pt(th / 2, a), n); tri(pt(-th / 2, b), pt(th / 2, b), pt(th / 2, a), n);
        c.set(col); for (const s of [-1, 1]) { const m = ax.clone().multiplyScalar(s), h = pt(s * th / 2, [0, 0]); s > 0 ? tri(h, pt(th / 2, a), pt(th / 2, b), m) : tri(h, pt(-th / 2, b), pt(-th / 2, a), m); } } return o; },
    block(x, y, z, w, h, d, col) { return o.bar(V(x, y - h / 2, z), V(x, y + h / 2, z), w, col, d).cap(x, y + h / 2, z, w, d, col); },
    cap(x, y, z, w, d, col) { c.set(col); const n = N0.set(0, 1, 0).clone(), q = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([i, j]) => V(x + i * w / 2, y, z + j * d / 2).applyMatrix4(mx)); tri(q[0], q[1], q[2], n); tri(q[0], q[2], q[3], n); return o; },
    // four-legged lattice between two rectangles: a and b = [centre, half width, half depth]
    mast(a, b, leg = .13, br = .07, step = 1.5, col = '#6c747b') { const L = a[0].distanceTo(b[0]), n = Math.max(3, Math.round(L / step)), K = [[-1, -1], [1, -1], [1, 1], [-1, 1]], at = (t, k) => V(a[0].x + (b[0].x - a[0].x) * t + K[k][0] * (a[1] + (b[1] - a[1]) * t), a[0].y + (b[0].y - a[0].y) * t, a[0].z + (b[0].z - a[0].z) * t + K[k][1] * (a[2] + (b[2] - a[2]) * t));
      for (let k = 0; k < 4; k++) o.bar(at(0, k), at(1, k), leg, col); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const f = (i + k) % 2, q = (k + 1) % 4; o.bar(at(i / n, f ? k : q), at((i + 1) / n, f ? q : k), br, col); if (i) o.bar(at(i / n, k), at(i / n, q), br * .85, col); } return o; },
    // truss along x: two chords front and back, zigzag between them
    truss(x0, x1, y, h, d, n, col = '#6c747b') { for (const z of [-d / 2, d / 2]) { o.bar(V(x0, y, z), V(x1, y, z), .12, col).bar(V(x0, y - h, z), V(x1, y - h, z), .12, col); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; o.bar(V(x, y, z), V(x, y - h, z), .07, col); if (i < n) { const e = x0 + (x1 - x0) * (i + 1) / n; i < n / 2 ? o.bar(V(x, y - h, z), V(e, y, z), .07, col) : o.bar(V(x, y, z), V(e, y - h, z), .07, col); } } } for (let i = 0; i <= n; i += 2) { const x = x0 + (x1 - x0) * i / n; o.bar(V(x, y, -d / 2), V(x, y, d / 2), .07, col); } return o; },
    // a train of wheels under the cable at x, tilted with it: slope = rise per metre along z; out = +1 / -1 points away from the mast
    sheaves(x, y, slope, out, k = 6, r = .24) { const s = .56, y0 = y - r; for (let i = 0; i < k; i++) { const z = (i - (k - 1) / 2) * s; o.wheel(x, y0 + z * slope - Math.abs(z) * .03, z, r); } const e = k * s / 2; o.bar(V(x - out * .13, y0 - e * slope, -e), V(x - out * .13, y0 + e * slope, e), .07, '#565d64', .2);
      for (const z of [-e * .5, e * .5]) o.bar(V(x - out * .13, y0 + z * slope, z), V(x - out * .5, y0 - .32, z * .55), .1, '#565d64'); return o; },
    mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; },
    get tris() { return P.length / 9; } };
  return o;
}
export const steelMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .35 });
// one tower: foot at y = 0, the cables at height h and x = ±R; z runs along the line. low = height of the ground around the foot
export function tower(K, m, h, R, slope) {
  const st = '#6c747b', yT = h - .62; K.at(m); K.block(0, -.35, 0, 2.7, 1.5, 2.7, '#a9a8a3');
  K.mast([V(0, .3, 0), .92 + h * .006, .92 + h * .006], [V(0, yT - .5, 0), .36, .36], .14, .075, 1.45); K.truss(-R + .42, R - .42, yT, .5, .72, 8);
  for (const s of [-1, 1]) { K.sheaves(s * R, h - .02, slope, s); K.bar(V(s * (R - .5), yT, .36), V(s * (R - .62), h + .95, .36), .07, st).bar(V(s * (R - .5), yT, -.36), V(s * (R - .62), h + .95, -.36), .07, st).bar(V(s * (R - .62), h + .95, -.5), V(s * (R - .62), h + .95, .5), .08, st).bar(V(s * (R - .62), h + .95, 0), V(s * (R + .12), h + 1.12, 0), .08, st); }   // lifting frames
  for (const z of [-.62, .62]) K.bar(V(-R + .5, yT + .05, z), V(R - .5, yT + .05, z), .34, '#8f979d', .04).bar(V(-R + .7, yT + 1, z * 1.25), V(R - .7, yT + 1, z * 1.25), .04, '#8f979d'); for (const x of [-R + .7, 0, R - .7]) for (const z of [-.775, .775]) K.bar(V(x, yT + .05, z), V(x, yT + 1, z), .04, '#8f979d');   // catwalks and rails
  const w0 = .92 + h * .006 + .1; for (const x of [-.2, .2]) K.bar(V(x, 1.6, w0 - .1), V(x, yT, .5), .04, '#9aa1a7'); for (let y = 1.9; y < yT - .2; y += .55) { const t = (y - 1.6) / (yT - 1.6), z = w0 - .1 + (.5 - w0 + .1) * t; K.bar(V(-.2, y, z), V(.2, y, z), .03, '#9aa1a7'); }   // ladder
}
// yellow plates with the tower numbers, all in one texture
export function plates(list) {
  const cols = 8, rows = Math.ceil(list.length / cols), cv = document.createElement('canvas'), S = 64; cv.width = cols * S; cv.height = rows * S; const c = cv.getContext('2d'); c.fillStyle = '#f2c200'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = '#1b1b1b'; c.font = '900 40px Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const P = [], T = [], N = []; list.forEach(({ m, z, y }, i) => { const u = i % cols, v = i / cols | 0; c.fillText(String(i + 1), u * S + S / 2, v * S + S / 2 + 3); for (const s of [-1, 1]) { const n = V(0, 0, s).transformDirection(m), q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; for (const [a, b] of q) { const p = V(a * s * .34, y + b * .34, s * z).applyMatrix4(m); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); T.push((u + (a + 1) / 2) / cols, 1 - (v + (1 - b) / 2) / rows); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: .7 }));
}
