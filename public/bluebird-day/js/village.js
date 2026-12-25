// The gondola base area from Zhelyo's map: Hotel Rila and its neighbours, Tsarska Bistritsa in the forest, the Airstream at the Express.
import * as THREE from 'three';
import { makePalace } from './palace.js';
import { makeRiver } from './bistritsa.js';
const M = o => new THREE.MeshStandardMaterial({ roughness: .8, ...o });
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const shade = g => { g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; };
const signTex = (t, bg, fg, w = 768, h = 128) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${h * .6}px Inter, sans-serif`; x.fillText(t, w / 2, h * .54, w - 140); const s = new THREE.CanvasTexture(c); s.colorSpace = THREE.SRGBColorSpace; s.anisotropy = 4; return s; };

function gable(L, D, h, t, ov, mat) { const p = new THREE.Shape(); p.moveTo(-D / 2 - ov, 0); p.lineTo(0, h); p.lineTo(D / 2 + ov, 0); p.lineTo(D / 2 + ov, -t); p.lineTo(0, h - t); p.lineTo(-D / 2 - ov, -t); p.closePath(); const g = new THREE.ExtrudeGeometry(p, { depth: L, bevelEnabled: false }); g.translate(0, 0, -L / 2); g.rotateY(Math.PI / 2); return new THREE.Mesh(g, mat); }
function gateSign() { const g = new THREE.Group(), w = M({ color: '#4a2f1c' }); for (const x of [-2.6, 2.6]) { const p = new THREE.Mesh(box(.3, 3.4, .3), w); p.position.set(x, 1.3, 0); g.add(p); } const s = new THREE.Mesh(box(5.6, 1, .16), [w, w, w, w, M({ map: signTex('ЦАРСКА БИСТРИЦА · 1898', '#3a2413', '#f0d999') }), w]); s.position.y = 2.6; g.add(s); const r = gable(6.4, .8, .5, .12, .3, M({ color: '#f7f9fc' })); r.position.y = 3.3; g.add(r); return shade(g); }

// polished aluminium trailer with a serving hatch, a counter and a striped awning
export function foodTrailer() {
  const g = new THREE.Group(), al = M({ color: '#e3e8ee', metalness: .55, roughness: .28 }), dk = M({ color: '#24292f', roughness: .5 }), gl = M({ color: '#2c3a46', roughness: .12, metalness: .5 }), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const p = new THREE.Shape(), W = 1.25, H = 2.35, r = .85; p.moveTo(-W, .1); p.lineTo(-W, H - r); p.absarc(-W + r, H - r, r, Math.PI, Math.PI / 2, true); p.lineTo(W - r, H); p.absarc(W - r, H - r, r, Math.PI / 2, 0, true); p.lineTo(W, .1); p.closePath();
  const eg = new THREE.ExtrudeGeometry(p, { depth: 5, bevelEnabled: true, bevelThickness: .85, bevelSize: .32, bevelOffset: -.32, bevelSegments: 8, curveSegments: 12 }); eg.translate(0, 0, -2.5); eg.rotateY(Math.PI / 2); add(eg, al, 0, .55, 0);
  for (let x = -2.4; x <= 2.5; x += .8) add(box(.025, 1.5, 2.53), M({ color: '#b9c0c8', metalness: .5, roughness: .4 }), x, 1.45, 0); add(box(5.6, .14, 2.56), M({ color: '#c8202c' }), 0, 1, 0);
  add(box(2.6, 1.05, .1), M({ color: '#ffe2ae', emissive: '#ffb75a', emissiveIntensity: .35 }), .3, 2.05, 1.24); add(box(2.9, .1, .6), M({ color: '#8a5f3c' }), .3, 1.45, 1.5); for (const x of [-2.1, 2.45]) add(box(.75, .7, .1), gl, x, 2.05, 1.23); add(box(.8, .8, 1.5), gl, -3.02, 2, 0);
  for (let i = 0; i < 8; i++) { const a = add(box(.4, .06, 1.7), M({ color: i % 2 ? '#ffffff' : '#c8202c' }), -1.1 + i * .4, 2.82, 2); a.rotation.x = .22; } for (const x of [-1.25, 1.85]) add(new THREE.CylinderGeometry(.03, .03, 2.7, 6), dk, x, 1.3, 2.8);
  for (const x of [-.55, .55]) for (const z of [-1.05, 1.05]) { const w = add(new THREE.CylinderGeometry(.42, .42, .28, 18), dk, x, .42, z); w.rotation.x = Math.PI / 2; } add(box(1.6, .12, .14), dk, -3.9, .55, 0); add(new THREE.CylinderGeometry(.05, .05, .6, 6), dk, -4.6, .3, 0);
  const s = add(new THREE.PlaneGeometry(3.6, .55), new THREE.MeshStandardMaterial({ map: signTex('HOT DRINKS · FOOD', '#c8202c', '#ffffff'), roughness: .6 }), .3, 3.4, 1.05); add(box(3.7, .65, .06), dk, .3, 3.4, 1); add(box(4.6, .2, 1.7), M({ color: '#f7f9fc', roughness: .95 }), 0, 2.98, -.1);
  return shade(g);
}
export function seating(n = 4) {
  const g = new THREE.Group(), wood = M({ color: '#9a6a42' }), dk = M({ color: '#3a2a1c' }); g.userData.open = true;
  for (let i = 0; i < n; i++) { const t = new THREE.Group(), a = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); t.add(o); }; a(box(1.9, .1, .8), wood, 0, 1.15, 0); for (const z of [-.8, .8]) a(box(1.9, .08, .32), wood, 0, .82, z); for (const x of [-.7, .7]) a(box(.1, 1, 1.5), dk, x, .65, 0);
    a(new THREE.CylinderGeometry(.03, .03, 2.8, 6), dk, 0, 1.9, 0); const u = new THREE.Mesh(new THREE.ConeGeometry(1.7, .6, 8, 1, true), M({ color: i % 2 ? '#c8202c' : '#f3efe6', side: THREE.DoubleSide })); u.position.y = 3.1; t.add(u); t.position.set((i % 2) * 4.4 - 2.2, 0, (i >> 1) * 3.8); t.rotation.y = i * .35 - .4; g.add(t); }
  return shade(g);
}
function kiosk(col, name) { const g = new THREE.Group(), w = M({ color: '#7a5232' }), b = new THREE.Mesh(box(4, 3, 3), w); b.position.y = 1.1; g.add(b); const o = new THREE.Mesh(box(2.8, 1.1, .1), M({ color: '#ffe2ae', emissive: '#ffb75a', emissiveIntensity: .35 })); o.position.set(0, 1.75, 1.5); g.add(o); const c = new THREE.Mesh(box(3.2, .1, .5), M({ color: '#9a6a42' })); c.position.set(0, 1.15, 1.7); g.add(c);
  const a = new THREE.Mesh(box(4.4, .08, 1.5), M({ color: col })); a.position.set(0, 2.75, 2); a.rotation.x = .25; g.add(a); const s = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .6), new THREE.MeshStandardMaterial({ map: signTex(name, '#1a1a1a', '#ffd34d'), roughness: .6 })); s.position.set(0, 3.2, 1.55); g.add(s); const r = new THREE.Mesh(box(4.7, .35, 3.6), M({ color: '#f7f9fc', roughness: .95 })); r.position.y = 2.8; g.add(r); return shade(g); }

export function makeVillage(T, world, scene, { chalet, hotel, put }) {
  const out = {}, H = Math.PI / 2, spots = [], at = (o, x, z, ry = 0, r = 14) => { spots.push([x, z, r]); return put(o, x, z, ry); };
  const deep = (o, w, d) => { const f = new THREE.Mesh(box(w + .1, 9, d + .1), M({ color: '#a8a094' })); f.position.y = -4.3; f.castShadow = true; o.add(f); return o; };
  out.palace = makePalace(at);
at(gateSign(), 1190, -3354, -.6, 4); makeRiver(T, scene);
  // the Airstream on the open space by the Express, with somewhere to sit
  out.trailer = at(foodTrailer(), 797, -3503, -2.5, 6); at(seating(4), 788, -3512, -2.5, 6);
  // coffee and sandwiches in front of the gondola
  [['#c8202c', 'COFFEE'], ['#2f5f9e', 'SANDWICHES'], ['#1f7a45', 'TOAST · TEA'], ['#e08a1e', 'PANCAKES']].forEach(([c, n], i) => at(kiosk(c, n), 1874 + i * 4.6, -4384 + i * 2.6, -.5, 4));
  // Hotel Rila: three long stepped blocks round a court, the biggest house in the village
  const W = '#ece8df', G = '#3a5068'; for (const [x, z, w, d, fl, ry] of [[2219, -4244, 60, 26, 8, .14], [2152, -4256, 72, 22, 9, -.15], [2095, -4277, 62, 19, 7, -.83]]) at(deep(hotel(w, d, fl, W, G), w, d), x, z, ry, 34);   // outline as on OpenStreetMap
  { const g = new THREE.Group(), gl = new THREE.MeshStandardMaterial({ color: '#3f86b5', roughness: .12, metalness: .45, emissive: '#ffb75a', emissiveIntensity: .12 }), fr = M({ color: '#e9ecef' }), R = 13; const c = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 9, 28), gl); c.position.y = 2.5; g.add(c); for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283, p = new THREE.Mesh(box(.22, 9, .22), fr); p.position.set(Math.sin(a) * R, 2.5, Math.cos(a) * R); g.add(p); } for (const y of [2.2, 4.8, 7]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(R + .15, R + .15, .3, 28), fr); r.position.y = y; g.add(r); }
    const dm = new THREE.Mesh(new THREE.SphereGeometry(R + .3, 28, 8, 0, 6.283, 0, 1.571).scale(1, .32, 1), M({ color: '#f5f8fc', roughness: .95 })); dm.position.y = 7.1; g.add(dm); g.userData.still = true; at(shade(g), 2207, -4229, 0, 15); }   // the round glass hall that looks up the slope
  { const s = new THREE.Mesh(box(24, 4.4, .4), M({ map: signTex('HOTEL RILA', '#d8456b', '#ffffff'), emissive: '#d8456b', emissiveIntensity: .15 })), y = T.heightAt(2152, -4256) + 9 * 3.1 + 8.4; s.position.set(2152, y, -4256); s.rotation.y = -.15; scene.add(s); }
  // neighbours, where they stand on the satellite
  const C = (x, z, w, d, h, ry, wall, roof) => at(deep(chalet(w, d, h, wall || '#efe6d6', true, { roof: roof || '#a8432e', shutter: '#5a3a24' }), w, d), x, z, ry, Math.max(w, d) * .7), Hh = (x, z, w, d, f, ry, wall = '#e8dcc8') => at(deep(hotel(w, d, f, wall, '#2e4156'), w, d), x, z, ry, w * .55);
  C(1888, -3946, 30, 14, 12, -.7); C(1812, -4118, 24, 14, 11, .4, '#d9cbb4', '#8d939b'); C(1866, -4126, 22, 12, 10, .1, '#efe6d6', '#8d939b');
  for (const [x, z] of [[1846, -4020], [1874, -4040], [1842, -4050], [1872, -4074], [1846, -4082]]) C(x, z, 12, 12, 10, (x + z) % 3 * .3, '#f0dcc0', '#c0603a');
  C(1932, -4118, 20, 11, 10, 1.4); C(1826, -4181, 14, 10, 8, .5, '#7a5232'); C(1850, -4231, 18, 12, 9, .9, '#8aa0ad', '#5d7383'); C(1815, -4262, 13, 9, 7, .3, '#7a5232');
  Hh(2077, -4430, 58, 26, 5, .5, '#d9cbb4'); Hh(2010, -4400, 44, 18, 6, -.9, '#e8dcc8'); Hh(1948, -4470, 34, 14, 5, 1.3, '#efe6d6'); C(1868, -4480, 26, 12, 11, 1.5); Hh(1832, -4470, 26, 12, 4, .4); C(2006, -4560, 26, 13, 11, .4); C(2176, -4318, 44, 12, 11, .45, '#efe6d6', '#b0412c'); C(2104, -4330, 40, 12, 11, .3, '#efe6d6', '#b0412c');
  for (const [x, z, c] of [[2253, -4094, '#b0412c'], [2236, -4112, '#2f7a6a'], [2024, -4106, '#7a5232'], [2262, -4060, '#8d939b'], [1958, -4100, '#b0412c']]) C(x, z, 10, 7, 4.6, (x * 7 + z) % 5 * .5, '#7a5232', c);
  T.village = spots; return out;
}
