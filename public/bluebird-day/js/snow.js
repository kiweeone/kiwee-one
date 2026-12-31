// Snow you can mark: a real trench behind the board (raised, crumbled banks and a shaded floor), older tracks on the pistes, and powder clouds that catch the sun.
import * as THREE from 'three';
const rnd = s => { const v = Math.sin(s * 127.1) * 43758.5453; return v - Math.floor(v); };

export function makeTracks(T, scene, world, MOBILE) {
  // the snow material itself (same light, same grain), plus: x = how deep in the trench, y = how crumbled
  const base = T.material, mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .78, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 });
  mat.onBeforeCompile = sh => { base.onBeforeCompile(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aT;varying vec2 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=aT;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vT;')
      .replace('diffuseColor.rgb*=col;', 'diffuseColor.rgb*=mix(col,vec3(.93,.95,.98),.6)*mix(vec3(1.),vec3(.66,.78,.96),clamp(vT.x,0.,1.)*.85);')
      .replace('#include <emissivemap_fragment>', `{ vec2 p=vW.xz; float e=.05; float c0=vn(p*7.)+vn(p*17.)*.6,cx=vn((p+vec2(e,0.))*7.)+vn((p+vec2(e,0.))*17.)*.6,cz=vn((p+vec2(0.,e))*7.)+vn((p+vec2(0.,e))*17.)*.6;
  normal=normalize(normal-mat3(viewMatrix)*vec3(cx-c0,0.,cz-c0)/e*.085*vT.y*smoothstep(45.,4.,length(uCam-vW))); }\n#include <emissivemap_fragment>`); };
  mat.customProgramCacheKey = () => 'snowtrack';

  // height of the snow exactly as the terrain mesh draws it (two triangles per cell), so a track never floats or sinks
  const G = T.G, surf = (x, z) => { const fj = (x - G.x0) / G.step, fi = (z - G.z0) / G.step, j = Math.floor(fj), i = Math.floor(fi), u = fj - j, v = fi - i, g = (a, b) => T.rawH(G.x0 + b * G.step, G.z0 + a * G.step);
    const h01 = g(i, j + 1), h10 = g(i + 1, j); let h; if (u + v <= 1) { const h00 = g(i, j); h = h00 + (h01 - h00) * u + (h10 - h00) * v; } else { const h11 = g(i + 1, j + 1); h = h11 + (h10 - h11) * (1 - u) + (h01 - h11) * (1 - v); }
    return h + T.heightAt(x, z) - T.rawH(x, z); };
  // across the track: [offset in half-widths, offset in bank-widths, height in bank-heights, depth shade, crumble]
  const P = [[-1, -1.7, -.12, 0, .3], [-1, -1, .55, 0, 1], [-1, -.35, 1, .1, 1], [-.96, 0, .42, .75, .8], [-.72, 0, .06, 1, .35], [.72, 0, .06, 1, .35], [.96, 0, .42, .75, .8], [1, .35, 1, .1, 1], [1, 1, .55, 0, 1], [1, 1.7, -.12, 0, .3]], M = P.length,
    P2 = [[-1, -1, -.1, 0, .3], [-1, -.3, .8, .1, .9], [-.93, 0, .06, 1, .35], [-.42, 0, .06, 1, .35], [-.32, 0, .62, .12, .7], [.32, 0, .62, .12, .7], [.42, 0, .06, 1, .35], [.93, 0, .06, 1, .35], [1, .3, .8, .1, .9], [1, 1, -.1, 0, .3]];   // P2: two skis, a ridge between them
  const nv = new THREE.Vector3();
  // one row across the track at (x,z), heading (dx,dz); hl / hr = bank heights left / right
  function row(pos, nor, at, k, x, z, dx, dz, w, b, hl, hr, sd, PP = P) {
    const sx = dz, sz = -dx; T.normalAt(x, z, nv, .8); const prev = [];
    for (let q = 0; q < M; q++) { const p = PP[q], R = q >= M / 2, r0 = sd * .11, r1 = (() => { const f = r0 - Math.floor(r0), u = f * f * (3 - 2 * f), k0 = Math.floor(r0); return rnd(k0 * 13.7 + q * 3.1) * (1 - u) + rnd((k0 + 1) * 13.7 + q * 3.1) * u; })(), h = (R ? hr : hl) * (p[2] > .3 ? .9 + r1 * .2 : 1), o = p[0] * w + p[1] * b * (.95 + r1 * .1), X = x + sx * o, Z = z + sz * o;
      prev.push([o, p[2] * h]); const i = (k * M + q) * 3; pos[i] = X; pos[i + 1] = surf(X, Z) + .018 + p[2] * h; pos[i + 2] = Z; at[(k * M + q) * 2] = p[3]; at[(k * M + q) * 2 + 1] = p[4]; }
    for (let q = 0; q < M; q++) { const a = prev[Math.max(0, q - 1)], c = prev[Math.min(M - 1, q + 1)], g = Math.max(-.75, Math.min(.75, -(c[1] - a[1]) / Math.max(.05, c[0] - a[0]))), i = (k * M + q) * 3; const X = nv.x + sx * g, Z = nv.z + sz * g, l = Math.hypot(X, nv.y, Z); nor[i] = X / l; nor[i + 1] = nv.y / l; nor[i + 2] = Z / l; } }
  const strip = (n, wrap) => { const id = []; for (let k = 0; k < (wrap ? n : n - 1); k++) for (let q = 0; q < M - 1; q++) { const a = k * M + q, c = ((k + 1) % n) * M + q; id.push(a, c, a + 1, a + 1, c, c + 1); } return id; };

  // ---- her own trench ----
  const N = MOBILE ? 1800 : 3600, pos = new Float32Array(N * M * 3).fill(-900), nor = new Float32Array(N * M * 3), at = new Float32Array(N * M * 2), g = new THREE.BufferGeometry();
  for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
  const aP = new THREE.BufferAttribute(pos, 3), aN = new THREE.BufferAttribute(nor, 3), aA = new THREE.BufferAttribute(at, 2); for (const a of [aP, aN, aA]) a.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', aP); g.setAttribute('normal', aN); g.setAttribute('aT', aA); g.setIndex(strip(N, true));
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false; scene.add(mesh);
  const young = []; let head = 0, on = false, lx = 0, lz = 0, seq = 0, W0 = .2; const mark = k => { aP.addUpdateRange(k * M * 3, M * 3); aN.addUpdateRange(k * M * 3, M * 3); aA.addUpdateRange(k * M * 2, M * 2); aP.needsUpdate = aN.needsUpdate = aA.needsUpdate = true; };
  const sink = (k, x, z) => { k = (k + N) % N; for (let q = 0; q < M; q++) { const i = (k * M + q) * 3; pos[i] = x; pos[i + 1] = -900; pos[i + 2] = z; } mark(k); };
  const push = () => { const k = head; head = (head + 1) % N; return k; };
  function update(S) {
    const sp = Math.hypot(S.vel.x, S.vel.z), ok = !S.air && !S.rail && !S.onRoof && (S.wipe <= 0 || S.down) && sp > .7 && S.mode !== 'walk' && S.mode !== 'stand';
    if (!ok) { young.length = 0; if (on) { sink(push(), lx, lz); on = false; } return; }
    const d = Math.hypot(S.pos.x - lx, S.pos.z - lz); if (on && d < .2) return; if (on && d > 6) { sink(push(), lx, lz); on = false; }
    if (!on) { sink(push(), S.pos.x, S.pos.z); on = true; }
    const dx = S.vel.x / sp, dz = S.vel.z / sp, slip = Math.abs(Math.sin(S.h - Math.atan2(dx, dz))), gr = T.sample(T.groom, S.pos.x, S.pos.z) / 255, e = Math.min(1, Math.abs(S.edge) * 1.5);
    W0 += ((S.skis ? .19 : .13) + slip * (S.skis ? .7 : .3) + (S.brake || 0) * .25 + (S.down ? .3 : 0) - W0) * .3;
    const h = (gr > .25 ? .06 : .12) + e * .06 + (S.pow > .5 ? .05 : 0), out = Math.sign(S.edge || 0), b = .1 + h * .6, steps = on && d < 6 && d > .45 ? Math.min(12, Math.round(d / .3)) : 1;
    for (let q = 1; q <= steps; q++) { const f = q / steps, x = lx + (S.pos.x - lx) * f, z = lz + (S.pos.z - lz) * f, k = push(); young.push([k, steps > 1 ? x : S.pos.x, steps > 1 ? z : S.pos.z, dx, dz, W0, b, h * (1 + .7 * out * e), h * (1 - .45 * out * e), seq++, S.skis && !S.down ? P2 : P]); }
    for (let i = young.length - 1; i >= 0; i--) { const y = young[i], a = Math.hypot(S.pos.x - y[1], S.pos.z - y[2]), f = .1 + .9 * Math.min(1, Math.max(0, (a - .5) / .9)) ** 1.5; row(pos, nor, at, y[0], y[1], y[2], y[3], y[4], y[5], y[6], y[7] * f, y[8] * f, y[9], y[10]); mark(y[0]); if (f >= 1) young.splice(i, 1); }   // the banks rise behind the board, not through the legs
    lx = S.pos.x; lz = S.pos.z; sink(head, lx, lz); sink(head + 1, pos[((head + 2) % N) * M * 3], pos[((head + 2) % N) * M * 3 + 2]);
  }

  // ---- what others left: long curving tracks down every run, built piece by piece as she gets near ----
  const old = [], CH = 90, ST = MOBILE ? 1.1 : .75, SEE = MOBILE ? 120 : 190;
  world.runs.forEach((r, ri) => { if (r.pts.length < 6) return; const c = new THREE.CatmullRomCurve3(r.pts.map(p => new THREE.Vector3(p[0], 0, p[2])), false, 'centripetal'); let L = 0; for (let i = 1; i < r.pts.length; i++) L += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][2] - r.pts[i - 1][2]);
    c.arcLengthDivisions = Math.min(1200, r.pts.length * 8); const n = MOBILE ? 2 : r.free || r.wild ? 3 : 4;
    for (let l = 0; l < n; l++) for (let s = 0; s < L; s += CH) { const m = c.getPointAt(Math.min(1, (s + CH / 2) / L)); old.push({ c, L, s, x: m.x, z: m.z, sd: ri * 17 + l * 5.3, wa: r.pts.map(p => p[3] * .8), n: r.pts.length - 1, ski: l % 2 === 0, free: r.free, m: null }); } });
  function build(o) {
    const n = Math.floor(Math.min(CH, o.L - o.s) / ST) + 1; if (n < 3) return false; const J = o.ski ? 2 : 1, ps = new Float32Array(n * M * 3 * J), ns = new Float32Array(ps.length), as = new Float32Array(n * M * 2 * J), id = [], p = new THREE.Vector3(), t = new THREE.Vector3();
    const lane = s => { const a = o.sd, f = Math.min(o.n - .001, Math.max(0, s / o.L * o.n)), fi = f | 0, hw = o.wa[fi] + (o.wa[fi + 1] - o.wa[fi]) * (f - fi); return hw * (Math.sin(s / (17 + rnd(a) * 16) + a) * .55 + Math.sin(s / (41 + rnd(a + 1) * 30) + a * 2) * .6); }, one = strip(n, false);
    const at0 = s => { const u = Math.min(1, Math.max(0, s / o.L)); o.c.getPointAt(u, p); o.c.getTangentAt(u, t); const f = lane(s); return [p.x + t.z * f, p.z - t.x * f]; };
    for (let k = 0; k < n; k++) { const s = o.s + k * ST, a = at0(s), b = at0(Math.min(o.L, s + .6)), c = at0(Math.max(0, s - .6)), l = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1, dx = (b[0] - c[0]) / l, dz = (b[1] - c[1]) / l, bump = Math.abs(T.heightAt(a[0], a[1]) - T.rawH(a[0], a[1])) > .02;
      for (let q = 0; q < J; q++) { const off = J > 1 ? (q ? .2 : -.2) : 0, h = bump ? -.6 : (o.free ? .09 : .042) + Math.sin(s * .21 + o.sd) * .008, K = k + q * n; row(ps, ns, as, K, a[0] + dz * off, a[1] - dx * off, dx, dz, J > 1 ? .055 : .17, J > 1 ? .06 : .13, h, h, s * 3 + o.sd + q); if (bump) for (let v = 0; v < M; v++) ps[(K * M + v) * 3 + 1] -= 1; } }
    for (let q = 0; q < J; q++) for (const v of one) id.push(v + q * n * M);
    for (let i = 0; i < as.length; i += 2) { as[i] *= .7; as[i + 1] *= .45; }
    const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.BufferAttribute(ps, 3)); og.setAttribute('normal', new THREE.BufferAttribute(ns, 3)); og.setAttribute('aT', new THREE.BufferAttribute(as, 2)); og.setIndex(id); og.computeBoundingSphere();
    const me = new THREE.Mesh(og, mat); me.receiveShadow = true; me.matrixAutoUpdate = false; scene.add(me); return me; }
  let scan = 0;
  function ambient(cam) { let made = 0; const n = Math.min(old.length, 260); for (let i = 0; i < n; i++) { const o = old[scan = (scan + 1) % old.length], d = Math.hypot(o.x - cam.x, o.z - cam.z) < SEE; if (d && o.m === null) { if (made++ > 1) continue; o.m = build(o); } if (o.m) { o.m.visible = d; if (!d && Math.hypot(o.x - cam.x, o.z - cam.z) > SEE * 3) { scene.remove(o.m); o.m.geometry.dispose(); o.m = null; } } } }
  return { update, ambient, mesh, mat, get rows() { return seq; } };
}

