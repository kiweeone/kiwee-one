// Loot: what falls out of the pockets on a wipeout. Viktor drops mushrooms, Maya drops gummy bears. Ride over them to pick them up again.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const paint = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const lathe = (pts, c) => paint(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 14), c).toNonIndexed();
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, c = '#ffffff') => { const g = new THREE.SphereGeometry(r, 12, 9); g.scale(sx, sy, sz); g.translate(x, y, z); return paint(g, c).toNonIndexed(); };
// about 1 unit tall, centred on the middle
const porcini = () => mergeGeometries([lathe([[0, -.5], [.2, -.48], [.25, -.3], [.19, -.05], [.15, .12]], '#efe2c6'), lathe([[.14, .1], [.44, .06], [.5, .14]], '#d9c58f'), lathe([[.5, .14], [.49, .24], [.38, .4], [.2, .49], [0, .52]], '#7d4a24')]);
const chanterelle = () => mergeGeometries([lathe([[0, -.5], [.08, -.48], [.1, -.2], [.18, .1], [.4, .36], [.46, .42]], '#f2a51f'), lathe([[.46, .42], [.36, .4], [.16, .28], [0, .2]], '#ffbe3d')]);
const button = () => mergeGeometries([lathe([[0, -.42], [.16, -.42], [.16, -.1], [.13, .1]], '#f6efe0'), lathe([[.13, .08], [.38, .04], [.42, .12]], '#b98d6a'), lathe([[.42, .12], [.38, .28], [.22, .4], [0, .44]], '#d9b48c')]);
const bear = () => mergeGeometries([ball(.24, 0, -.1, 0, 1, 1.15, .85), ball(.19, 0, .29, .02), ball(.075, -.14, .45, 0), ball(.075, .14, .45, 0), ball(.075, 0, .25, .18), ball(.09, -.2, -.02, .13, .9, .9, 1.35), ball(.09, .2, -.02, .13, .9, .9, 1.35), ball(.115, -.15, -.36, .12, 1, .9, 1.4), ball(.115, .15, -.36, .12, 1, .9, 1.4)]);

// Zhelyo's pretzels and Nia's wrapped candies
const pretzel = () => { const c = new THREE.CatmullRomCurve3([[-.12, -.42], [.2, -.1], [.46, .16], [.34, .42], [.08, .34], [0, .1], [-.08, .34], [-.34, .42], [-.46, .16], [-.2, -.1], [.12, -.42]].map((p, i) => new THREE.Vector3(p[0], p[1], i === 1 || i === 10 ? .06 : i === 9 ? -.06 : 0))); return mergeGeometries([paint(new THREE.TubeGeometry(c, 44, .085, 7), '#a9581c').toNonIndexed(), ...[[-.38, .3], [.38, .3], [.3, 0], [-.3, 0], [.1, .38], [-.42, .12], [.44, .14], [-.12, .37]].map(([x, y]) => ball(.025, x, y, .085, 1, 1, .7, '#fff6e4'))]); };
const candy = (a, b) => () => { const w = s => { const g = new THREE.ConeGeometry(.24, .26, 9, 1, true); g.rotateZ(s * Math.PI / 2); g.translate(s * .42, 0, 0); return paint(g, b).toNonIndexed(); }; return mergeGeometries([ball(.29, 0, 0, 0, 1.15, 1, 1, a), ball(.293, 0, 0, 0, .3, 1.01, 1.01, b), w(1), w(-1)]); };

