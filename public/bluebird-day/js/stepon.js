import * as THREE from 'three';
// Burton Step On style binding: wide low baseplate + one-piece heel cup/highback, no straps.
// Local axes: boot points toe → +z, heel → -z, up +y. Origin = baseplate bottom centre.
export function makeStepOn(color = '#d63fc2') {
  const g = new THREE.Group();
  const pink = new THREE.MeshStandardMaterial({ color, roughness: .4, metalness: .05, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: '#17171b', roughness: .55, metalness: .25 });
  const s = new THREE.Shape(); const L = .16, Wd = .085, r = .055;
  s.moveTo(-Wd, -L + r); s.quadraticCurveTo(-Wd, -L, -Wd + r, -L); s.lineTo(Wd - r, -L); s.quadraticCurveTo(Wd, -L, Wd, -L + r);
  s.lineTo(Wd * .95, L - r); s.quadraticCurveTo(Wd * .93, L, Wd * .93 - r, L); s.lineTo(-Wd * .93 + r, L); s.quadraticCurveTo(-Wd * .93, L, -Wd * .95, L - r); s.closePath();
  const bp = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .012, bevelEnabled: true, bevelSize: .005, bevelThickness: .004, bevelSegments: 2, curveSegments: 8 }), pink);
  bp.rotation.x = -Math.PI / 2; bp.position.y = .004; g.add(bp);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.056, .058, .006, 32), dark); disc.position.y = .021; g.add(disc);
  for (const sx of [-1, 1]) { const sc = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .004, 10), new THREE.MeshStandardMaterial({ color: '#b9bcc4', metalness: .9, roughness: .3 })); sc.position.set(sx * .022, .025, 0); g.add(sc); }
  // one-piece heel cup + highback, leaning toward the toes
  const hb = new THREE.Group(); hb.position.set(0, .016, -L + .075); hb.rotation.x = .24; g.add(hb);
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(.06, .072, .22, 24, 4, true, Math.PI * .58, Math.PI * .84), pink);
  shell.position.y = .11; hb.add(shell);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(.055, .066, .12, 18, 1, true, Math.PI * .66, Math.PI * .68), dark); pad.position.y = .14; pad.scale.setScalar(.985); hb.add(pad);
  const clip = new THREE.Mesh(new THREE.BoxGeometry(.06, .022, .014), dark); clip.position.set(0, .03, -L + .022); g.add(clip);
  for (const sx of [-1, 1]) { const hk = new THREE.Mesh(new THREE.BoxGeometry(.018, .028, .026), dark); hk.position.set(sx * .058, .03, L - .035); g.add(hk); }
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true });
  return g;
}
