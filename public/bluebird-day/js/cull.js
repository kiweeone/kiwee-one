// Nothing that would be smaller than about two pixels on the screen is sent to the graphics card.
// On Windows every separate piece costs real time, and most of the pieces on the mountain are far away.
import * as THREE from 'three';
export const eye = { p: new THREE.Vector3(), k: 900, min: 2.2, on: true, skipped: 0 };
const S = new THREE.Sphere(), F = THREE.Frustum.prototype, hit = F.intersectsObject, spr = F.intersectsSprite;
const small = r => { const d = S.center.distanceTo(eye.p) - r; return d > 12 && r * 2 / d * eye.k < eye.min; };
F.intersectsObject = function (o) {
  if (o.boundingSphere !== undefined && o.boundingSphere === null) o.computeBoundingSphere(); const b = o.boundingSphere || (o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere));
  S.copy(b).applyMatrix4(o.matrixWorld); if (eye.on && small(S.radius)) { eye.skipped++; return false; } return this.intersectsSphere(S);
};
F.intersectsSprite = function (o) { if (o.material.sizeAttenuation === false) return spr.call(this, o); S.center.setFromMatrixPosition(o.matrixWorld); if (eye.on && small(.7 * Math.max(o.scale.x, o.scale.y))) { eye.skipped++; return false; } return spr.call(this, o); };
export function setEye(cam) { eye.p.copy(cam.position); eye.k = 900 / (2 * Math.tan((cam.fov || 50) * Math.PI / 360)); eye.skipped = 0; }