// powder: soft clouds that grow, thin out and light up against the sun
export function makePowder(scene, n, sun, hemi, sunDir) {
  const pos = new Float32Array(n * 3).fill(-1e4), vel = new Float32Array(n * 3), life = new Float32Array(n), a = new Float32Array(n * 3), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uS: { value: new THREE.Color() }, uA: { value: new THREE.Color() }, uD: { value: sunDir }, uH: { value: 600 } },
    vertexShader: `attribute vec3 a;varying vec3 vA;varying float vB;varying float vN;uniform float uH;uniform vec3 uD;
void main(){vA=a;vec4 p=modelViewMatrix*vec4(position,1.);vec3 v=normalize(position-cameraPosition);vB=pow(max(dot(v,uD),0.),3.);vN=smoothstep(.6,2.6,-p.z);gl_Position=projectionMatrix*p;gl_PointSize=min(uH*.55,uH*a.y/max(.4,-p.z));if(a.x<=0.)gl_Position=vec4(2.,2.,2.,1.);}`,
    fragmentShader: `varying vec3 vA;varying float vB;varying float vN;uniform vec3 uS,uA;
float h(vec2 p){p=fract(p*vec2(233.34,851.73));p+=dot(p,p+23.45);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;vec2 s=gl_PointCoord*3.2+vA.z*37.;float n=vn(s*1.3)*.5+vn(s*3.1)*.32+vn(s*7.)*.18;float al=smoothstep(.0,.5,(1.-r)*1.15-(1.-n)*1.05+.12)*(1.-r)*vA.x*vN;
vec3 c=uA+uS*(.62-q.y*.16+n*.18+vB*.6);gl_FragColor=vec4(min(c,vec3(1.)),al*(vA.y<.3?.95:.72));}` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts); let i = 0; const top = new Float32Array(n), sz = new Float32Array(n);
  return { get live() { let c = 0; for (let k = 0; k < n; k++) if (life[k] > 0) c++; return c; }, puff(p, v, cnt, spread, L = 1.3, size = 1) { for (let k = 0; k < cnt; k++) { const q = i++ % n, j = q * 3; pos[j] = p.x + (Math.random() - .5) * .5; pos[j + 1] = p.y + .06; pos[j + 2] = p.z + (Math.random() - .5) * .5; const f = .45 + Math.random() * .8; vel[j] = v.x * f + (Math.random() - .5) * spread; vel[j + 1] = v.y * f + Math.random() * spread * .5; vel[j + 2] = v.z * f + (Math.random() - .5) * spread; top[q] = life[q] = L * (.5 + Math.random() * .7); { const u = Math.random(); sz[q] = size * (u < .62 ? .04 + u * .1 : .4 + Math.random() * .55); } a[j + 2] = Math.random(); } },
    update(dt, H) { m.uniforms.uH.value = H; m.uniforms.uS.value.copy(sun.color).multiplyScalar(.5); m.uniforms.uA.value.copy(hemi.color).multiplyScalar(.14).addScalar(.66); const k = Math.max(0, 1 - dt * 2.1);
      for (let q = 0; q < n; q++) if (life[q] > 0) { const j = q * 3; life[q] -= dt; vel[j] *= k; vel[j + 2] *= k; vel[j + 1] = vel[j + 1] * k - (sz[q] < .2 ? 5.5 : 1.3) * dt; pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt; const f = Math.max(0, life[q] / top[q]), sm = sz[q] < .2; a[j] = f * f * (3 - 2 * f) * Math.min(1, (1 - f) * 9 + .25); a[j + 1] = sz[q] * (sm ? 1 : .4 + (1 - f) * 1.3); if (life[q] <= 0) a[j] = 0; }
      g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true; } };
}
