import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadTerrain } from './terrain.js';
import { makeTrees, makeLifts, makeBuildings, makePisteStuff, cabinGeo } from './world.js';
import { makeRider } from './rider.js';
import { makeNPCs } from './npc.js';

const BASE = document.querySelector('meta[name="game-base"]')?.content || './';
const $ = id => document.getElementById(id);
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
const MOBILE = matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
const progress = (p, t) => { $('lbar').style.width = (p * 100).toFixed(0) + '%'; if (t) $('ltxt').textContent = t; };

// ---------- renderer / scene ----------
const R = new THREE.WebGLRenderer({ antialias: !MOBILE || devicePixelRatio < 2.5, powerPreference: 'high-performance' });
R.setPixelRatio(Math.min(devicePixelRatio || 1, MOBILE ? 1.6 : 2));
R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.02;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
$('stage').appendChild(R.domElement);
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(62, 1, .1, 14000);
function fit() { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', fit); fit();

// bluebird sky: low turbidity, sun in the south-south-east, ~24° up (late morning, mid-winter)
const sky = new Sky(); sky.scale.setScalar(20000); scene.add(sky);
const su = sky.material.uniforms; su.turbidity.value = 1.6; su.rayleigh.value = 1.15; su.mieCoefficient.value = .0035; su.mieDirectionalG.value = .82;
const az = THREE.MathUtils.degToRad(165), el = THREE.MathUtils.degToRad(24);
const sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
su.sunPosition.value.copy(sunDir);
scene.fog = new THREE.Fog('#cfe0f3', 1400, 9000);
const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .3;
const hemi = new THREE.HemisphereLight('#9cc3ff', '#f4f7fb', .62); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1da', 3.1); sun.castShadow = true;
sun.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 400 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; scene.add(sun, sun.target);

// ---------- load ----------
progress(.05, 'Loading the mountain…');
const world = await fetch(BASE + 'data/world.json').then(r => r.json());
const T = await loadTerrain(BASE, world); scene.add(T.group, T.back, T.ring);
T.uniforms.uSun.value.copy(sunDir);
progress(.35, 'Growing the forest…');
await new Promise(r => setTimeout(r, 0));
const furniture = makePisteStuff(T, world, scene);
const trees = makeTrees(T, scene);
const lifts = makeLifts(T, world, scene);
const huts = makeBuildings(T, world, scene);
progress(.6, 'Maya is putting her boots on…');
const rider = await makeRider(BASE, scene);
const npcs = makeNPCs(T, world, scene, MOBILE ? 9 : 14);
progress(.9, 'Grooming the pistes…');

// ---------- spray particles ----------
const NP = 900, pPos = new Float32Array(NP * 3).fill(-1e4), pVel = new Float32Array(NP * 3), pLife = new Float32Array(NP);
const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const pTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: .32, map: pTex, transparent: true, depthWrite: false, opacity: .9 })); pts.frustumCulled = false; scene.add(pts);
let pi = 0;
function emit(p, v, n, spread) { for (let k = 0; k < n; k++) { const i = pi++ % NP; pPos[i * 3] = p.x + (Math.random() - .5) * .4; pPos[i * 3 + 1] = p.y + .05; pPos[i * 3 + 2] = p.z + (Math.random() - .5) * .4; pVel[i * 3] = v.x + (Math.random() - .5) * spread; pVel[i * 3 + 1] = v.y + Math.random() * spread; pVel[i * 3 + 2] = v.z + (Math.random() - .5) * spread; pLife[i] = .5 + Math.random() * .5; } }
function updSpray(dt) { for (let i = 0; i < NP; i++) if (pLife[i] > 0) { pLife[i] -= dt; pVel[i * 3 + 1] -= 6 * dt; pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt; if (pLife[i] <= 0) pPos[i * 3 + 1] = -1e4; } pGeo.attributes.position.needsUpdate = true; }

