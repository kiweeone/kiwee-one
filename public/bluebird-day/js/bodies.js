// Smooth bodies for the people on the mountain: the rigged models of the two riders from the neck down, in other colours and without their logos.
// The head, the hat, the goggles, the skis and all the moves stay the NPC's own: every frame the joints of the simple figure steer the skin.
import * as THREE from 'three';
import { piece, cloth, geo } from './cast.js';
const V3 = THREE.Vector3, Q = THREE.Quaternion, DOWN = new V3(0, -1, 0), UP = new V3(0, 1, 0);
const LINKS = [['Hips'], ['Spine', 'Hips'], ['Spine01', 'Spine'], ['Spine02', 'Spine01'], ['neck', 'Spine02'], ['Head', 'neck'], ...['Left', 'Right'].flatMap(s => [[s + 'Shoulder', 'Spine02'], [s + 'Arm', s + 'Shoulder'], [s + 'ForeArm', s + 'Arm'], [s + 'Hand', s + 'ForeArm'], [s + 'HandMiddle1', s + 'Hand'], [s + 'HandMiddle2', s + 'HandMiddle1'], [s + 'HandMiddle3', s + 'HandMiddle2'], [s + 'HandThumb1', s + 'Hand'], [s + 'HandThumb2', s + 'HandThumb1'], [s + 'HandThumb3', s + 'HandThumb2'], [s + 'UpLeg', 'Hips'], [s + 'Leg', s + 'UpLeg'], [s + 'Foot', s + 'Leg'], [s + 'ToeBase', s + 'Foot']])];
const FIST = { HandMiddle1: 1.2, HandMiddle2: 1.35, HandMiddle3: .8, HandThumb1: .35, HandThumb2: .5 }, basis = (f, n) => { const F = f.clone().normalize(), N = n.clone().addScaledVector(F, -n.dot(F)).normalize(); return new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(F, N, new V3().crossVectors(F, N))); };
// what to look for in each picture: the colour of the jacket cloth, and where the logos are (x0, x1, y0, y1 on the front)
const LOOK = {
  maya: { cloth: 'step(.045, t.r - max(t.g, t.b) * 1.25)', mid: .16, logos: [[.035, .18, 1.175, 1.28]], panel: null, legs: .006, hem: .725, size: 1.03, eyes: 1.525 },
  viktor: { cloth: 'step(.10, t.r) * step(t.b * 1.25, t.r)', mid: .42, logos: [[.05, .19, 1.33, 1.39]], panel: [.0, .26, 1.06, 1.37], legs: .012, hem: .825, size: .973, eyes: 1.635 } };
