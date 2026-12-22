// Warm windows and lanterns for the golden hour, Maya's scarf, and wind streaks that show the speed.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function makeLights(T, world, scene) {
  const mats = new Set(); scene.traverse(o => { for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && m.emissive && m.emissive.getHexString() === 'ffb75a') mats.add(m); });
  // lanterns down the last stretch into the village
  const L = []; for (const id of ['yastrebets_1_lower', 'musala_pathway_to_gondola_base']) { const r = world.runs.find(q => q.id === id); if (!r) continue; let acc = 30, s = 1;
    for (let i = 1; i < r.pts.length - 1; i++) { const a = r.pts[i - 1], b = r.pts[i + 1], p = r.pts[i]; acc += Math.hypot(p[0] - a[0], p[2] - a[2]); if (acc < 42) continue; acc = 0; s = -s; const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, o = (r.w * 1.02 + 3.2) * s, x = p[0] - dz / l * o, z = p[2] + dx / l * o; if (T.sample(T.groom, x, z) > 150 || (T.wallAt && T.wallAt(x, z, T.heightAt(x, z) + .1)) || L.some(q => Math.hypot(q[0] - x, q[2] - z) < 26)) continue; L.push([x, T.heightAt(x, z), z, Math.atan2(-dz * -s, dx * -s)]); } }
  if (!L.length) return { update() {} };
  const wood = new THREE.MeshStandardMaterial({ color: '#4a3524', roughness: .9 }), lit = new THREE.MeshStandardMaterial({ color: '#ffe2ae', emissive: '#ffb14a', emissiveIntensity: 0, roughness: .6 });
  const post = mergeGeometries([new THREE.CylinderGeometry(.08, .11, 3.6, 6).translate(0, 1.6, 0), new THREE.BoxGeometry(.9, .09, .09).translate(.38, 3.3, 0), new THREE.ConeGeometry(.3, .2, 4).rotateY(.785).translate(.72, 3.24, 0)]), box = new THREE.BoxGeometry(.26, .36, .26).translate(.72, 2.95, 0);
  const A = new THREE.InstancedMesh(post, wood, L.length), B = new THREE.InstancedMesh(box, lit, L.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,190,96,1)'); gr.addColorStop(.25, 'rgba(255,165,70,.42)'); gr.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), hp = [], pools = [];
  L.forEach(([x, y, z, r], i) => { q.setFromAxisAngle(Y, r); m4.compose(new THREE.Vector3(x, y - .2, z), q, one); A.setMatrixAt(i, m4); B.setMatrixAt(i, m4); const h = new THREE.Vector3(.72, 2.95, 0).applyMatrix4(m4); hp.push(h.x, h.y, h.z);
    const pg = new THREE.PlaneGeometry(15, 15, 8, 8).rotateX(-Math.PI / 2), P = pg.attributes.position; for (let k = 0; k < P.count; k++) { const X = P.getX(k) + h.x, Z = P.getZ(k) + h.z; P.setXYZ(k, X, T.heightAt(X, Z) + .07, Z); } pools.push(pg); });
  A.castShadow = true; const pool = new THREE.Mesh(mergeGeometries(pools), pm); pool.renderOrder = 1; const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3));
  const halo = new THREE.Points(hg, new THREE.PointsMaterial({ map: tex, size: 3.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false })); for (const o of [A, B, pool, halo]) { o.frustumCulled = false; scene.add(o); }
  let last = -1; return { n: L.length, update(y) { const k = 1 - THREE.MathUtils.smoothstep(y, 150, 520); if (Math.abs(k - last) < .004) return; last = k; for (const m of mats) m.emissiveIntensity = .12 + k * 1.5; lit.emissiveIntensity = k * 3; pm.opacity = k * .5; halo.material.opacity = k * .95; pool.visible = halo.visible = k > .01; } };
}

