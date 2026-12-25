// The light of the day: it follows altitude. Bluebird morning at the top, golden hour at the village.
// One sky function (GLSL) paints the sky, the haze on everything far away and the sea of clouds, so they always match.
import * as THREE from 'three';

const NOISE = `
float lkH(vec2 p){p=fract(p*vec2(233.34,851.73));p+=dot(p,p+23.45);return fract(p.x*p.y);}
float lkN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lkH(i),lkH(i+vec2(1,0)),f.x),mix(lkH(i+vec2(0,1)),lkH(i+vec2(1,1)),f.x),f.y);}
float lkF(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*lkN(p);p=p*2.03+17.;a*=.5;}return s;}`;
const SKY = `
uniform vec3 lkZen,lkMid,lkHor,lkGlow,lkAnti,lkSun;
vec3 lkSky(vec3 d){ float h=clamp(d.y,0.,1.),s=max(dot(d,lkSun),0.);
 vec2 f=normalize(d.xz+1e-5),fs=normalize(lkSun.xz+1e-5); float side=dot(f,fs)*.5+.5, low=1.-smoothstep(0.,.42,h);
 vec3 hor=mix(lkAnti,lkHor,smoothstep(.1,.8,side));
 vec3 c=mix(hor,lkMid,smoothstep(0.,.24,h)); c=mix(c,lkZen,smoothstep(.18,.8,h));
 return c+lkGlow*(pow(s,24.)*.24+pow(s,5.)*.16*low); }`;

// shared by reference by every material's haze (plain objects are not cloned per material)
const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
const S = { lkZen: { value: V() }, lkMid: { value: V() }, lkHor: { value: V() }, lkGlow: { value: V() }, lkAnti: { value: V() }, lkSun: { value: V(0, 1, 0) }, lkAir: { value: V() } };

// must run before any material is compiled: replaces three's plain fog with height haze lit by the sky
export function installHaze() {
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vLk;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\nvLk=mvPosition.xyz*mat3(viewMatrix);\n#endif';   // offset from the camera, in world axes
  C.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vLk;uniform vec3 fogColor;uniform vec3 lkAir;${SKY}\n#endif`;
  C.fog_fragment = `#ifdef USE_FOG
{ float d=length(vLk); vec3 dir=vLk/max(d,1e-3); float dy=clamp(vLk.y/lkAir.y,-4.,4.);
  float q=abs(dy)<1e-3?1.:(1.-exp(-dy))/dy;
  float a=1.-exp(-max(0.,d-60.)*lkAir.x*exp(-(cameraPosition.y-80.)/lkAir.y)*q);
  dir.y=max(dir.y,.015); gl_FragColor.rgb=mix(gl_FragColor.rgb,lkSky(normalize(dir)),min(a,lkAir.z)); }
#endif`;
  for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'matcap', 'points', 'dashed', 'sprite']) if (THREE.ShaderLib[k]) Object.assign(THREE.ShaderLib[k].uniforms, S);
}

// ---- the day, by altitude (game y; 546 = gondola top, 40 = village) ----
// The sun swings to stand out over the valley, down the line of the runs: backlit snow, and light that reaches between the trees.
const K = [
  { y: 1080, az: 128, el: 27, zen: [.05, .24, .68], mid: [.20, .50, .90], hor: [.76, .88, .98], anti: [.66, .82, .97], glow: [1, .93, .78], sun: '#fff1da', si: 3.35, sky: '#5f98ff', gr: '#e6eefb', hi: .8, ex: .95, sh: .95, air: [.00012, 1600, .9] },
  { y: 800, az: 100, el: 25, zen: [.07, .26, .66], mid: [.28, .54, .88], hor: [.90, .92, .92], anti: [.70, .82, .95], glow: [1, .88, .66], sun: '#ffe9c2', si: 3.5, sky: '#6496ff', gr: '#eeeef3', hi: .85, ex: .96, sh: .92, air: [.00012, 1600, .9] },
  { y: 460, az: 66, el: 19, zen: [.12, .29, .64], mid: [.44, .60, .84], hor: [1, .89, .70], anti: [.78, .80, .92], glow: [1, .78, .45], sun: '#ffd596', si: 4.0, sky: '#7396f5', gr: '#f4e6da', hi: .95, ex: .99, sh: .86, air: [.000125, 1600, .9] },
  { y: 120, az: 40, el: 12.5, zen: [.18, .30, .60], mid: [.56, .58, .78], hor: [1, .78, .50], anti: [.84, .70, .80], glow: [1, .64, .30], sun: '#ffc078', si: 4.7, sky: '#8398f0', gr: '#f3dccb', hi: 1.15, ex: 1.05, sh: .78, air: [.00013, 1600, .9] },
];
const lerp = (a, b, t) => a + (b - a) * t, ca = new THREE.Color(), cb = new THREE.Color();

