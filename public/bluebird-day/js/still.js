// Houses are built from dozens of small parts. Once the roofs and walls are worked out, melt each house into one piece per material:
// it looks the same, but the graphics chip gets a handful of draw calls instead of a hundred.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export function meltHouses(scene) {
  let before = 0, after = 0; const list = []; scene.traverse(o => { if (o.userData.still) list.push(o); });
  const inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
  for (const g of list) { g.updateMatrixWorld(true); inv.copy(g.matrixWorld).invert(); const by = new Map(), gone = [];
    g.traverse(m => { if (!m.isMesh || m.isInstancedMesh || Array.isArray(m.material) || !m.visible || m.children.length || m.material.transparent) return; let p = m.parent; while (p && p !== g) { if (p.userData.still) return; p = p.parent; }
      const a = m.material, k = [a.type, a.color.getHex(), a.map && a.map.uuid, a.roughness, a.metalness, a.emissive && a.emissive.getHex(), a.emissiveMap && a.emissiveMap.uuid, a.side, a.vertexColors, a.flatShading].join('|');
      let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const n of Object.keys(geo.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv' && !(n === 'color' && a.vertexColors)) geo.deleteAttribute(n); if (!geo.attributes.normal) geo.computeVertexNormals(); if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      geo.morphAttributes = {}; geo.clearGroups(); geo.applyMatrix4(rel.multiplyMatrices(inv, m.matrixWorld)); (by.get(k) || by.set(k, { mat: a, geos: [] }).get(k)).geos.push(geo); gone.push(m); });
    if (gone.length < 6) continue; before += gone.length;
    for (const m of gone) { m.parent.remove(m); m.geometry.dispose(); }
    for (const { mat, geos } of by.values()) { const q = mergeGeometries(geos); if (!q) continue; const o = new THREE.Mesh(q, mat); o.castShadow = o.receiveShadow = true; g.add(o); after++; } }
  return { houses: list.length, before, after };
}
