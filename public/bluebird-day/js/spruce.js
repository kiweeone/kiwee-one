// Spruces. Close by: whorls of real boughs (needles and snow drawn once onto a small canvas, cut out along the edge).
// Further away: a picture of that same tree on crossed cards, taken when the game starts, so near and far always match.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const rng = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const H = 12.6;

// one bough seen from above, root at the bottom, tip at the top. Left half of the canvas: heavy snow; right half: a light dusting
function boughTexture(S) {
  const c = document.createElement('canvas'); c.width = S * 2; c.height = S; const g = c.getContext('2d'), R = rng(77);
  for (let half = 0; half < 2; half++) { const snow = half ? .34 : 1; g.save(); g.beginPath(); g.rect(half * S, 0, S, S); g.clip(); g.translate(half * S + S / 2, S); g.scale(S, -S); g.lineCap = 'round';
    const env = t => .485 * (t < .52 ? t / .52 : (1 - t) / .48);                                                 // the diamond the bough is cut from
    const twigs = []; for (let i = 0; i < 17; i++) { const t = .03 + i / 17 * .9; for (const s of [-1, 1]) { const a = .62 + R() * .2, u = t + (R() - .5) * .03; const reach = .68 + R() * .32; let l = 0; while (l < .6) { const x = Math.sin(a) * l, y = u + Math.cos(a) * l; if (y > .985 || x > env(Math.min(.999, y)) * reach) break; l += .01; } if (l > .025) twigs.push([0, u, s * a, l]); } }
    twigs.push([0, 0, 0, .985]);
    const needles = (col, w, n, len, k0 = 0) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (const [x, y, a, l] of twigs) { const dx = Math.sin(a), dy = Math.cos(a), m = Math.max(4, Math.round(l * n)); for (let i = 0; i < m; i++) { const f = (i + R()) / m, e = len * (1 - f * .45) * (.7 + R() * .5), b = a + (i % 2 ? 1 : -1) * (.5 + R() * .35), px = x + dx * l * f, py = y + dy * l * f; if (f < k0) continue; g.moveTo(px, py); g.lineTo(px + Math.sin(b) * e, py + Math.cos(b) * e); } } g.stroke(); };
    g.strokeStyle = '#16301f'; g.lineWidth = .03; g.beginPath(); for (const [x, y, a, l] of twigs) { g.moveTo(x, y); g.lineTo(x + Math.sin(a) * l * .94, y + Math.cos(a) * l * .94); } g.stroke();
    needles('#1c3527', .012, 90, .064); needles('#2c5039', .0085, 85, .06); needles('#47715a', .005, 60, .055);
    // snow lies in soft ridges along the twigs, thickest near the middle of the bough; the needle tips and the gaps stay green
    const ridge = (x, y, a, f0, f1, l, w0, col) => { const n = 7, L = [], Q = [], dx = Math.sin(a), dy = Math.cos(a); for (let i = 0; i <= n; i++) { const f = f0 + (f1 - f0) * i / n, u = i / n, w = w0 * Math.sin(Math.PI * (.12 + .84 * u)) ** .6 * (1 - f * .35) * (.8 + R() * .4), px = x + dx * l * f, py = y + dy * l * f; L.push([px - dy * w, py + dx * w]); Q.unshift([px + dy * w, py - dx * w]); } g.fillStyle = col; g.beginPath(); [...L, ...Q].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill(); };
    for (let i = 0; i < (half ? 90 : 230); i++) { const t = twigs[R() * twigs.length | 0], f = .08 + R() * .8, x = t[0] + Math.sin(t[2]) * t[3] * f, y = t[1] + Math.cos(t[2]) * t[3] * f; g.strokeStyle = `rgba(232,241,250,${.35 + R() * .4})`; g.lineWidth = .003 + R() * .004; g.beginPath(); for (let k = 0; k < 4; k++) { const b = t[2] + (R() - .5) * 1.5, l = .018 + R() * .03; g.moveTo(x, y); g.lineTo(x + Math.sin(b) * l, y + Math.cos(b) * l); } g.stroke(); }   // a dusting on the needles
    const beds = []; for (const [x, y, a, l] of twigs) { if (a === 0) { for (let f = .04; f < .9;) { const e = f + .1 + R() * .16; if (R() < (half ? .45 : .92)) beds.push([x, y, a, f, Math.min(.95, e), l, half ? .014 : .024]); f = e + R() * .04; } continue; } if (R() > (half ? .34 : .74)) continue; const f0 = R() * .22, f1 = f0 + .3 + R() * (half ? .15 : .36); beds.push([x, y, a, f0, Math.min(.86, f1), l, (half ? .009 : .0135) * (.65 + R() * .7)]); }
    for (const b of beds) ridge(b[0], b[1] - .008, b[2], b[3], b[4], b[5], b[6] * 1.15, '#b9cade'); for (const b of beds) ridge(...b, '#f4f8fd');
    g.restore(); }
  g.fillStyle = '#fff'; g.fillRect(0, S - S * .13, S * .13, S * .13);                                                    // a plain white patch for the trunk
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const plain = (g, col, f = () => 1) => { g = g.toNonIndexed(); const n = g.attributes.position.count, c = new Float32Array(n * 3), u = new Float32Array(n * 2).fill(.02), k = new THREE.Color(col); for (let i = 0; i < n; i++) { const s = f(g.attributes.position.getY(i)); c[i * 3] = k.r * s; c[i * 3 + 1] = k.g * s; c[i * 3 + 2] = k.b * s; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g; };
const boughs = () => { const pos = [], col = [], uv = [];
  const add = (a, y, r, w, up, dr, light, shade, ox = 0, oz = 0) => { const ca = Math.cos(a), sa = Math.sin(a), P = (d, o, h) => [ox + ca * d - sa * o, y + h, oz + sa * d + ca * o], h = light ? 1 : 0, U = (u, v) => [(u + h) * .5, v], tri = (...v) => { for (const [p, t, s] of v) { pos.push(...p); uv.push(...t); col.push(s, s, s); } };
    const root = [P(0, 0, up), U(.5, .005), shade * .5], m = [P(r * .54, 0, up * .72 - dr * .34), U(.5, .53), shade], L = [P(r * .5, -w, up * .3 - dr * .62), U(.005, .52), shade * .84], Q = [P(r * .5, w, up * .3 - dr * .62), U(.995, .52), shade * .84], T = [P(r, 0, -dr), U(.5, .995), shade];
    tri(root, L, m); tri(L, T, m); tri(T, Q, m); tri(Q, root, m); };
  return { add, done(parts) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const out = mergeGeometries([g, ...parts]), n = out.attributes.normal, p = out.attributes.position, v = new THREE.Vector3(); for (let k = 0; k < n.count; k++) { const x = p.getX(k), z = p.getZ(k), l = Math.hypot(x, z) || 1; v.set(n.getX(k), n.getY(k), n.getZ(k)); if (v.y < 0) v.negate(); v.multiplyScalar(.55).add(new THREE.Vector3(x / l * .75, .5, z / l * .75)).normalize(); n.setXYZ(k, v.x, v.y, v.z); } return out; } }; };   // soft, rounded light over the whole tree