export function makeLook({ R, scene, sun, hemi, sunDir, T, MOBILE }) {
  // sky dome with thin high cloud
  const sky = new THREE.Mesh(new THREE.SphereGeometry(26000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...S, uT: { value: 0 } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD;uniform float uT;${SKY}${NOISE}
void main(){ vec3 d=normalize(vD); vec3 c=lkSky(d); float s=max(dot(d,lkSun),0.);
 if(d.y>.02){ vec2 p=d.xz/(d.y+.16); float w=lkF(p*vec2(.7,2.1)+vec2(uT*.004,0.)+lkF(p*1.3)*.9); w=smoothstep(.5,.86,w)*smoothstep(.02,.16,d.y)*(1.-smoothstep(.5,.95,d.y));
   c=mix(c,mix(vec3(1.),lkHor*1.06,.55)+lkGlow*pow(s,8.)*.2,w*.5); }
 c+=lkGlow*(smoothstep(.99955,.9998,s)*1.2+pow(s,700.)*.9);
 c+=(lkH(gl_FragCoord.xy)-.5)/255.; gl_FragColor=vec4(c,1.); }` }));
  sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);

  // sea of clouds over the plain below the village: soft where it meets the slopes
  const LV = 42, N = 128, ext = 14000, hx = -5200, hz = -10400, hw = 12400, hd = 18400, hd8 = new Uint8Array(N * N * 4), B = T.backdrop, G = T.G;
  const hAt = (x, z) => { if (x > G.x0 && x < G.x0 + T.W && z > G.z0 && z < G.z0 + T.D) return T.rawH(x, z);
    const j = (x - B.x0) / B.dx, i = (z - B.z0) / B.dz; if (i < 0 || j < 0 || i >= B.rows - 1 || j >= B.cols - 1) { const e = Math.max(-i, -j, i - B.rows + 1, j - B.cols + 1), q = B.y[Math.min(B.rows - 1, Math.max(0, Math.round(i))) * B.cols + Math.min(B.cols - 1, Math.max(0, Math.round(j)))]; return lerp(q, -60, Math.min(1, e / 6)); }
    const a = i | 0, b = j | 0, u = i - a, v = j - b, y = (r, c) => B.y[r * B.cols + c]; return lerp(lerp(y(a, b), y(a, b + 1), v), lerp(y(a + 1, b), y(a + 1, b + 1), v), u); };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const d = LV - hAt(hx + (j + .5) / N * hw, hz + (i + .5) / N * hd); hd8.set([Math.max(0, Math.min(255, 128 + d)), 0, 0, 255], (i * N + j) * 4); }
  const ht = new THREE.DataTexture(hd8, N, N); ht.magFilter = ht.minFilter = THREE.LinearFilter; ht.needsUpdate = true;
  const sg = new THREE.BufferGeometry(); { const A = MOBILE ? 150 : 220, Q = MOBILE ? 70 : 110, ps = [], id = [];   // rings around the valley, denser near it
    for (let q = 0; q <= Q; q++) for (let a = 0; a <= A; a++) { const r = 120 + (q / Q) ** 1.7 * ext, t = a / A * Math.PI * 2; ps.push(Math.cos(t) * r, 0, Math.sin(t) * r); }
    for (let q = 0; q < Q; q++) for (let a = 0; a < A; a++) { const k = q * (A + 1) + a; id.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); sg.setIndex(id); }
  const BIL = `uniform float uT;uniform sampler2D uH;uniform vec4 uBox;${NOISE}
float bil(vec2 p){ p=p*.5+vec2(uT*4.,uT*1.3); vec2 w=vec2(lkN(p*.0021),lkN(p*.0021+31.))*260.; float a=lkN((p+w)*.0034),b=lkN((p+w)*.0083+9.),c=lkN(p*.021+4.);
 a=1.-abs(a*2.-1.); b=1.-abs(b*2.-1.); return a*.62+b*.28+c*.1; }
float dpt(vec2 p){ vec2 u=(p-uBox.xy)/uBox.zw; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return 120.; return (texture2D(uH,clamp(u,.004,.996)).r*255.-128.); }`;
  const sea = new THREE.Mesh(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: true, fog: false, side: THREE.DoubleSide, uniforms: { ...S, uT: { value: 0 }, uH: { value: ht }, uBox: { value: new THREE.Vector4(hx, hz, hw, hd) } },
    vertexShader: `varying vec3 vW;varying float vS;${BIL}
void main(){vec4 w=modelMatrix*vec4(position,1.); vS=smoothstep(20.,110.,dpt(w.xz)); w.y+=(bil(w.xz)-.35)*190.*vS; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vW;varying float vS;${SKY}${BIL}
void main(){ vec3 o=vW-cameraPosition; float dist=length(o); vec3 d=o/dist; vec2 p=vW.xz; float b=bil(p);
 float dep=dpt(p), a=smoothstep(1.,40.,dep+(b-.5)*55.)*(1.-smoothstep(${(ext * .82).toFixed(1)},${ext.toFixed(1)},length(p-vec2(800.,-5200.)))); if(a<.03) discard;
 float e=44.+dist*.012; vec3 n=normalize(vec3(-(bil(p+vec2(e,0.))-b)/e*190.,1.,-(bil(p+vec2(0.,e))-b)/e*190.)*vec3(.62,1.,.62));
 float nl=dot(n,lkSun), wrap=smoothstep(-.35,.75,nl), rim=pow(max(dot(d,lkSun),0.),6.)*.35;
 vec3 hi=mix(vec3(1.),lkHor,.4)+lkGlow*.05, lo=mix(mix(lkMid,lkAnti,.75),vec3(1.),.42);
 vec3 c=mix(lo,hi,clamp(wrap*.8+smoothstep(.3,.75,b)*.3+rim,0.,1.));
 vec3 h=d; h.y=.015; c=mix(c,lkSky(normalize(h)),(1.-exp(-dist*.000055))*.85);
 gl_FragColor=vec4(c,a); }` }));
  sea.position.set(800, LV, -5200); sea.renderOrder = -.5;   /* first of the see-through things, so flakes, spray and bubbles stay in front of it */ sea.frustumCulled = false; scene.add(sea);

  let y = 1092, t = 0; const o = {};
  const set = (u, a, b, k) => { const v = S[u].value; v.x = lerp(a[0], b[0], k); v.y = lerp(a[1], b[1], k); v.z = lerp(a[2], b[2], k); };
  function apply() {
    let i = 0; while (i < K.length - 2 && y < K[i + 1].y) i++; const a = K[i], b = K[i + 1]; let k = Math.max(0, Math.min(1, (a.y - y) / (a.y - b.y)));
    const az = THREE.MathUtils.degToRad(lerp(a.az, b.az, k)), el = THREE.MathUtils.degToRad(lerp(a.el, b.el, k));
    sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); T.uniforms.uSun.value.copy(sunDir); Object.assign(S.lkSun.value, { x: sunDir.x, y: sunDir.y, z: sunDir.z });
    set('lkZen', a.zen, b.zen, k); set('lkMid', a.mid, b.mid, k); set('lkHor', a.hor, b.hor, k); set('lkAnti', a.anti, b.anti, k); set('lkGlow', a.glow, b.glow, k); set('lkAir', a.air, b.air, k);
    sun.color.copy(ca.set(a.sun)).lerp(cb.set(b.sun), k); sun.intensity = lerp(a.si, b.si, k);
    hemi.color.copy(ca.set(a.sky)).lerp(cb.set(b.sky), k); hemi.groundColor.copy(ca.set(a.gr)).lerp(cb.set(b.gr), k); hemi.intensity = lerp(a.hi, b.hi, k);
    sun.shadow.intensity = lerp(a.sh, b.sh, k);
    R.toneMappingExposure = lerp(a.ex, b.ex, k);
  }
  apply();
  return { sky, sea, snap() { o.snap = true; }, get y() { return y; },
    update(dt, cam, alt) { t += dt; y = o.snap ? alt : y + (alt - y) * Math.min(1, dt * .8); o.snap = false; apply();
      sky.position.copy(cam.position); sky.material.uniforms.uT.value = sea.material.uniforms.uT.value = t; } };
}