// ---------- audio (procedural) ----------
let AC = null, A = {};
function startAudio() {
  if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { return; }
  const nb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = nb.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = .985 * b + .015 * (Math.random() * 2 - 1); d[i] = b * 6 + (Math.random() * 2 - 1) * .15; }
  const src = () => { const s = AC.createBufferSource(); s.buffer = nb; s.loop = true; s.start(); return s; };
  const master = AC.createGain(); master.gain.value = .8; master.connect(AC.destination);
  const wind = AC.createBiquadFilter(); wind.type = 'lowpass'; wind.frequency.value = 400; const wg = AC.createGain(); wg.gain.value = 0; src().connect(wind).connect(wg).connect(master);
  const carve = AC.createBiquadFilter(); carve.type = 'bandpass'; carve.frequency.value = 1400; carve.Q.value = .7; const cg = AC.createGain(); cg.gain.value = 0; src().connect(carve).connect(cg).connect(master);
  A = { master, wind, wg, carve, cg };
}
function blip(f, t = .15, type = 'sine', g = .2, slide = 1) { if (!AC) return; const o = AC.createOscillator(), gg = AC.createGain(); o.type = type; o.frequency.value = f; o.frequency.exponentialRampToValueAtTime(f * slide, AC.currentTime + t); gg.gain.value = g; gg.gain.exponentialRampToValueAtTime(.001, AC.currentTime + t); o.connect(gg).connect(A.master); o.start(); o.stop(AC.currentTime + t); }
function thump(g = .4) { if (!AC) return; const s = AC.createBufferSource(), b = AC.createBuffer(1, AC.sampleRate * .25, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; s.buffer = b; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; const gg = AC.createGain(); gg.gain.value = g; s.connect(f).connect(gg).connect(A.master); s.start(); }
const chime = () => { blip(1318, .25, 'sine', .12); setTimeout(() => blip(1760, .35, 'sine', .1), 70); };

// ---------- input ----------
const keys = {}, input = { steer: 0, brake: false, pop: false, tuck: false };
addEventListener('keydown', e => { keys[e.code] = 1; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = 0; if (e.code === 'Space' && mode === 'ride') input.pop = true; });
let tilt = null, tilt0 = null, drag = null;
function onOrient(e) { if (e.gamma == null) return; const o = (screen.orientation?.angle ?? window.orientation ?? 0); let g = e.gamma, b = e.beta; const v = o === 90 ? b : o === -90 || o === 270 ? -b : g; tilt = v; if (tilt0 == null) tilt0 = v; }
async function askTilt() { try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') return; } addEventListener('deviceorientation', onOrient); } catch (_) {} }
const cv = R.domElement;
cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; drag = { id: e.pointerId, x0: e.clientX, x: e.clientX, t: performance.now() }; });
cv.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) drag.x = e.clientX; });
const pup = e => { if (drag && e.pointerId === drag.id) { if (Math.abs(drag.x - drag.x0) < 10 && performance.now() - drag.t < 220 && mode === 'ride') input.pop = true; drag = null; } };
cv.addEventListener('pointerup', pup); cv.addEventListener('pointercancel', pup);
const hold = (el, on) => { el.addEventListener('pointerdown', e => { e.preventDefault(); on(true); }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, () => on(false)); };
let bBrake = false, bJump = false, bJumpWas = false;
hold($('bBrake'), v => bBrake = v); hold($('bJump'), v => bJump = v);
function readInput(dt) {
  let s = (keys.ArrowLeft || keys.KeyA ? 1 : 0) - (keys.ArrowRight || keys.KeyD ? 1 : 0);
  if (drag) s += clamp(-(drag.x - drag.x0) / 80);
  if (tilt != null && !drag) s += clamp(-(tilt - tilt0) / 22);
  input.steer = clamp(s);
  input.brake = !!(keys.ArrowDown || keys.KeyS || bBrake);
  input.tuck = !!(keys.ArrowUp || keys.KeyW);
  const charging = !!(keys.Space || bJump);
  rider.S.charge = charging ? Math.min(1, rider.S.charge + dt * 1.6) : rider.S.charge * .8;
  if (bJumpWas && !bJump && mode === 'ride') input.pop = true; bJumpWas = bJump;
}

