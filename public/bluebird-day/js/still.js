// Houses are built from dozens of small parts. Once the roofs and walls are worked out, melt each house into one piece per material:
// it looks the same, but the graphics chip gets a handful of draw calls instead of a hundred.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const plain = a => a.type === 'MeshStandardMaterial' && !a.map && !a.emissiveMap && !a.normalMap && !a.roughnessMap && !a.alphaMap && !a.alphaTest && !a.polygonOffset && a.emissive.getHex() === 0 && a.onBeforeCompile === THREE.Material.prototype.onBeforeCompile && a.envMapIntensity === 1 && a.toneMapped;
const shared = {}, common = a => { const r = Math.round(a.roughness / .15) * .15, m = Math.round(a.metalness / .2) * .2, k = [r.toFixed(2), m.toFixed(1), a.side, a.flatShading].join(); return shared[k] ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: Math.min(1, r), metalness: m, side: a.side, flatShading: a.flatShading }); };
const mk = a => [a.type, a.color && a.color.getHex(), a.map && a.map.uuid, a.roughness, a.metalness, a.emissive && a.emissive.getHex(), a.emissiveIntensity, a.emissiveMap && a.emissiveMap.uuid, a.side, a.vertexColors, a.flatShading, a.polygonOffset && a.polygonOffsetFactor, a.alphaTest, a.toneMapped, a.envMapIntensity, a.onBeforeCompile === THREE.Material.prototype.onBeforeCompile ? '' : a.uuid].join('|');
const part = (geo, s, n) => { const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, new THREE.BufferAttribute(a.array.slice(s * a.itemSize, (s + n) * a.itemSize), a.itemSize, a.normalized)); return g; };
export function meltHouses(scene) {
  let before = 0, after = 0;
  // everything that stands on its own counts as a house, except people; wheels and wind meters keep turning, so they stay a piece of their own
  for (const c of scene.children) { if (!c.isGroup || c.userData.still || c.userData.changes || c.children.length > 400) continue; let n = 0, alive = false; c.traverse(o => { if (o.isMesh) n += Array.isArray(o.material) ? o.material.length : 1; if (o.userData.pc || o.isSkinnedMesh || o.isBone) alive = true; }); if (alive || n < 4) continue; c.userData.still = true; const w = c.userData.bw; if (w && w.isObject3D) w.userData.still = w.userData.wheel = true; c.traverse(o => { if (o.userData.live) o.userData.still = true; }); }
  const list = [], town = new Map(); scene.traverse(o => { if (o.userData.still) list.push(o); });
  for (const g of list) if (g.parent === scene) { g.updateMatrixWorld(true); g.userData.box = new THREE.Box3().setFromObject(g); }   // the views still need to know how big each house is
  const inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
  for (const g of list) { g.updateMatrixWorld(true); inv.copy(g.matrixWorld).invert(); const by = new Map(), gone = [];
    g.traverse(m => { if (m === g && m.isMesh || !m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || !m.visible || m.children.length || m.renderOrder || m.layers.mask !== 1 || m.userData.keep) return; const mats = Array.isArray(m.material) ? m.material : [m.material]; if (mats.some(a => !a || a.transparent || a.isShaderMaterial) || !m.geometry.attributes.position) return;
      let p = m.parent; while (p && p !== g) { if (p.userData.still || !p.visible) return; p = p.parent; }
      if (mats.length > 1 && !m.geometry.groups.length) return;
      const all = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), groups = mats.length > 1 ? m.geometry.groups : [{ start: 0, count: all.attributes.position.count, materialIndex: 0 }]; rel.multiplyMatrices(inv, m.matrixWorld); const flip = rel.determinant() < 0; if (flip) return;
      for (const q of groups) { const src = mats[q.materialIndex]; if (!src || !(q.count > 0)) continue; const pl = plain(src), a = pl ? common(src) : src; const k = mk(a) + m.castShadow + m.receiveShadow; const geo = mats.length > 1 ? part(all, q.start, Math.min(q.count, all.attributes.position.count - q.start)) : all;
        for (const n of Object.keys(geo.attributes)) if (n !== 'position' && n !== 'normal' && !(n === 'uv' && !pl) && !(n === 'color' && src.vertexColors)) geo.deleteAttribute(n); if (!geo.attributes.normal) geo.computeVertexNormals(); if (!pl && !geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2)); if (a.vertexColors && !geo.attributes.color) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
        if (pl) { const C = geo.attributes.color, c = src.color, F = new Float32Array(C.count * 3); for (let i = 0; i < C.count; i++) { F[i * 3] = C.getX(i) * c.r; F[i * 3 + 1] = C.getY(i) * c.g; F[i * 3 + 2] = C.getZ(i) * c.b; } geo.setAttribute('color', new THREE.BufferAttribute(F, 3)); }
        geo.morphAttributes = {}; geo.clearGroups(); geo.applyMatrix4(rel); (by.get(k) || by.set(k, { mat: a, geos: [], c: m.castShadow, r: m.receiveShadow }).get(k)).geos.push(geo); }
      gone.push(m); });
    if (gone.length < 3 && !gone.some(m => Array.isArray(m.material))) continue; const made = []; let ok = true;
    for (const { mat, geos, c, r } of by.values()) { const q = mergeGeometries(geos); if (!q) { ok = false; break; } const o = new THREE.Mesh(q, mat); o.castShadow = c; o.receiveShadow = r; made.push(o); }
    if (!ok) continue; before += gone.length; after += made.length;
    for (const m of gone) { m.parent.remove(m); m.geometry.dispose(); } 
    const e = g.matrixWorld.elements, cell = Math.floor(e[12] / 450) + ',' + Math.floor(e[14] / 450), moves = g.userData.live || g.userData.wheel || !g.visible || g.parent !== scene;   // the pieces of a whole neighbourhood go together
    for (const o of made) { o.matrixAutoUpdate = false; if (moves) { g.add(o); continue; } const k = cell + '|' + mk(o.material) + o.castShadow + o.receiveShadow; (town.get(k) || town.set(k, []).get(k)).push([o, g]); } }
  // single planks, posts, cables and nets that never move
  const I = new THREE.Matrix4(); for (const m of scene.children.slice()) { if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || Array.isArray(m.material) || m.children.length || !m.visible || m.renderOrder || m.layers.mask !== 1 || Object.keys(m.userData).length || !m.frustumCulled || m.material.transparent || !plain(m.material) || m.geometry.isInstancedBufferGeometry) continue;
    const P = m.geometry.attributes.position; if (!P || P.count > 3000) continue; m.updateMatrixWorld(true); if (m.matrixWorld.determinant() < 0) continue; const b = m.geometry.boundingSphere || (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere), c = b.center.clone().applyMatrix4(m.matrixWorld); if (b.radius > 350) continue;
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), a = common(m.material), v = m.material.vertexColors && geo.attributes.color, n = geo.attributes.position.count, F = new Float32Array(n * 3), k = m.material.color; for (let i = 0; i < n; i++) { F[i * 3] = (v ? v.getX(i) : 1) * k.r; F[i * 3 + 1] = (v ? v.getY(i) : 1) * k.g; F[i * 3 + 2] = (v ? v.getZ(i) : 1) * k.b; }
    if (!geo.attributes.normal) geo.computeVertexNormals(); for (const q of Object.keys(geo.attributes)) if (q !== 'position' && q !== 'normal') geo.deleteAttribute(q); geo.morphAttributes = {}; geo.clearGroups(); geo.setAttribute('color', new THREE.BufferAttribute(F, 3)); geo.applyMatrix4(m.matrixWorld);
    const o = new THREE.Mesh(geo, a); o.castShadow = m.castShadow; o.receiveShadow = m.receiveShadow; const key = Math.floor(c.x / 450) + ',' + Math.floor(c.z / 450) + '|' + mk(a) + o.castShadow + o.receiveShadow; (town.get(key) || town.set(key, []).get(key)).push([o, { matrixWorld: I, add: q => scene.add(q) }]); scene.remove(m); before++; after++; }
  for (const L of town.values()) { if (L.length > 1) { const q = mergeGeometries(L.map(([o, g]) => o.geometry.applyMatrix4(g.matrixWorld))); if (q) { const [o] = L[0], m = new THREE.Mesh(q, o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.matrixAutoUpdate = false; m.userData.town = true; scene.add(m); after -= L.length - 1; continue; } } for (const [o, g] of L) { if (L.length > 1) o.geometry.applyMatrix4(g.matrixWorld.clone().invert()); g.add(o); } }
  return { houses: list.length, before, after };
}

// Marker poles and bare trees stand all over the mountain. Cut each set into squares, so only the squares in view are drawn and only near ones throw shadows.
export function sliceRows(scene, size = 320) {
  const L = []; scene.traverse(o => { if (o.isInstancedMesh && o.frustumCulled && o.count > 90 && !Object.keys(o.userData).length && !o.instanceColor) L.push(o); }); let n = 0; const m = new THREE.Matrix4();
  for (const o of L) { const by = new Map(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const k = Math.floor(m.elements[12] / size) + ',' + Math.floor(m.elements[14] / size); (by.get(k) || by.set(k, []).get(k)).push(m.clone()); } if (by.size < 3) continue;
    for (const list of by.values()) { const q = new THREE.InstancedMesh(o.geometry, o.material, list.length); list.forEach((e, i) => q.setMatrixAt(i, e)); q.castShadow = o.castShadow; q.receiveShadow = o.receiveShadow; q.renderOrder = o.renderOrder; q.layers.mask = o.layers.mask; q.matrixAutoUpdate = false; q.userData.sliced = true; q.computeBoundingSphere(); o.add(q); n++; }
    o.count = 0; o.computeBoundingSphere = () => {}; o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -1e6, 0), .01); }
  return n;
}