export function makeLoot(T, scene, mobile) {
  const N = mobile ? 10 : 14, mush = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide });
  const gum = new THREE.MeshPhysicalMaterial({ roughness: .18, clearcoat: .6, transparent: true, opacity: .86, emissiveIntensity: .25 });
  gum.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .28;'); };   // light shining through the jelly
  const mk = (g, m) => { g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3); g.computeVertexNormals(); const o = new THREE.InstancedMesh(g, m, N); o.count = 0; o.frustumCulled = false; o.castShadow = true; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(o); return o; };
  const smooth = g => { g.deleteAttribute('uv'); return g; };
  const sets = { viktor: [mk(smooth(porcini()), mush), mk(smooth(chanterelle()), mush), mk(smooth(button()), mush)], maya: [mk(smooth(bear()), gum)] }, more = { zhelyo: () => [mk(smooth(pretzel()), mush)], nia: () => ['#e3202f', '#ff8a00', '#19b5a5'].map(c => mk(smooth(candy(c, '#fff3d6')()), mush)) };
  const COLS = ['#e3202f', '#f58a07', '#ffd21a', '#3fa535', '#f4f1dc', '#e3202f', '#ff7a1a'].map(c => new THREE.Color(c));
  const items = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), dq = new THREE.Quaternion(), sc = new THREE.Vector3(), ax = new THREE.Vector3(), n = new THREE.Vector3(), LIFE = 16;
  let kind = 'maya';
  function clear() { items.length = 0; for (const k in sets) for (const s of sets[k]) s.count = 0; }
  function drop(who, S) {
    clear(); if (!sets[who]) sets[who] = more[who](); kind = who; const v = S.vel, sp = Math.hypot(v.x, v.z), num = N;
    for (let i = 0; i < num; i++) { const a = Math.random() * Math.PI * 2, r = 1.2 + Math.random() * 2.6;
      items.push({ set: i % sets[who].length, p: S.pos.clone().add(new THREE.Vector3((Math.random() - .5) * .5, .7 + Math.random() * .6, (Math.random() - .5) * .5)), v: new THREE.Vector3(v.x * (.12 + Math.random() * .3) + Math.cos(a) * r, 2.8 + Math.random() * 2.8 + sp * .04, v.z * (.12 + Math.random() * .3) + Math.sin(a) * r),
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)), w: 5 + Math.random() * 9, ax: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), s: (who === 'maya' ? .2 : .24) * (.8 + Math.random() * .45), t: -Math.random() * 1.5, on: 0, c: COLS[Math.floor(Math.random() * COLS.length)], bounce: 0, got: 0 }); }
  }
  // returns how many were picked up in this frame
  function update(dt, S, live) {
    if (!items.length) return 0; let got = 0; dt = Math.min(dt, .05); const cnt = sets[kind].map(() => 0);
    for (let i = items.length - 1; i >= 0; i--) { const o = items[i]; o.t += dt;
      if (o.t > LIFE || o.got > .25) { items.splice(i, 1); continue; }
      const r = o.s * .32, h = T.heightAt(o.p.x, o.p.z) + r;
      if (o.got) { o.got += dt; o.p.lerp(ax.copy(S.pos).setY(S.pos.y + .9), Math.min(1, dt * 16)); }
      else { o.v.y -= 9.81 * dt; o.p.addScaledVector(o.v, dt);
        if (o.p.y <= h) { o.p.y = h; T.normalAt(o.p.x, o.p.z, n); const vn = o.v.dot(n); if (vn < 0) o.v.addScaledVector(n, -vn * (vn < -1.6 ? 1.38 : 1)); const k = Math.exp(-(o.v.lengthSq() < 1.2 ? 10 : 3.4) * dt); o.v.multiplyScalar(k); o.w = Math.min(o.w, Math.hypot(o.v.x, o.v.z) * 3.2); o.on += dt; if (o.v.lengthSq() > .1) o.ax.set(o.v.z, 0, -o.v.x).normalize(); }
        if (o.w > .05) { dq.setFromAxisAngle(o.ax, o.w * dt); o.q.premultiply(dq); }
        if (live && o.t > 0 && o.on > .2 && (S.pos.x - o.p.x) ** 2 + (S.pos.z - o.p.z) ** 2 < 2.9 && Math.abs(S.pos.y - o.p.y) < 2) { o.got = .001; got++; } }
      const left = LIFE - o.t, blink = left < 3.5 && Math.sin(o.t * (left < 1.5 ? 34 : 18)) > .2 ? 0 : 1; sc.setScalar(o.s * blink * (o.got ? 1 - o.got * 3 : 1) || 1e-4);
      const s = sets[kind][o.set]; M.compose(o.p, o.q, sc); s.setMatrixAt(cnt[o.set], M); if (kind === 'maya') s.setColorAt(cnt[o.set], o.c); cnt[o.set]++; }
    sets[kind].forEach((s, i) => { s.count = cnt[i]; s.instanceMatrix.needsUpdate = true; if (s.instanceColor) s.instanceColor.needsUpdate = true; });
    return got;
  }
  return { drop, update, clear, items, N, get shrooms() { return sets.viktor; } };
}