function spruce(seed, lite) {
  const R = rng(seed * 991 + 7), slim = [1, .8, 1.14][seed % 3], N = lite ? 13 : 16, B = boughs(), trunk = new THREE.CylinderGeometry(.04, .26, H - .6, lite ? 5 : 7); trunk.translate(0, (H - .6) / 2, 0);
  const core = new THREE.CylinderGeometry(.02, .5 * slim, H - 2.4, 6, 1, true); core.translate(0, 1.5 + (H - 2.4) / 2, 0);
  for (let l = 0; l < N; l++) { const t = l / (N - 1), y = 1.1 + (1 - (1 - t) ** 1.28) * (H - 1.75), r0 = 2.95 * slim * (1 - (y - 1.1) / (H - 1.1)) ** .9 + .2, n = t > .8 ? 4 : t > .55 ? 5 : lite ? 5 : 6, a0 = R() * 6.28;
    for (let b = 0; b < n; b++) { const a = a0 + (b + (R() - .5) * .45) / n * 6.283, r = r0 * (.82 + R() * .34), old = 1 - t; B.add(a, y + (R() - .5) * .3, r, r * (.42 + R() * .1) + .1, .42 + t * .1, r * (.16 + old * .34 + R() * .14) - (t > .86 ? .42 : 0), R() > .58, .82 + R() * .24); } }
  const tip = new THREE.ConeGeometry(.13, 1.15, 5, 1, true); tip.translate(0, H - .25, 0);
  return B.done([plain(trunk, '#5a4232'), plain(core, '#22402e', y => .55 + y * .06), plain(tip, '#5f8570')]);
}
// dwarf pine: a round cushion, wider than high. Branches lie over each other like shingles, a few tips stick up through the snow
function klek(tiers, tips) {
  const R = rng(5), B = boughs();
  for (const [n, y, r0, dr] of tiers) for (let i = 0; i < n; i++) { const a = (i + R() * .5) / n * 6.283 + y * 3, r = r0 * (.78 + R() * .4); B.add(a, y + R() * .12, r, r * .42 + .12, .3, dr * (.8 + R() * .4), R() > .82, .66 + y * .22 + R() * .16); }
  for (let i = 0; i < tips; i++) { const a = i * 2.4 + R(), d = .35 + R() * 1.05; B.add(a, .75 - d * .3, .3 + R() * .2, .26, 0, -.62 - R() * .25, true, .8 + R() * .2, Math.cos(a) * d, Math.sin(a) * d); }
  const core = new THREE.SphereGeometry(1, 8, 2, 0, 6.2832, 0, 1.5708); core.scale(1.35, .85, 1.35);
  return B.done([plain(core, '#22402e', y => .55 + y * .4)]);
}

