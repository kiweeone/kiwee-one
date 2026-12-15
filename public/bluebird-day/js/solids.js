import * as THREE from 'three';

// Every building becomes solid: its roof is a height map you can land on and ride (found by casting rays down onto
// the model), and its walls stop you – riding into one is a crash.  Open structures (lift terminals, the gondola
// stations, the Express base) list their solid parts explicitly so you can still ride under them to board.
const STEP = 1.1;     // world metres between roof samples
export function addSolids(T, items) {
  T.roofs = T.roofs || []; T.walls = T.walls || []; T.solidHash = T.solidHash || new Map();
  const rc = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3(), inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), bb = new THREE.Box3(), wb = new THREE.Box3();
  const added = [];
  for (const it of items) {
    const g = it.g; if (!g) continue; g.updateMatrixWorld(true); inv.copy(g.matrixWorld).invert();
    const s = g.getWorldScale(new THREE.Vector3()).x, meshes = [], box = new THREE.Box3();
    g.traverse(m => {
      if (!m.isMesh || m.isInstancedMesh || m.userData.noSolid || !m.visible || m.material?.transparent) return;
      const geo = m.geometry; if (!geo.boundingBox) geo.computeBoundingBox();
      wb.copy(geo.boundingBox).applyMatrix4(m.matrixWorld); const sx = wb.max.x - wb.min.x, sz = wb.max.z - wb.min.z;
      if (Math.min(sx, sz) < .35) return;   // posts, poles, rails, antennas, signs, window frames: not something you land on
      meshes.push(m); rel.multiplyMatrices(inv, m.matrixWorld); bb.copy(geo.boundingBox).applyMatrix4(rel); box.union(bb);
    });
    if (!meshes.length || box.isEmpty()) continue;
    const st = STEP / s, nx = Math.max(2, Math.ceil((box.max.x - box.min.x) / st) + 1), nz = Math.max(2, Math.ceil((box.max.z - box.min.z) / st) + 1);
    const top = new Float32Array(nx * nz).fill(NaN), solid = new Uint8Array(nx * nz);
    rc.far = (box.max.y - box.min.y) * s + 6;
    for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) {
      const lx = box.min.x + j * st, lz = box.min.z + i * st; o.set(lx, box.max.y + 2 / s, lz).applyMatrix4(g.matrixWorld);
      rc.set(o, down); const h = rc.intersectObjects(meshes, false); if (!h.length) continue;
      const y = h[0].point.y, gr = T.heightAt(o.x, o.z); if (y < gr + .35) continue;
      top[i * nx + j] = y; if (it.mode !== 'open' && y > gr + 1.2) solid[i * nx + j] = 1;
    }
    // frame: centre + axes of the local box in world space
    const c = new THREE.Vector3((box.min.x + box.max.x) / 2, 0, (box.min.z + box.max.z) / 2).applyMatrix4(g.matrixWorld), ax = new THREE.Vector3(1, 0, 0).transformDirection(g.matrixWorld), n = Math.hypot(ax.x, ax.z);
    const F = { cx: c.x, cz: c.z, ux: ax.x / n, uz: ax.z / n, hu: (box.max.x - box.min.x) / 2 * s, hv: (box.max.z - box.min.z) / 2 * s };
    const cell = (u, v) => [(u + F.hu) / STEP, (v + F.hv) / STEP];
    const topAt = (u, v) => {
      const [fj, fi] = cell(u, v); if (fj < 0 || fi < 0 || fj > nx - 1 || fi > nz - 1) return -Infinity;
      const j = Math.min(nx - 2, fj | 0), i = Math.min(nz - 2, fi | 0), tj = fj - j, ti = fi - i, k = i * nx + j, a = top[k], b = top[k + 1], cc = top[k + nx], d = top[k + nx + 1];
      if (a === a && b === b && cc === cc && d === d) return (a * (1 - tj) + b * tj) * (1 - ti) + (cc * (1 - tj) + d * tj) * ti;
      const q = top[Math.round(fi) * nx + Math.round(fj)]; return q === q ? q : -Infinity;
    };
    const bins = new Map(); for (const y of top) if (y === y) { const k = Math.round(y * 2); bins.set(k, (bins.get(k) || 0) + 1); }
    let my = 0, bc = -1; for (const [k, c] of bins) if (c > bc || (c === bc && k / 2 > my)) { bc = c; my = k / 2; }   // the biggest roof surface (by area), not an odd tall bit
    let su = 0, sv = 0, sn = 0;
    for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) if (Math.abs(top[i * nx + j] - my) < 1.5) { su += j * STEP - F.hu; sv += i * STEP - F.hv; sn++; }
    const hi = { u: su / sn, v: sv / sn, y: my, x: F.cx + su / sn * F.ux - sv / sn * F.uz, z: F.cz + su / sn * F.uz + sv / sn * F.ux };   // the main (highest) roof
    const roof = { ...F, g, kind: it.kind, name: it.name, top: topAt, hi }; T.roofs.push(roof); added.push(roof);
    if (it.mode !== 'open') { const w = { ...F, g, test: (u, v, y) => { const [fj, fi] = cell(u, v), k = Math.round(fi) * nx + Math.round(fj); return fj >= 0 && fi >= 0 && fj <= nx - 1 && fi <= nz - 1 && solid[k] === 1 && y < top[k] - .9; },
      clear: (x, z, rad) => { let n = 0; for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) { const k = i * nx + j; if (!solid[k]) continue; const u = j * STEP - F.hu, v = i * STEP - F.hv, wx = F.cx + u * F.ux - v * F.uz, wz = F.cz + u * F.uz + v * F.ux; if ((wx - x) ** 2 + (wz - z) ** 2 < rad * rad) { solid[k] = 0; n++; } } return n; } };
      T.walls.push(w); added.push(w); }
    for (const [x0, x1, z0, z1, y1] of it.walls || []) {   // explicit solid parts of open structures (local coords)
      const cc = new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2).applyMatrix4(g.matrixWorld), oy = new THREE.Vector3().setFromMatrixPosition(g.matrixWorld).y;
      const w = { cx: cc.x, cz: cc.z, ux: F.ux, uz: F.uz, hu: (x1 - x0) / 2 * s, hv: (z1 - z0) / 2 * s, y0: -1e4, y1: oy + y1 * s, g }; T.walls.push(w); added.push(w);
    }
  }
  // spatial hash so the physics only looks at buildings nearby
  for (const e of added) { const r = Math.hypot(e.hu, e.hv); for (let gx = Math.floor((e.cx - r) / 64); gx <= Math.floor((e.cx + r) / 64); gx++) for (let gz = Math.floor((e.cz - r) / 64); gz <= Math.floor((e.cz + r) / 64); gz++) { const k = gx + ',' + gz; if (!T.solidHash.has(k)) T.solidHash.set(k, []); T.solidHash.get(k).push(e); } }
  return added;
}
