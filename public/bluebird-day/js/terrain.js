import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { K } from './scale.js';
import { pipeShape } from './pipe.js';
import { shapeRiver } from './bistritsa.js';
import { shapeCrazy } from './crazy.js';

// Height field + chunked LOD terrain with a snow shader.
export async function loadTerrain(base, world) {
  const G0 = world.grid, F = 2, G = { ...G0, step: G0.step / F, cols: (G0.cols - 1) * F + 1, rows: (G0.rows - 1) * F + 1, base_rows: ((G0.base_rows || G0.rows) - 1) * F + 1 };   // survey grid → finer grid, curved between the survey points
  const [hb, img] = await Promise.all([
    fetch(base + 'data/height.bin').then(r => r.arrayBuffer()),
    new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = base + 'data/maps.png'; }),
  ]);
  const q = new Uint16Array(hb);
  let H = new Float32Array(q.length);
  // cubic (Catmull-Rom) upsampling by 2
  function up(a, C, R) { const C2 = (C - 1) * 2 + 1, t = new Float32Array(C2 * R), o = new Float32Array(C2 * ((R - 1) * 2 + 1));
    for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const k = i * C + j; t[i * C2 + j * 2] = a[k]; if (j < C - 1) t[i * C2 + j * 2 + 1] = (9 * (a[k] + a[k + 1]) - a[k - (j ? 1 : 0)] - a[k + (j < C - 2 ? 2 : 1)]) / 16; }
    for (let i = 0; i < R; i++) for (let j = 0; j < C2; j++) { const k = i * C2 + j, p = i ? k - C2 : k, n = i < R - 1 ? k + C2 : k, m = i < R - 2 ? k + C2 * 2 : n; o[i * 2 * C2 + j] = t[k]; if (i < R - 1) o[(i * 2 + 1) * C2 + j] = (9 * (t[k] + t[n]) - t[p] - t[m]) / 16; }
    return o; }
  for (let i = 0; i < q.length; i++) H[i] = q[i] * G.yq;
  H = up(H, G0.cols, G0.rows);
  // level ground at the chairlift and gondola stations, so nothing drags through the snow on the way in or out
  for (const [k, l] of Object.entries(world.lifts)) { if (!/^(gondola|yastrebets_express|markudjik_2|sitnyakovo_express|martinovi_express)$/.test(k)) continue; const at = (x, z) => { const fj = (x - G.x0) / G.step, fi = (z - G.z0) / G.step, j = fj | 0, i = fi | 0, u = fj - j, v = fi - i, q = i * G.cols + j; return (H[q] * (1 - u) + H[q + 1] * u) * (1 - v) + (H[q + G.cols] * (1 - u) + H[q + G.cols + 1] * u) * v; };
    for (const [e, n] of [[0, 1], [l.path.length - 1, l.path.length - 2]]) { const E = l.path[e], N = l.path[n], L = Math.hypot(N[0] - E[0], N[2] - E[2]), ux = (N[0] - E[0]) / L, uz = (N[2] - E[2]) / L, y0 = at(E[0], E[2]), far = Math.min(34, L * .6), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, c0 = Math.floor((E[0] - G.x0) / G.step), r0 = Math.floor((E[2] - G.z0) / G.step);
      for (let i = r0 - 18; i <= r0 + 18; i++) for (let j = c0 - 18; j <= c0 + 18; j++) { if (i < 0 || j < 0 || i >= G.rows || j >= G.cols) continue; const x = G.x0 + j * G.step - E[0], z = G.z0 + i * G.step - E[2], s = x * ux + z * uz, t = Math.abs(x * uz - z * ux), w = sm(-6, 0, s) * (1 - sm(far, far + 22, s)) * (1 - sm(8, 20, t)), q = i * G.cols + j; { const pd = k === 'gondola' ? 0 : sm(-15, -9, s) * (1 - sm(8, 14, s)) * (1 - sm(8, 14, t)); H[q] += (y0 - H[q]) * pd; }   /* flat pad under the chairlift platforms */
        { const yt = y0 - 1.3 * (k === 'gondola' ? sm(1, 9, s) : sm(9, 18, s)); if (w > 0 && H[q] > yt) H[q] += (yt - H[q]) * w; } } } }
  { const N = world.nodes.gondola_mid, P = world.lifts.gondola.path, A = P[0], B = P[P.length - 1], L = Math.hypot(B[0] - A[0], B[2] - A[2]), ux = (B[0] - A[0]) / L, uz = (B[2] - A[2]) / L, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, c0 = Math.round((N[0] - G.x0) / G.step), r0 = Math.round((N[2] - G.z0) / G.step), y0 = H[r0 * G.cols + c0];   // mid station: the same, a level floor to glide across
    for (let i = r0 - 9; i <= r0 + 9; i++) for (let j = c0 - 9; j <= c0 + 9; j++) { const x = G.x0 + j * G.step - N[0], z = G.z0 + i * G.step - N[2], w = (1 - sm(18, 30, Math.abs(x * ux + z * uz))) * (1 - sm(12, 22, Math.abs(x * uz - z * ux))), q = i * G.cols + j; H[q] += (y0 - H[q]) * w; } }
  const crazy = shapeCrazy(H, G, world), river = shapeRiver(H, G, world);   // the Bistritsa, the palace terraces and the lanes
  const cv = document.createElement('canvas'); cv.width = G0.cols; cv.height = G0.rows;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
  const px = cx.getImageData(0, 0, G0.cols, G0.rows).data;
  const groom = new Uint8Array(G.cols * G.rows), dens = new Uint8Array(G.cols * G.rows), runId = new Uint8Array(G.cols * G.rows);
  const mpx = new Uint8Array(G.cols * G.rows * 4), C0 = G0.cols;
  for (let i = 0; i < G.rows; i++) for (let j = 0; j < G.cols; j++) { const a = i >> 1, b = j >> 1, c = Math.min(G0.rows - 1, a + (i & 1)), d = Math.min(C0 - 1, b + (j & 1)), k = i * G.cols + j, p = (a * C0 + b) * 4, q1 = (a * C0 + d) * 4, r = (c * C0 + b) * 4, s = (c * C0 + d) * 4;
    groom[k] = (px[p] + px[q1] + px[r] + px[s]) >> 2; dens[k] = (px[p + 1] + px[q1 + 1] + px[r + 1] + px[s + 1]) >> 2; runId[k] = px[p + 2]; mpx[k * 4] = groom[k]; mpx[k * 4 + 1] = dens[k]; mpx[k * 4 + 2] = runId[k]; mpx[k * 4 + 3] = 255; }
  { const N = G.cols * G.rows, U = new Float32Array(N).fill(9), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, near = new Uint8Array(N);
    for (const r of world.runs) { if (r.id === 'musala_freeride' || r.wild) continue; for (let i = 0; i < r.pts.length - 1; i++) { const p = r.pts[i], q = r.pts[i + 1], dx = q[0] - p[0], dz = q[2] - p[2], L2 = dx * dx + dz * dz || 1e-6, mw = Math.max(p[3], q[3]), pad = mw * 1.6 + 26;
        const j0 = Math.max(0, Math.floor((Math.min(p[0], q[0]) - pad - G.x0) / G.step)), j1 = Math.min(G.cols - 1, Math.ceil((Math.max(p[0], q[0]) + pad - G.x0) / G.step)), i0 = Math.max(0, Math.floor((Math.min(p[2], q[2]) - pad - G.z0) / G.step)), i1 = Math.min(G.rows - 1, Math.ceil((Math.max(p[2], q[2]) + pad - G.z0) / G.step));
        for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) { const x = G.x0 + b * G.step, z = G.z0 + a * G.step, t = Math.min(1, Math.max(0, ((x - p[0]) * dx + (z - p[2]) * dz) / L2)), d = Math.hypot(x - p[0] - dx * t, z - p[2] - dz * t), w = p[3] + (q[3] - p[3]) * t, k = a * G.cols + b; near[k] = 1; const u = 1 + (d - w) / 6; if (u < U[k]) U[k] = u; } } }   // u = 1 at the edge, one unit = 6 m
    for (let k = 0; k < N; k++) { const extra = runId[k] & 128; runId[k] &= 127; if (near[k] && !extra) groom[k] = Math.round(255 * (1 - ss(.55, 1.25, U[k]))); if (near[k]) dens[k] = Math.round(dens[k] * ss(1.05, 1.9, U[k])); mpx[k * 4] = groom[k]; mpx[k * 4 + 1] = dens[k]; mpx[k * 4 + 2] = runId[k]; } }
  const powR = new Set(world.runs.map((r, i) => r.id === 'cherveno_zname' ? i + 1 : 0).filter(Boolean)); for (let k = 0; k < groom.length; k++) if (powR.has(runId[k])) groom[k] = Math.min(groom[k], 20);   // marked but never groomed
  crazy.maps(runId, dens); river.maps(groom, dens, runId); for (let k = 0; k < G.cols * G.rows; k++) { mpx[k * 4] = groom[k]; mpx[k * 4 + 1] = dens[k]; mpx[k * 4 + 2] = runId[k]; }
  const mapTex = new THREE.DataTexture(mpx, G.cols, G.rows); mapTex.generateMipmaps = true; mapTex.needsUpdate = true; mapTex.flipY = false; mapTex.colorSpace = THREE.NoColorSpace;
  mapTex.minFilter = THREE.LinearMipmapLinearFilter; mapTex.magFilter = THREE.LinearFilter; mapTex.anisotropy = 4;

  const W = (G.cols - 1) * G.step, D = (G.rows - 1) * G.step;
  const bumps = [];                       // analytic additions (kickers)
  function rawH(x, z) {
    let fj = (x - G.x0) / G.step, fi = (z - G.z0) / G.step;
    fj = Math.min(Math.max(fj, 0), G.cols - 1.001); fi = Math.min(Math.max(fi, 0), G.rows - 1.001);
    const j = fj | 0, i = fi | 0, tj = fj - j, ti = fi - i, k = i * G.cols + j;
    return H[k] * (1 - tj) * (1 - ti) + H[k + 1] * tj * (1 - ti) + H[k + G.cols] * (1 - tj) * ti + H[k + G.cols + 1] * tj * ti;
  }
  const pipe = pipeShape(rawH);
  function heightAt(x, z) {
    let h = pipe.height(x, z, rawH(x, z));
    for (const b of bumps) { const v = b.f(x, z); if (v) h += v; }
    const w = river.water(x, z); return w > h ? w : h;
  }
  function sample(arr, x, z) {
    const j = Math.round((x - G.x0) / G.step), i = Math.round((z - G.z0) / G.step);
    if (i < 0 || j < 0 || i >= G.rows || j >= G.cols) return 0;
    return arr[i * G.cols + j];
  }
  const nrm = new THREE.Vector3();
  function normalAt(x, z, out = nrm, e = 1.5) {
    const P = pipe.near(x, z); if (P && Math.abs(P.t) < pipe.W + 1.5) { if (Math.abs(P.t) <= pipe.W + .02) { const a = pipe.on(P.s), t = Math.min(Math.abs(P.t), pipe.W - .03) * Math.sign(P.t), dt = (pipe.wall(t + .02) - pipe.wall(t - .02)) / .04 * a, [x1, z1] = pipe.point(P.s + .6, t), tx = P.tx, tz = P.tz, ax = P.ax, az = P.az, [x0, z0] = pipe.point(P.s - .6, t), ds = (heightAt(x1, z1) - heightAt(x0, z0)) / 1.2;
        return out.set(-dt * ax - ds * tx, 1, -dt * az - ds * tz).normalize(); } e = Math.min(e, .3); }
    const hx = heightAt(x + e, z) - heightAt(x - e, z), hz = heightAt(x, z + e) - heightAt(x, z - e);
    return out.set(-hx, 2 * e, -hz).normalize();
  }

  // ---------- snow material ----------
  const uniforms = { uAlp: { value: G.z0 + ((G.base_rows || G.rows) - 1) * G.step }, uMap: { value: mapTex }, uGrid: { value: new THREE.Vector4(G.x0, G.z0, W, D) }, uCam: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 1, 0) } };
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .78, metalness: 0 });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;\nvarying vec3 vNw;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vNw=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW;varying vec3 vNw;uniform sampler2D uMap;uniform vec4 uGrid;uniform float uAlp;uniform vec3 uCam;uniform vec3 uSun;
float h21(vec2 p){p=fract(p*vec2(233.34,851.73));p+=dot(p,p+23.45);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec2 muv=(vW.xz-uGrid.xy)/uGrid.zw; vec4 M=texture2D(uMap,muv);
float groom=M.r, dens=M.g;
float slope=1.-clamp(vNw.y,0.,1.);
vec2 fall=normalize(vNw.xz+1e-4);
float cord=sin(dot(vW.xz,vec2(-fall.y,fall.x))*7.5);
float n1=vn(vW.xz*.08)*.6+vn(vW.xz*.31)*.4;
vec3 powder=mix(vec3(.86,.89,.94),vec3(.95,.96,.98),n1*.55);
vec3 groomed=vec3(.9,.92,.95)*(0.965+.035*cord);
vec3 col=mix(powder,groomed,groom);
col=mix(col,col*vec3(.86,.89,.95),dens*.55);                    // forest floor: shade + needles
float dist=length(vW-uCam);
col=mix(col,vec3(.24,.32,.29),dens*smoothstep(700.,1250.,dist)*.85); // far forest canopy tint
float rock=smoothstep(.5,.72,slope+n1*.12)*(1.-groom);
col=mix(col,mix(vec3(.42,.42,.44),vec3(.55,.53,.52),n1),rock*.85);
{ float alp=smoothstep(uAlp-60.,uAlp+60.,vW.z)*(1.-groom)*(1.-step(.5/255.,M.b));
  float n3=vn(vW.xz*.045)*.5+vn(vW.xz*.09)*.3+vn(vW.xz*.2)*.2;
  float rk2=smoothstep(.15,.3,slope+(n3-.5)*.24)*alp;
  vec3 rc=mix(vec3(.36,.34,.33),vec3(.58,.55,.52),vn(vW.xz*.35+vW.y*.2));
  rc=mix(rc,vec3(.92,.94,.99),smoothstep(.45,.75,vn(vW.xz*.12+vW.y*.05)*.7+vn(vW.xz*.5)*.3)*(1.-smoothstep(.3,.6,slope)));   // snow lying on the ledges
  col=mix(col,rc,rk2*.92);
  col=mix(col,col*vec3(.95,.97,1.02),alp*smoothstep(.45,.8,vn(vW.xz*.03))*.6); }   // wind-pressed snow
diffuseColor.rgb*=col*.9;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec2 p=vW.xz; float e=.35; float b0=vn(p*.9)+vn(p*2.7)*.35, bx=vn((p+vec2(e,0.))*.9)+vn((p+vec2(e,0.))*2.7)*.35, bz=vn((p+vec2(0.,e))*.9)+vn((p+vec2(0.,e))*2.7)*.35;
  vec2 M2=texture2D(uMap,(vW.xz-uGrid.xy)/uGrid.zw).rg; float amp=mix(.38,.07,M2.r)*smoothstep(160.,35.,length(uCam-vW));
  vec3 g=vec3(-(bx-b0)/e,0.,-(bz-b0)/e)*amp;
  // wind ripples: long crests across the wind, sharper on the lee side; faint on groomed snow, plus broad swells you can read from far away
  float far=length(uCam-vW), rr=1.-M2.r; vec2 wd=vec2(.86,.51), q2=vec2(dot(p,wd),dot(p,vec2(-wd.y,wd.x))); float e2=.06;
#define RIP(o) (vn((q2+o)*vec2(3.1,.55)+vn((q2+o)*.35)*2.6)+vn((q2+o)*vec2(7.3,1.5)+3.)*.42)
  float r0=RIP(vec2(0.)); vec2 rg=vec2(RIP(vec2(e2,0.))-r0,RIP(vec2(0.,e2))-r0)/e2; float ra=mix(.018,.062,rr)*smoothstep(75.,8.,far)*smoothstep(.15,.6,vn(p*.045)+rr*.25);
  g-=vec3(rg.x*wd.x-rg.y*wd.y,0.,rg.x*wd.y+rg.y*wd.x)*ra;
  float e3=1.6; float s0=vn(p*.16)+vn(p*.05)*2.2; g-=vec3(vn((p+vec2(e3,0.))*.16)+vn((p+vec2(e3,0.))*.05)*2.2-s0,0.,vn((p+vec2(0.,e3))*.16)+vn((p+vec2(0.,e3))*.05)*2.2-s0)/e3*mix(.35,.75,rr)*smoothstep(900.,200.,far); normal=normalize(normal+mat3(viewMatrix)*g); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor=mix(.82,.6,groom);`)
      .replace('#include <opaque_fragment>', `{ float dl=dot(reflectedLight.directDiffuse,vec3(.333)); outgoingLight*=mix(vec3(.70,.86,1.14),vec3(1.),smoothstep(.02,.42,dl)); }   // light inside snow is blue: shade goes blue, never grey
#include <opaque_fragment>`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
{ vec3 V=uCam-vW; float dd=length(V); V/=dd; vec3 Hh=normalize(V+uSun); float lit=smoothstep(.05,.4,dot(reflectedLight.directDiffuse,vec3(.333)));
  float sc=dd<9.?46.:dd<22.?22.:10.; vec2 cl=vW.xz*sc, ic=floor(cl); float r1=h21(ic), r2=h21(ic+71.3); float tw=fract(r2+dot(V,vec3(13.1,7.7,17.3))*2.);   // each crystal flashes only from some angles
  float dotm=1.-smoothstep(.12,.42,length(fract(cl)-.5)); float g=step(.985,r1)*smoothstep(.86,1.,tw)*dotm*lit*smoothstep(70.,12.,dd)*(.35+pow(max(dot(normalize(vNw),Hh),0.),6.));
  gl_FragColor.rgb+=(vec3(.75)+uSun.y*vec3(.1,.15,.3))*g*1.5; }`);
  };

  // ---------- chunked LOD meshes ----------
  const CH = 256, NX = Math.ceil(W / CH), NZ = Math.ceil(D / CH), LV = [4, 8, 16, 32];
  const group = new THREE.Group();
  const chunks = [];
  function buildChunk(ci, cj, step) {
    const x0 = G.x0 + cj * CH, z0 = G.z0 + ci * CH, n = CH / step + 1;
    const pos = [], nor = [], idx = [];
    const v = new THREE.Vector3();
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const x = Math.min(x0 + b * step, G.x0 + W), z = Math.min(z0 + a * step, G.z0 + D);
      pos.push(x, rawH(x, z) - pipe.sink(x, z), z); normalAt(x, z, v, step * .75); nor.push(v.x, v.y, v.z);
    }
    for (let a = 0; a < n - 1; a++) for (let b = 0; b < n - 1; b++) { const k = a * n + b; idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); }
    // skirts
    const edge = [];
    for (let b = 0; b < n; b++) edge.push(b); for (let a = 1; a < n; a++) edge.push(a * n + n - 1);
    for (let b = n - 2; b >= 0; b--) edge.push((n - 1) * n + b); for (let a = n - 2; a > 0; a--) edge.push(a * n);
    edge.push(0);
    const base = pos.length / 3;
    for (let e = 0; e < edge.length; e++) { const k = edge[e]; pos.push(pos[k * 3], pos[k * 3 + 1] - step * .6, pos[k * 3 + 2]); nor.push(nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]); }
    for (let e = 0; e < edge.length - 1; e++) { const a = edge[e], b = edge[e + 1], c = base + e, d = base + e + 1; idx.push(a, c, b, b, c, d, a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
  for (let ci = 0; ci < NZ; ci++) for (let cj = 0; cj < NX; cj++) {
    const m = new THREE.Mesh(undefined, mat); m.receiveShadow = true; m.matrixAutoUpdate = false;
    chunks.push({ ci, cj, cx: G.x0 + (cj + .5) * CH, cz: G.z0 + (ci + .5) * CH, geo: [], lv: -1, m }); group.add(m);
  }
  const supers = new Map();   // far away, sixteen snow tiles are drawn as one
  function update(cam) {
    uniforms.uCam.value.copy(cam.position);
    for (const c of chunks) {
      const d = Math.hypot(c.cx - cam.position.x, c.cz - cam.position.z) - CH * .7;
      const lv = d < 200 ? 0 : d < 700 ? 1 : d < 1700 ? 2 : 3;
      if (lv !== c.lv) { c.geo[lv] ||= buildChunk(c.ci, c.cj, LV[lv]); c.m.geometry = c.geo[lv]; c.lv = lv; c.sup.dirty = true; }
    }
    for (const s of supers.values()) if (s.dirty) { s.dirty = false; const far = s.list.every(c => c.lv === 3); if (far !== s.m.visible) { s.m.visible = far; for (const c of s.list) c.m.visible = !far; } }
  }
  // prebuild coarse levels so the first frame has something everywhere
  for (const c of chunks) { c.geo[3] = buildChunk(c.ci, c.cj, 32); c.m.geometry = c.geo[3]; c.lv = 3; const k = (c.ci >> 2) + ',' + (c.cj >> 2); c.sup = supers.get(k) || supers.set(k, { list: [], m: null, dirty: true }).get(k); c.sup.list.push(c); }
  for (const s of supers.values()) { const g = mergeGeometries(s.list.map(c => c.geo[3])); g.computeBoundingSphere(); s.m = new THREE.Mesh(g, mat); s.m.receiveShadow = true; s.m.matrixAutoUpdate = false; s.m.visible = false; group.add(s.m); }

  // ---------- backdrop: wider mountains incl. Musala ----------
  // high-res Musala massif (separate patch); the coarse backdrop sinks under it
  const MU = await Promise.all([fetch(base + 'data/musala.json').then(r => r.ok ? r.json() : null), fetch(base + 'data/musala.bin').then(r => r.ok ? r.arrayBuffer() : null)]).catch(() => [null, null]);
  const mu = MU[0] && MU[1] ? MU[0] : null; if (mu) { mu.h = new Uint16Array(MU[1]); mu.x0 *= K; mu.z0 *= K; mu.step *= K; mu.yq *= K; mu.summit = mu.summit.map(v => v * K); }
  const inMu = (x, z, m) => mu && x > mu.x0 + m && x < mu.x0 + (mu.cols - 1) * mu.step - m && z > mu.z0 + m && z < mu.z0 + (mu.rows - 1) * mu.step - m;
  const B = world.backdrop, bpos = [], bidx = [];
  for (let i = 0; i < B.rows; i++) for (let j = 0; j < B.cols; j++) {
    const x = B.x0 + j * B.dx, z = B.z0 + i * B.dz; let y = B.y[i * B.cols + j];
    const inside = x > G.x0 + 40 && x < G.x0 + W - 40 && z > G.z0 + 40 && z < G.z0 + D - 40;
    if (inside) y = rawH(x, z) - 60;
    else if (inMu(x, z, 140)) y -= 80;
    bpos.push(x, y, z);
  }
  for (let i = 0; i < B.rows - 1; i++) for (let j = 0; j < B.cols - 1; j++) { const k = i * B.cols + j; bidx.push(k, k + B.cols, k + 1, k + 1, k + B.cols, k + B.cols + 1); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bpos, 3)); bg.setIndex(bidx); bg.computeVertexNormals();
  const bmat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .9 });
  bmat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vNw;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vNw=normalize(objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vNw;')
      .replace('#include <color_fragment>', `#include <color_fragment>
float sl=1.-vNw.y; float tl=smoothstep(660.,760.,vW.y);
vec3 c=mix(vec3(.26,.34,.3),vec3(.97,.98,1.),tl);
c=mix(c,vec3(.5,.5,.52),smoothstep(.45,.65,sl)*tl);
diffuseColor.rgb*=c;`);
  };
  const back = new THREE.Mesh(bg, bmat); back.receiveShadow = false;
  if (mu) {
    const k = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent)) ? 2 : 1;
    const C = Math.floor((mu.cols - 1) / k) + 1, R = Math.floor((mu.rows - 1) / k) + 1, pos = new Float32Array(C * R * 3), idx = [];
    const gx1 = G.x0 + W, gz1 = G.z0 + D;   // where the rideable grid covers the massif (the Musala freeride), tuck the scenery patch under it
    for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const o = (i * C + j) * 3, x = mu.x0 + j * k * mu.step, z = mu.z0 + i * k * mu.step; let y = mu.h[i * k * mu.cols + j * k] * mu.yq;
      if (x > G.x0 + .5 && x < gx1 - .5 && z > G.z0 + .5 && z < gz1 - .5) { const e = Math.min(x - G.x0, gx1 - x, gz1 - z); y = e < 25 ? Math.min(y, rawH(x, z)) - 1.5 : rawH(x, z) - 30; }
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; }
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) { const a = i * C + j; idx.push(a, a + C, a + 1, a + 1, a + C, a + C + 1); }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setIndex(idx); mg.computeVertexNormals();
    const mm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .82 });
    mm.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vNw;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vNw=normalize(objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW;varying vec3 vNw;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p*=2.03;a*=.5;}return s;}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
float sl=1.-vNw.y, n1=fb(vW.xz*.045), n2=fb(vW.xz*.011+7.);
float tl=smoothstep(660.,770.,vW.y+(n2-.5)*80.);                       // tree line ~1950 m
vec3 forest=mix(vec3(.16,.24,.2),vec3(.33,.4,.36),smoothstep(.45,.75,n1));
forest=mix(forest,vec3(.93,.95,.98),smoothstep(.55,.8,fb(vW.xz*.09))*.45); // snow between the trees
vec3 snow=mix(vec3(.86,.9,.97),vec3(1.),smoothstep(.2,.8,n1));
float dw=(1.-smoothstep(1000.,1120.,vW.y))*smoothstep(.55,.7,fb(vW.xz*.06))*.55;   // dwarf pine poking through
snow=mix(snow,vec3(.3,.36,.32),dw*(1.-smoothstep(.5,.7,sl)));
float rk=smoothstep(.17,.3,sl+(n1-.5)*.22);                           // cliffs and rocky ribs
float gul=fb(vec2((vW.x*.7+vW.z*.7)*.22,vW.y*.03)), ledge=smoothstep(.55,.75,fb(vec2((vW.x-vW.z)*.08,vW.y*.6)));   // snowy couloirs + bands
vec3 rock=mix(vec3(.36,.34,.33),vec3(.6,.57,.54),fb(vW.xz*.2+vec2(0.,vW.y*.3)));
rock=mix(rock,vec3(.93,.95,1.),max(smoothstep(.5,.72,gul)*.85,ledge*.6)*(1.-smoothstep(.45,.7,sl))+smoothstep(.62,.8,gul)*.5);
vec3 c=mix(forest,snow,tl); c=mix(c,rock,rk*smoothstep(600.,720.,vW.y));
diffuseColor.rgb*=c;`);
    };
    const musala = new THREE.Mesh(mg, mm); musala.name = 'musala'; back.add(musala);
    back.userData.musala = mu;
  }

  // far ring of generic peaks to close the horizon
  const ring = new THREE.Group();
  {
    // three ridgelines, one behind the other: forest below, snow on top; the haze separates them
    const cx = G.x0 + W / 2, cz = G.z0 + D / 2, h1 = x => { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s); }, N = 360;
    const n1 = (x, p) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h1(((i % p) + p) % p) * (1 - u) + h1((((i + 1) % p) + p) % p) * u; };
    const rid = (t, k, s) => { let a = 0, m = .55, p = k; for (let o = 0; o < 5; o++) { a += m * (1 - Math.abs(n1(t * p + s * 0, p) * 2 - 1)); m *= .5; p *= 2; } return a; };
    for (const [L, [R0, H, base, k, ph]] of [[12000, 660, 20, 41, 0], [15600, 1280, 180, 31, .37], [19600, 1960, 340, 23, .71]].entries()) {
      const rp = [], rc = [], ri = [], Y = 7;
      for (let a = 0; a <= N; a++) { const u = (a / N + ph) % 1, t = a / N * Math.PI * 2, top = base + H * rid(u, k, L) ** 1.9 * (.8 + .35 * Math.sin(t * 2 + L * 2.1)), sp = rid((u * 3) % 1, 37, L);
        for (let q = 0; q <= Y; q++) { const f = q / Y, r = R0 - (1 - f) * 1800, y = -240 + (top + 240) * f ** .8 * (f === 1 ? 1 : .9 + .2 * n1(u * 90 + q * 7, 900)), sn = Math.max(0, Math.min(1, (y - 140 - 220 * (sp - .5)) / 160)), v = .8 + .2 * n1(u * 240 + q * 3, 2400);
          rp.push(cx + Math.cos(t) * r, y, cz + Math.sin(t) * r); rc.push((.2 + sn * .72) * v, (.27 + sn * .68) * v, (.34 + sn * .66) * v); } }
      for (let a = 0; a < N; a++) for (let q = 0; q < Y; q++) { const k = a * (Y + 1) + q; ri.push(k, k + 1, k + Y + 1, k + 1, k + Y + 2, k + Y + 1); }
      const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3)); rg.setIndex(ri); rg.computeVertexNormals();
      ring.add(new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))); }
  }
  const zPow = G.z0 + ((G.base_rows || G.rows) - 1) * G.step - 180;
  // ---------- rideable roofs + solid walls (the snow-park buildings) ----------
  // roof: oriented rect (cx,cz, axis ux,uz, half sizes hu,hv), top(u,v) = absolute y.  wall: oriented rect up to y1 – riding into it is a crash.
  const roofs = [], walls = [], solidHash = new Map(), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const loc = (o, x, z) => { const dx = x - o.cx, dz = z - o.cz; return [dx * o.ux + dz * o.uz, -dx * o.uz + dz * o.ux]; };
  const near = (x, z) => solidHash.get(Math.floor(x / 64) + ',' + Math.floor(z / 64));
  function roofAt(x, z, y) { const L = near(x, z); if (!L) return null; let best = null, by = -1e9;
    for (const r of L) { if (!r.top) continue; const [u, v] = loc(r, x, z); if (Math.abs(u) > r.hu || Math.abs(v) > r.hv) continue; const t = r.top(u, v); if (t > -1e8 && y > t - .9 && t > by) { by = t; best = r; } }
    return best ? { r: best, y: by } : null; }
  function groundAt(x, z, y) { const h = heightAt(x, z), rf = roofAt(x, z, y); return rf && rf.y > h ? rf.y : h; }
  function surfNormal(x, z, y, out = nrm) { const rf = roofAt(x, z, y); if (!rf || rf.y <= heightAt(x, z)) return normalAt(x, z, out); const e = .3, r = rf.r, t = (xx, zz) => { const [u, v] = loc(r, xx, zz), q = r.top(clamp(u, -r.hu, r.hu), clamp(v, -r.hv, r.hv)); return q > -1e8 ? q : rf.y; };
    return out.set(-(t(x + e, z) - t(x - e, z)), 2 * e, -(t(x, z + e) - t(x, z - e))).normalize(); }
  function wallAt(x, z, y) { const L = near(x, z); if (!L) return null; for (const w of L) { if (w.top || w.off) continue; const [u, v] = loc(w, x, z); if (Math.abs(u) > w.hu || Math.abs(v) > w.hv) continue; if (w.test ? w.test(u, v, y) : y < w.y1 - .9 && y > w.y0) return w; } return null; }
  const powRun = world.musala ? world.musala.run + 1 : -1;
  const powAt = (x, z) => sample(groom, x, z) >= 64 ? 0 : sample(runId, x, z) === powRun ? 1 : powR.has(sample(runId, x, z)) ? .7 : z < zPow ? 0 : Math.min(1, (z - zPow) / 60);
  return { pipe, river, heightAt, rawH, normalAt, sample, powAt, roofs, walls, solidHash, roofAt, groundAt, surfNormal, wallAt, groom, dens, runId, G, W, D, group, back, ring, update, uniforms, bumps, material: mat, backdrop: B };
}
