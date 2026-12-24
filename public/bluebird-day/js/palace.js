// Tsarska Bistritsa, rebuilt from photos: white walls on a grey stone base, dark timber bays and balconies, a glazed
// timber gallery over an arcade, low wide roofs, big white chimneys and a slim half-timbered tower with a needle spire.
import * as THREE from 'three';
const M = o => new THREE.MeshStandardMaterial({ roughness: .8, ...o }), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), H = Math.PI / 2;
const WHITE = '#f3f0e8', WOOD = '#3d2617', GLASS = '#2a3744', PX = 48;
const wood = M({ color: WOOD }), white = M({ color: WHITE }), snow = M({ color: '#f7f9fc', roughness: .95 }), stoneM = M({ color: '#86827c' }), glass = M({ color: GLASS, roughness: .25 });
const shade = g => { g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; };
const add = (g, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };

// facades are drawn in metres, y up from the ground
const cache = {};
function facade(kind, h) {
  const key = kind + h; if (cache[key]) return cache[key]; const W = 16, c = document.createElement('canvas'); c.width = W * PX; c.height = Math.round(h * PX); const g = c.getContext('2d');
  const R = (col, x, y, w, t) => { g.fillStyle = col; g.fillRect(x * PX, (h - y - t) * PX, w * PX, t * PX); };
  const arch = (col, x, y, w, t) => { g.fillStyle = col; g.beginPath(); const X = x * PX, Y = (h - y) * PX, ww = w * PX, r = ww / 2, top = (h - y - t) * PX + r; g.moveTo(X, Y); g.lineTo(X, top); g.arc(X + r, top, r, Math.PI, 0); g.lineTo(X + ww, Y); g.fill(); };
  const stone = t => { R('#8b8781', 0, 0, W, t); for (let r = 0; r * .4 < t; r++) for (let i = -1; i < 20; i++) { const v = 118 + ((i * 37 + r * 53) % 34 + 34) % 34; R(`rgb(${v},${v - 3},${v - 8})`, i * .85 + r % 2 * .42 + .03, r * .4 + .03, .79, Math.min(.34, t - r * .4 - .03)); } };
  const win = (x, y, w, t) => { R(WOOD, x - .16, y - .16, w + .32, t + .32); R(GLASS, x, y, w, t); R('#6b4a33', x + w / 2 - .04, y, .08, t); R('#6b4a33', x, y + t * .62, w, .07); };
  const teeth = (x, y, w) => { R(WOOD, x, y, w, .2); for (let i = x + .1; i < x + w - .1; i += .55) R(WOOD, i, y - .32, .2, .34); };
  R(WHITE, 0, 0, W, h); for (let i = 0; i < 90; i++) R(`rgba(150,142,124,${.03 + i % 5 * .012})`, (i * 7.3) % W, (i * 3.7) % h, 1.6, .5);
  if (kind === 'main') { stone(3.2); for (const x of [1.4, 5.4, 9.4, 13.4]) { win(x + .1, 1.2, 1, 1.1); win(x, 4.6, 1.2, 1.5); win(x - .05, h - 2.7, 1.3, 1.6); } teeth(.5, h - 3.6, 5.6); teeth(8.5, h - 3.6, 5.6); }
  if (kind === 'arcade') { R('#a7a39b', 0, 0, W, .9); for (let i = 0; i < 8; i++) { const x = i * 2 + .3; arch(WOOD, x - .1, 1.5, 1.6, 2.7); arch(GLASS, x + .04, 1.6, 1.32, 2.48); R('#6b4a33', x + .66, 1.6, .08, 2.4); for (const y of [2.2, 2.85]) R('#6b4a33', x + .04, y, 1.32, .06); } }
  if (kind === 'old') { stone(1.2); for (const x of [1.4, 5.4, 9.4, 13.4]) { arch(WOOD, x - .15, 1.5, 1.6, 2.2); arch(GLASS, x, 1.5, 1.3, 2.05); } const s = 4.4; R('#4a2f1f', 0, s, W, h - s); for (let y = s; y < h; y += .34) R('rgba(20,10,4,.45)', 0, y, W, .07); teeth(0, s, W); for (const x of [1.4, 5.4, 9.4, 13.4]) { R(WHITE, x - .28, s + 1.7, 1.86, 2.2); win(x, s + 2, 1.3, 1.6); } }
  if (kind === 'gallery') { R(WOOD, 0, 0, W, h); for (let x = 0; x < W; x += 1.333) { R('#8fa0ab', x + .14, 1.3, 1.06, h - 1.75); R('#5a3a26', x + .62, 1.3, .1, h - 1.75); R('#5a3a26', x + .14, 1.3 + (h - 1.75) * .6, 1.06, .08); for (let k = 0; k < 5; k++) R('#7a5236', x + .16 + k * .22, .22, .1, .85); } }
  if (kind === 'timber') { for (let i = 0; i < 8; i++) { const x = i * 2; R(WOOD, x, 0, .3, h); R(WOOD, x + .55, .95, 1.2, h - 1.25); R(GLASS, x + .72, 1.1, .86, h - 1.55); R('#6b4a33', x + 1.1, 1.1, .08, h - 1.55); } for (const y of [0, .75, h - .28]) R(WOOD, 0, y, W, .24); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return cache[key] = t;
}
const skin = (kind, h, w) => { const t = facade(kind, h).clone(); t.needsUpdate = true; t.repeat.set(Math.max(1, Math.round(w / 4)) / 4, 1); return M({ map: t }); };
function gable(L, D, h, t, ov, mat) { const p = new THREE.Shape(); p.moveTo(-D / 2 - ov, -ov * h / (D / 2)); p.lineTo(0, h); p.lineTo(D / 2 + ov, -ov * h / (D / 2)); p.lineTo(D / 2 + ov, -ov * h / (D / 2) - t); p.lineTo(0, h - t); p.lineTo(-D / 2 - ov, -ov * h / (D / 2) - t); p.closePath(); const g = new THREE.ExtrudeGeometry(p, { depth: L, bevelEnabled: false }); g.translate(0, 0, -L / 2); g.rotateY(H); return new THREE.Mesh(g, mat); }
function roof(g, L, D, y, rh, ov = 1.5) { const a = gable(L + ov * 2, D, rh, .3, ov, wood), b = gable(L + ov * 2 - .2, D, rh, .26, ov - .1, snow); a.position.y = y + .3; b.position.y = y + .58; g.add(a, b); }
function gableEnds(g, L, D, H0, rh, m) { const t = new THREE.Shape(); t.moveTo(-D / 2, 0); t.lineTo(0, rh); t.lineTo(D / 2, 0); t.closePath(); for (const s of [-1, 1]) { const e = add(g, new THREE.ShapeGeometry(t), m, s * (L / 2 - .02), H0, 0); e.rotation.y = s * H; } }
function chimney(g, x, y, z) { add(g, box(1.7, 3.6, 1.2), white, x, y, z); add(g, box(2, .22, 1.5), wood, x, y + 1.9, z); add(g, box(1.8, .2, 1.3), snow, x, y + 2.1, z); }
// a white house with a skin of windows, ridge along x
function house(L, D, h, kind, o = {}) {
  const g = new THREE.Group(), s = skin(kind, h, L), e = skin(kind === 'arcade' ? 'main' : kind, h, D); add(g, box(L, h, D), [e, e, white, white, s, s], 0, h / 2, 0); add(g, box(L + .3, 9, D + .3), stoneM, 0, -4.4, 0);
  const rh = o.rh || D * .3; roof(g, L, D, h, rh); gableEnds(g, L, D, h, rh + .1, kind === 'old' ? wood : white); for (const x of o.chimneys || []) chimney(g, x, h + rh + .7, x > 0 ? 1.4 : -1.4);
  for (const x of o.dormers || []) for (const sd of [-1, 1]) { add(g, box(2, 1.5, 2.6), wood, x, h + rh * .55 + .3, sd * D * .26); add(g, box(1.3, .8, .1), glass, x, h + rh * .55 + .45, sd * (D * .26 + 1.32)); add(g, box(2.7, .2, 3.4), snow, x, h + rh * .55 + 1.15, sd * D * .26); }
  return g;
}
// dark glazed bay on brackets, hung on a wall; sd = which side of the house (-1 or 1)
function bay(g, x, y, D, sd, w = 3.4, h = 3.1) { const z = sd * (D / 2 + .75); add(g, box(w, h, 1.6), skin('timber', h, w * 2), x, y, z); add(g, box(w + .1, .7, 1.7), white, x, y - h / 2 - .2, z); add(g, box(w + .5, .2, 2), wood, x, y + h / 2 + .1, z); for (const k of [-.4, 0, .4]) { const b = add(g, box(.25, 1.5, .25), wood, x + k * w, y - h / 2 - 1, sd * (D / 2 + .5)); b.rotation.x = sd * .7; } }
function balcony(g, x, y, D, sd, w = 3) { const z = sd * (D / 2 + .7); add(g, box(w, .2, 1.4), wood, x, y, z); add(g, box(w, .8, .12), skin('gallery', 4, w), x, y + .55, sd * (D / 2 + 1.36)); for (const k of [-1, 1]) add(g, box(.12, 2.8, .12), wood, x + k * (w / 2 - .1), y + 1.4, sd * (D / 2 + 1.3)); add(g, box(1.2, 2.2, .1), glass, x, y + 1.2, sd * (D / 2 + .06)); }

function mainHouse() { const g = house(56, 15, 11, 'main', { chimneys: [-17, 6, 19], dormers: [-8, 13] }); for (const sd of [-1, 1]) { bay(g, -24.5, 8.6, 15, sd); bay(g, 9, 8.6, 15, sd); balcony(g, 19.6, 7, 15, sd); } return shade(g); }
// the house with the lookout: a white bay runs up through the eaves to a little covered terrace
function lookoutHouse() {
  const g = house(14, 15, 11, 'main', {}), x = -7.9, top = 14.6; add(g, box(2.6, top, 5.6), [white, white, white, white, white, white], x + .4, top / 2, 0); add(g, box(2.7, 3.2, 5.7), stoneM, x + .4, 1.6, 0);
  const a = new THREE.Shape(); a.moveTo(-.8, 0); a.lineTo(-.8, 2); a.absarc(0, 2, .8, Math.PI, 0, true); a.lineTo(.8, 0); for (const [s, m, d] of [[1.22, wood, .02], [1, glass, .05]]) { const w = add(g, new THREE.ShapeGeometry(a), m, x - .9 - d, 7.2 - (s - 1) * .8, 0); w.rotation.y = -H; w.scale.set(s, s, 1); }
  add(g, box(1.2, .9, .1), glass, x - .92, 4.9, 0).rotation.y = H; add(g, box(4.4, 3.1, 5.4), wood, x + 1.4, top + 1.4, 0); add(g, box(.1, 1.9, 4), glass, x - .84, top + 1.7, 0); add(g, box(1, .9, 3.4), skin('gallery', 4, 3), x - 1.1, top + .5, 0);
  const r = new THREE.Group(); roof(r, 5.6, 6, 0, 1.5, 1.3); r.position.set(x + 1.6, top + 2.8, 0); g.add(r); bay(g, 3.4, 8.6, 15, 1); bay(g, 3.4, 8.6, 15, -1); return shade(g);
}
function galleryWing() { const g = house(36, 11, 8.6, 'arcade', { chimneys: [-13, -4], dormers: [4, 12] }); for (const sd of [-1, 1]) { add(g, box(26, 3.5, 1.1), [wood, wood, wood, wood, skin('gallery', 3.5, 26), skin('gallery', 3.5, 26)], 3.4, 6.75, sd * 5.9); for (let x = -9; x <= 16; x += 2) { const b = add(g, box(.22, 1.1, .22), wood, x, 4.7, sd * 5.8); b.rotation.x = sd * .7; } } return shade(g); }
function oldPalace() { const g = house(30, 12, 9.6, 'old', { chimneys: [8], dormers: [-6, 2] }); balcony(g, -10, 5, 12, 1, 5); balcony(g, 9, 5, 12, 1, 5); return shade(g); }
function tower() {
  const g = new THREE.Group(), f = M({ map: null, color: WHITE, flatShading: true }), cyl = (r0, r1, h, m, y, open = false) => { const o = add(g, new THREE.CylinderGeometry(r0, r1, h, 8, 1, open), m, 0, y, 0); o.rotation.y = Math.PI / 8; return o; };
  cyl(2.9, 3, 12.4, f, 6.2); cyl(3.15, 3.2, 9, stoneM, -4.3); cyl(3.7, 2.9, .9, f, 12.75); const t = facade('timber', 3.4).clone(); t.needsUpdate = true; t.repeat.set(1, 1); t.offset.x = .055; cyl(3.6, 3.6, 3.4, [M({ map: t, flatShading: true }), wood, wood], 14.8); cyl(4.4, 4.1, .35, wood, 16.6);
  const sp = [[4.5, 0], [3.4, .9], [2.5, 2.4], [1.7, 4.6], [.95, 7.4], [.16, 11]].map(([r, y]) => new THREE.Vector2(r, y)), s = add(g, new THREE.LatheGeometry(sp, 8), M({ color: '#a9bac8', metalness: .25, roughness: .5, flatShading: true, side: THREE.DoubleSide }), 0, 16.7, 0); s.rotation.y = Math.PI / 8;
  add(g, new THREE.SphereGeometry(.34, 10, 8), M({ color: '#c9b06a', metalness: .5, roughness: .4 }), 0, 27.9, 0); add(g, new THREE.CylinderGeometry(.04, .07, 2.6, 6), wood, 0, 29.1, 0);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; for (const y of [2.4, 5.4, 8]) { const w = add(g, box(.75, 1.3, .1), glass, Math.sin(a) * 2.72, y, Math.cos(a) * 2.72); w.rotation.y = a; const k = add(g, box(1, 1.55, .06), wood, Math.sin(a) * 2.7, y, Math.cos(a) * 2.7); k.rotation.y = a; } const w = add(g, box(.6, 1.7, .1), glass, Math.sin(a) * 2.7, 10.7, Math.cos(a) * 2.7); w.rotation.y = a; }
  return shade(g);
}
function chapel() {
  const g = new THREE.Group(), gr = M({ color: '#9aa6b0', roughness: .6, flatShading: true }); add(g, box(5.4, 4, 5.4), white, 0, 2, 0); add(g, box(5.7, 9, 5.7), stoneM, 0, -4, 0); for (const z of [-1, 1]) for (const x of [-1, 1]) add(g, box(.5, 4, .5), M({ color: '#c98f6a' }), x * 2.6, 2, z * 2.6);
  add(g, box(6.4, .3, 6.4), wood, 0, 4.1, 0); const r = add(g, new THREE.ConeGeometry(4.7, 1.8, 4), snow, 0, 5.15, 0); r.rotation.y = Math.PI / 4; add(g, new THREE.CylinderGeometry(1.1, 1.1, 1.7, 8), white, 0, 6.2, 0); add(g, new THREE.ConeGeometry(1.6, 1.7, 8), gr, 0, 7.9, 0); add(g, box(.1, 1.2, .1), wood, 0, 9.2, 0); add(g, box(.6, .1, .1), wood, 0, 9.4, 0);
  const a = new THREE.Shape(); a.moveTo(-.8, 0); a.lineTo(-.8, 1.7); a.absarc(0, 1.7, .8, Math.PI, 0, true); a.lineTo(.8, 0); add(g, new THREE.ShapeGeometry(a), M({ color: '#6b2f1c' }), 0, .5, 2.72); return shade(g);
}
function flagpole() { const g = new THREE.Group(); add(g, new THREE.CylinderGeometry(.07, .11, 16, 8), M({ color: '#ececec' }), 0, 8, 0); ['#ffffff', '#00966e', '#d62612'].forEach((c, i) => add(g, box(3.4, .7, .05), M({ color: c }), 1.8, 15.4 - i * .7, 0)); return shade(g); }

// where the parts stand on the satellite; the tower sits in the corner of the gallery wing and the main house
export function makePalace(at) {
  const p = at(mainHouse(), 1238, -3448, H, 12); at(lookoutHouse(), 1226, -3436, 0, 12); at(galleryWing(), 1239, -3494, H, 10); at(tower(), 1231, -3477, 0, 6); at(oldPalace(), 1222, -3548, 0, 14); at(chapel(), 1262, -3562, -H, 6); at(flagpole(), 1196, -3500, 0, 4); return p;
}
