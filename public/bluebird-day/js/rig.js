// Shared rig helpers: aiming bones, two-bone IK, hand frames.
import * as THREE from 'three';
export const V3 = THREE.Vector3, Q = THREE.Quaternion;
export const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wpos = b => b.getWorldPosition(new V3());
export function aim(bone, fromW, toW) {
  const o = wpos(bone), cur = fromW.clone().sub(o).normalize(), des = toW.clone().sub(o).normalize();
  const dq = new Q().setFromUnitVectors(cur, des), bq = bone.getWorldQuaternion(new Q()), pq = bone.parent.getWorldQuaternion(new Q()).invert();
  bone.quaternion.copy(pq.multiply(dq.multiply(bq))); bone.updateMatrixWorld(true);
}
export function ik2(up, mid, end, target, pole) {
  const A = wpos(up), Bm = wpos(mid), C = wpos(end), l1 = A.distanceTo(Bm), l2 = Bm.distanceTo(C), d = Math.max(.01, Math.min(A.distanceTo(target), l1 + l2 - 1e-3));
  const dir = target.clone().sub(A).normalize(), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), pv = pole.clone().sub(A);
  pv.sub(dir.clone().multiplyScalar(pv.dot(dir))).normalize();
  aim(up, Bm, A.clone().addScaledVector(dir, a).addScaledVector(pv, h)); aim(mid, wpos(end), A.clone().addScaledVector(dir, d));
}
export const rotW = (b, ax, an) => { const qa = new Q().setFromAxisAngle(ax, an), bq = b.getWorldQuaternion(new Q()), pq = b.parent.getWorldQuaternion(new Q()).invert(); b.quaternion.copy(pq.multiply(qa.multiply(bq))); b.updateMatrixWorld(true); };
export const setW = (b, wq) => { const pq = b.parent.getWorldQuaternion(new Q()).invert(); b.quaternion.copy(pq.multiply(wq)); b.updateMatrixWorld(true); };
// hand frames at rest: finger axis continues the forearm, palm faces down (Meshy T/A-pose)
export function makeHands(B) {
  const ax = {}; for (const s of ['Left', 'Right']) { const iq = B[s + 'Hand'].getWorldQuaternion(new Q()).invert(); ax[s] = { f: wpos(B[s + 'Hand']).sub(wpos(B[s + 'ForeArm'])).normalize().applyQuaternion(iq), n: new V3(0, -1, 0).applyQuaternion(iq) }; }
  const basisQ = (f, n) => { const F = f.clone().normalize(), N = n.clone().addScaledVector(F, -n.dot(F)).normalize(), S = new V3().crossVectors(F, N); return new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(F, N, S)); };
  return { ax, orient: (s, fW, nW) => { const a = ax[s]; setW(B[s + 'Hand'], basisQ(fW, nW).multiply(basisQ(a.f, a.n).invert())); } };
}