const noFlip = f => f.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - 1\.0/, '1.0'));   // a bough is lit the same from both sides
export function makeSpruces(R, mobile) {
  const tex = boughTexture(mobile ? 192 : 320), near = [1, 2, 3].map(k => spruce(k, mobile)), low = klek([[mobile ? 6 : 9, .5, 2.05, .42], [mobile ? 5 : 7, .82, 1.5, .4], [4, 1.05, .95, .3]], mobile ? 4 : 9), lowFar = klek([[6, .5, 2.05, .42], [5, .95, 1.4, .45]], 0);
  const std = (map, at, key, patch, size) => { const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .95, envMapIntensity: .5, side: THREE.DoubleSide, alphaTest: at }); m.onBeforeCompile = sh => { sh.fragmentShader = noFlip(sh.fragmentShader).replace('#include <alphatest_fragment>', `{ vec2 q = fwidth(vMapUv * vec2(${size})); diffuseColor.a *= 1. + .3 * max(0., log2(max(q.x, q.y))); }\n#include <alphatest_fragment>`); if (patch) patch(sh); }; m.customProgramCacheKey = () => key; return m; };
  // ---- the pictures: two trees from the side, two from above ----
  const W = mobile ? 160 : 256, w = 3.75, top = 13.4, pic = new THREE.WebGLRenderTarget(W * 2, W * 3), sc = new THREE.Scene(), px = new Uint8Array(W * W * 24);
  const flat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide, alphaTest: .4, toneMapped: false, fog: false }); flat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor = vec4(pow(gl_FragColor.rgb, vec3(1. / 2.2)), 1.);'); };
  const me = new THREE.Mesh(near[0], flat); sc.add(me); const side = new THREE.OrthographicCamera(-w, w, top, 0, 0, 40), up = new THREE.OrthographicCamera(-w, w, w, -w, 0, 40); side.position.set(0, 0, 20); up.position.set(0, 20, 0); up.rotation.x = -Math.PI / 2;
  const rt0 = R.getRenderTarget(), cc = new THREE.Color(), ca = R.getClearAlpha(), ac = R.autoClear, sh0 = R.shadowMap.autoUpdate; R.getClearColor(cc); R.setClearColor('#4a6355', 0); R.autoClear = false; R.shadowMap.autoUpdate = false; R.setRenderTarget(pic); pic.viewport.set(0, 0, W * 2, W * 3); pic.scissorTest = false; R.clear();
  const shot = (g, cam, x, y, a, b) => { me.geometry = g; pic.viewport.set(x, y, a, b); R.setRenderTarget(pic); R.render(sc, cam); };
  shot(near[0], side, 0, 0, W, W * 2); shot(near[1], side, W, 0, W, W * 2); shot(near[0], up, 0, W * 2, W, W); shot(near[1], up, W, W * 2, W, W);
  R.readRenderTargetPixels(pic, 0, 0, W * 2, W * 3, px); R.setRenderTarget(rt0); R.setClearColor(cc, ca); R.autoClear = ac; R.shadowMap.autoUpdate = sh0; pic.dispose(); flat.dispose();
  // colour bleeds a little past the edge, so the cut-out has no dark rim in the distance
  { const X = W * 2, Y = W * 3, on = new Uint8Array(X * Y); for (let i = 0; i < on.length; i++) on[i] = px[i * 4 + 3] > 127 ? 1 : 0; for (let pass = 0; pass < 3; pass++) { const add = []; for (let y = 1; y < Y - 1; y++) for (let x = 1; x < X - 1; x++) { const i = y * X + x; if (on[i]) continue; let r = 0, g = 0, b = 0, n = 0; for (const j of [i - 1, i + 1, i - X, i + X]) if (on[j]) { r += px[j * 4]; g += px[j * 4 + 1]; b += px[j * 4 + 2]; n++; } if (n) add.push(i, r / n, g / n, b / n); } for (let k = 0; k < add.length; k += 4) { const i = add[k]; px[i * 4] = add[k + 1]; px[i * 4 + 1] = add[k + 2]; px[i * 4 + 2] = add[k + 3]; on[i] = 1; } }
    for (let i = 0; i < on.length; i++) if (!on[i]) { px[i * 4] = 140; px[i * 4 + 1] = 160; px[i * 4 + 2] = 158; } }
  const far = new THREE.DataTexture(px, W * 2, W * 3); far.colorSpace = THREE.SRGBColorSpace; far.generateMipmaps = true; far.minFilter = THREE.LinearMipmapLinearFilter; far.magFilter = THREE.LinearFilter; far.anisotropy = 2; far.needsUpdate = true;
  // crossed cards, cut close to the tree so that little is drawn for nothing; sheets with the view from above for when you look down on them
  const cards = (v, n, tops, s = 1) => { const P = [], N = [], U = [], C = [], pt = (x, y, z, nx, ny, nz, u, t, c) => { P.push(x, y, z); const l = Math.hypot(nx, ny, nz); N.push(nx / l, ny / l, nz / l); U.push(u, t); C.push(c, c, c); };
    for (let k = 0; k < n; k++) { const a = (k + .15) / n * Math.PI, ca = Math.cos(a), sa = Math.sin(a), m = k % 2 ? -1 : 1, q = (x, y) => pt(x * ca * s, y, x * sa * s, x / w * ca * 1.2, .5, x / w * sa * 1.2, (v + .5 + m * x / w * .5) / 2, y / top * 2 / 3, .8 + .2 * y / top); const a0 = 3.7, a1 = .75; q(-a0, .02); q(a0, .02); q(a1, top - .05); q(-a0, .02); q(a1, top - .05); q(-a1, top - .05); }
    for (const [y, r] of tops) { const q = (x, z) => pt(x * r, y, z * r, x * .5, 1, z * .5, (v + .5 + x * r / w * .5) / 2, 2 / 3 + (.5 - z * r / w * .5) / 3, .78); q(-1, -1); q(-1, 1); q(1, 1); q(-1, -1); q(1, 1); q(1, -1); }
    const g = new THREE.BufferGeometry(); for (const [k, d, i] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(d, i)); return g; };
  return { near, low, lowFar, tex, far, std, mid: cards(0, 3, [[2.2, 2.7], [5.2, 1.7]]), cone: cards(1, 2, [[3, 2.2]]), tiny: cards(0, 2, []), nearMat: (patch, key = 'spruce') => std(tex, .42, key, patch, `${tex.image.width}., ${tex.image.height}.`), /* darker: the shade between the boughs, which a flat picture does not have */ farMat: () => { const m = std(far, .5, 'sprucepic', null, `${W * 2}., ${W * 3}.`); m.color.setRGB(.64, .755, .67); return m; } };
}