// a knitted scarf: a short chain of points that hangs, trails and flaps with the wind she makes
export function makeScarf(scene) {
  const N = 9, SEG = .095, HW = .062, p = [], o = [], pos = new Float32Array(N * 2 * 3), col = new Float32Array(N * 2 * 3), id = [];
  const g = new THREE.BufferGeometry(); for (let i = 0; i < N; i++) { p.push(new THREE.Vector3()); o.push(new THREE.Vector3()); const c = i % 2 ? [.93, .9, .8] : [.02, .33, .33]; for (let s = 0; s < 2; s++) col.set(c, (i * 2 + s) * 3); }
  for (let i = 0; i < N - 1; i++) { const a = i * 2; id.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(id);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .95 })); m.castShadow = true; m.frustumCulled = false; scene.add(m);
  const v = new THREE.Vector3(), d = new THREE.Vector3(), w = new THREE.Vector3(), t = new THREE.Vector3(); const la = new THREE.Vector3(), mv = new THREE.Vector3(); let T0 = 0, live = false;
  return { mesh: m, update(dt, a, vel, body, show) { m.visible = show; if (!show) { live = false; return; } dt = Math.min(dt, .033); T0 += dt; if (!live || p[0].distanceTo(a) > 3) { for (let i = 0; i < N; i++) { p[i].copy(a); p[i].y -= i * SEG * .9; o[i].copy(p[i]); } live = true; }
    else { mv.copy(a).sub(la); for (let i = 1; i < N; i++) { p[i].add(mv); o[i].add(mv); } } la.copy(a); const sp = vel.length(); w.copy(vel).multiplyScalar(-1); t.set(-vel.z, 0, vel.x).normalize();
    for (let i = 1; i < N; i++) { v.copy(p[i]).sub(o[i]).multiplyScalar(.93); o[i].copy(p[i]); const fl = Math.sin(T0 * (7 + sp * .5) - i * .8) * Math.min(1, sp / 9); p[i].add(v).addScaledVector(w, dt * dt * 1.7).addScaledVector(t, fl * dt * dt * (26 + sp * 4.5)); p[i].y += dt * dt * (-7 + Math.cos(T0 * 9 - i * .9) * sp * 1.5 + sp * .1); }
    for (let k = 0; k < 7; k++) { p[0].copy(a); for (let i = 1; i < N; i++) { d.copy(p[i]).sub(p[i - 1]); const L = d.length() || 1e-3, e = (L - SEG) / L; if (i === 1 || k === 6) p[i].addScaledVector(d, -e); else { p[i].addScaledVector(d, -e * .5); p[i - 1].addScaledVector(d, e * .5); } d.copy(p[i]).sub(body); const y = d.y; d.y = 0; const r = d.length(); const rm = Math.min(.21, .05 + i * .05); if (r < rm && Math.abs(y) < .75) p[i].addScaledVector(d, (rm - r) / (r || 1) * .5); } }
    for (let i = 0; i < N; i++) { d.copy(p[Math.min(N - 1, i + 1)]).sub(p[Math.max(0, i - 1)]).normalize(); v.set(0, 1, 0).addScaledVector(d, -d.y); if (v.lengthSq() < .08) v.copy(t).addScaledVector(d, -d.dot(t)); if (v.lengthSq() < 1e-4) v.set(1, 0, 0); v.normalize().multiplyScalar(HW * (i ? 1 : .8)); for (let s = 0; s < 2; s++) { const j = (i * 2 + s) * 3, q = s ? 1 : -1; pos[j] = p[i].x + v.x * q; pos[j + 1] = p[i].y + v.y * q; pos[j + 2] = p[i].z + v.z * q; } }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals(); } };
}

// snow crystals hanging in the air: still when she's slow, long streaks when she's fast
export function makeStreaks(scene, n) {
  const c = [], pos = new Float32Array(n * 6), g = new THREE.BufferGeometry(), R = 16; for (let i = 0; i < n; i++) c.push(new THREE.Vector3(1e6, 0, 0)); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false }), L = new THREE.LineSegments(g, m); L.frustumCulled = false; L.renderOrder = 4; scene.add(L); const f = new THREE.Vector3();
  return { update(cam, vel, on) { const sp = vel.length(), k = on ? THREE.MathUtils.smoothstep(sp, 9, 30) : 0; L.visible = k > .01; if (!L.visible) return; m.opacity = .1 + k * .5; f.copy(vel).multiplyScalar(1 / sp); const len = .012 + k * .03;
    for (let i = 0; i < n; i++) { const p = c[i], dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z, a = dx * f.x + dy * f.y + dz * f.z; if (a < -2 || dx * dx + dy * dy + dz * dz > R * R * 4.2) { const s = 6 + Math.random() * 26, u = (Math.random() - .5) * 20; p.set(cam.x + f.x * s - f.z * u, cam.y + f.y * s + (Math.random() - .38) * 9, cam.z + f.z * s + f.x * u); }
      const j = i * 6; pos[j] = p.x; pos[j + 1] = p.y; pos[j + 2] = p.z; pos[j + 3] = p.x - vel.x * len; pos[j + 4] = p.y - vel.y * len; pos[j + 5] = p.z - vel.z * len; } g.attributes.position.needsUpdate = true; } };
}