// ---------- game state ----------
let mode = 'title', t0 = 0, runT = 0, best = +localStorage.getItem('bbd-best') || 0, flakes = 0, topSpeed = 0, bigAir = 0, wipes = 0, started = false, lastRun = -1, offT = 0, route = 'yastrebets';
const runs = world.runs, byId = Object.fromEntries(runs.map(r => [r.id, r]));
const N = world.nodes, finish = new THREE.Vector3(N.finish_gondola_base[0], 0, N.finish_gondola_base[2]);
function startPos(which) {
  const r = which === 'markudjik' ? byId['link_997278'] || byId.suhar : byId.haramia;
  const a = r.pts[1], b = r.pts[5] || r.pts[r.pts.length - 1];
  return { p: new THREE.Vector3(a[0], 0, a[2]), h: Math.atan2(b[0] - a[0], b[2] - a[2]) };
}
function resetRun(which) {
  route = which; const s = startPos(which); rider.setStart(T, s.p, s.h); rider.S.mode = 'ride';
  rider.board.visible = true; rider.binds.front.visible = rider.binds.rear.visible = true; rider.mug.visible = false;
  for (const f of furniture.flakes) { f.got = false; f.s.visible = true; }
  flakes = 0; topSpeed = 0; bigAir = 0; wipes = 0; runT = 0; started = false; lastRun = -1;
  trees.update(s.p.x, s.p.z, true); camSnap = true;
}
function toast(html, ms = 1800) { const t = $('toast'); t.innerHTML = html; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms); }
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${String(Math.floor(s * 10 % 10))}`;
const COL = { green: '#2e9e44', blue: '#1f5fd6', red: '#d42b2b', black: '#111' };

// ---------- minimap ----------
const mm = $('mini'), mg = mm.getContext('2d'), mmBase = document.createElement('canvas');
const MB = { x0: T.G.x0, z0: T.G.z0, w: T.W, d: T.D };
function drawMiniBase() {
  const W = mm.width = mmBase.width = 150 * 2, H = mm.height = mmBase.height = 230 * 2, g = mmBase.getContext('2d'), s = Math.min(W / 900, H / 2600);
  const X = x => (x + 300) * s * 1.0 + 10, Z = z => (z + 2280) * s + 10;
  g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const r of runs) { g.strokeStyle = COL[r.color]; g.lineWidth = r.link ? 3 : 5; g.beginPath(); r.pts.forEach((p, i) => i ? g.lineTo(X(p[0]), Z(p[2])) : g.moveTo(X(p[0]), Z(p[2]))); g.stroke(); }
  for (const [k, l] of Object.entries(world.lifts)) { if (k === 'markudjik_carpet') continue; g.strokeStyle = k === 'gondola' ? '#ff7a1a' : '#555'; g.lineWidth = 2; g.setLineDash(k === 'gondola' ? [] : [4, 4]); g.beginPath(); l.path.forEach((p, i) => i ? g.lineTo(X(p[0]), Z(p[2])) : g.moveTo(X(p[0]), Z(p[2]))); g.stroke(); g.setLineDash([]); }
  g.fillStyle = '#ffcf3a'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(X(N.finish_gondola_base[0]), Z(N.finish_gondola_base[2]), 9, 0, 7); g.fill(); g.stroke();
  g.font = 'bold 22px Rubik,sans-serif'; g.fillStyle = '#2a1a0e'; g.fillText('☕', X(N.finish_gondola_base[0]) - 30, Z(N.finish_gondola_base[2]) + 8);
  MB.X = X; MB.Z = Z;
}
drawMiniBase();
function drawMini() {
  const g = mg; g.clearRect(0, 0, mm.width, mm.height); g.drawImage(mmBase, 0, 0);
  const x = MB.X(rider.S.pos.x), z = MB.Z(rider.S.pos.z);
  g.save(); g.translate(x, z); g.rotate(-rider.S.h + Math.PI); g.fillStyle = '#ff2d55'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -14); g.lineTo(9, 10); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill(); g.restore();
}

// ---------- camera ----------
let camSnap = true; const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmpV = new THREE.Vector3();
function updateCam(dt) {
  const S = rider.S, sp = S.vel.length();
  let dir = tmpV.set(S.vel.x, 0, S.vel.z); if (dir.lengthSq() < .5) dir.set(Math.sin(S.h), 0, Math.cos(S.h)); dir.normalize();
  const back = 5.0 + sp * .07, high = 1.9 + sp * .025;
  const want = S.pos.clone().addScaledVector(dir, -back); want.y = Math.max(S.pos.y + high, T.heightAt(want.x, want.z) + 1.6);
  const look = S.pos.clone().addScaledVector(dir, 3.5); look.y += 1.1;
  const k = camSnap ? 1 : Math.min(1, dt * 4.2), kl = camSnap ? 1 : Math.min(1, dt * 7);
  camPos.lerp(want, k); camLook.lerp(look, kl); camSnap = false;
  cam.position.copy(camPos); if (sp > 16) cam.position.addScaledVector(new THREE.Vector3(Math.random() - .5, Math.random() - .5, 0), (sp - 16) * .004);
  cam.lookAt(camLook); cam.fov += ((62 + Math.min(16, sp * .55)) - cam.fov) * Math.min(1, dt * 2); cam.updateProjectionMatrix();
}

// ---------- modes ----------
function setMode(m) {
  mode = m; document.body.dataset.mode = m;
  $('hud').style.display = m === 'ride' ? '' : 'none'; $('pads').style.display = m === 'ride' && MOBILE ? '' : 'none';
}
setMode('title');
$('go1').onclick = () => begin('yastrebets'); $('go2').onclick = () => begin('markudjik');
async function begin(which) {
  startAudio(); if (MOBILE) await askTilt(); tilt0 = null;
  $('title').classList.remove('on'); resetRun(which); setMode('ride');
  toast(which === 'markudjik' ? 'Markudjik bowl → Musala pathway' : 'Haramiya → Yastrebets runs', 2200);
}
// finish → cocoa
let cocoaT = 0, rideT = 0; const COC = {};
function finishRun() {
  setMode('cocoa'); cocoaT = 0;
  if (!best || runT < best) { best = runT; try { localStorage.setItem('bbd-best', String(best)); } catch (_) {} }
  const cf = huts.cafe.position, out = new THREE.Vector3(Math.sin(huts.cafe.rotation.y), 0, Math.cos(huts.cafe.rotation.y));
  const x = cf.x + out.x * 13, z = cf.z + out.z * 13;
  rider.S.mode = 'cocoa'; rider.S.vel.set(0, 0, 0); rider.board.visible = false; rider.binds.front.visible = rider.binds.rear.visible = false; rider.mug.visible = true;
  COC.face = out.clone().negate().applyAxisAngle(new THREE.Vector3(0, 1, 0), .25);   // she faces the café terrace; camera sits on the terrace, mountain behind her
  rider.root.position.set(x, T.heightAt(x, z), z); rider.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-COC.face.z, COC.face.x)); rider.tilt.rotation.set(0, 0, 0); rider.tilt.position.set(0, 0, 0);
  $('cstats').innerHTML = `<div><b>${fmt(runT)}</b>run time</div><div><b>${Math.round(topSpeed * 3.6)} km/h</b>top speed</div><div><b>${flakes}</b>golden flakes</div><div><b>${bigAir.toFixed(1)} s</b>biggest air</div>` + (best ? `<p class="best">Best today: ${fmt(best)}</p>` : '');
  setTimeout(() => $('cocoa').classList.add('on'), 1200);
  blip(523, .3, 'triangle', .15); setTimeout(() => blip(659, .3, 'triangle', .15), 160); setTimeout(() => blip(784, .5, 'triangle', .15), 320);
}
$('up1').onclick = () => rideUp('yastrebets'); $('up2').onclick = () => rideUp('markudjik');
function rideUp(which) { cam.clearViewOffset(); $('cocoa').classList.remove('on'); setMode('gondola'); rideT = 0; route = which; rider.root.visible = false; rider.mug.visible = false; $('gtxt').classList.add('on'); }

// ---------- main loop ----------
const clock = new THREE.Clock(); let acc = 0, T0 = 0, treeT = 0;
const cabin = (() => { const g = new THREE.Mesh(cabinGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .15 })); g.castShadow = true; g.visible = false; scene.add(g); return g; })();
function frame() {
  const dt = Math.min(.05, clock.getDelta()); T0 += dt;
  lifts.update(dt);
  if (mode === 'ride' && window.__pause) { rider.pose(dt, input); }
  else if (mode === 'ride') {
    readInput(dt); input.steer *= rider.S.wipe > 0 ? 0 : 1;
    rider.S.tuck = input.tuck ? 1 : 0;
    acc += dt; while (acc > 1 / 120) { rider.step(1 / 120, T, input, trees); acc -= 1 / 120; }
    rider.sync(dt, T); rider.pose(dt, input);
    const S = rider.S, sp = S.vel.length();
    if (!started && S.pos.distanceTo(startPos(route).p) > 12) { started = true; }
    if (started) runT += dt;
    topSpeed = Math.max(topSpeed, sp);
    // events
    while (S.events.length) {
      const e = S.events.shift();
      if (e === 'pop') { thump(.25); }
      else if (e === 'wipe') { wipes++; thump(.6); toast('Wipeout! Shake it off…', 1400); setTimeout(() => respawnNear(), 1500); }
      else if (e.land) { thump(Math.min(.6, .2 + e.hard * .05)); if (e.land > bigAir) bigAir = e.land; if (e.land > .6) toast(`Air <b>${e.land.toFixed(1)} s</b>`, 1200); emit(S.pos, new THREE.Vector3(0, 1.5, 0), 40, 3); }
    }
    // spray from the edge
    const spray = (Math.abs(S.edge) * .8 + S.brake * 1.6) * Math.min(1, sp / 10);
    if (!S.air && sp > 3 && Math.random() < spray) { const back = new THREE.Vector3(Math.sin(S.h), 0, Math.cos(S.h)).multiplyScalar(-.6), side = new THREE.Vector3(Math.cos(S.h), 0, -Math.sin(S.h)).multiplyScalar(-Math.sign(S.edge || -1) * .3); emit(S.pos.clone().add(back).add(side), S.vel.clone().multiplyScalar(.25).add(side.multiplyScalar(6)).setY(1.2), 3 + Math.round(spray * 4), 1.5); }
    // flakes
    for (const f of furniture.flakes) if (!f.got) { const dx = f.x - S.pos.x, dz = f.z - S.pos.z; if (dx * dx + dz * dz < 5.5 && Math.abs(f.s.position.y - S.pos.y - 1) < 2.5) { f.got = true; f.s.visible = false; flakes++; chime(); } }
    // run name + off-piste nudge
    const rid = T.sample(T.runId, S.pos.x, S.pos.z) - 1;
    if (rid >= 0 && rid !== lastRun) { const r = runs[rid]; if (r && r.name && (lastRun < 0 || runs[lastRun]?.key !== r.key)) { $('runchip').style.background = COL[r.color]; $('runname').textContent = r.name; toast(`<span class="dot" style="background:${COL[r.color]}"></span>${r.name}`, 1500); } lastRun = rid; }
    offT = S.onPiste ? 0 : offT + dt; if (offT > 2.5) { toast('Back to the piste – the forest is thick here', 1600); offT = -4; }
    // finish
    if (Math.hypot(S.pos.x - finish.x, S.pos.z - finish.z) < 36 && started) finishRun();
    // HUD
    $('spd').textContent = Math.round(sp * 3.6); $('tim').textContent = fmt(runT); $('flk').textContent = flakes;
    treeT += dt; if (treeT > .3) { trees.update(S.pos.x, S.pos.z); treeT = 0; }
    if (!window.__camHold) updateCam(dt); drawMini();
    // audio
    if (AC) { const t = AC.currentTime; A.wg.gain.setTargetAtTime(Math.min(.5, sp * .022), t, .1); A.wind.frequency.setTargetAtTime(250 + sp * 55, t, .1); A.cg.gain.setTargetAtTime(S.air ? 0 : Math.min(.45, (Math.abs(S.edge) * .5 + S.brake * .7) * sp * .03), t, .05); }
    // sun & shadow follow the rider
    sun.position.copy(S.pos).addScaledVector(sunDir, 200); sun.target.position.copy(S.pos);
  } else if (mode === 'title') {
    const s = startPos('yastrebets').p, a = T0 * .05;
    cam.position.set(s.x + Math.cos(a) * 140, T.heightAt(s.x, s.z) + 55, s.z - 60 + Math.sin(a) * 140); cam.lookAt(s.x + 100, T.heightAt(s.x, s.z) + 60, s.z + 2400);
    sun.position.copy(s).addScaledVector(sunDir, 200); sun.target.position.copy(s);
    if (T0 < .1) trees.update(s.x, s.z, true);
  } else if (mode === 'cocoa') {
    cocoaT += dt; rider.S.sip = Math.max(0, Math.sin(cocoaT * .9 - 1.2)) ** 2; rider.pose(dt, input);
    const c = rider.root.position, f = COC.face.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(cocoaT * .18) * .3 - .15);
    const zoom = THREE.MathUtils.smoothstep(cocoaT, 0, 3.5), dist = 4.2 - zoom * 2.2;
    cam.position.set(c.x + f.x * dist, c.y + 1.5 + (1 - zoom) * .6, c.z + f.z * dist);
    cam.lookAt(c.x, c.y + 1.3 + zoom * .16, c.z); if (innerWidth > innerHeight) { cam.setViewOffset(innerWidth, innerHeight, innerWidth * .18, 0, innerWidth, innerHeight); } cam.fov = 38; cam.updateProjectionMatrix();
    sun.position.copy(c).addScaledVector(sunDir, 200); sun.target.position.copy(c);
  } else if (mode === 'gondola') {
    rideT += dt; const G = lifts.lifts.gondola, k = Math.min(1, rideT / 14), d = 70 + THREE.MathUtils.smootherstep(k, 0, 1) * (G.U.L - 140);
    $('fade').style.opacity = String(Math.max(0, 1 - rideT / .8, (rideT - 13.2) / .8));
    const p = G.at(G.U, d, new THREE.Vector3()), p2 = G.at(G.U, d + 2, new THREE.Vector3());
    cabin.visible = true; cabin.position.copy(p).add(new THREE.Vector3(0, -3.3, 0)); cabin.position.y -= 0; cabin.rotation.y = Math.atan2(p2.x - p.x, p2.z - p.z) + Math.PI / 2;
    const side = new THREE.Vector3(-(p2.z - p.z), 0, p2.x - p.x).normalize();
    cam.position.copy(cabin.position).addScaledVector(side, 11).add(new THREE.Vector3(0, 3.5, 0)).addScaledVector(new THREE.Vector3(p2.x - p.x, 0, p2.z - p.z).normalize(), -7); cam.position.y = Math.max(cam.position.y, T.heightAt(cam.position.x, cam.position.z) + 3);
    cam.lookAt(cabin.position.x, cabin.position.y + .5, cabin.position.z); cam.fov = 55; cam.updateProjectionMatrix();
    sun.position.copy(p).addScaledVector(sunDir, 200); sun.target.position.copy(p);
    trees.update(p.x, p.z);
    $('gclock').textContent = `${Math.round(k * 25)} / 25 min`;
    if (k >= 1) { $('fade').style.opacity = '0'; cabin.visible = false; rider.root.visible = true; $('gtxt').classList.remove('on'); resetRun(route); setMode('ride'); toast('Top of Yastrebets · 2,369 m', 1800); }
  }
  T.update(cam);
  npcs.update(dt, T0, rider.S.pos);
  updSpray(dt);
  for (const f of furniture.flakes) if (!f.got) { f.s.material.rotation = Math.sin(T0 * 1.5 + f.ph) * .3; }
  R.render(scene, cam);
  requestAnimationFrame(frame);
}
function respawnNear() {
  // back onto the nearest piste centre, facing downhill
  const S = rider.S; let best = null, bd = 1e9;
  for (const r of runs) for (let i = 0; i < r.pts.length - 1; i++) { const p = r.pts[i], d = (p[0] - S.pos.x) ** 2 + (p[2] - S.pos.z) ** 2; if (d < bd) { bd = d; best = [r, i]; } }
  const [r, i] = best, a = r.pts[i], b = r.pts[i + 1];
  rider.setStart(T, new THREE.Vector3(a[0], 0, a[2]), Math.atan2(b[0] - a[0], b[2] - a[2])); camSnap = true;
}
progress(1, 'Ready');
$('loading').classList.add('off'); if (mode === 'title') $('title').classList.add('on');
function autopilot(ids) {
  const pts = []; for (const id of ids) { const r = byId[id]; if (r) pts.push(...r.pts); }
  let idx = 0;
  return S => {
    while (idx < pts.length - 2 && Math.hypot(pts[idx][0] - S.pos.x, pts[idx][2] - S.pos.z) < 14) idx++;
    for (let k = idx; k < Math.min(pts.length, idx + 40); k++) if (Math.hypot(pts[k][0] - S.pos.x, pts[k][2] - S.pos.z) < Math.hypot(pts[idx][0] - S.pos.x, pts[idx][2] - S.pos.z)) idx = k;
    const tg = pts[Math.min(pts.length - 1, idx + 4)], want = Math.atan2(tg[0] - S.pos.x, tg[2] - S.pos.z); let d = want - S.h; d = Math.atan2(Math.sin(d), Math.cos(d));
    return { steer: clamp(d * 2.2), brake: S.vel.length() > 17, done: idx >= pts.length - 3 };
  };
}
function sim(sec, ids, shotEvery = 0) {
  const ap = autopilot(ids), log = []; let t = 0;
  for (; t < sec; t += 1 / 120) {
    const a = ap(rider.S); input.steer = a.steer; input.brake = a.brake; input.tuck = false;
    rider.step(1 / 120, T, input, trees); if (rider.S.wipe > 0 && rider.S.wipe < 1 / 60) respawnNear();
    runT += 1 / 120; topSpeed = Math.max(topSpeed, rider.S.vel.length());
    if (Math.round(t * 120) % 240 === 0) log.push([+t.toFixed(1), Math.round(rider.S.pos.x), Math.round(rider.S.pos.y), Math.round(rider.S.pos.z), +(rider.S.vel.length() * 3.6).toFixed(0), rider.S.onPiste ? 1 : 0]);
    if (a.done || Math.hypot(rider.S.pos.x - finish.x, rider.S.pos.z - finish.z) < 28) break;
  }
  rider.sync(1, T); rider.pose(1 / 60, input); trees.update(rider.S.pos.x, rider.S.pos.z, true); camSnap = true; updateCam(1 / 60); for (let i = 0; i < 30; i++) updateCam(1 / 30);
  sun.position.copy(rider.S.pos).addScaledVector(sunDir, 200); sun.target.position.copy(rider.S.pos);
  return { t: +t.toFixed(1), log, wipes: rider.S.events.filter(e => e === 'wipe').length, end: [rider.S.pos.x, rider.S.pos.z].map(Math.round), finish: Math.round(Math.hypot(rider.S.pos.x - finish.x, rider.S.pos.z - finish.z)) };
}
window.__ok = true; window.__game = { sim, autopilot, input, rider, T, world, cam, scene, begin, finishRun, rideUp, setMode, get mode() { return mode; } };
requestAnimationFrame(frame);