const SRC = {};
export function learnBody(who, root) {   // read the riders' model once, in its resting pose
  let m = null; root.traverse(o => { if (o.isSkinnedMesh && !m) m = o; }); if (!m) return; const sk = m.skeleton, ix = {}, rest = {}; sk.bones.forEach((b, i) => { ix[b.name] = i; rest[b.name] = new V3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()); });
  const name = sk.bones.map(b => b.name), SP = ['Spine', 'Spine01', 'Spine02'], up = SP.map(n => [ix[n], rest[n]]).sort((p, q) => p[1].y - q[1].y); up.forEach(([i, r], k) => { ix[SP[k]] = i; rest[SP[k]] = r; });   // the two models number the spine in opposite directions
  const g0 = m.geometry, P = g0.attributes.position, SI = g0.attributes.skinIndex, SW = g0.attributes.skinWeight, I = g0.index.array, n = P.count, reg = new Float32Array(n * 4), hd = new Float32Array(n);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const b = name[SI.getComponent(i, k)] || '', w = SW.getComponent(i, k), r = /Head|neck/.test(b) ? 4 : /Hand/.test(b) ? 2 : /Foot|Toe/.test(b) ? 3 : /Leg/.test(b) ? 1 : 0; if (r === 4) { if (b === 'Head') hd[i] += w; } else reg[i * 4 + r] += w; }
  // take the head off: whatever hangs on the head bone, but not the hood and the collar around it
  const im = m.material.map.image, cv = document.createElement('canvas'), C = 512; cv.width = cv.height = C; const c2 = cv.getContext('2d', { willReadFrequently: true }); c2.drawImage(im, 0, 0, C, C); const px = c2.getImageData(0, 0, C, C).data, UV = g0.attributes.uv, keep = [];
  for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2], h = (hd[a] + hd[b] + hd[c]) / 3; if (h > .12) { const u = (UV.getX(a) + UV.getX(b) + UV.getX(c)) / 3, v = (UV.getY(a) + UV.getY(b) + UV.getY(c)) / 3, o = ((Math.min(C - 1, Math.max(0, v * C | 0))) * C + Math.min(C - 1, Math.max(0, u * C | 0))) * 4, R = px[o], G = px[o + 1], B = px[o + 2], y = (P.getY(a) + P.getY(b) + P.getY(c)) / 3; const top = rest.Head.y; const jacket = who === 'maya' ? R > 90 && R > G * 1.9 && B < G * 1.4 && y < top + .06 : R > 120 && R > B * 1.3 && G > B * 1.08 && G < R * .9 && y < top + .06 && (Math.abs(P.getX(a)) > .055 || P.getZ(a) < .02); if (!jacket) continue; } keep.push(a, b, c); }
  const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) g.setAttribute(k, g0.attributes[k]); g.setAttribute('aReg', new THREE.BufferAttribute(reg, 4)); g.setIndex(keep); g.boundingSphere = new THREE.Sphere(new V3(0, .9, 0), 1.3);
  const hip = rest.LeftUpLeg.clone().add(rest.RightUpLeg).multiplyScalar(.5), k = LOOK[who].size, dir = (a, b) => rest[b].clone().sub(rest[a]).normalize(), J = {};
  for (const s of ['Left', 'Right']) { const f = dir(s + 'ForeArm', s + 'Hand'); J[s] = { arm: new Q().setFromUnitVectors(dir(s + 'Arm', s + 'ForeArm'), DOWN), fore: new Q().setFromUnitVectors(f, DOWN), thigh: dir(s + 'UpLeg', s + 'Leg'), shin: dir(s + 'Leg', s + 'Foot'), hand: basis(f, DOWN).invert(), curl: new V3().crossVectors(f, DOWN).normalize(), toe: Math.atan2(rest[s + 'ToeBase'].x - rest[s + 'Foot'].x, rest[s + 'ToeBase'].z - rest[s + 'Foot'].z) }; }
  SRC[who] = { low: hip.y * k / .82, ankle: rest.LeftFoot.y * k + .022, eyes: new V3(rest.Head.x, LOOK[who].eyes, rest.Head.z - .004).sub(rest.Head).multiplyScalar(k), g, mat: m.material, ix, rest, n: sk.bones.length, k, pivot: new V3(0, hip.y + .05 / k, hip.z), J, links: LINKS.filter(l => ix[l[0]] !== undefined), l1: rest.LeftUpLeg.distanceTo(rest.LeftLeg) * k, l2: rest.LeftLeg.distanceTo(rest.LeftFoot) * k, look: LOOK[who] };
}
export const hasBody = who => !!SRC[who];
function skin(who, col) {
  const S = SRC[who], L = S.look, m = new THREE.MeshStandardMaterial({ map: S.mat.map, normalMap: S.mat.normalMap, roughnessMap: S.mat.roughnessMap, metalnessMap: S.mat.metalnessMap, metalness: S.mat.metalness, roughness: S.mat.roughness, envMapIntensity: .6, side: THREE.DoubleSide }), u = { uJ: { value: new THREE.Color(col.jacket) }, uA: { value: new THREE.Color(col.panel || '#1b1d22') }, uP: { value: new THREE.Color(col.pants) }, uG: { value: new THREE.Color(col.glove || '#1c1d21') } };
  const box = b => b ? `step(${b[0].toFixed(3)},q.x)*step(q.x,${b[1].toFixed(3)})*step(${b[2].toFixed(3)},q.y)*step(q.y,${b[3].toFixed(3)})*step(.0,q.z)` : '0.';
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aReg; varying vec4 vReg; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvReg = aReg; vRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vReg; varying vec3 vRest; uniform vec3 uJ, uA, uP, uG;').replace('#include <map_fragment>', `#include <map_fragment>
{ vec3 t = diffuseColor.rgb, q = vRest; float l = dot(t, vec3(.3, .55, .15)), logo = ${box(L.logos[0])}, body = vReg.x + vReg.y, cloth = max(${L.cloth}, logo * step(vReg.y, .5)) * step(${L.hem.toFixed(3)}, q.y);   // below the hem there is no jacket: colours that bleed over in small textures are not cloth

  vec3 j = uJ * mix(clamp(l / ${L.mid.toFixed(3)}, .35, 1.7), 1., logo), d = mix(t * 1.0, uA * clamp(l / .012, .75, 1.35), ${box(L.panel)}), p = uP * clamp(.62 + l / ${(L.legs * 2.6).toFixed(4)} * .38, .6, 1.25), gl = uG * clamp(.55 + l * 1.6, .55, 1.5);
  vec3 c = vReg.z > .5 ? gl : vReg.w > .5 ? t : cloth > .5 ? j : vReg.y > .45 || q.y < ${L.hem.toFixed(3)} ? p : d; diffuseColor.rgb = c; }`); };
  m.customProgramCacheKey = () => 'body-' + who; return m;
}
const A = new V3(), B = new V3(), D = new V3(), E = new V3(), q0 = new Q(), q1 = new Q(), q2 = new Q(), M = new THREE.Matrix4(), T1 = new THREE.Matrix4(), ONE = new V3(1, 1, 1);
const HIDE = /^m\.(seat|jacket|trim|hood|up|fo|glove|thigh|shin|boot)/;
// put a body on a figure. It starts switched off: cast.js shows it when the person is near
export function wearBody(f, who, col) {
  const S = SRC[who]; if (!S) return null; const bones = Array.from({ length: S.n }, () => new THREE.Bone()), sk = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), mesh = new THREE.SkinnedMesh(S.g, skin(who, col)); sk.update = () => { if (sk.boneTexture) sk.boneTexture.needsUpdate = true; };
  mesh.bindMode = THREE.DetachedBindMode; mesh.bind(sk, new THREE.Matrix4()); mesh.boundingSphere = new THREE.Sphere(new V3(0, .9, 0), 1.4); mesh.castShadow = true; mesh.receiveShadow = true; mesh.visible = false; f.fig.add(mesh);
  const R = {}, P = {}; for (const [b] of S.links) { R[b] = new Q(); P[b] = new V3(); } const poles = f.arms.map(a => a.pole && { p: a.pole.position.clone(), r: a.pole.rotation.clone() }), hid = [], HEAD0 = f.head.position.clone(), pack = f.chest.children.find(m => m.userData.pc === 'm.pack');
  const o = { mesh, on: false,
    show(v) { if (o.on === v) return; o.on = v; mesh.visible = v; if (v) { hid.length = 0; f.fig.traverse(m => { if (m.isMesh && m.visible && HIDE.test(m.userData.pc || '')) { hid.push(m); m.visible = false; } }); } else { for (const m of hid) m.visible = true; f.arms.forEach((a, i) => { if (a.pole) { a.pole.position.copy(poles[i].p); a.pole.rotation.copy(poles[i].r); } }); f.head.position.copy(HEAD0); if (pack) pack.position.set(0, 0, 0); } },
    solve() {
      const pel = f.pelvis, rp = q0.copy(pel.quaternion), rc = q1.copy(rp).multiply(f.chest.quaternion), k = S.k, rs = S.rest, off = (b, p) => A.copy(rs[b]).sub(rs[p]).multiplyScalar(k);
      R.Hips.copy(rp); P.Hips.copy(rs.Hips).sub(S.pivot).multiplyScalar(k).applyQuaternion(rp).add(pel.position); P.Hips.y -= pel.position.y * (1 - S.low);   // shorter legs: the hips sit a little lower
      for (const [b, p] of S.links) { if (!p) continue; P[b].copy(off(b, p).applyQuaternion(R[p])).add(P[p]);
        const s = b[0] === 'L' ? 'Left' : 'Right', a = s === 'Left' ? f.arms[1] : f.arms[0], lg = s === 'Left' ? f.legs[1] : f.legs[0], J = S.J[s], n = b.slice(s.length);
        if (b === 'Spine') R[b].copy(rp).slerp(rc, .34); else if (b === 'Spine01') R[b].copy(rp).slerp(rc, .7); else if (b === 'Spine02' || b === 'neck' || b === 'Head') R[b].copy(rc);
        else if (n === 'Shoulder') { R[b].copy(a.sh.quaternion).multiply(J.arm); q2.identity().slerp(R[b], .16); R[b].copy(rc).multiply(q2); }
        else if (n === 'Arm') R[b].copy(rc).multiply(a.sh.quaternion).multiply(J.arm);
        else if (n === 'ForeArm') R[b].copy(rc).multiply(a.sh.quaternion).multiply(a.el.quaternion).multiply(J.fore);
        else if (n === 'Hand') { R[b].copy(R[p]); if (a.pole) hold(a, s, J, k, rc); }
        else if (/^Hand/.test(n)) { R[b].copy(R[p]); const w = FIST[n]; if (w) R[b].multiply(q2.setFromAxisAngle(J.curl, w * (a.pole ? 1 : .45))); }
        else if (n === 'UpLeg') leg(s, lg, J, rp, k);
        else if (n === 'Foot') { if (f.gear) footTurn(s, R[b]); else R[b].copy(rp).multiply(lg.hip.quaternion).multiply(lg.kn.quaternion).multiply(q2.setFromAxisAngle(UP, -J.toe)); }
        else if (n === 'ToeBase') R[b].copy(R[p]); }
      // head and backpack move with this body's own neck, not with the simple figure's
      E.copy(S.eyes).applyQuaternion(R.Head).add(P.Head).sub(pel.position).applyQuaternion(q2.copy(rc).invert()); f.head.position.copy(E); if (pack) { pack.position.copy(E).sub(HEAD0); }
      const X = sk.boneMatrices; for (const [b] of S.links) { M.compose(P[b], R[b], ONE).scale(E.setScalar(k)).multiply(T1.makeTranslation(-rs[b].x, -rs[b].y, -rs[b].z)); M.toArray(X, S.ix[b] * 16); }
    } };
  for (let i = 0; i < S.n; i++) M.identity().toArray(sk.boneMatrices, i * 16);
  // where the ankle belongs: over the binding of the board or the ski, wherever that is right now
  const side = s => f.gear.children[f.board ? 0 : s === 'Left' ? 2 : 0];
  function foot(s, out) { if (f.board) out.set(-.045, S.ankle, s === 'Left' ? -.25 : .25); else { const k = side(s); out.set(0, S.ankle, -.03).applyAxisAngle(UP, k.rotation.y); out.x += k.position.x; } return out.applyEuler(f.gear.rotation).add(f.gear.position); }
  const GQ = new Q(); function footTurn(s, q) { q.setFromEuler(f.gear.rotation); return q.multiply(GQ.setFromAxisAngle(UP, (f.board ? Math.PI / 2 + (s === 'Left' ? .12 : -.2) : side(s).rotation.y) - S.J[s].toe)); }
  // thigh and shin reach for the figure's own ankle, the knee goes where its knee goes
  function leg(s, lg, J, rp, k) { const H = P[s + 'UpLeg'], qh = R[s + 'UpLeg'].copy(rp).multiply(lg.hip.quaternion), kn = B.set(0, -.39, 0).applyQuaternion(qh), qk = R[s + 'Leg'].copy(qh).multiply(lg.kn.quaternion), an = f.gear ? foot(s, D).sub(H) : D.set(0, -.34, 0).applyQuaternion(qk).add(kn); const l1 = S.l1, l2 = S.l2, d = Math.min(an.length(), l1 + l2 - .002), dir = E.copy(an).normalize(), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); const pv = kn.clone().addScaledVector(dir, -kn.dot(dir)); if (pv.lengthSq() < 1e-6) pv.set(0, 0, 1).applyQuaternion(rp); pv.normalize();
    const K = dir.clone().multiplyScalar(a).addScaledVector(pv, h), F = dir.clone().multiplyScalar(d).sub(K).normalize(), fw = v => { const z = new V3(0, 0, 1).applyQuaternion(qh); return z.addScaledVector(v, -z.dot(v)).normalize(); }, set = (q, rest, v) => { const z0 = new V3(0, 0, 1).addScaledVector(rest, -rest.z).normalize(); q.copy(basis(v, fw(v))).multiply(basis(rest, z0).invert()); }; const u = K.clone().normalize(); set(R[s + 'UpLeg'], J.thigh, u); set(R[s + 'Leg'], J.shin, F); }
  // ski poles: gripped in the fist, tips down and back; tucked under the arms at speed
  function hold(a, s, J, k, rc) { const b = s + 'Hand', el = R[s + 'ForeArm'], t = Math.max(0, Math.min(1, (f.chest.rotation.x - .7) * 3)), up = a.sh.rotation.z * a.s > 1.4, d = new V3(a.s * .1, -1 + t * .75, up ? 0 : -.42 - t * .6).normalize(), S1 = d.clone().multiplyScalar(s === 'Right' ? -1 : 1), F = DOWN.clone().applyQuaternion(new Q().copy(rc).multiply(a.sh.quaternion).multiply(a.el.quaternion)); F.addScaledVector(S1, -F.dot(S1)); if (F.lengthSq() < .02) return; F.normalize();
    const N = new V3().crossVectors(S1, F); R[b].copy(basis(F, N)).multiply(J.hand); const palm = P[b].clone().addScaledVector(F, .078 * k).addScaledVector(N, .03 * k);
    const qe = new Q().copy(rc).multiply(a.sh.quaternion).multiply(a.el.quaternion), pe = new V3(0, -.28, 0).applyQuaternion(new Q().copy(rc).multiply(a.sh.quaternion)).add(a.sh.position.clone().applyQuaternion(rc)).add(f.pelvis.position), iq = qe.clone().invert(); a.pole.quaternion.copy(iq).multiply(new Q().setFromUnitVectors(UP, d.clone().negate())); a.pole.position.copy(palm.addScaledVector(d, .49).sub(pe)).applyQuaternion(iq); }
  let gai = null; f.head.traverse(m => { if (m.userData.pc === 'm.gaiter') gai = m; }); if (!gai) f.head.add(gai = piece('m.gaiter', cloth(col.gaiter || '#26282d', .95)));
  let helmet = false; f.head.traverse(m => { if (m.userData.pc === 'm.helmet') helmet = true; });   // under a helmet the back of the head is not needed
  gai.scale.set(1.05, 1, 1.07); gai.position.set(0, .004, .002); const cut = (m, y, key, back = false) => { const k = m.material = m.material.clone(); k.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNk = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNk;').replace('#include <color_fragment>', `if (vNk.y < ${y.toFixed(3)}${back ? ' || vNk.z < -.005 && vNk.y > -.075' : ''}) discard;\n#include <color_fragment>`); }; k.customProgramCacheKey = () => key; };
  cut(gai, who === 'maya' ? -.175 : -.2, 'neck-' + who); f.head.traverse(m => { if (/^m\.face/.test(m.userData.pc || '')) cut(m, -.105, 'face-cut' + helmet, helmet); });   // a neck warmer closes the gap to the collar, nothing hangs over the jacket
  // the simple figure far away wears the same: a smooth jacket and dark boots
  const bootM = cloth('#26262b', .5); f.fig.traverse(m => { const pc = m.userData.pc || ''; if (/^m\.(jacket|trim|up|fo)B$/.test(pc)) { m.userData.pc = pc.slice(0, -1) + 'A'; m.geometry = geo(m.userData.pc + '~'); } if (pc === 'm.boot') { const sd = m.material.side; m.material = bootM.clone(); m.material.side = sd; } });
  f.body = o; f.fig.userData.body = o; return o;
}

// the small phone textures let the jacket's colour bleed into the dark trousers: below the hem, take that colour out again
export function cleanLegs(who, mat) { const h = LOOK[who].hem; mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHy = position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHy;').replace('#include <map_fragment>', `#include <map_fragment>\nif (vHy < ${h.toFixed(3)} && vHy > .16) { float a = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)); diffuseColor.rgb = vec3(a) + (diffuseColor.rgb - a) * .12; }`); }; mat.customProgramCacheKey = () => 'legs-' + who; mat.needsUpdate = true; }
