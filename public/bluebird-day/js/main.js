import { COCOA2 } from './sitnyakovo.js';
import { meltHouses, sliceRows } from './still.js';
import { setEye } from './cull.js';
import { graphics, makePace } from './pace.js';
import { makeLights, makeStreaks } from './extrasnow.js';
import { scaleWorld } from './scale.js';
import { makeTracks, makePowder } from './snow.js';
import { installHaze, makeLook } from './look.js';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadTerrain } from './terrain.js';
import { cabinGeo, cabinMats } from './cabin.js';
import { learnBody, wearBody, cleanLegs } from './bodies.js';
import { rnd as npcRnd } from './npc.js';
import { makeTrees, makeLifts, makeBuildings, makePisteStuff, makeRoads, chairBody, barGeo, gripGeo, CHAIR } from './world.js';
import { gorgeWarnings } from './pipe.js';
import { adminOn, makeAdmin } from './admin.js';
import { makePeakPin, makeSpotPin, makePatrol, makeBear, bearModel, makeHeart, makeSquirrels } from './extras.js';
import { makeRider } from './rider.js';
import { makeLoot } from './loot.js';
import { makeTale } from './tale.js';
import { makeYeti } from './yeti.js';
import { makeBusRide, lanes } from './bus.js';
import { makeDance } from './dance.js';
import { updatePeople, detail as people } from './cast.js';
import { RIDERS, label, textsFor } from './riders.js';
import { makeMusala } from './musala.js';
import { addCrazy, clearCrazy, crazySign } from './crazy.js';
import { makeSecrets } from './secrets.js';
import { makePark } from './park.js';
import { addSolids } from './solids.js';
import { makeCrowd, makeDiners } from './npc.js';
import { makeNPCs } from './npcai.js';
import { score as butterScore } from './butter.js';

const BASE = document.querySelector('meta[name="game-base"]')?.content || './';
const $ = id => document.getElementById(id);
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
const MOBILE = matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
const progress = (p, t) => { $('lbar').style.width = (p * 100).toFixed(0) + '%'; if (t) $('ltxt').textContent = t; };

// ---------- renderer / scene ----------
let LITE = false; try { LITE = sessionStorage.getItem('bbd-lite') === '1'; } catch (_) {}   // set after the phone ran out of graphics memory once
const GPU = graphics(), R = new THREE.WebGLRenderer({ antialias: !GPU.soft && ( !MOBILE || devicePixelRatio < 2.5), powerPreference: 'high-performance' });
R.setPixelRatio(Math.min(devicePixelRatio || 1, LITE ? 1.1 : MOBILE ? 1.6 : 2));
// a phone short of graphics memory drops the 3D picture and leaves a flat blue page: start again with less detail instead
R.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); if (document.hidden) return; const again = LITE; try { sessionStorage.setItem('bbd-lite', '1'); } catch (_) {}
  if (!again) location.reload(); else { const b = $('err'); b.textContent = 'Your phone ran out of graphics memory. Close a few other tabs, then tap here to try again.'; b.style.display = 'block'; b.onclick = () => location.reload(); } });
R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = .98;
R.shadowMap.enabled = true; R.shadowMap.type = GPU.small || GPU.soft ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
$('stage').appendChild(R.domElement);
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(62, 1, .15, 30000);
function fit() { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', fit); fit();

// bluebird sky: deep blue zenith → pale horizon, sun glow; sun south-east ~27° up (late morning, mid-winter)
const az = THREE.MathUtils.degToRad(128), el = THREE.MathUtils.degToRad(27);
const sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
installHaze();   // sky, haze and cloud sea live in look.js
scene.fog = new THREE.Fog('#b9d4f2', 1800, 11000);
const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .3;
const hemi = new THREE.HemisphereLight('#6fa6ff', '#eef3fb', .5); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d6', 4.2); sun.castShadow = true;
sun.shadow.mapSize.setScalar(LITE ? 512 : MOBILE ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 400 });
sun.shadow.bias = -.0003; sun.shadow.normalBias = .035; sun.shadow.radius = 2; scene.add(sun, sun.target);

// ---------- load ----------
progress(.05, 'Loading the mountain…');
const world = await fetch(BASE + 'data/world.json').then(r => r.json()).then(scaleWorld); for (const r of world.runs) if (r.id === 'palace_path') r.hidden = true;   // not on any map: to be found
addCrazy(world);
const T = await loadTerrain(BASE, world); scene.add(T.group, T.back, T.ring);
T.uniforms.uSun.value.copy(sunDir);
const look = makeLook({ R, scene, sun, hemi, sunDir, T, MOBILE }); window.__look = look;
progress(.35, 'Growing the forest…');
await new Promise(r => setTimeout(r, 0));
T.pipe.mesh(T, scene); const gorge = gorgeWarnings(T, scene);
const furniture = makePisteStuff(T, world, scene);
const trees = makeTrees(T, scene, MOBILE, world, R);
const lifts = makeLifts(T, world, scene);
const huts = makeBuildings(T, world, scene); let waveCache = null;
if (world.roads) world.roads.push(lanes()); const roads = makeRoads(T, world, scene);   // with the side roads of the ski bus
const mus = makeMusala(T, world, scene);
{ const t = performance.now(); addSolids(T, T.buildings || []); window.__solidMs = Math.round(performance.now() - t);
  // a piste never runs into a wall: carve each run's corridor out of any building that pokes into it
  for (const r of world.runs) { const rad = Math.max(5, (r.w || 8) * .7), dense = []; r.pts.forEach((p, i) => { const q = r.pts[i + 1]; if (!q) return dense.push(p); const n = Math.ceil(Math.hypot(q[0] - p[0], q[2] - p[2]) / 2); for (let k = 0; k < n; k++) dense.push([p[0] + (q[0] - p[0]) * k / n, 0, p[2] + (q[2] - p[2]) * k / n]); });
    for (const p of dense) for (const w of T.solidHash.get(Math.floor(p[0] / 64) + ',' + Math.floor(p[2] / 64)) || []) {
    if (w.top || w.off) continue; if (Math.hypot(p[0] - w.cx, p[2] - w.cz) > Math.hypot(w.hu, w.hv) + rad) continue; if (w.clear) w.clear(p[0], p[2], rad); else if (T.wallAt(p[0], p[2], T.heightAt(p[0], p[2]) + .05) === w) w.off = true; } } }   // every building: rideable roof, solid walls
const park = makePark(T, world, scene);
// lift stations stay open: nothing grows where people queue, and a clear way from the piste to the Markudjik 0 J-bar
{ const ends = []; for (const [k, l] of Object.entries(world.lifts)) if (k !== 'gondola') for (const p of [l.path[0], l.path[l.path.length - 1]]) ends.push([p[0], p[2], k === 'markudjik_0' ? 33 : 17]); const b = world.lifts.markudjik_0.path, c = world.lifts.markudjik_carpet.path[0], seg = (t, x0, z0, x1, z1, r) => { const dx = x1 - x0, dz = z1 - z0, u = Math.max(0, Math.min(1, ((t.x - x0) * dx + (t.z - z0) * dz) / (dx * dx + dz * dz))); return Math.hypot(t.x - x0 - dx * u, t.z - z0 - dz * u) < r; };
  { const C = T.clearings || []; trees.remove(t => t.x > 1700 && C.some(c => (c[0] - t.x) ** 2 + (c[1] - t.z) ** 2 < c[2] * c[2])); }
  trees.remove(t => ends.some(e => Math.hypot(t.x - e[0], t.z - e[1]) < e[2]) || seg(t, b[0][0], b[0][2], c[0], c[2], 24) || seg(t, b[0][0], b[0][2], b[0][0] + 45, b[0][2] - 20, 20) || b.some((p, i) => i && seg(t, b[i - 1][0], b[i - 1][2], p[0], p[2], 4.5))); }
trees.remove(t => (t.x - 505) ** 2 + (t.z + 3452) ** 2 < 27 * 27);   // no spruces in front of the Finish Line terrace, only its beeches
trees.remove(t => { if (t.z > -3380) return false; for (const [x, z, r] of T.village || []) if ((x - t.x) ** 2 + (z - t.z) ** 2 < r * r) return true; return false; });
{ const c = huts.cafe.position, B = world.nodes.finish_gondola_base, ox = Math.sin(huts.cafe.rotation.y), oz = Math.cos(huts.cafe.rotation.y), px = c.x + ox * 13, pz = c.z + oz * 13, dx = px - B[0], dz = pz - B[2], l2 = dx * dx + dz * dz;   // open view from the base square to the cocoa hut
  trees.remove(t => { const k = Math.max(-.3, Math.min(1, ((t.x - B[0]) * dx + (t.z - B[2]) * dz) / l2)); return Math.hypot(t.x - B[0] - dx * k, t.z - B[2] - dz * k) < 17 || Math.hypot(t.x - c.x, t.z - c.z) < 15; }); }
{ const k = park.fonfon; if (k) trees.remove(t => (Math.abs(t.x - k.x - Math.max(0, (t.z + 1990) * .3)) < 13 && t.z > -2125 && t.z < -1950) || Math.hypot(t.x - k.target.x, t.z - k.target.z) < 24); }   // room for the Fonfon big air
trees.remove(t => { const p = T.pipe.near(t.x, t.z); return p && Math.abs(p.t) < T.pipe.W + 7 || t.x > 440 && t.x < 600 && t.z > -1190 && t.z < -1015 && (T.pipe.height(t.x, t.z, T.rawH(t.x, t.z)) - T.rawH(t.x, t.z) > .2 || t.z > -1042 && Math.abs(t.x - T.pipe.gate.x) < 12); });
{ const C = 40, h = new Map(); clearCrazy(world, trees); crazySign(T, scene); for (const r of world.runs) if (!r.free && !r.wild) for (const p of r.pts) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = ((p[0] / C | 0) + a) + ',' + ((p[2] / C | 0) + b); (h.get(k) || h.set(k, []).get(k)).push(p); }   // no trunk closer than 2 m to the edge of a piste
  trees.remove(t => { for (const p of h.get((t.x / C | 0) + ',' + (t.z / C | 0)) || []) { const w = p[3] + 2; if ((p[0] - t.x) ** 2 + (p[2] - t.z) ** 2 < w * w) return true; } return false; }); }
for (const l of Object.values(lifts.lifts)) if (l.chair) { const A = l.pts[0], L = Math.hypot(l.pts[l.pts.length - 1].x - A.x, l.pts[l.pts.length - 1].z - A.z); trees.remove(t => { const x = t.x - A.x, z = t.z - A.z, u = x * l.dir.x + z * l.dir.z, v = x * l.side.x + z * l.side.z; return u > -12 && u < L + 12 && v < 10.5 && v > -6.5; }); }   // room for the chairs and for the camera beside them
if (T.carpetDist) trees.remove(t => T.carpetDist(t.x, t.z)[0] < 4.5);   // clear the forest off the magic carpet
for (const f of furniture.flakes) { f.s.updateMatrixWorld(true); f.s.matrixAutoUpdate = false; }   // they hang still
{ // one colour per line: no yellow flakes on a kicker's ride-in or inside the park lane
  const segD = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
  const zones = park.kickers.map(k => [k.x - k.ux * 50, k.z - k.uz * 50, k.x + k.ux * 25, k.z + k.uz * 25, 9]);
  if (park.lane) { const { A, lux, luz, L } = park.lane; zones.push([A.x - lux * 40, A.z - luz * 40, A.x + lux * (L + 10), A.z + luz * (L + 10), 22]); }
  for (const l of park.landings) zones.push([l.x, l.z, l.x + l.ux * l.len, l.z + l.uz * l.len, 8]);
  furniture.flakes = furniture.flakes.filter(f => { const hit = zones.some(z => segD(f.x, f.z, z[0], z[1], z[2], z[3]) < z[4]); if (hit) f.s.visible = false; return !hit; });
}
const topSt = (lifts.lifts.gondola.terms.find(t => t.userData.seats) || { userData: {} }).userData, topSeats = topSt.seats, diners = makeDiners(T, scene, topSeats), topCrowd = topSt.chat ? makeCrowd(T, scene, topSt.chat) : null;
const ROSTER = window.HBD ? ['maya'] : ['maya', 'viktor', 'nia', 'zhelyo'], who0 = (() => { let w = 'maya'; try { w = new URLSearchParams(location.search).get('rider') || localStorage.getItem('bbd-who') || w; } catch (_) {} return ROSTER.includes(w) ? w : 'maya'; })();
progress(.6, window.HBD ? 'Maya is putting her boots on…' : 'Maya and Viktor are putting their boots on…');
const rider = await makeRider(BASE, scene, { solo: !!window.HBD, small: MOBILE || LITE, first: window.HBD ? ['maya'] : [...new Set(['maya', 'viktor', who0])] }), loot = makeLoot(T, scene, MOBILE);   // the birthday edition stays Maya's alone
const me = () => RIDERS[rider.who];
const npcs = makeNPCs(T, world, scene, MOBILE ? 12 : 22, { puff: (...a) => puff(...a) });
if (MOBILE || LITE) for (const [w, m] of [['maya', rider.model], ['viktor', rider.VK && rider.VK.model]]) if (m) m.traverse(o => { if (o.isSkinnedMesh) cleanLegs(w, o.material); });   // red specks on the trousers
let bumpT = 0; const bumped = () => { const S = rider.S; S.vel.x *= .72; S.vel.z *= .72; if (performance.now() - bumpT > 4000) { bumpT = performance.now(); toast('Oops! Mind the others', 1600); } };
const pin = makePeakPin(world, scene);
// après-ski crowd around the café and the gondola base, kept clear of Maya's cocoa spot
const crowd = (() => { const cf = huts.cafe.position, o = new THREE.Vector3(Math.sin(huts.cafe.rotation.y), 0, Math.cos(huts.cafe.rotation.y)), l = new THREE.Vector3(-o.z, 0, o.x), fb = world.nodes.finish_gondola_base;
  const P = (a, b, n) => [cf.x + o.x * a + l.x * b, cf.z + o.z * a + l.z * b, n];
  return makeCrowd(T, scene, [P(22, -7, 4), P(25, 6, 3), P(10, 13, 4), P(8, -14, 3), [fb[0] - 18, fb[2] + 24, 4], [fb[0] + 6, fb[2] + 30, 3]]); })();
const moreCrowd = (() => { const sp = [...(park.spect || [])], N = world.nodes, L = world.lifts;
  const side = (k, i, d, n) => { const P = L[k].path, a = P[i], b = P[i ? i - 1 : 1], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz); return [a[0] - dz / l * d + dx / l * 6, a[2] + dx / l * d + dz / l * 6, n]; };
  sp.push(side('yastrebets_express', 0, -16, 4), side('markudjik_2', 0, -15, 3), side('markudjik_2', L.markudjik_2.path.length - 1, 14, 3), side('markudjik_1', 0, -12, 3), side('sitnyakovo_express', 0, -15, 3), side('martinovi_express', 0, -15, 4), side('sitnyakovo_express', L.sitnyakovo_express.path.length - 1, 15, 3), [huts.sit.top[0] + 6, huts.sit.top[1] - 12, 3], [N.start_gondola_top[0] - 18, N.start_gondola_top[2] + 26, 4]);
  return makeCrowd(T, scene, sp); })();
const crowd2 = (() => { const [x, z] = COCOA2.hut, a = COCOA2.ry, o = [Math.sin(a), Math.cos(a)], P = (u, v, n) => [x + o[0] * u - o[1] * v, z + o[1] * u + o[0] * v, n]; return makeCrowd(T, scene, [P(11, 9, 4), P(10, -10, 3), P(19, -7, 3)]); })();
// everybody on the mountain wears the riders' bodies in their own colours when you come near (not in the birthday edition, which only has Maya's). They are put on when first needed.
if (!window.HBD && rider.VK) {
  learnBody('maya', rider.team.maya.m); learnBody('viktor', rider.VK.model); const R = npcRnd(977), put = (f, who) => { f.fig.userData.wear = () => wearBody(f, who, f.cols); };
  for (const n of npcs.npcs) if (n.kind !== 'kid') put(n.f, n.f.board ? 'maya' : 'viktor');
  for (const c of [crowd, moreCrowd, crowd2, topCrowd]) if (c) for (const { f } of c.people) { f.gear = null; for (const a of f.arms) a.pole = null; put(f, R() < .5 ? 'maya' : 'viktor'); }
}
progress(.9, 'Grooming the slopes…');

// ---------- spray particles ----------
const NP = 900, pPos = new Float32Array(NP * 3).fill(-1e4), pVel = new Float32Array(NP * 3), pLife = new Float32Array(NP);
const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const pTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: .13, map: pTex, transparent: true, depthWrite: false, opacity: .9 })); pts.frustumCulled = false; scene.add(pts);
let pi = 0;
const melted = window.__melted = meltHouses(scene); sliceRows(scene);   // fewer draw calls
// powder: bigger, slower clouds that hang in the air (the Musala freeride)
const powder = makePowder(scene, MOBILE ? 420 : 900, sun, hemi, sunDir), tracks = makeTracks(T, scene, world, MOBILE); const lights = makeLights(T, world, scene), streaks = makeStreaks(scene, MOBILE ? 50 : 90);
const puff = (p, v, n, spread, life, size) => powder.puff(p, v, MOBILE ? Math.ceil(n * .6) : n, spread, life, size), updPuff = dt => powder.update(dt, R.domElement.height);
const patrol = makePatrol(T, world, scene, (p, v, n, s) => emit(p, v, n, s));
const secrets = makeSecrets({ T, world, park, HBD: !!window.HBD,
  onFind(s, open) { setTimeout(() => { toast(open ? `${s.ic} Secret found: ${s.name} · ${secrets.got.size} of ${secrets.all.length}` : `${s.ic} You found a secret · ${secrets.got.size} of ${secrets.all.length}`, 3200); chime(); }, 2600); },
  onUnlock() { showTrick('✈️ FONFON BIG AIR', `${Math.round(secrets.lastD)} m through the air · +1000`); trickPts += 1000; for (let i = 0; i < 4; i++) setTimeout(chime, i * 170); setTimeout(() => toast('🔓 Secret list unlocked! See it in the MENU, on the MAP and at the finish', 5200), 1500); } });
secrets.again = d => { showTrick('✈️ FONFON BIG AIR', `${Math.round(d)} m through the air · +400`); trickPts += 400; chime(); };
let friends = null;   // ride together (friends.js)
const HBD = !!window.HBD; document.body.classList.toggle('hbd', HBD);   // birthday edition (/bluebird-day/hbd): the heart, the photo and the hint
const bear = makeBear(T, world, scene), heart = HBD ? makeHeart(T, world, scene) : { update: () => false, reset() {}, pos: new THREE.Vector3() }, squirrels = makeSquirrels(T, world, scene);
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
let shake = 0; const smack = g => { thump(.75 * g, 340, .34); thump(.3 * g, 2600, .2); };   // a body dropped into snow: a dull blow and a crunch on top
function thump(g = .4, fq = 500, len = .25) { if (!AC) return; const s = AC.createBufferSource(), b = AC.createBuffer(1, AC.sampleRate * len, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; s.buffer = b; const f = AC.createBiquadFilter(); f.type = fq > 1000 ? 'bandpass' : 'lowpass'; f.frequency.value = fq; const gg = AC.createGain(); gg.gain.value = g; s.connect(f).connect(gg).connect(A.master); s.start(); }
const chime = () => { blip(1318, .25, 'sine', .12); setTimeout(() => blip(1760, .35, 'sine', .1), 70); };

// ---------- input ----------
const keys = {}, input = { steer: 0, brake: false, pop: false, tuck: false, grab: false };
addEventListener('keydown', e => { keys[e.code] = 1; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = 0; if (e.code === 'Space' && mode === 'ride' && !paused && !rider.S.air) input.pop = true; });
addEventListener('keydown', e => { if ((e.code === 'Escape' || e.code === 'KeyP') && mode === 'ride') togglePause(); if (e.code === 'KeyC' && mode === 'ride') toggleCam(); if ((e.code === 'KeyE' || e.code === 'Enter') && mode === 'ride' && nearLift && !paused && !view.on) rideLift(nearLift); if (mode === 'ride' && !paused && (e.code === 'KeyV' || (e.code === 'Space' && view.on))) { if (view.on) exitView(); else if (e.code === 'KeyV') tryView(); } });
let tilt = null, tilt0 = null, drag = null;
function onOrient(e) { if (e.gamma == null) return; const o = (screen.orientation?.angle ?? window.orientation ?? 0); let g = e.gamma, b = e.beta; const v = o === 90 ? b : o === -90 || o === 270 ? -b : g; tilt = v; if (tilt0 == null) tilt0 = v; }
// phones: a finger on the snow steers (a small joystick wherever it lands). Tilting the phone is an option in the MENU
let tiltOn = false; try { tiltOn = MOBILE && localStorage.getItem('bbd-tilt') === '1'; } catch (_) {}
async function askTilt() { try { if (typeof DeviceOrientationEvent === 'undefined') return false; if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') return false; tilt0 = null; addEventListener('deviceorientation', onOrient); return true; } catch (_) { return false; } }
const steerLabel = () => { $('mSteer').querySelector('span').firstChild.textContent = tiltOn ? 'Steering: tilt' : 'Steering: finger'; $('mSteer').querySelector('small').textContent = tiltOn ? 'tilt the phone, or slide a finger · tap for finger only' : 'slide a finger left or right · tap to add tilt'; };
async function setTilt(on) { tiltOn = on && await askTilt(); if (!tiltOn) { removeEventListener('deviceorientation', onOrient); tilt = tilt0 = null; } if (on && !tiltOn) toast('No access to the motion sensor on this device', 2600); try { localStorage.setItem('bbd-tilt', tiltOn ? '1' : '0'); } catch (_) {} steerLabel(); }
const cv = R.domElement;
const REACH = 62, DEAD = 5, AIR = 24, AREACH = 84;   // px: full turn, still zone on the snow, still zone in the air, full spin
cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || drag) return; drag = { id: e.pointerId, x0: e.clientX, x: e.clientX, y0: e.clientY, y: e.clientY, xa: e.clientX, air: rider.S.air, t: 0, spun: false }; });
cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; drag.x = e.clientX; drag.y = e.clientY; const m = REACH + 8, d = drag.x - drag.x0; if (Math.abs(d) > m) drag.x0 = drag.x - Math.sign(d) * m;   // the middle comes along, so turning back starts at once
  const n = AREACH + 6, f = drag.x - drag.xa; if (Math.abs(f) > n) drag.xa = drag.x - Math.sign(f) * n; });
const pup = e => { if (drag && e.pointerId === drag.id) { drag = null; showStick(); } };
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(ev, pup);
addEventListener('blur', () => { drag = null; showStick(); });
const zone = (d, dead, full) => Math.sign(d) * Math.min(1, Math.max(0, (Math.abs(d) - dead) / (full - dead)));
// taking off, the finger's place becomes the new middle: a turn that is still held does not become a spin, only a clear slide does
function fingerSteer() { const air = rider.S.air;
  if (air !== drag.air) { if (air) { drag.xa = drag.x; drag.spun = false; } else if (drag.spun) drag.x0 = drag.x; drag.air = air; }
  const v = air ? zone(drag.x - drag.xa, AIR, AREACH) : zone(drag.x - drag.x0, DEAD, REACH); if (air && v) drag.spun = true; return -v; }
const stick = $('stick'), knob = stick.firstElementChild; let stickOn = false;
function showStick(v = 0) { const on = !!drag && mode === 'ride' && !paused && !view.on; if (on !== stickOn) { stickOn = on; stick.classList.toggle('on', on); } if (!on) return;
  stick.style.transform = `translate(${(drag.x + v * REACH).toFixed(1)}px,${drag.y.toFixed(1)}px)`; knob.style.transform = `translate(${(-v * REACH).toFixed(1)}px,0)`; }
const hold = (el, on) => { el.addEventListener('pointerdown', e => { e.preventDefault(); on(true); }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, () => on(false)); };
let bBrake = false, bJump = false, bJumpWas = false;
hold($('bBrake'), v => bBrake = v); hold($('bJump'), v => bJump = v);
let bSpin = false, bGrab = false; hold($('bSpin'), v => bSpin = v);
// GRAB pad: each new press does the next grab in the list; the button shows which one is coming
const GRABS = [['indy', 'Indy'], ['nose', 'Nose'], ['tail', 'Tail'], ['method', 'Method']]; let grabIdx = 0, touchGrab = 'indy';
const grabLabel = () => { $('bGrab').innerHTML = `GRAB<small>${label(rider.who, GRABS[grabIdx][1])}</small>`; }; grabLabel();
let bFlip = false, flipBack = true, touchFlip = 1; const flipLabel = () => { $('bFlip').innerHTML = `FLIP<small>${flipBack ? 'back' : 'front'}</small>`; };
hold($('bFlip'), v => { if (v && !bFlip) { touchFlip = flipBack ? 1 : -1; flipBack = !flipBack; } else if (!v && bFlip) flipLabel(); bFlip = v; });
let keyFlip = 0;   // ↓/↑ pressed while airborne (held from before take-off does not count: that is braking / tucking)
addEventListener('keydown', e => { if (e.repeat || !rider.S.air || keys.Space || keys.KeyB) return; if (e.code === 'ArrowDown' || e.code === 'KeyS') keyFlip = 1; else if (e.code === 'ArrowUp' || e.code === 'KeyW') keyFlip = -1; });
addEventListener('keyup', e => { if ((keyFlip === 1 && (e.code === 'ArrowDown' || e.code === 'KeyS')) || (keyFlip === -1 && (e.code === 'ArrowUp' || e.code === 'KeyW'))) keyFlip = 0; });
hold($('bGrab'), v => { if (v && !bGrab) { touchGrab = GRABS[grabIdx][0]; grabIdx = (grabIdx + 1) % GRABS.length; } else if (!v && bGrab) grabLabel(); bGrab = v; });
// BUTTER pad: the first press leans on the nose, the next one on the tail; the button shows which one is coming. A finger on the snow turns
let bButter = false, butterNose = true, touchPress = 1; const butterLabel = () => { $('bButter').innerHTML = `BUTTER<small>${butterNose ? 'nose' : 'tail'}</small>`; };
hold($('bButter'), v => { if (v && !bButter) { touchPress = butterNose ? 1 : -1; butterNose = !butterNose; } else if (!v && bButter) butterLabel(); bButter = v; $('bButter').classList.toggle('hot', v); });
// push along: hold W / ↑ or the PUSH pad. She takes the back foot out, kicks like on a skateboard, and straps in again when you let go
let bPush = false, pushTap = 0; hold($('bPush'), v => { bPush = v; if (v) pushTap = performance.now(); $('bPush').classList.toggle('hot', v); });
addEventListener('keydown', e => { if ((e.code === 'KeyW' || e.code === 'ArrowUp') && !e.repeat) pushTap = performance.now(); });
addEventListener('keydown', e => { if (e.code !== 'KeyM' || e.repeat) return; if (mode === 'hike') arriveSummit(); else if (mode === 'ride' && !paused && !photoOpen) { if (hikeShown) startHike(); else toast('⛰ Ride the Markudjik 3 J-bar to the top, then M to hike up Musala', 2400); } });
function readInput(dt) {
  let s = (keys.ArrowLeft || keys.KeyA ? 1 : 0) - (keys.ArrowRight || keys.KeyD ? 1 : 0);
  if (drag) { const f = fingerSteer(); s += f; showStick(f); } else if (stickOn) showStick();
  const lean = tiltOn && tilt != null && !drag ? -zone(tilt - tilt0, 2.5, 16) : 0; if (!rider.S.air) s += lean;   // tilting never spins
  if (bSpin && rider.S.air) s = s < -.2 || lean < -.2 ? -1 : 1;   // SPIN pad: spin (slide right to spin the other way)
  input.steer = clamp(s);
  input.brake = !!(keys.ArrowDown || keys.KeyS || bBrake);
  input.tuck = !!(keys.ArrowUp || keys.KeyW);
  input.push = !!(keys.ArrowUp || keys.KeyW || bPush) || performance.now() - pushTap < 260; if (rider.S.pm) input.tuck = false;
  // butters: B with ↑ (nose), ↓ (tail), ← → (turn on it, or flat on the snow without ↑ ↓)
  input.butter = !!(keys.KeyB || bButter); input.press = bButter ? touchPress : (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0);
  if (input.butter) { if (!rider.S.air) input.brake = false; input.tuck = input.push = false; }
  const charging = !!(keys.Space || bJump);
  input.grab = (charging || bGrab) && rider.S.air;
  const dy = drag && drag.y != null ? drag.y - drag.y0 : 0;
  input.grabType = keys.ShiftLeft || keys.ShiftRight || dy > 45 ? 'method' : dy < -45 ? 'nose' : keys.ArrowUp || keys.KeyW ? 'nose' : keys.ArrowDown || keys.KeyS || bBrake ? 'tail' : 'indy';
  if (bGrab) input.grabType = touchGrab;
  if (!rider.S.air) keyFlip = 0; input.flip = rider.S.air ? (bFlip ? touchFlip : charging ? 0 : keyFlip) : 0;
  rider.S.charge = charging && !rider.S.air ? Math.min(1, rider.S.charge + dt * 1.6) : rider.S.air ? 0 : rider.S.charge * .8;
  if (bJumpWas && !bJump && mode === 'ride' && !rider.S.air) input.pop = true; bJumpWas = bJump;
}

// ---------- game state ----------
let lookMode = '', camRoll = 0, calmT = 0;
let gorgeT = 0, pipeSeen = false, palaceSeen = false, kingSeen = false, splashed = false, nearLift = null, lr = null, paused = false, muted = false, trickPts = 0, bestTrick = '', mode = 'title', t0 = 0, runT = 0, best = +localStorage.getItem('bbd-best') || 0, flakes = 0, topSpeed = 0, bigAir = 0, wipes = 0, started = false, lastRun = -1, offT = 0, route = 'yastrebets';
let headBone = null, hikeShown = false, roofT = 0, wasAir = false, wallHit = false, bestCombo = null; const combo = { n: 0, pts: 0, gT: 0 };
function comboAdd(p) { combo.n++; combo.pts += p; combo.gT = 0; const el = $('combo'); if (combo.n >= 2) { el.innerHTML = `COMBO ×${combo.n}<small>${Math.round(combo.pts)} pts</small>`; el.classList.add('on'); } }
function comboEnd(lost) { const el = $('combo'); el.classList.remove('on');
  if (combo.n >= 2 && !lost) { const bonus = Math.round(combo.pts * (combo.n - 1)); trickPts += bonus; setTimeout(() => showTrick(`COMBO ×${combo.n}!`, `+${bonus} bonus`), 0); chime(); setTimeout(chime, 150); if (!bestCombo || combo.pts + bonus > bestCombo.p) bestCombo = { n: combo.n, p: Math.round(combo.pts + bonus) }; }
  else if (combo.n >= 2 && lost) toast(`Combo ×${combo.n} lost!`, 1400);
  combo.n = 0; combo.pts = 0; combo.gT = 0; } const seenMu = new Set();
const LOOK = { name: 'Look around' }, view = { on: false, near: null, yaw: 0, pitch: .1, t: 0, planted: null, pd: null };
const runs = world.runs, byId = Object.fromEntries(runs.map(r => [r.id, r]));
const N = world.nodes, finish = new THREE.Vector3(N.finish_gondola_base[0], 0, N.finish_gondola_base[2]);
function startPos(which) {
  if (which === 'park' && park.entry) return { p: new THREE.Vector3(park.entry.x, 0, park.entry.z), h: park.entry.h };
  if (which === 'musala' && byId.musala_freeride) { const r = byId.musala_freeride, a = r.pts[1], b = r.pts[4]; return { p: new THREE.Vector3(a[0], 0, a[2]), h: Math.atan2(b[0] - a[0], b[2] - a[2]) }; }
  const r = which === 'sitnyakovo' && byId.sitnyakovo_1 ? byId.sitnyakovo_1 : which === 'markudjik' ? byId['link_646083'] || byId.suhar : byId.haramia;
  const a = r.pts[1], b = r.pts[5] || r.pts[r.pts.length - 1];
  return { p: new THREE.Vector3(a[0], 0, a[2]), h: Math.atan2(b[0] - a[0], b[2] - a[2]) };
}
let lootN = 0, lootH = 0;
let carpetRide = null, cocoaHint = false, carpetHint = false;
let adminRun = false;   // started from the map: counts for the top 10 and the season kilometres, only not as a best time
function resetRun(which) { adminRun = false; carpetRide = null; cocoaHint = false; carpetHint = false;
  route = which; const s = startPos(which); if (friends && friends.rank) s.p.add(new THREE.Vector3(Math.cos(s.h), 0, -Math.sin(s.h)).multiplyScalar([0, 1.9, -1.9, 3.8][friends.rank])); rider.setStart(T, s.p, s.h); rider.S.mode = 'ride';
  rider.setGear(true); rider.mug.visible = false;
  for (const f of furniture.flakes) { f.got = false; f.s.visible = true; }
  loot.clear(); shroomN = danceIn = 0; danced = false; R.domElement.style.filter = ''; tale.reset(); yeti.reset(); flakes = 0; topSpeed = 0; bigAir = 0; wipes = 0; runT = 0; started = false; lastRun = -1; trickPts = 0; bestTrick = ''; guide.idx = -1;
  trees.update(s.p.x, s.p.z, true); camSnap = true; bear.reset(); heart.reset(); squirrels.reset(); seenMu.clear(); park.reset(); combo.n = 0; combo.pts = 0; $('combo').classList.remove('on'); bestCombo = null; roofT = 0; if (view.on) exitView(true);
}
function showTrick(t, sub) { const el = $('trick'); el.innerHTML = `${t}<small>${sub}</small>`; el.classList.add('on'); clearTimeout(showTrick.h); showTrick.h = setTimeout(() => el.classList.remove('on'), 1700); }
function toast(html, ms = 1800) { const t = $('toast'); t.innerHTML = html; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms); }
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${String(Math.floor(s * 10 % 10))}`;
const COL = { green: '#2e9e44', blue: '#3447e8', red: '#e10600', black: '#111', orange: '#f08a00' };

// ---------- guidance: chevrons on the snow ahead, in the run's colour ----------
const guide = { idx: -1, run: null, flash: 0, meshes: [] };
{
  const sh = new THREE.Shape(); sh.moveTo(-1.6, -.6); sh.lineTo(0, .9); sh.lineTo(1.6, -.6); sh.lineTo(1.6, -1.5); sh.lineTo(0, 0); sh.lineTo(-1.6, -1.5); sh.closePath();
  const gg = new THREE.ShapeGeometry(sh); gg.rotateX(-Math.PI / 2);
  for (let i = 0; i < 4; i++) { const mesh = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); mesh.renderOrder = 2; scene.add(mesh); guide.meshes.push(mesh); }
}
function updateGuide(dt, S) {
  if (T.pipe.near(S.pos.x, S.pos.z)) { for (const m of guide.meshes) m.material.opacity = 0; return; }
  if (park.lane) { const L = park.lane, d = (S.pos.x - L.A.x) * L.lux + (S.pos.z - L.A.z) * L.luz, o = -(S.pos.x - L.A.x) * L.luz + (S.pos.z - L.A.z) * L.lux;   // no arrows inside the park
    if (d > -30 && d < L.L + 25 && Math.abs(o) < 20) { for (const m of guide.meshes) m.material.opacity = 0; return; } }
  const rid = T.sample(T.runId, S.pos.x, S.pos.z) - 1;
  const spd = Math.hypot(S.vel.x, S.vel.z);
  if (rid >= 0 && runs[rid] !== guide.run) {        // don't switch to a run that heads back the way she came (crossings, junctions)
    const c = runs[rid]; let ci = 0, cd = 1e9; for (let i = 0; i < c.pts.length; i++) { const d = (c.pts[i][0] - S.pos.x) ** 2 + (c.pts[i][2] - S.pos.z) ** 2; if (d < cd) { cd = d; ci = i; } }
    const a = c.pts[Math.max(0, ci - 1)], b = c.pts[Math.min(c.pts.length - 1, ci + 1)], dot = ((b[0] - a[0]) * S.vel.x + (b[2] - a[2]) * S.vel.z) / ((Math.hypot(b[0] - a[0], b[2] - a[2]) || 1) * (spd || 1));
    if (spd < 2 || dot > -.25 || !guide.run) { guide.run = c; guide.idx = -1; guide.flash = 2.5; }
  }
  const r = guide.run; if (!r) return;
  let bi = 0, bd = 1e9; const i0 = guide.idx < 0 ? 0 : Math.max(0, guide.idx - 6), i1 = guide.idx < 0 ? r.pts.length : Math.min(r.pts.length, guide.idx + 12);
  for (let i = i0; i < i1; i++) { const p = r.pts[i], d = (p[0] - S.pos.x) ** 2 + (p[2] - S.pos.z) ** 2; if (d < bd) { bd = d; bi = i; } }
  guide.idx = bi; guide.flash = Math.max(0, guide.flash - dt);
  const off = Math.sqrt(bd), a = r.pts[bi], b = r.pts[Math.min(r.pts.length - 1, bi + 2)], want = Math.atan2(b[0] - a[0], b[2] - a[2]);
  let herr = want - Math.atan2(S.vel.x, S.vel.z); herr = Math.abs(Math.atan2(Math.sin(herr), Math.cos(herr)));
  const need = Math.max(guide.flash / 2.5, THREE.MathUtils.smoothstep(off, a[3] * .9, a[3] * 1.5 + 5), THREE.MathUtils.smoothstep(herr, .9, 1.6) * .8, r.link ? .5 : 0);
  const col = new THREE.Color(COL[r.color] === '#111' ? '#1a1a1a' : COL[r.color]);
  guide.meshes.forEach((mesh, k) => {
    const j = Math.min(r.pts.length - 1, bi + 3 + k * 3), j2 = Math.min(r.pts.length - 1, j + 1), p = r.pts[j], q = r.pts[j2];
    const end = j >= r.pts.length - 2 && k > 0;
    mesh.position.set(p[0], T.heightAt(p[0], p[2]) + .12, p[2]); mesh.rotation.set(0, Math.atan2(q[0] - p[0], q[2] - p[2]) + Math.PI, 0); mesh.scale.setScalar(1.7);
    const pulse = .75 + .25 * Math.sin(T0 * 5 - k * .9);
    const back = spd > 2 && ((q[0] - p[0]) * S.vel.x + (q[2] - p[2]) * S.vel.z) / ((Math.hypot(q[0] - p[0], q[2] - p[2]) || 1) * spd) < -.3;   // never show an arrow pointing back at her
    mesh.material.color.copy(col); mesh.material.opacity = end || back ? 0 : Math.min(.85, need * .85 + .14) * pulse;
  });
}
// ---------- minimap ----------
const mm = $('mini'), mg = mm.getContext('2d'), mmBase = document.createElement('canvas');
const MB = { x0: T.G.x0, z0: T.G.z0, w: T.W, d: T.D }; let mapReg = 'resort';
function drawMiniBase() {
  const muR = mapReg === 'mu', sel = r => muR ? r.free || r.id === 'markudjik_3' || r.id === 'link_992158' : !r.free;
  const dpr = Math.min(2, devicePixelRatio || 1), cw = mm.clientWidth || 170, ch = mm.clientHeight || 240;
  const W = mm.width = mmBase.width = Math.round(cw * dpr), H = mm.height = mmBase.height = Math.round(ch * dpr), g = mmBase.getContext('2d');
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const r of runs) if (sel(r)) for (const p of r.pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
  if (muR && world.musala) for (const p of world.musala.hike) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
  const pad = 14 * dpr, s = Math.min((W - pad * 2) / (x1 - x0), (H - pad * 2) / (z1 - z0)), ox = (W - (x1 - x0) * s) / 2, oz = (H - (z1 - z0) * s) / 2;
  const X = x => ox + (x - x0) * s, Z = z => oz + (z - z0) * s;
  g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [k, l] of Object.entries(world.lifts)) { if (k === 'markudjik_carpet') continue; g.strokeStyle = k === 'gondola' ? '#FF8000' : '#777'; g.lineWidth = (k === 'gondola' ? 2 : 1.2) * dpr; g.setLineDash(k === 'gondola' ? [] : [3 * dpr, 3 * dpr]); g.beginPath(); l.path.forEach((p, i) => i ? g.lineTo(X(p[0]), Z(p[2])) : g.moveTo(X(p[0]), Z(p[2]))); g.stroke(); g.setLineDash([]); }
  if (muR && mus) {   // the frozen lakes, the hike up the ridge, Musala Hut and the summit
    g.fillStyle = '#9fd0f0'; for (const L of mus.lakes) { g.beginPath(); g.ellipse(X(L.c[0]), Z(L.c[1]), Math.max(2, L.cols * world.lakeStep * .42 * s), Math.max(2, L.rows * world.lakeStep * .42 * s), 0, 0, 7); g.fill(); }
    g.strokeStyle = '#7a4fd0'; g.lineWidth = 1.6 * dpr; g.setLineDash([4 * dpr, 3 * dpr]); g.beginPath(); world.musala.hike.forEach((p, i) => i ? g.lineTo(X(p[0]), Z(p[2])) : g.moveTo(X(p[0]), Z(p[2]))); g.stroke(); g.setLineDash([]);
  }
  for (const r of runs) { if (r.hidden) continue; g.strokeStyle = COL[r.color]; g.lineWidth = (r.wild ? 1.6 : r.link ? 2.2 : 3.4) * dpr; g.setLineDash(r.wild ? [4 * dpr, 3 * dpr] : []); g.beginPath(); r.pts.forEach((p, i) => i ? g.lineTo(X(p[0]), Z(p[2])) : g.moveTo(X(p[0]), Z(p[2]))); g.stroke(); }
  g.setLineDash([]);
  const fx = X(N.finish_gondola_base[0]), fz = Z(N.finish_gondola_base[2]);
  g.fillStyle = '#E8C66A'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 2 * dpr; g.beginPath(); g.arc(fx, fz, 6 * dpr, 0, 7); g.fill(); g.stroke(); if (!muR) { g.beginPath(); g.arc(X(COCOA2.hut[0]), Z(COCOA2.hut[1]), 4.5 * dpr, 0, 7); g.fill(); g.stroke(); }
  if (!muR) { const [hx, hz] = T.pipe.point(T.pipe.L * .5, 0), a = X(hx) + 9 * dpr, b = Z(hz); g.fillStyle = '#1640c8'; g.beginPath(); g.moveTo(X(hx), b); g.lineTo(a, b - 4.5 * dpr); g.lineTo(a, b + 4.5 * dpr); g.fill(); g.beginPath(); g.arc(a + 1.5 * dpr, b, 5 * dpr, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(a + 1.5 * dpr, b, 2 * dpr, 0, 7); g.fill(); }   // half pipe
  const sx = X(N.start_gondola_top[0]), sz = Z(N.start_gondola_top[2]); g.fillStyle = '#C8F169'; g.beginPath(); g.arc(sx, sz, 5 * dpr, 0, 7); g.fill(); g.stroke();
  if (muR && world.musala) { const h = world.musala.hut, [mx, , mz] = world.musala.summit; g.fillStyle = '#fff'; g.fillRect(X(h.x) - 4 * dpr, Z(h.z) - 4 * dpr, 8 * dpr, 8 * dpr); g.strokeRect(X(h.x) - 4 * dpr, Z(h.z) - 4 * dpr, 8 * dpr, 8 * dpr);
    g.fillStyle = '#f08a00'; g.beginPath(); g.moveTo(X(mx), Z(mz) - 7 * dpr); g.lineTo(X(mx) + 6 * dpr, Z(mz) + 4 * dpr); g.lineTo(X(mx) - 6 * dpr, Z(mz) + 4 * dpr); g.closePath(); g.fill(); g.stroke(); }
  MB.X = X; MB.Z = Z; MB.dpr = dpr;
}
document.body.classList.toggle('touch', MOBILE);
drawMiniBase(); addEventListener('resize', () => setTimeout(drawMiniBase, 50));
// tap the map to open it big, tap again (or anywhere on it) to close
$('mini').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); document.body.classList.toggle('mapbig', $('mini').classList.toggle('big')); requestAnimationFrame(() => { drawMiniBase(); drawMini(); }); setTimeout(() => { drawMiniBase(); drawMini(); }, 300); });
function drawMini() {
  const reg = rider.S.pos.z > 2300 || mode === 'hike' ? 'mu' : 'resort'; if (reg !== mapReg) { mapReg = reg; drawMiniBase(); }
  const g = mg; g.clearRect(0, 0, mm.width, mm.height); g.drawImage(mmBase, 0, 0);
  const x = MB.X(rider.S.pos.x), z = MB.Z(rider.S.pos.z);
  const d = MB.dpr || 1; if (friends) for (const F of friends.list) { if (!F.live || !F.pos) continue; const f = F.pos, X = clamp(MB.X(f.x), 6 * d, mm.width - 6 * d), Z = clamp(MB.Z(f.z), 6 * d, mm.height - 6 * d); g.fillStyle = F.color; g.strokeStyle = '#C8F169'; g.lineWidth = 2.5 * d; g.beginPath(); g.arc(X, Z, 6 * d, 0, 7); g.fill(); g.stroke(); }
  g.save(); g.translate(x, z); g.rotate(-(rider.S.h + (mode === 'hike' ? Math.PI / 2 : 0)) + Math.PI); g.scale(d, d); g.fillStyle = '#e10600'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 7); g.lineTo(-7, 7); g.closePath(); g.stroke(); g.fill(); g.restore();
}

// ---------- camera ----------
let camSnap = true; const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmpV = new THREE.Vector3();
let camFront = false;
function toggleCam() { camFront = !camFront; camSnap = true; $('camBtn').classList.toggle('front', camFront); toast(view.on ? (camFront ? `Camera: looking at ${me().name}` : 'Camera: looking at the view') : camFront ? `Camera: in front of ${me().name}` : `Camera: behind ${me().name}`, 1100); }
const pcW = new THREE.Vector3(), pcL = new THREE.Vector3(), pcD = new THREE.Vector3(); let pcK = 0, pcS = 1, steepK = 0;
function pipeCam(dt, S) { const P = T.pipe, p = P.at(S.pos.x, S.pos.z), on = Math.abs(p.t) < P.W + 2.5 && p.s > 3 && p.s < P.L - 4 && T.pipe.near(S.pos.x, S.pos.z); pcK = clamp(pcK + (on ? 1.6 : -2) * dt, 0, 1); if (pcK <= 0) return 0;
  const vs = S.vel.x * p.tx + S.vel.z * p.tz; if (Math.abs(vs) > 1.6) pcS += (Math.sign(vs) - pcS) * Math.min(1, dt * 1.5); const d = pcS >= 0 ? 1 : -1, up = Math.max(0, S.pos.y - P.floor(clamp(p.s, 0, P.L)));
  const sb = p.s - d * 7.6, [x, z] = P.point(clamp(sb, -14, P.L + 14), p.t * .42); pcW.set(x, Math.max(P.floor(clamp(p.s, 0, P.L)) + 2.7 + up * .6, T.heightAt(x, z) + 1.5), z); pcD.set(p.tx * d, 0, p.tz * d);
  pcL.copy(S.pos).addScaledVector(pcD, 2.2); pcL.x -= p.ax * p.t * .22; pcL.z -= p.az * p.t * .22; pcL.y += .9 - up * .12; return pcK * pcK * (3 - 2 * pcK); }
function updateCam(dt) {
  const S = rider.S, sp = S.vel.length();
  let dir = tmpV.set(S.vel.x, 0, S.vel.z); if (dir.lengthSq() < .5) dir.set(Math.sin(S.h), 0, Math.cos(S.h)); dir.normalize();
  const pw = pipeCam(dt, S, dir);
  // the faster she goes, the lower and closer the camera sits and the wider it sees: the ground rushes past
  const q = Math.min(1, sp / 33), back = camFront ? -(4.2 + sp * .05) : 5.3 - q * 1.3, high = camFront ? 1.3 + sp * .015 : 2.05 - q * .6;   // in the half pipe the camera follows down the middle instead of swinging with every wall
  const want = S.pos.clone().addScaledVector(dir, -back); want.y = Math.max(S.pos.y + high, T.heightAt(want.x, want.z) + (camFront ? 1.0 : 1.35));
  const look = camFront ? S.pos.clone().addScaledVector(dir, -2) : S.pos.clone().addScaledVector(dir, 3.5 + q * 3); look.y += camFront ? .95 : 1.05;
  const k = camSnap ? 1 : Math.min(1, dt * (camFront ? 16 : 5 + sp * .42)), kl = camSnap ? 1 : Math.min(1, dt * (camFront ? 16 : 8 + sp * .3));
  { const hv = Math.hypot(S.vel.x, S.vel.z), sl = !S.air && !camFront && sp > 6 ? clamp((-S.vel.y / Math.max(.5, hv) - 1) / 1, 0, 1) : 0; steepK += (sl - steepK) * Math.min(1, dt * (sl > steepK ? 7 : 2.4));   // on a wall she can only be seen from above: come in close over her shoulder instead of hanging back behind the edge
    if (steepK > .01) { const wx = S.pos.x - dir.x * 1.5, wz = S.pos.z - dir.z * 1.5, a = steepK; want.lerp(pcD.set(wx, Math.max(S.pos.y + 5.6, T.heightAt(wx, wz) + 1.8), wz), a); look.lerp(pcD.set(S.pos.x + dir.x * 2.4, S.pos.y - 2.6, S.pos.z + dir.z * 2.4), a); } }
  if (pw > 0 && !camFront) { want.lerp(pcW, pw); look.lerp(pcL, pw); }
  camPos.lerp(want, Math.min(1, k * (1 + steepK * 1.4))); camLook.lerp(look, Math.min(1, kl * (1 + steepK * .8))); if (camSnap) cam.fov = 62; camSnap = false;
  if (S.down && sp > 2.5) puff(S.pos, new THREE.Vector3(S.vel.x * .35, .9, S.vel.z * .35), MOBILE ? 2 : 4, 2, .9);   // ploughing through the snow
  cam.position.copy(camPos); if (shake > .01) { shake *= Math.max(0, 1 - dt * 5.5); cam.position.x += Math.sin(T0 * 71) * .11 * shake; cam.position.y += Math.sin(T0 * 97 + 1) * .15 * shake; } if (sp > 12 && !S.air) { const j = (sp - 12) * .0021; cam.position.x += Math.sin(T0 * 61) * j; cam.position.y += Math.sin(T0 * 83 + 1) * j; }
  cam.up.set(0, 1, 0); if (!camFront) { camRoll += (clamp(S.edge * (S.switch ? -1 : 1) * .1 * q, -.09, .09) - camRoll) * Math.min(1, dt * 4); } else camRoll = 0;
  cam.lookAt(camLook); if (camRoll) cam.rotateZ(-camRoll);
  cam.fov += ((62 + (30 - 22 * pcK) * Math.min(1, Math.max(0, sp - 4) / 28) ** .8) - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix();
}

// ---------- modes ----------
let taleOff = () => {}, titleDy = 0;
let group = !window.HBD && /^[a-z0-9]{8,16}$/.test(new URLSearchParams(location.search).get('room') || ''), titleStep = 0, onStep = () => {};   // group: riding with a friend (an invitation link goes straight there)
const step = n => { $('title').dataset.step = titleStep = n; paintBack(); onStep(); };   // title: 0 = alone or together, 1 = who rides, 2 = which run, 3 = the meeting point
const paintBack = () => { $('backT').textContent = titleStep === 1 ? (group ? 'Ride with friends' : 'Ride alone') : (HBD ? '' : `${me().name} · `) + $('nm').value; $('next').firstElementChild.textContent = group ? 'Meeting point' : 'Choose your run'; };
function setMode(m) { trees.see.on.value = 0; if (m !== 'cocoa') cam.clearViewOffset();
  mode = m; showStick(); document.body.dataset.mode = m; rider.root2.visible = false; if (m !== 'ride') { loot.clear(); taleOff(); }
  $('hud').style.display = m === 'ride' ? '' : 'none'; $('pads').style.display = m === 'ride' && MOBILE ? '' : 'none';
  if (m !== 'ride') { nearLift = null; $('liftBtn').style.display = 'none'; hikeShown = false; $('hikeBtn').style.display = 'none'; if (view.on) exitView(true); view.near = null; $('viewBtn').style.display = 'none'; }
  if (m === 'title') { step(HBD ? 1 : friends && friends.room ? 3 : group ? 1 : 0); rider.root.visible = true; rider.setGear(true); rider.mug.visible = false; rider.S.mode = 'wave'; const w = waveSpot(); rider.setStart(T, w.p, w.h); }
}
setMode('title');
// ---------- who's riding? ----------
const pick = { k: 1 }, TX = { how: $('how').innerHTML, howto: $('howto').innerHTML, tricks: $('tricks').innerHTML };
let wanted = who0;
async function pickWho(w) {   // riders who haven't been fetched yet come first, then they step in
  wanted = w; if (!rider.team[w]) { const b = document.querySelector(`#pick button[data-who=${w}]`), s = b && b.querySelector('small'), t = s && s.textContent; if (s) s.textContent = 'coming…'; try { await rider.ensure(w); rider.team[w].model && rider.team[w].model.traverse(o => { if (o.material && o.material.map) R.initTexture(o.material.map); }); } catch (_) { toast(`${RIDERS[w].name} could not be loaded. Try again`, 2200); return; } finally { if (s) s.textContent = t; } }
  if (wanted === w && mode === 'title') setWho(w); }
function setWho(w, quiet) {
  if (!ROSTER.includes(w) || !rider.team[w]) w = 'maya'; const same = rider.who === w; rider.setWho(w); if (!same && !quiet) { pick.k = 0; blip(me().she ? 660 : 520, .1, 'triangle', .12); }
  document.querySelectorAll('#pick button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.who === w)));
  paintBack(); onStep(); for (const k in TX) $(k).innerHTML = textsFor(w, TX[k], MOBILE); grabLabel(); try { if (!quiet) localStorage.setItem('bbd-who', w); } catch (_) {}
}
if (HBD) $('pick').remove(); else {
  for (const w of ROSTER) if (!document.querySelector(`#pick button[data-who=${w}]`)) { const b = document.querySelector(`#pick button[data-who=${RIDERS[w].skis ? 'viktor' : 'maya'}]`).cloneNode(true); b.dataset.who = w; b.querySelector('span').firstChild.textContent = RIDERS[w].name; $('pick').append(b); }
  $('pick').classList.toggle('four', ROSTER.length > 2); document.querySelectorAll('#pick button').forEach(b => b.onclick = () => pickWho(b.dataset.who)); }
setWho(who0, true);
R.domElement.addEventListener('click', e => { if (mode !== 'title' || HBD || pick.k < 1) return;   // or tap the other rider in the snow
  const v = rider.root2.position.clone(), c = R.domElement.getBoundingClientRect(), pr = y => { const q = v.clone().setY(v.y + y).project(cam); return [c.left + (q.x + 1) / 2 * c.width, c.top + (1 - q.y) / 2 * c.height]; }, [x, y0] = pr(0), [, y1] = pr(1.85);
  if (Math.abs(e.clientX - x) < (y0 - y1) * .32 && e.clientY > y1 && e.clientY < y0 + 14) rider.mate && pickWho(rider.mate); });
// ---------- three initials for the shared top 10 ----------
const nmIn = $('nm'), nameOk = () => /^[A-Z0-9]{3}$/.test(nmIn.value);
try { nmIn.value = localStorage.getItem('bbd-name') || (HBD ? 'MAY' : ''); } catch (_) { nmIn.value = HBD ? 'MAY' : ''; }
nmIn.addEventListener('input', () => { nmIn.value = nmIn.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3); $('who').classList.remove('bad'); if (nameOk()) { try { localStorage.setItem('bbd-name', nmIn.value); } catch (_) {} } });
nmIn.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && nameOk()) { nmIn.blur(); toStep2(); } });
nmIn.addEventListener('keyup', e => e.stopPropagation());
const needName = () => { if (nameOk()) return true; const w = $('who'); w.classList.remove('bad'); void w.offsetWidth; w.classList.add('bad'); nmIn.focus(); toast('Type your three initials first', 1800); return false; };
const toStep2 = () => { if (!needName()) return; nmIn.blur(); step(group ? 3 : 2); blip(660, .1, 'triangle', .12); };
$('next').onclick = toStep2; $('back').onclick = () => step(titleStep === 1 ? 0 : 1);
$('alone').onclick = () => { group = false; if (friends && friends.room) { friends.leave(); const u = new URL(location.href); u.searchParams.delete('room'); try { history.replaceState(null, '', u); } catch (_) {} } step(1); blip(660, .1, 'triangle', .12); }; $('together').onclick = () => { group = true; step(1); blip(780, .1, 'triangle', .12); };
$('go1').onclick = () => needName() && begin('yastrebets'); $('go2').onclick = () => needName() && begin('markudjik'); $('go3').onclick = () => needName() && begin('sitnyakovo');
// new riders: the MENU button flashes at the start of a ride until they have read how to ride or how to do tricks
const learn = { t: 0, done: false, stop() { clearTimeout(learn.t); $('pauseBtn').classList.remove('learn'); }, start() { learn.stop(); if (learn.done) return; learn.t = setTimeout(() => { $('pauseBtn').classList.add('learn'); learn.t = setTimeout(learn.stop, 12000); }, 1500); }, read() { learn.done = true; learn.stop(); try { localStorage.setItem('bbd-learned', '1'); } catch (_) {} } };
try { learn.done = localStorage.getItem('bbd-learned') === '1'; } catch (_) {}
function togglePause(force) { paused = force ?? !paused; if (!paused) tilt0 = null; learn.stop(); $('pause').classList.toggle('on', paused); $('howto').style.display = 'none'; $('tricks').style.display = 'none'; $('secretsM').style.display = 'none'; $('pause').classList.remove('reading', 'r-howto', 'r-tricks', 'r-secretsM'); if (AC) paused ? AC.suspend() : !muted && AC.resume(); }
$('pauseBtn').onclick = () => togglePause(true); $('camBtn').onclick = () => toggleCam(); $('mResume').onclick = () => togglePause(false);
function menuPanel(id) {   // one panel open at a time; while reading, the menu hides the rest and scrolls to the panel's button
  const h = $(id), open = h.style.display !== 'block', B = { howto: 'mHow', tricks: 'mTricks', secretsM: 'mSecrets' }; for (const o of Object.keys(B)) $(o).style.display = 'none';
  h.style.display = open ? 'block' : 'none'; $('pause').classList.toggle('reading', open); for (const o of Object.keys(B)) $('pause').classList.toggle('r-' + o, open && id === o);
  if (open) $(B[id]).scrollIntoView({ block: 'start' }); else $('pause').scrollTop = $('pause').scrollHeight; }
$('mSteer').onclick = () => setTilt(!tiltOn); steerLabel();
$('mHow').onclick = () => { learn.read(); menuPanel('howto'); };
$('mTricks').onclick = () => { learn.read(); menuPanel('tricks'); };
$('mSecrets').onclick = () => { $('secretsM').innerHTML = secrets.html(); menuPanel('secretsM'); };
$('mMap').onclick = () => { togglePause(false); if (admin) admin.show(true); };
$('mCocoa').onclick = () => { togglePause(false); finishRun(true); };
$('mR1').onclick = () => { togglePause(false); resetRun('yastrebets'); }; $('mR3').onclick = () => { togglePause(false); if (world.musala) arriveSummit(); }; $('mR4').onclick = () => { togglePause(false); resetRun('park'); toast('🛹 Bluebird Park · blue flakes = speed, hit the kickers, link a combo', 3200); }; $('mR2').onclick = () => { togglePause(false); resetRun('markudjik'); }; $('mR5').onclick = () => { togglePause(false); resetRun('sitnyakovo'); };
$('mSound').onclick = () => { muted = !muted; $('mSound').firstChild.textContent = muted ? 'Sound: off' : 'Sound: on'; if (A.master) A.master.gain.value = muted ? 0 : .8; };
function quitToTitle() { togglePause(false); $('cocoa').classList.remove('on'); $('gtxt').classList.remove('on'); cam.clearViewOffset(); lifts.lifts.gondola.lock = lifts.lifts.gondola.hideD = null; if (lr) { lr.l.hideD = null; lr.l.lock = null; myBar.visible = myChair.visible = false; } rider.root.visible = true; setMode('title'); $('title').classList.add('on'); if (AC) A.wg.gain.value = A.cg.gain.value = 0; }
$('mQuit').onclick = quitToTitle; $('cQuit').onclick = quitToTitle;
async function begin(which) {
  startAudio(); if (tiltOn) await setTilt(true); tilt0 = null;
  $('title').classList.remove('on'); resetRun(which); setMode('ride'); countPlay(); if (muted && A.master) A.master.gain.value = 0;
  learn.start(); toast(which === 'sitnyakovo' ? 'Sitnyakovo → Martinovi Baraki → Hotel Rila' : which === 'markudjik' ? 'Markudjik bowl → Musala pathway' : 'Haramiya → Yastrebets runs', 2200);
  if (HBD && !heartFound && which !== 'sitnyakovo') { clearTimeout(begin.h); setTimeout(() => $('hint').classList.add('on'), 2600); begin.h = setTimeout(() => $('hint').classList.remove('on'), 10600); }
}
// finish → cocoa
let cocoaT = 0, rideT = 0; const COC = {};
const cocoaSpot = (() => { const cf = huts.cafe.position, o = new THREE.Vector3(Math.sin(huts.cafe.rotation.y), 0, Math.cos(huts.cafe.rotation.y)); return new THREE.Vector3(cf.x + o.x * 13, 0, cf.z + o.z * 13); })();
const cafes = [{ hut: huts.cafe, p: cocoaSpot, name: 'Gondola base · 1,315 m' }, (() => { const h = huts.sit.cafe2, a = h.rotation.y, x = h.position.x + Math.sin(a) * 13, z = h.position.z + Math.cos(a) * 13; return { hut: h, p: new THREE.Vector3(x, 0, z), name: 'Rila slope · 1,345 m' }; })()], nearCafe = p => cafes.reduce((a, b) => Math.hypot(b.p.x - p.x, b.p.z - p.z) < Math.hypot(a.p.x - p.x, a.p.z - p.z) ? b : a);
const pins = [makeSpotPin(scene, T.pipe.point(T.pipe.L * .5, 0)[0], T.pipe.floor(T.pipe.L * .5) + T.pipe.H + 5, T.pipe.point(T.pipe.L * .5, 0)[1], 'HALF PIPE', 'hold JUMP · let go at the lip', '#1640c8', 48, 420), makeSpotPin(scene, cocoaSpot.x, T.heightAt(cocoaSpot.x, cocoaSpot.z), cocoaSpot.z, '☕ COCOA', 'finish · stop here', '#e10600', 5, 700)];
pins.push(makeSpotPin(scene, T.pipe.gate.x, T.heightAt(T.pipe.gate.x, T.pipe.gate.z) + 3.2, T.pipe.gate.z, 'DROP IN', 'the way into the half pipe', '#1640c8', 14, 320));
pins.push(makeSpotPin(scene, cafes[1].p.x, T.heightAt(cafes[1].p.x, cafes[1].p.z), cafes[1].p.z, '☕ COCOA', 'finish · stop here', '#e10600', 5, 700));
if (park.carpet) { const c = park.carpet.pts[0]; pins.push(makeSpotPin(scene, c[0], c[1], c[2], 'MAGIC CARPET', 'ride up · lap the park', '#2f7bff', 4, 260)); }
function finishRun(skip = false) {
  setMode('cocoa'); cocoaT = 0;
  if (!skip && !adminRun && started && (!best || runT < best)) { best = runT; try { localStorage.setItem('bbd-best', String(best)); } catch (_) {} }
  const cafe = nearCafe(rider.S.pos), cf = cafe.hut.position, out = new THREE.Vector3(Math.sin(cafe.hut.rotation.y), 0, Math.cos(cafe.hut.rotation.y)); $('cocoaAt').textContent = cafe.name; $('up3').style.order = cafe === cafes[1] ? -1 : '';
  const x = cf.x + out.x * 13, z = cf.z + out.z * 13;
  rider.S.mode = 'cocoa'; rider.S.vel.set(0, 0, 0); rider.setGear(false); rider.mug.visible = true;
  COC.face = out.clone().negate().applyAxisAngle(new THREE.Vector3(0, 1, 0), .25);   // she faces the café terrace; camera sits on the terrace, mountain behind her
  trees.update(x, z, true);   // the forest streams in around the rider; after a jump to the café, load it here at once
  rider.root.position.set(x, T.heightAt(x, z), z); rider.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-COC.face.z, COC.face.x)); rider.tilt.rotation.set(0, 0, 0); rider.tilt.position.set(0, 0, 0);
  $('cstats').innerHTML = `<div><b>${fmt(runT)}</b><span>time</span></div><div><b>${Math.round(topSpeed * 3.6)}</b><span>top km/h</span></div><div><b>${flakes}</b><span>flakes</span></div><div><b>${bigAir.toFixed(1)}s</b><span>big air</span></div><div><b>${Math.round(trickPts)}</b><span>trick pts</span></div>` + `<div class="best">Best time today: ${best ? fmt(best) : "–"}${bestTrick ? ' · best trick: ' + bestTrick.s : ''}${bestCombo ? ` · best combo ×${bestCombo.n} (${bestCombo.p.toLocaleString('en-US')})` : ''}</div>`;
  $('lb').innerHTML = ''; $('secrets').innerHTML = secrets.html(); FOLD.forEach(k => foldSet(k, roomy()));
  if (!skip && started && nameOk()) { const score = Math.round(trickPts) + flakes * 25, me = nmIn.value;
    $('lb').innerHTML = `<div class="h">Top 10 · everyone <span>your score ${score.toLocaleString('en-US')}</span></div><div class="wait">Posting your run…</div>`;
    rpc('bbd_submit', { p_name: me, p_route: route || 'yastrebets', p_score: score, p_time: adminRun ? 36000 : +runT.toFixed(1) }).then(r => showBoard(r, me, score)); }
  else {   // the chart is always there, also after a ride that doesn't count
    const why = 'this ride was not counted';
    $('lb').innerHTML = `<div class="h">Top 10 · everyone <span>${why}</span></div><div class="wait">Loading…</div>`;
    rpc('bbd_top', {}).then(top => showBoard(top && { top }, nameOk() ? nmIn.value : '', 0, why)); }
  setTimeout(() => { if (mode === 'cocoa') $('cocoa').classList.add('on'); }, 1200);
  blip(523, .3, 'triangle', .15); setTimeout(() => blip(659, .3, 'triangle', .15), 160); setTimeout(() => blip(784, .5, 'triangle', .15), 320);
}
// the black and the purple section fold: closed on phones, open where there is room beside the rider
const FOLD = ['lb', 'secrets'], roomy = () => innerWidth >= 900 && innerHeight > 500;
const foldSet = (id, on) => { $(id).classList.toggle('open', on); foldDress(id); }, foldDress = id => { const h = $(id).querySelector('.h'); if (h) { h.setAttribute('role', 'button'); h.tabIndex = 0; h.setAttribute('aria-expanded', $(id).classList.contains('open')); } };
for (const id of FOLD) { const el = $(id), flip = e => { if (!e.target.closest('.h')) return; const on = !el.classList.contains('open'); if (on && !roomy()) FOLD.forEach(k => k !== id && foldSet(k, false)); foldSet(id, on); if (on) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  el.addEventListener('click', flip); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); flip(e); } }); new MutationObserver(() => foldDress(id)).observe(el, { childList: true }); }
const RLAB = { yastrebets: 'Yastrebets', markudjik: 'Markudjik', musala: 'Musala', park: 'Park', sitnyakovo: 'Sitnyakovo' };
function showBoard(r, me, score, why) {
  const el = $('lb'); if (why && (!r || !r.top)) { el.innerHTML = `<div class="h">Top 10 · everyone <span>${why}</span></div><div class="wait">The scoreboard is offline right now.</div>`; return; }
  if (!r || !r.top) { el.innerHTML = `<div class="h">Top 10 · everyone <span>your score ${score.toLocaleString('en-US')}</span></div><div class="wait">The scoreboard is offline right now. Your run still counts here.</div>`; return; }
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rows = r.top.map((t, i) => `<li class="${t.name === me ? 'me' : ''}"><span>${i + 1}</span><b>${esc(t.name)}</b><i>${esc(RLAB[t.route] || t.route)}</i><em>${(+t.score).toLocaleString('en-US')}</em></li>`).join('');
  if (why) { el.innerHTML = `<div class="h">Top 10 · everyone <span>${why}</span></div><ol>${rows}</ol><div class="wait" style="margin-top:8px">Ride down to the café yourself to get on the list.</div>`; return; }
  const mine = r.top.some(t => t.name === me) ? '' : `<li class="me"><span>${r.place}</span><b>${esc(me)}</b><i>your best</i><em>${(+r.best).toLocaleString('en-US')}</em></li>`;
  el.innerHTML = `<div class="h">Top 10 · everyone <span>${esc(me)} · this run ${score.toLocaleString('en-US')} · best ${(+r.best).toLocaleString('en-US')} · #${r.place}</span></div><ol>${rows}</ol>${mine ? `<ol style="margin-top:6px">${mine}</ol>` : ''}`;
}
$('up3').onclick = () => { cam.clearViewOffset(); $('cocoa').classList.remove('on'); rider.mug.visible = false; resetRun('sitnyakovo'); const l = lifts.lifts.sitnyakovo_express; rider.setStart(T, l.load.p.clone().addScaledVector(l.dir, -6), Math.atan2(l.dir.x, l.dir.z)); trees.update(l.load.p.x, l.load.p.z, true); rideLift(l); };
$('up1').onclick = () => rideUp('yastrebets'); $('up2').onclick = () => rideUp('markudjik');
let gFromMid = false;
function rideUp(which, fromMid = false) { gFromMid = fromMid; cam.clearViewOffset(); $('cocoa').classList.remove('on'); setMode('gondola'); rideT = 0; route = which; rider.root.visible = false; rider.mug.visible = false; $('gtxt').firstElementChild.textContent = '🚠 Yastrebets gondola'; $('gtxt').classList.add('on'); }

// ---------- lifts: stop at the bottom of a chair or drag lift and get on ----------
const L3 = (a, b, t) => a.clone().lerp(b, t);
const rideable = Object.values(lifts.lifts).filter(l => l.chair || l.drag && l.key !== 'markudjik_carpet');
const myChair = new THREE.Group(); { const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .2 }), body = new THREE.Mesh(chairBody(null), mat), hang = new THREE.Mesh(new THREE.CylinderGeometry(.046, .046, 1, 12).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: '#b4bcc5', metalness: .3, roughness: .42 })), grip = new THREE.Mesh(gripGeo(), mat), bar = new THREE.Mesh(barGeo(), mat); hang.position.set(0, CHAIR.hangY, CHAIR.hangZ); bar.position.set(0, CHAIR.barY, CHAIR.barZ); bar.rotation.x = CHAIR.open; myChair.add(body, hang, grip, bar); myChair.userData = { hang, grip, bar }; myChair.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); myChair.visible = false; scene.add(myChair); }
let chairN = 4; const chairG = {}; function seatChair(n) { if (n === chairN) return; chairG[chairN] ||= [myChair.children[0].geometry, myChair.userData.bar.geometry]; chairG[n] ||= [chairBody(null, false, n), barGeo(false, n)]; [myChair.children[0].geometry, myChair.userData.bar.geometry] = chairG[n]; chairN = n; }
const _hv = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function placeChair(c, seatY, F) { const u = myChair.userData, h = c.y - seatY; myChair.position.set(c.x, seatY, c.z); myChair.rotation.set(0, Math.atan2(F.x, F.z), 0); _hv.set(0, h - CHAIR.hangY, -CHAIR.hangZ); u.hang.scale.y = _hv.length(); u.hang.quaternion.setFromUnitVectors(_up, _hv.normalize()); u.grip.position.set(0, h, 0); }
// safety bar: 0 = up over the heads, 1 = down across the lap. She reaches up, pulls it down, holds on, and lifts it before the top
function setBar(k, hold) { const S = rider.S, b = myChair.userData.bar; b.rotation.x = CHAIR.open * (1 - k); myChair.updateMatrixWorld(true); S.railC = (S.railC || new THREE.Vector3()).set(0, .34 - CHAIR.barY, .42 - CHAIR.barZ).applyMatrix4(b.matrixWorld); S.railW = hold; }
const myBar = new THREE.Group(); { const rod = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1, 5).translate(0, -.5, 0), new THREE.MeshStandardMaterial({ color: '#9aa0a8', metalness: .5, roughness: .4 })); const tb = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .62, 6).rotateZ(Math.PI / 2).translate(.24, 0, 0), new THREE.MeshStandardMaterial({ color: '#2a2f37' })); myBar.add(rod, tb); myBar.userData = { rod, tb }; myBar.visible = false; scene.add(myBar); }
const LIFT_TOAST = { yastrebets_express: 'Yastrebets Express · 4-seat chair', markudjik_1: 'Markudjik 1 · J-bar', markudjik_2: 'Markudjik 2 · 4-seat chair', markudjik_3: 'Markudjik 3 · J-bar', markudjik_0: 'Markudjik 0 · beginner drag', sitnyakovo_express: 'Sitnyakovo Express · 4-seat chair', martinovi_express: 'Martinovi Baraki Express · 6-seat chair', sitnyakovo_drag: 'Sitnyakovo · drag lift', rila_drag: 'Rila · drag lift', iglika_drag: 'Iglika · drag lift', rotata_drag: 'Rotata · drag lift' };
const BUSES = [0, 1].map(i => ({ key: 'bus', name: 'ski bus', bus: huts.sit.bus[i], to: huts.sit.bus[1 - i], i }));   // from the gondola to Hotel Rila and back
// the sound of the bus: an old diesel, the doors and a friendly horn
const busSound = (() => { let o = null, o2, f, g; return { start() { if (!AC || o) return; o = AC.createOscillator(); o2 = AC.createOscillator(); f = AC.createBiquadFilter(); g = AC.createGain(); o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = 42; o2.frequency.value = 21; f.type = 'lowpass'; f.frequency.value = 190; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(A.master); o.start(); o2.start(); },
  engine(v, gas) { if (!o) return; const gear = v < 3.6 ? v / 3.6 : v < 7.4 ? .35 + (v - 3.6) / 6 : .4 + (v - 7.4) / 7, r = 38 + gear * 46, n = AC.currentTime; o.frequency.setTargetAtTime(r, n, .09); o2.frequency.setTargetAtTime(r / 2, n, .09); f.frequency.setTargetAtTime(170 + gas * 160 + gear * 120, n, .1); g.gain.setTargetAtTime(.1 + gas * .05, n, .12); },
  door() { thump(.22); blip(1500, .28, 'sawtooth', .012, .35); }, horn() { blip(392, .13, 'square', .05); blip(494, .13, 'square', .04); setTimeout(() => { blip(392, .22, 'square', .05); blip(494, .22, 'square', .04); }, 190); }, stop() { if (!o) return; const a = o, b = o2, n = AC.currentTime; g.gain.setTargetAtTime(0, n, .15); a.stop(n + .8); b.stop(n + .8); o = null; } }; })();
const busRide = makeBusRide({ T, scene, rider, cam, trees, stops: huts.sit.bus, puff, sound: busSound, sunDir }); let busExit = null;
function rideBus(b) { if (busRide.st.on) return; learn.stop(); comboEnd(false); const c = b.i ? cafes[0].p : cafes[1].p, p = new THREE.Vector3(b.to.p.x, 0, b.to.p.z), M = lifts.lifts.martinovi_express.load.p; if (b.i) { const g = b.to.g.position, a = b.to.g.rotation.y; p.set(g.x - Math.cos(a) * 2.6 + Math.sin(a) * 9, 0, g.z + Math.sin(a) * 2.6 + Math.cos(a) * 9); } else { p.x += (c.x - p.x) * .06; p.z += (c.z - p.z) * .06; }   // at the gondola: in front of the bus, with a free view
  busExit = { p, h: b.i ? Math.atan2(c.x - p.x, c.z - p.z) : Math.atan2(M.x - p.x, M.z - p.z), i: b.i }; setMode('bus'); $('gtxt').firstElementChild.textContent = `🚌 ${b.i ? 'To the gondola' : 'To Martinovi Baraki'}`; $('gclock').textContent = MOBILE ? 'tap to skip' : 'space to skip'; $('gtxt').classList.add('on'); busRide.start(b.i); }
function updateBus(dt) { const r = busRide.update(dt, busExit), p = busRide.pos; sun.position.copy(p).addScaledVector(sunDir, 200); sun.target.position.copy(p); if (r !== 'done') { $('fade').style.opacity = String(r); return; }
  const f = $('fade'), dark = +f.style.opacity > .1; $('gtxt').classList.remove('on'); setMode('ride'); rider.setStart(T, busExit.p, busExit.h); acc = 0; for (const k in keys) keys[k] = 0; input.pop = false; trees.update(busExit.p.x, busExit.p.z, true); camSnap = dark; if (!dark) { camPos.copy(cam.position); camLook.copy(busExit.p).setY(rider.S.pos.y + 1); } if (dark) { f.style.transition = 'opacity .4s'; requestAnimationFrame(() => { f.style.opacity = '0'; setTimeout(() => f.style.transition = '', 450); }); } else f.style.opacity = '0';
  lastRun = -1; guide.idx = -1; guide.run = null; $('runchip').style.background = '#f2b51d'; $('runname').textContent = busExit.i ? 'Gondola base' : 'Hotel Rila'; toast(busExit.i ? '🚌 Gondola base' : '🚌 Martinovi Baraki · Sitnyakovo', 2200); }
const G0 = lifts.lifts.gondola, midN = world.nodes.gondola_mid, midSpot = (() => { let bi = 0, bd = 1e9; G0.U.c.forEach((p, i) => { const d = (p.x - midN[0]) ** 2 + (p.z - midN[2]) ** 2; if (d < bd) { bd = d; bi = i; } }); let rp = null, rd = 1e9; for (const r of runs) for (const q of r.pts) { const dd = (q[0] - midN[0]) ** 2 + (q[2] - midN[2]) ** 2; if (dd < rd) { rd = dd; rp = q; } }
  const sg = Math.sign((rp[0] - midN[0]) * G0.side.x + (rp[2] - midN[2]) * G0.side.z) || 1, x = midN[0] + G0.side.x * sg * 12.5, z = midN[2] + G0.side.z * sg * 12.5; return { d: G0.U.s[bi] + 12, p: new THREE.Vector3(x, T.heightAt(x, z), z) }; })();
{ const ring = new THREE.Group(); const disc = new THREE.Mesh(new THREE.CircleGeometry(2.2, 40), new THREE.MeshBasicMaterial({ color: '#FF8000', transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })), rim = new THREE.Mesh(new THREE.RingGeometry(2.05, 2.4, 48), new THREE.MeshBasicMaterial({ color: '#FF8000', depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); for (const o of [disc, rim]) { o.rotation.x = -Math.PI / 2; ring.add(o); } ring.position.copy(midSpot.p).add(new THREE.Vector3(0, .1, 0)); ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), T.normalAt(midSpot.p.x, midSpot.p.z, new THREE.Vector3(), 2)); scene.add(ring); }
const gondolaMid = { key: 'gondola_mid', name: 'Gondola', mid: true };
function checkLifts(S) {
  let best = null, bd = 16;
  if (!S.air && !S.onRoof && S.wipe <= 0) { for (const l of rideable) { for (const b of l.load ? [l.load.p, l.load.entry] : [l.U.c[0]]) { const d = Math.hypot(S.pos.x - b.x, S.pos.z - b.z); if (d < bd) { bd = d; best = l; } } } if (Math.hypot(S.pos.x - midSpot.p.x, S.pos.z - midSpot.p.z) < 20) best = gondolaMid; for (const b of BUSES) if (Math.hypot(S.pos.x - b.bus.p.x, S.pos.z - b.bus.p.z) < 11 && S.vel.length() < 9) best = b; }
  if (best !== nearLift) { nearLift = best; const el = $('liftBtn'); el.style.display = best ? 'block' : 'none'; if (best) el.innerHTML = `${best.bus ? `🚌 Ski bus to ${best.i ? 'the gondola' : 'Sitnyakovo'}` : `Ride ${best.name} ↑`}<small>${MOBILE ? 'tap to get on' : 'press E to get on'}</small>`; }
}
$('liftBtn').addEventListener('pointerdown', e => { e.preventDefault(); if (nearLift && mode === 'ride') rideLift(nearLift); });
function rideLift(l) {
  if (l.bus) return rideBus(l);
  if (l.mid) { blip(660, .12, 'triangle', .12); rideUp(route, true); return; }
  const d0 = l.load ? l.load.d : 3;
  if (l.chair) seatChair(l.seats || 4); setMode('lift'); lr = { l, t: 0, wait: l.drag ? 0 : 3.4, dur: Math.max(12, Math.min(24, l.U.L / 18)), d0, d1: l.U.L - (l.drag ? 4 : 7) };
  const S = rider.S; S.vel.set(0, 0, 0); S.edge = 0; S.air = false; S.mode = 'ride'; S.switch = false;
  // glide into the loading spot from wherever she stopped, then face up the line
  const p = l.load ? l.load.p : l.U.c[0], q = l.at(l.U, d0 + 3, new THREE.Vector3());
  lr.F = q.clone().sub(p).setY(0).normalize(); lr.gy = T.heightAt(p.x, p.z);
  lr.glide = { t: 0, T: 1.4, from: S.pos.clone(), to: new THREE.Vector3(p.x, 0, p.z), h0: S.h, h1: Math.atan2(lr.F.x, lr.F.z) };
  camSnap = true; toast(LIFT_TOAST[l.key] || l.name, 1800); blip(660, .12, 'triangle', .12);
}
function updateLift(dt) {
  const { l } = lr, S = rider.S;
  if (lr.glide) {
    const g = lr.glide; g.t += dt; const k = THREE.MathUtils.smoothstep(g.t / g.T, 0, 1); let dh = g.h1 - g.h0; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    S.pos.lerpVectors(g.from, g.to, k); S.pos.y = T.heightAt(S.pos.x, S.pos.z); S.h = g.h0 + dh * k; S.vel.set(Math.sin(S.h), 0, Math.cos(S.h)).multiplyScalar(2 * (1 - k));
    if (g.t >= g.T) { lr.glide = null; S.vel.set(0, 0, 0); if (l.drag) S.mode = 'drag'; }
    if (!l.drag) { const dc = l.LOOP.L + lr.d0 - 34, c = l.at(l.LOOP, dc, new THREE.Vector3()), c2 = l.at(l.LOOP, dc + 1, new THREE.Vector3()); placeChair(c, lr.gy + .44, c2.sub(c).setY(0).normalize()); myChair.visible = true; l.hideD = dc; }
  }
  if (lr.glide || lr.wait > 0) {   // standing in the circle; the chair swings round the bullwheel and scoops her up
    if (!lr.glide) lr.wait -= dt; const u = 1 - Math.max(0, lr.wait) / 3.4, dc = l.LOOP.L + lr.d0 - 34 * (1 - THREE.MathUtils.smoothstep(u, 0, 1));
    const c = l.at(l.LOOP, dc, new THREE.Vector3()), c2 = l.at(l.LOOP, dc + 1, new THREE.Vector3()), Fc = c2.clone().sub(c).setY(0).normalize();
    if (!l.drag) { placeChair(c, lr.gy + .44, Fc); myChair.visible = true; l.hideD = dc; l.lock = dc; }
    rider.sync(dt, T); rider.pose(dt, input);
    const P = S.pos, side = new THREE.Vector3(-lr.F.z, 0, lr.F.x), es = l.load ? -Math.sign((l.load.entry.x - l.load.p.x) * side.x + (l.load.entry.z - l.load.p.z) * side.z) || 1 : 1, want = P.clone().addScaledVector(lr.F, 7.5).addScaledVector(side, 3.6 * es).add(new THREE.Vector3(0, 2.3, 0));
    want.y = Math.max(want.y, T.heightAt(want.x, want.z) + 1.6); if (camSnap) camPos.copy(want); camPos.lerp(want, Math.min(1, dt * 6)); camSnap = false;
    cam.position.copy(camPos); cam.lookAt(P.x - lr.F.x * 2, P.y + 1.1, P.z - lr.F.z * 2); cam.fov = 55; cam.updateProjectionMatrix();
    sun.position.copy(P).addScaledVector(sunDir, 200); sun.target.position.copy(P);
    if (!l.drag) setBar(0, 0); if (!lr.glide && lr.wait <= 0 && !l.drag) { S.mode = 'sit'; blip(520, .1, 'triangle', .1); }
    return;
  }
  lr.t += dt; const k = Math.min(1, lr.t / lr.dur), d = lr.d0 + THREE.MathUtils.smootherstep(k, 0, 1) * (lr.d1 - lr.d0);
  const c = l.at(l.U, d, new THREE.Vector3()), c2 = l.at(l.U, d + 2, new THREE.Vector3()), F = c2.clone().sub(c).setY(0).normalize();
  l.hideD = d; l.lock = d;
  if (l.drag) { myBar.visible = true;
    S.pos.set(c.x, T.heightAt(c.x, c.z), c.z); S.h = Math.atan2(F.x, F.z); S.vel.copy(F).multiplyScalar(4); S.crouch = .5; rider.sync(dt, T);
    const hip = S.pos.clone().addScaledVector(F, -.25).add(new THREE.Vector3(0, .62, 0)), top = c.clone(), len = top.distanceTo(hip);
    myBar.position.copy(top); myBar.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), hip.clone().sub(top).normalize()); myBar.userData.rod.scale.y = len; myBar.userData.tb.position.y = -len; myBar.userData.tb.rotation.y = 0;
    S.barP = L3(top, hip, (len - .3) / len);
  } else {
    const lift = THREE.MathUtils.smoothstep(d - lr.d0, 0, 25), seat = c.clone(); seat.y = THREE.MathUtils.lerp(lr.gy + .44, c.y - 3.3, lift); placeChair(c, seat.y, F);
    rider.root.position.copy(seat).addScaledVector(F, .1).add(new THREE.Vector3(0, -.25, 0)); rider.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-F.z, F.x)); rider.tilt.rotation.set(0, 0, 0); rider.tilt.position.set(0, 0, 0);
    S.pos.copy(rider.root.position);
    { const sm = THREE.MathUtils.smoothstep, t = lr.t, e = lr.dur - t, dn = sm(t, 1.1, 2.3) * sm(e, 1.5, 2.6), hold = sm(t, .5, 1.1) * sm(e, .7, 1.4); if (t > 2.25 && !lr.clk) { lr.clk = 1; blip(240, .06, 'square', .07); } if (e < 2.55 && lr.clk === 1) { lr.clk = 2; blip(330, .05, 'square', .05); } setBar(dn, hold); }
  }
  rider.pose(dt, input);
  const side = new THREE.Vector3(-F.z, 0, F.x), P = rider.root.position;
  const want = P.clone().addScaledVector(side, l.drag ? 6.5 : 3.4).addScaledVector(F, l.drag ? -5.5 : 4.6).add(new THREE.Vector3(0, l.drag ? 2.6 : 1.5, 0));   /* chairs: from the front, so the backrest doesn't hide her */ want.y = Math.max(want.y, T.heightAt(want.x, want.z) + 1.6);
  if (!window.__camHold) {
  if (camPos.distanceTo(want) > 30) camSnap = true; camPos.lerp(want, camSnap ? 1 : Math.min(1, dt * 12)); camSnap = false; cam.position.copy(camPos); cam.lookAt(P.x, P.y + (l.drag ? 1 : .75), P.z); cam.fov += (55 - cam.fov) * Math.min(1, dt * 2); cam.updateProjectionMatrix(); }
  sun.position.copy(P).addScaledVector(sunDir, 200); sun.target.position.copy(P);
  trees.update(P.x, P.z); drawMini();
  if (k >= 1) {
    l.hideD = null; l.lock = null; myBar.visible = myChair.visible = false; S.barP = null; S.mode = 'ride';
    const e = l.U.c[l.U.c.length - 1].clone().addScaledVector(F, 10); let best = null, bd = 1e9;
    for (const r of runs) if (!r.minor) for (let i = 0; i < r.pts.length - 6; i++) { const p = r.pts[i], dd = (p[0] - e.x) ** 2 + (p[2] - e.z) ** 2; if (dd < bd) { bd = dd; best = [r, i]; } }
    if (l.key === 'martinovi_express') best = [byId.martinovi_1, 0];   // off the chair and onto the meadow in front of the station
    const [r, i] = best, a = r.pts[i], b = r.pts[i + 3]; rider.setStart(T, new THREE.Vector3(a[0], 0, a[2]), Math.atan2(b[0] - a[0], b[2] - a[2])); camSnap = true; lastRun = -1;
    setMode('ride'); if (l.key === 'markudjik_3' && world.musala) toast(`Top of Markudjik 3 · ${MOBILE ? 'tap ⛰' : 'press M'} to ${me().up.toLowerCase()}${me().skis ? ' to' : ' up'} Musala`, 3200); else toast(`Top of ${l.name} → ${r.name || 'piste'}`, 1700);
  }
}
// title: Maya waves hello at the gondola top, Musala on the horizon behind her

function waveSpot() {      // a spot near the start with a clear line to Musala behind her (no huts, station or snowcat in the shot)
  if (waveCache) return waveCache;
  const s = startPos('yastrebets'), pk = world.peaks.find(p => p.name === 'Musala');
  const boxes = [...Object.values(huts), ...T.buildings.map(b => b.g), ...lifts.lifts.gondola.terms].filter(o => o && o.isObject3D).map(o => (o.userData.box ? o.userData.box.clone() : new THREE.Box3().setFromObject(o)).expandByScalar(2));
  const blocked = (a, b) => { const r = new THREE.Ray(a, b.clone().sub(a).normalize()), L = a.distanceTo(b), hit = new THREE.Vector3(); return boxes.some(bx => bx.containsPoint(a) || (r.intersectBox(bx, hit) && a.distanceTo(hit) < L)); };
  let best = null, bs = 1e9;
  for (let dx = -110; dx <= 110; dx += 6) for (let dz = -60; dz <= 160; dz += 6) {
    const p = new THREE.Vector3(s.p.x + dx, 0, s.p.z + dz); p.y = T.heightAt(p.x, p.z); if (T.sample(T.groom, p.x, p.z) < 120 || T.normalAt(p.x, p.z).y < .985) continue;
    const toM = new THREE.Vector3(pk.x - p.x, 0, pk.z - p.z).normalize(), eye = p.clone().addScaledVector(toM, -7).add(new THREE.Vector3(0, 1.6, 0)), tgt = p.clone().addScaledVector(toM, 220).add(new THREE.Vector3(0, 1, 0));
    const sdv = new THREE.Vector3(toM.z, 0, -toM.x); if (blocked(eye, tgt) || [-90, -45, 45, 90].some(o => blocked(eye, tgt.clone().addScaledVector(sdv, o))) || blocked(p.clone().add(new THREE.Vector3(0, .5, 0)), eye)) continue;
    const sc = Math.hypot(dx, dz - 6); if (sc < bs) { bs = sc; best = { p, toM }; }
  }
  if (!best) { const toM = new THREE.Vector3(pk.x - s.p.x, 0, pk.z - s.p.z).normalize(); best = { p: s.p.clone().addScaledVector(toM, 6), toM }; }
  return waveCache = { ...best, h: Math.atan2(best.toM.z, -best.toM.x) };   // chest (toe side) faces away from Musala → toward the camera
}

// ---------- viewpoints: stop, step off the board, look around ----------
const VIEWS = (() => {
  const v = [], add = (name, p) => p && p.x != null && v.push({ name, p: new THREE.Vector3(p.x, 0, p.z) });
  add('Yastrebets · 2,369 m', startPos('yastrebets').p); add('Markudjik · 2,550 m', startPos('markudjik').p);
  const mp = byId.musala_pathway; if (mp) add('Musala pathway', { x: mp.pts[2][0], z: mp.pts[2][2] });
  const mf = byId.musala_freeride; if (mf) add('Musala · 2,925 m', { x: mf.pts[1][0], z: mf.pts[1][2] });
  for (const k of ['yastrebets_express', 'markudjik_2']) { const l = lifts.lifts[k], e = l && l.pts[l.pts.length - 1]; if (e && v.every(o => Math.hypot(o.p.x - e.x, o.p.z - e.z) > 60)) add(l.name + ' top', e); }
  return v;
})();
function enterView() {
  const S = rider.S; view.on = true; view.t = 0; S.vel.set(0, 0, 0); S.edge = 0; S.charge = 0; S.mode = 'stand';
  const chest = new THREE.Vector3(1, 0, 0).applyQuaternion(rider.root.quaternion), pk = world.peaks.find(p => p.name === 'Musala'); view.yaw = pk ? Math.atan2(pk.x - S.pos.x, pk.z - S.pos.z) : Math.atan2(chest.x, chest.z); view.pitch = .08; $('spd').textContent = 0;
  if (view.planted) scene.remove(view.planted); view.planted = rider.planted(); scene.add(view.planted); S.belt = false;
  const side = new THREE.Vector3(Math.cos(view.yaw), 0, -Math.sin(view.yaw)), bp = S.pos.clone().addScaledVector(new THREE.Vector3(chest.z, 0, -chest.x), .75).addScaledVector(chest, -.2);
  bp.y = T.heightAt(bp.x, bp.z); view.planted.position.copy(bp); view.planted.rotation.set(0, view.yaw, 0); view.planted.visible = true;
  rider.setGear(false);
  blip(660, .12, 'triangle', .1); toast(`${view.near ? view.near.name : 'Viewpoint'} · drag${MOBILE ? '' : ' or A/D'} to look around · ${MOBILE ? '👀' : 'C'} to look at ${me().name}`, 2400); updViewBtn(true);
}
function exitView(quiet) {
  const S = rider.S; view.on = false; S.mode = 'ride'; S.lookAt = 0; S.vel.set(0, 0, 0); keys.Space = 0; S.charge = 0;
  if (view.planted) view.planted.visible = false; rider.setGear(true); camSnap = true;
  if (!quiet) blip(520, .12, 'triangle', .1); updViewBtn(true);
}
function updViewBtn(force) {
  const S = rider.S, sp = S.vel.length(); let near = null;
  view.still = !S.air && sp < 1.2 ? (view.still || 0) + (force ? 0 : 1 / 60) : 0;
  if (mode === 'ride' && !view.on && !S.air && sp < 5 && !nearLift) { for (const v of VIEWS) if (Math.hypot(S.pos.x - v.p.x, S.pos.z - v.p.z) < 28) near = v; if (!near && (view.still > 1.2 || (input.brake && sp < 4))) { near = LOOK; view.stickT = performance.now(); }
    if (!near && performance.now() - (view.stickT || 0) < 3000 && sp < 6) near = LOOK; }   // stays a moment after you let go of BRAKE, so you can tap it
  if (near === view.near && !force) return; view.near = near;
  const el = $('viewBtn'); el.style.display = view.on || near ? 'block' : 'none';
  el.innerHTML = view.on ? `${me().in} & ride<small>${MOBILE ? 'tap' : 'press V'}</small>` : `${MOBILE ? '👀 Look around' : 'Take in the view'}<small>${MOBILE ? me().off : 'press V to ' + me().off}</small>`;
}
$('viewBtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (mode !== 'ride' || paused) return; view.on ? exitView() : tryView(); });
function tryView() { const S = rider.S; if (nearLift || S.wipe > 0) return; if (S.air || S.vel.length() > 8) { toast('Slow down to step off and look around', 1400); return; } enterView(); }
let vdrag = null;
cv.addEventListener('pointerdown', e => { if (view.on) vdrag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => { if (vdrag && e.pointerId === vdrag.id) { view.yaw -= (e.clientX - vdrag.x) * .006; view.pitch = clamp(view.pitch + (e.clientY - vdrag.y) * .004, -.35, .7); vdrag.x = e.clientX; vdrag.y = e.clientY; view.t = 0; } });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => vdrag = null);
function updateView(dt) {
  const S = rider.S; view.t += dt;
  const k = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0), kp = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  if (k || kp) view.t = 0;
  view.yaw += k * dt * 1.1;   /* no idle auto-pan */ view.pitch = clamp(view.pitch - kp * dt * .7, -.35, .7);
  const look = new THREE.Vector3(Math.sin(view.yaw), 0, Math.cos(view.yaw));
  // she turns her head toward where we look, and her whole body once it's too far round
  const chest = new THREE.Vector3(1, 0, 0).applyQuaternion(rider.root.quaternion);
  let a = Math.atan2(chest.x * look.z - chest.z * look.x, chest.x * look.x + chest.z * look.z);
  if (Math.abs(a) > .45) { const turn = Math.sign(a) * Math.min(Math.abs(a) - .45 + .3, dt * 2.4); S.h -= turn; a -= turn; }   // she turns her body, the head only does the last bit
  S.lookAt = (S.lookAt || 0) + (-a - (S.lookAt || 0)) * Math.min(1, dt * 5);
  rider.sync(dt, T); rider.pose(dt, input);
  const c = S.pos.clone(); c.y += 1.45;
  if (camFront) {      // C: turn round and look at Maya while she takes in the view (the scenery she's looking at is behind the camera)
    const sideV = new THREE.Vector3(look.z, 0, -look.x), want = c.clone().addScaledVector(look, 3.3).addScaledVector(sideV, 1.1);
    want.y = Math.max(c.y - .15 + Math.sin(view.pitch) * 1.2, T.heightAt(want.x, want.z) + .6);
    camPos.lerp(want, Math.min(1, dt * 5)); cam.position.copy(camPos); cam.lookAt(c.x, c.y - .05, c.z);
  } else {
    const want = c.clone().addScaledVector(look, -4.2 * Math.cos(view.pitch)); want.y = Math.max(c.y + .2 + Math.sin(view.pitch) * 2.6, T.heightAt(want.x, want.z) + 1.2);
    camPos.lerp(want, Math.min(1, dt * 6)); cam.position.copy(camPos);
    cam.lookAt(c.clone().addScaledVector(look, 6).add(new THREE.Vector3(0, -Math.sin(view.pitch) * 6 + .9, 0)));
  }
  cam.fov += (58 - cam.fov) * Math.min(1, dt * 2); cam.updateProjectionMatrix();
}

// ---------- the hike to Musala: M at the top of Markudjik 3, a time-lapse up the ridge, then the view from the top ----------
const HK = (() => { const H = world.musala?.hike; if (!H) return null; const s = [0]; for (let i = 1; i < H.length; i++) s.push(s[i - 1] + Math.hypot(H[i][0] - H[i - 1][0], H[i][2] - H[i - 1][2])); const sh = world.musala.shelter; let bi = 0, bd = 1e9; H.forEach((p, i) => { const d = Math.hypot(p[0] - sh.x, p[2] - sh.z); if (d < bd) { bd = d; bi = i; } }); return { H, s, L: s[s.length - 1], dShelter: s[bi] }; })();
const M3TOP = world.lifts.markudjik_3.path[world.lifts.markudjik_3.path.length - 1], UP = new THREE.Vector3(0, 1, 0);
const ICE = mus && mus.lakes.find(l => l.name === 'Ice Lake'), CIRQ = mus && mus.lakes[2] ? new THREE.Vector3(300, mus.lakes[2].y, 3900) : null, SUMMIT = world.musala ? new THREE.Vector3(...world.musala.summit) : null;
const BEATS = [
  { f: .014, len: 13, T: 6.5, cap: 'Off to Musala', sub: 'Markudjik ridge · 2,550 m · board strapped to the pack', shot: 'behind' },
  { f: .3, len: 13, T: 6.5, cap: 'Along the ridge', sub: '2,600 m · Musala up ahead, Markudjik behind', shot: 'front' },
  { f: .69, len: 15, T: 7, cap: 'The Musala lakes', sub: 'seven glacial lakes in the cirque below – frozen and snowed over', shot: 'side' },
  { at: 'shelter', len: 14, T: 7, cap: 'Ice Lake · 2,709 m', sub: 'the highest lake in the Balkans, and the little Everest shelter', shot: 'crane' },
  { f: 1, len: 17, T: 8, cap: 'Musala · 2,925 m', sub: 'the roof of the Balkans', shot: 'summit' }];
const HT = BEATS.reduce((a, b) => a + b.T, 0), hike = { t: 0, bi: -1 }, hP = new THREE.Vector3(), hF = new THREE.Vector3(), hSd = new THREE.Vector3();
function hikeXZ(d) { d = clamp(d, 0, HK.L - .01); let i = 1; while (i < HK.s.length - 1 && HK.s[i] < d) i++; const a = HK.H[i - 1], b = HK.H[i], t = (d - HK.s[i - 1]) / ((HK.s[i] - HK.s[i - 1]) || 1); return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]; }
function hikeAt(d) { const [x, z] = hikeXZ(d), a = hikeXZ(d - 6), b = hikeXZ(d + 6); hP.set(x, T.heightAt(x, z), z); hF.set(b[0] - a[0], 0, b[1] - a[1]).normalize(); hSd.set(hF.z, 0, -hF.x); if (hSd.x < 0) hSd.negate(); }
function startHike() {
  if (!HK || mode !== 'ride') return; if (view.on) exitView(true);
  setMode('hike'); hike.t = 0; hike.bi = -1; const S = rider.S; S.mode = 'walk'; S.vel.set(0, 0, 0); S.edge = 0; S.lookAt = 0; S.air = false; S.gnd = (x, z) => T.heightAt(x, z);
  rider.setGear(true); blip(660, .12, 'triangle', .1); setTimeout(() => blip(880, .15, 'triangle', .1), 120);
}
function updateHike(dt) {
  hike.t += dt; if (hike.t >= HT) { arriveSummit(); return; }
  let t = hike.t, bi = 0; while (bi < BEATS.length - 1 && t >= BEATS[bi].T) { t -= BEATS[bi].T; bi++; }
  const B = BEATS[bi], u = t / B.T;
  if (bi !== hike.bi) { hike.bi = bi; $('hkCap').textContent = B.cap; $('hkSub').textContent = me().skis ? B.sub.replace('board strapped to the pack', 'skins on, heels free') : B.sub; }
  $('hkBar').style.width = (hike.t / HT * 100).toFixed(1) + '%';
  $('fade').style.opacity = String(Math.max(0, 1 - t / (bi ? .45 : .6), (t - B.T + .45) / .45));
  const d0 = B.at === 'shelter' ? HK.dShelter - B.len * .6 : B.f >= 1 ? HK.L - B.len : Math.min(B.f * HK.L, HK.L - B.len - 30); hikeAt(d0 + B.len * THREE.MathUtils.smoothstep(u, -.15, 1.05));
  const S = rider.S; S.pos.copy(hP); S.h = Math.atan2(hF.x, hF.z) - Math.PI / 2; S.walkPh = (S.walkPh || 0) + dt * Math.PI * 2 * (me().skis ? 1.15 : 1.75);
  S.lean = clamp((T.heightAt(hP.x + hF.x * 4, hP.z + hF.z * 4) - hP.y) / 4 * .6 + .08, 0, .32);
  rider.root.position.copy(hP); rider.root.quaternion.setFromAxisAngle(UP, S.h); rider.tilt.rotation.set(0, 0, 0); rider.tilt.position.set(0, 0, 0); rider.pose(dt, input);
  const P = hP, cp = new THREE.Vector3(), lk = new THREE.Vector3();
  if (B.shot === 'behind') { cp.copy(P).addScaledVector(hF, -(5.6 - 1.4 * u)).addScaledVector(hSd, 1.5).addScaledVector(UP, 2.1 + .6 * u); lk.copy(P).addScaledVector(hF, 14).addScaledVector(UP, 1.2); }
  else if (B.shot === 'side') { const to = CIRQ.clone().sub(P), dl = Math.hypot(to.x, to.z), dir = new THREE.Vector3(to.x / dl, 0, to.z / dl), sd = new THREE.Vector3(dir.z, 0, -dir.x);   // over her shoulder, down into the cirque: the lakes and Musala Hut
    const k = THREE.MathUtils.smoothstep(u, .1, .9); cp.copy(P).addScaledVector(dir, -(6 + 3 * k)).addScaledVector(sd, 2 - 4 * u).addScaledVector(UP, 3 + 5 * k); lk.copy(P).addScaledVector(dir, 70); lk.y = cp.y - 70 * Math.tan(.33 + .1 * k); }   // crane up: Maya first, then the lakes below
  else if (B.shot === 'front') { cp.copy(P).addScaledVector(hF, 6.4).addScaledVector(hSd, 2.3).addScaledVector(UP, 1.05); lk.copy(P).addScaledVector(UP, 1.15).addScaledVector(hF, -1.5); }
  else if (B.shot === 'crane') { const L = new THREE.Vector3(ICE.c[0], ICE.y, ICE.c[1]), to = L.clone().sub(P).setY(0).normalize();   // high behind her, the frozen lake and the shelter ahead
    cp.copy(P).addScaledVector(to, -7).addScaledVector(new THREE.Vector3(to.z, 0, -to.x), 3 - 3 * u).addScaledVector(UP, 5.2 - 1.2 * u); lk.copy(P).lerp(L, .15).setY(P.y - 1.4); }
  else { cp.copy(P).addScaledVector(hF, -(5.2 + 1.6 * u)).addScaledVector(hSd, 1.4).addScaledVector(UP, 2 + .7 * u); lk.copy(P).addScaledVector(hF, 9).addScaledVector(UP, 1.8); }
  cp.y = Math.max(cp.y, T.heightAt(cp.x, cp.z) + 1.2);
  if (!window.__camHold) { cam.position.copy(cp); cam.lookAt(lk); cam.fov = 52; cam.updateProjectionMatrix(); }
  sun.position.copy(P).addScaledVector(sunDir, 200); sun.target.position.copy(P); trees.update(P.x, P.z);
}
function arriveSummit() {
  if (!world.musala) return; const f = $('fade'); f.style.transition = 'opacity .9s'; requestAnimationFrame(() => { f.style.opacity = '0'; setTimeout(() => f.style.transition = '', 1000); });
  rider.S.gnd = null; setMode('ride'); resetRun('musala'); camSnap = true;
  const r = byId.musala_freeride, a = r.pts[1], b = r.pts[10];
  $('runchip').style.background = COL.orange; $('runname').textContent = 'Musala freeride'; lastRun = world.musala.run;
  view.near = VIEWS.find(v => v.name.startsWith('Musala ·')) || null; enterView(); view.yaw = Math.atan2(b[0] - a[0], b[2] - a[2]); view.pitch = .05;
  toast(`⛰ Musala · 2,925 m · look around, then ${MOBILE ? 'tap “${me().in} & ride”' : 'press V'} to drop in`, 4200); chime(); setTimeout(chime, 200);
}
$('hikeBtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (mode === 'ride' && !paused) startHike(); });
$('hkSkip').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (mode === 'hike') arriveSummit(); });

// ---------- the photo that pops up at the birthday heart ----------
let photoOpen = false, heartFound = false;
function showPhoto() { if (mode !== 'ride' || !HBD) return; photoOpen = true; rider.S.vel.multiplyScalar(.3); $('photo').classList.add('on'); clearTimeout(showPhoto.h); showPhoto.h = setTimeout(hidePhoto, 30000); }
function hidePhoto() { if (!photoOpen) return; photoOpen = false; $('photo').classList.remove('on'); for (const k in keys) keys[k] = 0; }
$('photo').addEventListener('pointerdown', e => { e.preventDefault(); hidePhoto(); });
addEventListener('keydown', e => { if (photoOpen && ['Space', 'Enter', 'Escape', 'KeyV'].includes(e.code)) { e.stopImmediatePropagation(); hidePhoto(); } }, true);

// ---------- season counter: kilometres everyone has ridden this season (Supabase RPC, public key) ----------
const SB = 'https://sjxakaecslrhnumnhfqb.supabase.co/rest/v1/rpc/', SBK = 'sb_publishable_xK8JyfpeyOGaVq63Puu9AQ_Rn8OXQ-S';
const SEASON = (() => { const d = new Date(), y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1; return `${y}/${String((y + 1) % 100).padStart(2, '0')}`; })();
let kmTotal = null, kmPending = 0, kmSending = false;
const rpc = (fn, body, keepalive) => fetch(SB + fn, { method: 'POST', keepalive, headers: { apikey: SBK, Authorization: 'Bearer ' + SBK, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.ok ? r.json() : null).catch(() => null);
const showKm = () => { const v = (kmTotal ?? 0) + kmPending; $('seasonKm').textContent = kmTotal === null ? '–' : v.toLocaleString('en-US', { maximumFractionDigits: v < 100 ? 1 : 0 }); };
async function flushKm(keepalive) {
  if (kmSending || kmPending < .01) return; kmSending = true; const d = Math.min(kmPending, 2); kmPending -= d;
  const t = await rpc('bbd_add_km', { p_season: SEASON, p_km: +d.toFixed(3) }, keepalive); if (t !== null) kmTotal = +t; else kmPending += d;
  kmSending = false; showKm();
}
rpc('bbd_total', { p_season: SEASON }).then(t => { if (t !== null) kmTotal = +t; showKm(); });
setInterval(() => { flushKm(); rpc('bbd_total', { p_season: SEASON }).then(t => { if (t !== null && !kmSending) { kmTotal = +t; showKm(); } }); }, 30000);
addEventListener('pagehide', () => flushKm(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) flushKm(true); });

// ---------- how many people play: only daily sums, nothing about anyone. Whether this browser played before is remembered in the browser itself ----------
const COUNT = /(^|\.)kiwee\.one$/.test(location.hostname) || window.__count, played = {};
function countPlay(friend) {
  if (!COUNT) return; const w = [], today = new Date().toLocaleDateString('sv', { timeZone: 'Europe/Sofia' });
  try { if (localStorage.getItem('bbd-admin')) return; } catch (_) {}   // the maker's own test rides don't count
  if (friend) { if (played.friend) return; played.friend = true; w.push('friend'); }
  else { w.push('run'); if (HBD) w.push('hbd'); else if (!played[rider.who]) { played[rider.who] = true; w.push(rider.who); }
    try { const l = localStorage.getItem('bbd-played'); if (!l) w.push('new'); if (l !== today) { w.push('day', MOBILE ? 'phone' : 'computer'); localStorage.setItem('bbd-played', today); } } catch (_) {} }
  rpc('bbd_play', { p_what: w });
}

// ---------- the reindeer in the palace yard tells the story of the place ----------
const tale = makeTale({ T, world, scene, mobile: MOBILE, trees, lifts });
const yeti = makeYeti({ T, scene, rider }), talker = () => tale.st.on ? tale : yeti.st.on ? yeti : null;
function startYeti() { const S = rider.S; if (view.on) exitView(true); learn.stop(); comboEnd(false); EXPO = R.toneMappingExposure; yeti.start(S); acc = 0; for (const k in keys) keys[k] = 0; yetiTalk('ask'); }
function yetiTalk(k) { for (let i = 0; i < 6; i++) setTimeout(() => yeti.st.on && blip(62 + Math.random() * 34, .15, 'triangle', .16), i * 170 + Math.random() * 60); if (k === 'more') setTimeout(chime, 500); }
yeti.onStep = yetiTalk;
let EXPO = R.toneMappingExposure; yeti.onEnd = (joined, silent) => { const S = rider.S; R.toneMappingExposure = EXPO; pipeSeen = true; S.still = false; S.mode = 'ride'; cam.clearViewOffset(); $('fade').style.opacity = '0'; for (const k in keys) keys[k] = 0; S.charge = 0; input.pop = false; if (silent) return;
  const [x, z] = T.pipe.point(10, 0), q = T.pipe.at(x, z, {}); rider.setStart(T, new THREE.Vector3(x, 0, z), Math.atan2(q.tx, q.tz)); S.mode = 'ride'; S.vel.set(q.tx, 0, q.tz).multiplyScalar(15); camSnap = true; acc = 0; if (mode !== 'ride') return;
  toast(joined ? '😮‍💨 Easy now… drop back in slowly' : '🫴 Thrown back by a yeti!', 2600); if (joined) chime(); else thump(.4); secrets.find('yeti'); };
function startTale() { const S = rider.S; if (view.on) exitView(true); if (S.wipe > 0) return; learn.stop(); $('taleBtn').style.display = 'none'; tale.start(S); acc = 0; for (const k in keys) keys[k] = 0; taleTalk(); }
function taleTalk() { for (let i = 0; i < 7; i++) setTimeout(() => tale.st.on && blip(150 + Math.random() * 70, .09, 'triangle', .07), i * 130 + Math.random() * 40); }
tale.onStep = taleTalk; taleOff = () => { if (tale.st.on) tale.end(false); yeti.reset(); $('taleBtn').style.display = 'none'; };
tale.onEnd = done => { const S = rider.S; S.mode = 'ride'; S.still = false; cam.clearViewOffset(); $('fade').style.opacity = '0'; S.h = tale.exitH(S.pos); S.vel.set(Math.sin(S.h), 0, Math.cos(S.h)).multiplyScalar(2); for (const k in keys) keys[k] = 0; S.charge = 0; input.pop = false; camSnap = true; trees.update(S.pos.x, S.pos.z, true); if (done && mode === 'ride') { chime(); secrets.find('deer'); } };
const shut = () => { if (yeti.st.on) yeti.close(); else tale.end(false); };
$('taN').onclick = () => (talker() || tale).go(1); $('taB').onclick = () => (talker() || tale).go(-1); $('taX').onclick = shut; document.querySelectorAll('#taL button').forEach(b => b.onclick = () => (talker() || tale).setLang(b.dataset.l));
$('taleBtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (mode === 'ride' && !paused) startTale(); });
addEventListener('keydown', e => { if (!talker()) { if (e.code === 'KeyE' && mode === 'ride' && !nearLift && $('taleBtn').style.display === 'block') { e.stopImmediatePropagation(); startTale(); } return; }
  e.stopImmediatePropagation(); if (e.target.closest && e.target.closest('#tale button') && (e.code === 'Space' || e.code === 'Enter')) return; if (['Space', 'Enter', 'ArrowRight', 'KeyE', 'KeyD'].includes(e.code)) { e.preventDefault(); if (!e.repeat) talker().go(1); } else if (['ArrowLeft', 'KeyA'].includes(e.code)) talker().go(-1); else if (e.code === 'Escape') shut(); }, true);
function updateTale(dt) { const S = rider.S, tk = talker(); if (tk === yeti) yeti.sip(dt, T0, S); rider.sync(dt, T); if (tk === yeti) yeti.level(); rider.pose(dt, input); if (tk === yeti) { yeti.after(); R.toneMappingExposure = EXPO * 1.5; } tk.update(dt, T0, S); const f = tk.camera(dt, cam, S, $('tale').getBoundingClientRect()); $('fade').style.opacity = String(f); sun.position.copy(cam.position).addScaledVector(sunDir, 200); sun.target.position.copy(cam.position).addScaledVector(cam.getWorldDirection(new THREE.Vector3()).setY(0), 12); }
function giveHoney() { showTrick('🍯 Honey!', 'a gift from the bear'); toast('🐻 The bear gave you a jar of honey!', 3200); chime(); setTimeout(chime, 180); trickPts += 300; honey++; secrets.find('honey'); }
let honey = 0;
// Viktor gathers more than three of his mushrooms again: the forest starts to sing, and he wakes up in a clearing with the bear. Once in every run.
const BALL = [1064.5, -69.8, Math.atan2(sunDir.x, sunDir.z) + .55], dance = HBD ? null : makeDance({ T, scene, rider, cam, trees, bearModel, shrooms: () => loot.shrooms, puff, spot: BALL, audio: () => ({ AC, out: A.master }) }); let shroomN = 0, danced = false, danceIn = 0, danceBack = null;
function gathered(n) { if (!dance || rider.who !== 'viktor' || danced) return; shroomN += n; if (shroomN > 3 && !danceIn) { danceIn = 1.5; toast('🍄🍄🍄🍄 Do you hear music?', 1600); [587, 740, 880, 1175].forEach((f, i) => setTimeout(() => blip(f, .5, 'sine', .07, 1.04), i * 150)); R.domElement.style.transition = 'filter 1.2s'; R.domElement.style.filter = 'hue-rotate(75deg) saturate(1.7)'; } }
function startDance() { const S = rider.S; danced = true; danceIn = 0; danceBack = { p: S.pos.clone(), h: S.h, route }; comboEnd(false); learn.stop(); bear.bear && (danceBack.bear = bear.bear.visible, bear.bear.visible = false); $('fade').style.opacity = '1'; R.domElement.style.transition = 'filter .6s'; R.domElement.style.filter = ''; setMode('dance'); $('gtxt').firstElementChild.textContent = '🍄 Rachenitsa!'; $('gclock').textContent = MOBILE ? 'tap to skip' : 'space to skip'; $('gtxt').classList.add('on'); dance.start(); }
function updateDance(dt) { const r = dance.update(dt), c = dance.C; sun.position.copy(c).addScaledVector(sunDir, 200); sun.target.position.copy(c); if (r !== 'done') { $('fade').style.opacity = String(r); return; }
  const b = danceBack; $('gtxt').classList.remove('on'); if (b.bear) bear.bear.visible = true; setMode('ride'); rider.setStart(T, b.p, b.h); acc = 0; for (const k in keys) keys[k] = 0; input.pop = false; trees.update(b.p.x, b.p.z, true); camSnap = true; lastRun = -1; trickPts += 500; showTrick('🐻 Danced with the bear', 'a rachenitsa in the forest · +500'); chime(); const f = $('fade'); f.style.transition = 'opacity .4s'; requestAnimationFrame(() => { f.style.opacity = '0'; setTimeout(() => f.style.transition = '', 450); }); }
{ const skip = e => { if (mode !== 'bus' && mode !== 'dance') return; if (e.type === 'keydown' && !['Space', 'Enter', 'Escape', 'KeyE'].includes(e.code)) return; if (e.type === 'keydown') { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; } mode === 'bus' ? busRide.skip() : dance.skip(); }; addEventListener('keydown', skip, true); addEventListener('pointerdown', skip); }

// ---------- what to drink at the bottom ----------
const DRINKS = { cocoa: 'Hot cocoa ☕', beer: 'Cold beer 🍺', tea: 'Mountain tea 🍵', grog: 'Hot grog 🍷', flask: 'A nip of whiskey 🥃' };
let drink = 'cocoa'; try { drink = localStorage.getItem('bbd-drink') || 'cocoa'; } catch (e) {}
function setDrink(k) { if (!DRINKS[k]) k = 'cocoa'; drink = k; rider.mug.userData.set(k); $('drinkName').textContent = DRINKS[k];
  document.querySelectorAll('#dList button').forEach(b => b.classList.toggle('on', b.dataset.d === k)); try { localStorage.setItem('bbd-drink', k); } catch (e) {} }
$('dMore').onclick = () => $('drinks').classList.add('open');
document.querySelectorAll('#dList button').forEach(b => b.onclick = () => { setDrink(b.dataset.d); chime(); $('drinks').classList.remove('open'); });   // pick one and the list folds away again
setDrink(drink);

// ---------- main loop ----------
const pace = window.__pace = makePace({ R, sun, gpu: GPU, max: Math.min(devicePixelRatio || 1, LITE ? 1.1 : MOBILE ? 1.6 : 2), shadow: LITE ? 512 : MOBILE ? 1024 : 2048, fit, near: k => { trees.lessen(k); people.k = [1, .75, .6][k]; } }); let hintT = 0, fpsN = 0, fpsT = 0;
const clock = new THREE.Clock(); let acc = 0, T0 = 0, treeT = 0;
const cabin = (() => { const g = new THREE.Mesh(cabinGeo(HBD ? [['#b3261e', '#17191d']] : [['#b3261e', '#17191d'], ['#b98a57', '#c8202a']]), cabinMats()); g.castShadow = true; g.visible = false; scene.add(g); return g; })();
function frame() {
  const dt = Math.min(.05, clock.getDelta()); T0 += dt;
  updatePeople(cam); lifts.update(dt, cam.position); for (const s of huts.spin) s.rotation.y += dt * 7;
  if (mode === 'ride' && (window.__pause || paused || photoOpen)) { rider.pose(dt, input); }
  else if (mode === 'ride' && talker()) updateTale(dt);
  else if (mode === 'ride' && view.on) { updateView(dt); squirrels.update(dt, T0, rider.S, null); if (bear.update(dt, T0, rider.S, false) === 'honey') giveHoney(); updViewBtn(); trees.update(rider.S.pos.x, rider.S.pos.z); drawMini(); sun.position.copy(rider.S.pos).addScaledVector(sunDir, 200); sun.target.position.copy(rider.S.pos); }
  else if (mode === 'ride') {
    readInput(dt); input.steer *= rider.S.wipe > 0 ? 0 : 1;
    rider.S.tuck = input.tuck ? 1 : 0;
    if (carpetRide) { const S = rider.S, C = park.carpet; carpetRide.s += C.spd * Math.min(1, .35 + carpetRide.s / 6) * dt; const q = C.at(carpetRide.s); S.pos.set(q.x, q.y, q.z); S.h = q.h;   // facing up the carpet, easing up to speed S.vel.set(Math.sin(q.h), 0, Math.cos(q.h)).multiplyScalar(C.spd); S.air = false; S.edge = 0; acc = 0;
      if (carpetRide.s >= C.L) { carpetRide = null; S.mode = 'ride'; const e = C.exit, p = new THREE.Vector3(e.x, 0, e.z); rider.setStart(T, p, Math.atan2(e.ux, e.uz)); S.vel.set(e.ux, 0, e.uz).multiplyScalar(4); toast('Top of the park. Drop in!', 1600); carpetHint = false; } }
    else { acc += dt; while (acc > 1 / 120) { const px = rider.S.pos.x, pz = rider.S.pos.z; rider.step(1 / 120, T, input, trees); if (park.lip(rider.S, px, pz)) blip(660, .15, 'triangle', .12); acc -= 1 / 120; } }
    if (!carpetRide && park.lane && !carpetHint) { const L = park.lane, S = rider.S, d = (S.pos.x - L.A.x) * L.lux + (S.pos.z - L.A.z) * L.luz, o = -(S.pos.x - L.A.x) * L.luz + (S.pos.z - L.A.z) * L.lux; if (d > L.L - 40 && d < L.L && Math.abs(o) < 14) { carpetHint = true; toast('Another lap? The blue pin on your right is the magic carpet', 2600); } }
    if (!carpetRide && park.carpet && !rider.S.air && rider.S.wipe <= 0) { const S = rider.S, c0 = park.carpet.pts[0]; const c1 = park.carpet.pts[2]; const segD = (() => { const dx = c1[0] - c0[0], dz = c1[2] - c0[2], l2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((S.pos.x - c0[0]) * dx + (S.pos.z - c0[2]) * dz) / l2)); return Math.hypot(S.pos.x - c0[0] - dx * t, S.pos.z - c0[2] - dz * t); })();
      if ((segD < 2.4 || (S.pos.x - c0[0]) ** 2 + (S.pos.z - c0[2]) ** 2 < 36) && Math.hypot(S.vel.x, S.vel.z) < 16) { carpetRide = { s: 0 }; S.mode = 'stand'; S.rail = null; toast('Magic carpet ↑ back to the top of the park', 1400); blip(523, .1, 'triangle', .1); } }
    rider.S.belt = !!carpetRide; rider.sync(dt, T); rider.pose(dt, input);
    const S = rider.S, sp = S.vel.length();
    kmPending += Math.hypot(S.vel.x, S.vel.z) * dt / world.WS / 1000;
    if (MOBILE && document.body.classList.contains('air') !== !!S.air) document.body.classList.toggle('air', !!S.air);   // real kilometres (the map is at half scale)
    if ((T0 * 4 | 0) !== ((T0 - dt) * 4 | 0)) showKm();
    if (!started && S.pos.distanceTo(startPos(route).p) > 12) { started = true; }
    if (started) runT += dt;
    topSpeed = Math.max(topSpeed, sp);
    // events
    while (S.events.length) {
      const e = S.events.shift();
      if (e === 'pop') { thump(.25); }
      else if (e === 'pump') { thump(.14); blip(330 + 60 * Math.min(8, S.vel.length() / 2), .08, 'sine', .07); }
      else if (e === 'press') { thump(.1); blip(294, .09, 'sine', .06); }
      else if (e.butter) { const b = butterScore(e); if (b) { trickPts += b.pts; comboAdd(b.pts); if (b.n > (bestTrick.n || 0) || !bestTrick) bestTrick = { n: b.n, s: b.name }; showTrick(b.name, `${e.t.toFixed(1)} s on the snow · +${b.pts}${e.pop ? ' · popped out' : ''}`); blip(659, .14, 'triangle', .12); if (e.spin >= 360) setTimeout(() => blip(988, .2, 'triangle', .1), 90); } }
      else if (e === 'popup') blip(440, .06, 'sine', .06);
      else if (e === 'popPerfect') { toast('💥 Perfect pop!', 900); blip(880, .12, 'triangle', .12); setTimeout(() => blip(1320, .16, 'triangle', .1), 70); trickPts += 60; }
      else if (e === 'popLip') blip(720, .1, 'triangle', .09);
      else if (e === 'lip') { emit(S.pos, new THREE.Vector3(0, 3, 0), 26, 2.2); blip(660, .1, 'triangle', .08); }
      else if (e === 'unstrap') { blip(1900, .03, 'square', .04); setTimeout(() => blip(1300, .03, 'square', .03), 70); }
      else if (e === 'strap') { blip(1300, .03, 'square', .04); setTimeout(() => blip(2100, .04, 'square', .05), 80); }
      else if (e === 'kick') { thump(.12); puff(S.pos.clone().add(new THREE.Vector3(Math.cos(S.h), 0, -Math.sin(S.h)).multiplyScalar(.25)), new THREE.Vector3(-S.vel.x * .2, .5, -S.vel.z * .2), 5, .5, .5, .4); }
      else if (e === 'bush') { thump(.3); puff(S.pos, new THREE.Vector3(S.vel.x * .15, 2.2, S.vel.z * .15), 70, 3, 1.4); }
      else if (e === 'wall') { wallHit = true; }
      else if (e === 'railOn') { thump(.18); blip(988, .08, 'square', .06); }
      else if (e.rail !== undefined) {   // slid a box, the container or the pipe
        const nm = (e.spin >= 180 ? e.spin + ' ' : '') + (e.side ? me().slide : me().fifty) + ' · ' + e.name, pts = Math.round((120 + e.rail * 320 + (e.side ? 120 : 0) + (e.spin / 180) * 120) * (e.clean ? 1 : .6));
        secrets.find('slide'); trickPts += pts; comboAdd(pts); if (!bestTrick) bestTrick = { n: 0, s: nm }; showTrick(nm, `${e.rail.toFixed(1)} s slide · +${pts}${e.clean ? '' : ' · stalled'}`); blip(e.clean ? 784 : 440, .16, 'triangle', .13); }
      else if (e === 'wipe') { wipes++; comboEnd(true); roofT = 0; thump(.25); toast(wallHit ? 'Ouch! Straight into the wall…' : 'Wipeout! Shake it off…', 1600); wallHit = false; }
      else if (e.smack) {   // the body meets the snow
        smack(e.smack); shake = Math.max(shake, e.smack); if (navigator.vibrate && MOBILE) try { navigator.vibrate(e.first ? 45 : 25); } catch (_) {}
        const v = S.vel, sp = Math.hypot(v.x, v.z) || 1; puff(S.pos, new THREE.Vector3(v.x * .55, 2.2 * e.smack, v.z * .55), Math.round(90 * e.smack), 4.2, 1.5, 1.15); emit(S.pos, new THREE.Vector3(v.x / sp * 2, 2.6, v.z / sp * 2), 50, 4);
        if (e.first) { npcs.react('wipe', S.pos); loot.drop(rider.who, S); shroomN = 0; } }
      else if (e === 'up') respawnNear();
      else if (e.land) {
        thump(Math.min(.6, .2 + e.hard * .05)); if (e.land > bigAir) bigAir = e.land; emit(S.pos, new THREE.Vector3(0, 1.5, 0), 40, 3); if (S.pow > .5) puff(S.pos, new THREE.Vector3(S.vel.x * .2, 1.6, S.vel.z * .2), 60, 3.2, 1.6);
        const GN = me().grabs, GP = { indy: 150, nose: 180, tail: 180, method: 250 };
        const fl = e.flips ? ['', '', 'Double ', 'Triple ', 'Quad '][Math.min(4, e.flips)] + (e.fdir > 0 ? 'Backflip' : 'Frontflip') : '';
        const name = [fl, e.spin ? (S.switch ? 'Switch ' : '') + (e.spin >= 180 ? (e.dir > 0 ? 'Frontside ' : 'Backside ') + e.spin : '') : '', e.grab ? GN[e.grab] : ''].filter(Boolean).join(' · ') || (e.up > .4 ? 'Half pipe air' : 'Air');
        const pts = Math.round(((e.spin / 180) * 120 + (e.grab ? GP[e.grab] : 0) + e.land * 80 + (e.up || 0) * 45 + (e.flips || 0) * (e.fdir > 0 ? 400 : 450) * (e.flips > 1 ? 1.25 : 1)) * (e.clean ? 1 : .5));
        const tv = e.spin + (e.flips || 0) * 400; if (e.clean && e.flips && e.fdir > 0) secrets.find('flip'); if (e.clean && e.spin >= 720) secrets.find('spin');
        trickPts += pts; comboAdd(pts); if (tv > (bestTrick.n || 0) || (!bestTrick && e.grab)) bestTrick = { n: tv, s: name };
        if (e.clean) npcs.react('trick', S.pos); showTrick(name, `${e.up > .4 ? e.up.toFixed(1) + ' m above the lip' : e.land.toFixed(1) + ' s air'} · +${pts}${e.clean ? '' : ' · sketchy'}`);
        blip(e.clean ? 880 : 440, .18, 'triangle', .14); if (e.clean && (e.spin >= 360 || e.flips)) setTimeout(() => blip(1320, .25, 'triangle', .12), 90);
      }
    }
    // Bluebird Park: launch assist off roof kickers, roof rides, combos
    if (S.air && !wasAir && S.airT < .2 && park.launch(S)) blip(660, .15, 'triangle', .12);   // an ollie off a roof kicker
    wasAir = S.air;
    if (S.onRoof && !S.air && S.wipe <= 0) roofT += dt;
    else if (roofT > 0) { if (roofT > .1) { secrets.find('roof'); const p = Math.round(100 + roofT * 250); trickPts += p; showTrick(roofT < .6 ? '🏠 Roof bonk' : '🏠 Roof ride', `${roofT.toFixed(1)} s on the roof · +${p}`); blip(990, .15, 'triangle', .12); comboAdd(p); } roofT = 0; }
    if (combo.n) { if (!S.air && !S.onRoof && !S.rail && !S.bu) combo.gT += dt; if (combo.gT > 2.2) comboEnd(); }
    for (const b of park.boosts) if (!b.got) { const dx = b.x - S.pos.x, dz = b.z - S.pos.z; if (dx * dx + dz * dz < 6.5 && Math.abs(b.s.position.y - S.pos.y - 1) < 2.6) {
      b.got = true; b.s.visible = false; b.back = 5; const vh = Math.hypot(S.vel.x, S.vel.z), dir = vh > .7 ? new THREE.Vector3(S.vel.x / vh, 0, S.vel.z / vh) : new THREE.Vector3(Math.sin(S.h), 0, Math.cos(S.h)), ns = Math.min(Math.max(vh + 20 / 3.6, 9), 32);   /* blue: +20 km/h */
      S.vel.x = dir.x * ns; S.vel.z = dir.z * ns; S.boost = Math.max(S.boost || 0, 1.6); showTrick('+20 km/h', 'blue flake'); blip(1175, .1, 'triangle', .12); setTimeout(() => blip(1568, .1, 'triangle', .1), 60); } }
    park.update(T0, S, dt);
    // spray from the edge
    const spray = (Math.abs(S.edge) * .8 + S.brake * 1.6) * Math.min(1, sp / 10);
    if (!S.air && !S.rail && sp > 3 && Math.random() < spray) { const back = new THREE.Vector3(Math.sin(S.h), 0, Math.cos(S.h)).multiplyScalar(-.6), side = new THREE.Vector3(Math.cos(S.h), 0, -Math.sin(S.h)).multiplyScalar(-Math.sign(S.edge || -1) * .3); emit(S.pos.clone().add(back).add(side), S.vel.clone().multiplyScalar(.25).add(side.multiplyScalar(6)).setY(1.2), 3 + Math.round(spray * 4), 1.5); }
    // powder: clouds off the tail and the edge, more the harder you turn
    if (!S.air && !S.rail && !S.onRoof && S.wipe <= 0 && sp > 2.5) { const ed = Math.abs(S.edge), dep = S.pow > .5 ? 1 : S.onPiste ? .55 : .85, amt = (S.pow > .5 ? .22 : .04) + Math.max(0, ed - .12) * 1.5 + S.brake * 1.6, n = Math.floor(Math.min(14, sp * amt * dep * dt * 44) + Math.random());
      if (n) { const tv = new THREE.Vector3(S.vel.x, 0, S.vel.z).normalize(), sd = new THREE.Vector3(tv.z, 0, -tv.x).multiplyScalar(Math.sign(S.edge || (Math.random() - .5)));
        puff(S.pos.clone().addScaledVector(tv, -.45 + Math.random() * .5).addScaledVector(sd, -.3), tv.clone().multiplyScalar(sp * .34).addScaledVector(sd, -(1 + ed * 5.5) * Math.min(1.3, sp / 9)).setY(.7 + (ed * 2.6 + S.brake * 1.2) * Math.min(1.3, sp / 9)), n, 1.1, .95, .5 + ed * .4); } }
    tracks.update(S);
    { const n = loot.update(dt, S, S.wipe <= 0); if (danceIn > 0 && (danceIn -= dt) <= 0) { if (S.air || S.wipe > 0 || S.rail || carpetRide || S.mode !== 'ride') danceIn = .1; else return startDance(), requestAnimationFrame(frame); } if (n) { gathered(n); trickPts += n * 5; lootN += n; for (let q = 0; q < Math.min(3, n); q++) setTimeout(() => blip(880 + 110 * ((lootN + q) % 5), .07, 'triangle', .1), q * 55); toast(`${me().loot} +${lootN} back in the pocket`, 1300); clearTimeout(lootH); lootH = setTimeout(() => lootN = 0, 3000); } }
    // Musala: the hike button at the top of Markudjik 3, landmarks on the way down
    const nearM3 = !!HK && !S.air && sp < 7 && !view.on && Math.hypot(S.pos.x - M3TOP[0], S.pos.z - M3TOP[2]) < 45;
    if (nearM3 !== hikeShown) { hikeShown = nearM3; const b = $('hikeBtn'); b.style.display = nearM3 ? 'block' : 'none'; b.innerHTML = `⛰ ${me().up} to Musala<small>${MOBILE ? 'tap' : 'press M'} · to the summit, 2,925 m</small>`; }
    if (mus && S.pos.z > 2600) { for (const L of mus.lakes) if (L.name && !seenMu.has(L.name) && Math.hypot(S.pos.x - L.c[0], S.pos.z - L.c[1]) < 80) { seenMu.add(L.name); toast(`🧊 ${L.name}${L.ele ? ' · ' + L.ele.toLocaleString('en-US') + ' m' : ''}`, 2200); }
      const h = world.musala.hut; if (!seenMu.has('hut') && Math.hypot(S.pos.x - h.x, S.pos.z - h.z) < 80) { seenMu.add('hut'); toast('🏠 Musala Hut · 2,389 m', 2200); } }
    // flakes
    for (const f of furniture.flakes) if (!f.got) { const dx = f.x - S.pos.x, dz = f.z - S.pos.z; if (dx * dx + dz * dz < 5.5 && Math.abs(f.s.position.y - S.pos.y - 1) < 2.5) { f.got = true; f.s.visible = false; flakes++; chime(); const v = S.vel.lengthSq() > .5 ? S.vel.clone().setY(0).normalize() : new THREE.Vector3(Math.sin(S.h), 0, Math.cos(S.h)); { const sp0 = Math.hypot(S.vel.x, S.vel.z); S.vel.addScaledVector(v, Math.max(0, Math.min(10 / 3.6, 95 / 3.6 - sp0)));   /* yellow: +10 km/h, up to 95 */ S.boost = Math.max(S.boost, f.trail ? 1.6 : 2.4); if (!f.trail) showTrick('+10 km/h', 'yellow flake'); } $('spd').parentElement.classList.remove('boost'); void $('spd').offsetWidth; $('spd').parentElement.classList.add('boost'); } }
    // the gorge: a warning before the edge, a welcome in the pipe
    if (gorgeT > 0) gorgeT -= dt; else if (gorge.heads(S)) { gorgeT = 9; toast('⚠️ Big drop ahead · half pipe below', 2200); blip(440, .12, 'square', .06); setTimeout(() => blip(440, .12, 'square', .06), 190); }
    { const q = tale.update(dt, T0, S), b = $('taleBtn'), sh = q === 'again' ? 'block' : 'none'; if (b.style.display !== sh) b.style.display = sh; if (q === 'start') startTale(); if (yeti.update(dt, T0, S) === 'start') startYeti(); }
    if (!palaceSeen && Math.abs(S.pos.x - 1210) < 62 && Math.abs(S.pos.z + 3492) < 105) { palaceSeen = true; toast('🏰 You found Tsarska Bistritsa, the royal hunting palace', 4200); chime(); }
    if (!kingSeen && S.pos.x > 2600 && Math.hypot(S.pos.x - huts.sit.cottage.x, S.pos.z - huts.sit.cottage.z) < 48) { kingSeen = true; secrets.find('king'); toast("👑 Sitnyakovo, the King's Cottage · built for Tsar Ferdinand in 1904", 4200); chime(); }
    if (!S.air && S.pos.x > 1238 && S.pos.x < 1480 && S.pos.z < -3240) { const w = T.river.water(S.pos.x, S.pos.z); if (w > S.pos.y - .4) {   // the Bistritsa never freezes: it slows her down and splashes
      const v = Math.hypot(S.vel.x, S.vel.z), k = v > 3 ? Math.exp(-1.5 * dt) : 1; S.vel.x *= k; S.vel.z *= k; if (v > 1) puff(S.pos.clone(), new THREE.Vector3(S.vel.x * .3, 2.2, S.vel.z * .3), 3, 1.6, .7); secrets.find('splash'); if (!splashed) { splashed = true; toast('💦 Splash! The Bistritsa never freezes', 2600); } } }
    secrets.update(dt, S, trees); if (S.inPipe) secrets.find('pipe'); if (palaceSeen) secrets.find('palace');
    if (S.inPipe && !pipeSeen) { pipeSeen = true; toast(`You found the half pipe! Steer up a wall, hold JUMP${MOBILE ? '' : ' (space)'}, let go at the lip`, 4600); chime(); }
    // run name + off-piste nudge
    const rid = T.sample(T.runId, S.pos.x, S.pos.z) - 1;
    if (rid >= 0 && rid !== lastRun) { const r = runs[rid]; if (r && r.name && (lastRun < 0 || runs[lastRun]?.key !== r.key)) { $('runchip').style.background = COL[r.color]; $('runname').textContent = r.name + (r.name_bg && innerWidth > 560 ? ' · ' + r.name_bg : '');   /* phones: English name only, so it fits */ toast(`<span class="dot" style="background:${COL[r.color]}"></span>${r.name}`, 1500); } lastRun = rid; }
    if (S.onPiste || S.inPipe || S.ramp) offT = 0; else if (rid >= 0 && runs[rid].wild) offT = 4; else { offT += dt; if (offT > 3 && offT < 3 + dt * 1.5) { const d = T.sample(T.dens, S.pos.x, S.pos.z) / 255; toast(d > .35 ? 'Off piste · trees ahead – the run is safer' : 'Off piste · free riding – the marked run is safer', 2000); } }
    // finish
    const nc = nearCafe(S.pos), ncd = Math.hypot(S.pos.x - nc.p.x, S.pos.z - nc.p.z); if (ncd < 7 && started && !carpetRide) finishRun();   // the cocoa pin, not the whole base area
    else if (!cocoaHint && started && (Math.hypot(S.pos.x - finish.x, S.pos.z - finish.z) < 70 || nc !== cafes[0] && ncd < 85)) { cocoaHint = true; toast('☕ Ride to the red pin for your cocoa', 2400); }
    checkLifts(S);
    // ski patrol
    const pr = patrol.update(dt, T0, S, true);
    if (pr) {
      if (pr.fresh) toast('🚨 Ski patrol racing up the piste – keep right!', 2200);
      if (AC && pr.phase !== 'help' && pr.dist < 260) { patrol.sT = (patrol.sT || 0) - dt; if (patrol.sT < 0) { patrol.sT = .42; patrol.hi = !patrol.hi; blip(patrol.hi ? 960 : 720, .38, 'square', .05 * (1 - pr.dist / 260)); } }
      if (pr.dist < 2.2 && S.wipe <= 0 && !S.air) rider.crash();
    }
    // the bear on the Musala pathway, the hidden birthday heart on Yastrebets 1
    squirrels.update(dt, T0, S, rid >= 0 ? runs[rid].key : null);
    const br = bear.update(dt, T0, S, rid >= 0 && runs[rid]?.id === 'musala_pathway');
    if (br === 'spawn') { toast('🐻 A big brown bear is crossing the path ahead – give it room!', 2800); blip(110, .5, 'sawtooth', .08); }
    else if (br === 'bump' && S.wipe <= 0 && !S.air) rider.crash();
    else if (br === 'honey') giveHoney();
    if (heart.update(dt, T0, S)) { showTrick('❤️ Love you!', 'Happy Birthday, Maya!'); chime(); setTimeout(chime, 220); setTimeout(chime, 440); if (!heartFound) trickPts += 1000; setTimeout(showPhoto, 900); heartFound = true; secrets.find('heart'); $('hint').classList.remove('on'); }
    updViewBtn();
    // HUD
    $('pts').textContent = Math.round(trickPts); $('spd').textContent = Math.round(sp * 3.6); $('tim').textContent = fmt(runT); $('flk').textContent = flakes;
    updateGuide(dt, S);
    trees.see.on.value = 1; trees.see.me.value.set(S.pos.x, S.pos.y + .9, S.pos.z);
    treeT += dt; if (treeT > .3) { trees.update(S.pos.x, S.pos.z); treeT = 0; }
    if (!window.__camHold) updateCam(dt); drawMini();
    // audio
    if (AC) { const t = AC.currentTime; A.wg.gain.setTargetAtTime(Math.min(.5, sp * .022), t, .1); A.wind.frequency.setTargetAtTime(250 + sp * 55, t, .1); A.cg.gain.setTargetAtTime(S.air ? 0 : Math.min(.45, (Math.abs(S.edge) * .5 + S.brake * .7) * sp * .03), t, .05); }
    // sun & shadow follow the rider
    sun.position.copy(S.pos).addScaledVector(sunDir, 200); sun.target.position.copy(S.pos);
  } else if (mode === 'hike') { updateHike(dt); if (mode === 'hike') drawMini();
  } else if (mode === 'lift') { updateLift(dt); patrol.update(dt, T0, rider.S, false);
  } else if (mode === 'title') {
    const w = waveSpot(), P = rider.S.pos, wide = innerWidth > innerHeight, a = Math.sin(T0 * .2) * .22;
    const side = new THREE.Vector3(-w.toM.z, 0, w.toM.x), left = wide ? 1.75 : 1.35;
    if (!HBD) {   // the two riders swap places when you pick the other one: one slides round the front, the other round the back
      pick.k = Math.min(1, pick.k + dt * 1.9); const k = THREE.MathUtils.smoothstep(pick.k, 0, 1), arc = Math.sin(k * Math.PI), spot = (a, o, f) => new THREE.Vector3(w.p.x, 0, w.p.z).addScaledVector(side, -left * a).addScaledVector(w.toM, .75 * a + o * f);
      const A = spot(1 - k, arc, -.55), I = spot(k, arc, .7); P.set(A.x, T.heightAt(A.x, A.z), A.z); rider.poseIdle(dt, I, rider.S.h, T.heightAt(I.x, I.z) + .01, T.normalAt(I.x, I.z, new THREE.Vector3(), 1.2)); }
    rider.sync(dt, T); rider.pose(dt, input);
    const P0 = HBD ? P : new THREE.Vector3(w.p.x, T.heightAt(w.p.x, w.p.z), w.p.z), back = w.toM.clone().negate().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
    if (!window.__camHold) {
    cam.position.copy(P0).addScaledVector(side, HBD || wide ? 0 : -.6).addScaledVector(back, wide ? 5.6 : 6.4).add(new THREE.Vector3(0, 1.55, 0));
    const look = P0.clone().add(new THREE.Vector3(0, wide ? -.15 : 1.05, 0)).addScaledVector(side, wide ? (HBD ? -1.5 : -1.1) : HBD ? 0 : -.6);
    cam.lookAt(look); cam.fov = wide ? 46 : 58; cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    { const top = document.querySelector('#title .bands').getBoundingClientRect().top, f = P0.clone().setY(P0.y - .12).project(cam), dy = Math.round(Math.max(0, (1 - f.y) / 2 * innerHeight - top + 12)); titleDy += (dy - titleDy) * (T0 < .3 ? 1 : Math.min(1, dt * 7)); if (titleDy > 1 && top > 100) cam.setViewOffset(innerWidth, innerHeight, 0, titleDy, innerWidth, innerHeight); }   // boots just above the buttons, on every screen
    }
    sun.position.copy(P).addScaledVector(sunDir, 200); sun.target.position.copy(P);
    if (T0 < .1) trees.update(P.x, P.z, true);
    { // the speech bubble: above her head if there's room under the title, otherwise beside her head
      const bb = $('bubble'); if (bb.offsetWidth) {
        headBone = rider.bones.Head;
        cam.updateMatrixWorld(); const hw = new THREE.Vector3(); headBone ? headBone.getWorldPosition(hw) : hw.copy(P).setY(P.y + 1.45);
        const cr = R.domElement.getBoundingClientRect(), pr = v => { const q = v.clone().project(cam); return [cr.left + (q.x + 1) / 2 * cr.width, cr.top + (1 - q.y) / 2 * cr.height]; };   // the canvas rect, not innerHeight (iOS toolbars)
        const [hx, hy] = pr(hw), [, ty] = pr(hw.clone().setY(hw.y + .3)), w = bb.offsetWidth, ht = bb.offsetHeight;
        const hd = document.querySelector('#title .head').getBoundingClientRect().bottom + 6, bt = document.querySelector('#title .bands').getBoundingClientRect().top - 8;
        let left, top, side;
        if (ty - ht - 16 >= hd) { side = 'up'; top = ty - ht - 16; left = clamp(hx - w * .35, 10, innerWidth - w - 10); bb.style.setProperty('--tx', clamp(hx - left - 9, 14, w - 32).toFixed(0) + 'px'); }
        else { const gap = Math.max(34, (hy - ty) * 1.6), room = innerWidth - 10 - w - hx, r = room > (HBD ? gap : Math.min(gap, 38)); side = r ? 'right' : 'left'; left = r ? hx + Math.min(gap, room) : Math.max(hx - gap - w, 8);
          const rg = document.createRange(); rg.selectNodeContents(document.querySelector('#title h1')); const tr = rg.getBoundingClientRect(), under = left < tr.right + 8 ? hd : 8;   // only keep clear of the title where they'd overlap
          top = clamp(hy - ht * .45, under, Math.max(under, bt - ht)); bb.style.setProperty('--ty', clamp(hy - top - 9, 12, ht - 28).toFixed(0) + 'px'); }
        if (side !== 'up' && left < hx + 36 && left + w > hx - 36 && top < hy + 50 && top + ht > ty) { side = 'up'; top = Math.max(8, ty - ht - 16); left = clamp(hx - w * .35, 10, innerWidth - w - 10); bb.style.setProperty('--tx', clamp(hx - left - 9, 14, w - 32).toFixed(0) + 'px'); }   // never over her face
        bb.className = side; bb.style.left = left.toFixed(0) + 'px'; bb.style.top = top.toFixed(0) + 'px'; } }
  } else if (mode === 'cocoa') {
    cocoaT += dt; rider.S.sip = Math.max(0, Math.sin(cocoaT * .9 - 1.2)) ** 2; rider.pose(dt, input);
    const c = rider.root.position, f = COC.face.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(cocoaT * .18) * .3 - .15);
    const zoom = THREE.MathUtils.smoothstep(cocoaT, 0, 3.5), dist = 4.2 - zoom * 2.2;
    cam.position.set(c.x + f.x * dist, c.y + 1.5 + (1 - zoom) * .6, c.z + f.z * dist);
    cam.lookAt(c.x, c.y + 1.3 + zoom * .16, c.z); if (innerWidth > innerHeight) { cam.setViewOffset(innerWidth, innerHeight, innerWidth * .18, 0, innerWidth, innerHeight); } else { const top = $('cocoa').querySelector('.wrap').getBoundingClientRect().top, dy = Math.max(0, (innerHeight - top) / 2); cam.setViewOffset(innerWidth, innerHeight, 0, dy, innerWidth, innerHeight); }   // phones: keep Maya in the open sky above the card cam.fov = 38; cam.updateProjectionMatrix();
    sun.position.copy(c).addScaledVector(sunDir, 200); sun.target.position.copy(c);
  } else if (mode === 'bus') updateBus(dt);
  else if (mode === 'dance') updateDance(dt);
  else if (mode === 'gondola') {
    rideT += dt; const G = lifts.lifts.gondola, gdur = gFromMid ? 9 : 14, gd0 = gFromMid ? midSpot.d : 70, k = Math.min(1, rideT / gdur), d = gd0 + THREE.MathUtils.smootherstep(k, 0, 1) * (G.U.L - 70 - gd0);
    $('fade').style.opacity = String(Math.max(0, 1 - rideT / .8, (rideT - gdur + .8) / .8));
    const p = G.at(G.U, d, new THREE.Vector3()), p2 = G.at(G.U, d + 2, new THREE.Vector3());
    G.lock = d; G.hideD = d;
    cabin.visible = true; cabin.position.copy(p).add(new THREE.Vector3(0, -3.3, 0)); cabin.position.y -= 0; cabin.rotation.y = Math.atan2(p2.x - p.x, p2.z - p.z) + Math.PI / 2;
    const side = new THREE.Vector3(-(p2.z - p.z), 0, p2.x - p.x).normalize();
    cam.position.copy(cabin.position).addScaledVector(side, 11).add(new THREE.Vector3(0, 3.5, 0)).addScaledVector(new THREE.Vector3(p2.x - p.x, 0, p2.z - p.z).normalize(), -7); cam.position.y = Math.max(cam.position.y, T.heightAt(cam.position.x, cam.position.z) + 3);
    cam.lookAt(cabin.position.x, cabin.position.y + .5, cabin.position.z); cam.fov = 55; cam.updateProjectionMatrix();
    sun.position.copy(p).addScaledVector(sunDir, 200); sun.target.position.copy(p);
    trees.update(p.x, p.z);
    $('gclock').textContent = gFromMid ? `${Math.round(k * 12)} / 12 min · 1,836 → 2,369 m` : `${Math.round(k * 25)} / 25 min · 1,315 → 2,369 m`;
    if (k >= 1) { G.lock = null; G.hideD = null; $('fade').style.opacity = '0'; cabin.visible = false; rider.root.visible = true; $('gtxt').classList.remove('on'); if (gFromMid) { const s = startPos('yastrebets'); rider.setStart(T, s.p, s.h); rider.S.mode = 'ride'; rider.setGear(true); camSnap = true; lastRun = -1; } else resetRun(route); setMode('ride'); toast('Top of Yastrebets · 2,369 m', 1800); }
  }
  if (camSnap || mode !== lookMode) { look.snap(); lookMode = mode; } look.update(dt, cam, sun.target.position.y); lights.update(look.y);
  { const S = rider.S, ride = mode === 'ride' && !carpetRide; streaks.update(cam.position, S.vel, ride && !view.on); 
    calmT = ride && !S.air && !combo.n && Math.hypot(S.vel.x, S.vel.z) > 5 && !paused ? calmT + dt : 0; document.body.classList.toggle('calm', calmT > 3.5); } T.update(cam); tracks.ambient(cam.position); pin && pin.update(T0, cam.position); for (const p of pins) p.update(T0, mode === 'ride' ? cam.position : { x: 1e6, z: 1e6 });
  if (!window.__npcFreeze) npcs.update(dt, T0, rider.S.pos, { cam, vel: rider.S.vel, air: rider.S.air, ride: mode === 'ride' && rider.S.wipe <= 0, hit: bumped }); crowd.update(dt, T0, cam.position.distanceTo(huts.cafe.position) < 400, rider.S.pos); moreCrowd.update(dt, T0, true, rider.S.pos); crowd2.update(dt, T0, cam.position.distanceTo(huts.sit.cafe2.position) < 400, rider.S.pos); if (topSeats) { const nt = cam.position.distanceTo(topSeats[0].p) < 300; diners.update(dt, T0, nt); topCrowd && topCrowd.update(dt, T0, nt); }
  updSpray(dt); updPuff(dt);
  cam.layers[mode === 'title' ? 'disable' : 'enable'](1); for (const f of furniture.flakes) if (!f.got) { f.s.layers.set(1); f.s.material.rotation = Math.sin(T0 * 1.5 + f.ph) * .3; }
  { const t = performance.now(); fpsN++; if (t - fpsT > 600) { if (fpsT && t - fpsT < 2500) $('hudFps').textContent = Math.round(fpsN * 1000 / (t - fpsT)); fpsN = 0; fpsT = t; } }
  if (friends) { cam.updateMatrixWorld(); friends.update(dt); mateHud(dt); }
  setEye(cam); trees.look(cam); pace.tick(performance.now(), shown > 3 && !paused && !photoOpen && (mode === 'ride' || mode === 'title')); if ((hintT += dt) > .5) { hintT = 0; pace.hint(shown > 3 && (mode === 'title' || paused), tale && document.documentElement.lang === 'bg'); }
  if (!window.__noRender) R.render(scene, cam);
  reveal();
  requestAnimationFrame(frame);
}
function respawnNear() {
  // back onto the nearest piste centre, facing downhill
  const S = rider.S; let best = null, bd = 1e9; const pp = T.pipe.near(S.pos.x, S.pos.z); if (yeti.inPit(S.pos)) { rider.setStart(T, S.pos.clone(), S.h); camSnap = true; return; }   // crashed into the yeti's hole: he takes it from there
  if (pp) { const d = S.vel.x * pp.tx + S.vel.z * pp.tz < 0 ? -1 : 1, q = T.pipe.at(...T.pipe.point(clamp(pp.s, 6, T.pipe.L - 12), 0)), [x, z] = T.pipe.point(q.s, 0); rider.setStart(T, new THREE.Vector3(x, 0, z), Math.atan2(q.tx * d, q.tz * d)); S.vel.set(q.tx * d, 0, q.tz * d).multiplyScalar(7); camSnap = true; return; }   // back on the floor of the half pipe, rolling
  for (const r of runs) for (let i = 0; i < r.pts.length - 1; i++) { const p = r.pts[i], d = (p[0] - S.pos.x) ** 2 + (p[2] - S.pos.z) ** 2; if (d < bd) { bd = d; best = [r, i]; } }
  const [r, i] = best, a = r.pts[i], b = r.pts[i + 1];
  rider.setStart(T, new THREE.Vector3(a[0], 0, a[2]), Math.atan2(b[0] - a[0], b[2] - a[2])); camSnap = true;
}
// ---------- ride together: a private link for up to four (never in the birthday edition) ----------
let mateT = 0, mateHud = () => {};
if (!HBD) {
  const { makeFriends, newRoom, okRoom } = await import('./friends.js'), P = new URLSearchParams(location.search), local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const via = /^[\w-]{8,80}$/.test(P.get('via') || '') ? P.get('via') : '';   // the preview is locked: this opens it for the friend too
  const seen = new Set(), who = f => f && f.name || 'Your friend', RN = { yastrebets: 'Yastrebets', markudjik: 'Markudjik', sitnyakovo: 'Sitnyakovo', musala: 'Musala', park: 'Bluebird Park' };
  const names = l => { const n = l.map((f, i) => f.name || (i ? 'a friend' : 'Your friend')); return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0] || ''; }, left = () => friends.max - 1 - friends.list.length, places = () => left() === 1 ? 'one place left' : `${['no', 'one', 'two', 'three'][left()]} places left`;
  const link = () => { const u = new URL(location.origin + location.pathname); u.searchParams.set('room', friends.room); if (via) { u.searchParams.set('via', via); u.searchParams.set('_vercel_share', via); } return u.href; };
  const setUrl = r => { const u = new URL(location.href); r ? u.searchParams.set('room', r) : u.searchParams.delete('room'); try { history.replaceState(null, '', u); } catch (_) {} };
  const doing = f => { const s = f.st, m = s ? s.mode : 'title'; return m === 'away' ? 'has another app open' : m === 'title' ? 'is choosing a run' : m === 'cocoa' ? 'is having a break' : m === 'cabin' ? 'is in the gondola' : m === 'bus' ? 'is on the ski bus' : m === 'dance' ? 'is dancing with the bear' : m === 'lift' || m === 'drag' || m === 'sit' ? 'is on a lift' : m === 'walk' ? 'is hiking up Musala' : `is riding ${RN[s.route] || ''}`; };
  function show() {   // everything that says how the ride together is going
    const L = friends.list, st = friends.state, on = !!friends.room, wait = st === 'open' ? 'Waiting for your friends' : st === 'full' ? 'This ride is full' : st === 'lost' ? 'Looking for the connection…' : 'Connecting…';
    meet(L, st, on); $('mMate').querySelector('span').firstChild.textContent = L.length ? `${names(L)} ${L.length > 1 ? 'are' : 'is'} here` : on ? wait : 'Ride with friends'; $('mMate').querySelector('small').textContent = L.length === 1 ? doing(L[0]) : L.length ? 'where they are, and the link' : on ? (st === 'full' ? 'it was a link for four' : 'they open the link you sent') : 'send a link, ride together'; $('mMate').classList.toggle('here', !!L.length);
    $('mtTxt').textContent = L.length ? `${L.map(f => `${who(f)} ${doing(f)}.`).join(' ')} You see each other on the mountain and on the map. You can't bump into each other, and everyone has their own points, people and bear.` : st === 'full' ? 'Four people are already riding with this link. Make your own link and send it to your friends.' : on ? (st === 'open' ? 'Your link is ready. Send it to up to three friends, then choose a run. They will show up next to you when they open it.' : 'Finding the connection…' + (friends.why ? ` The server says: ${friends.why}` : '')) : 'You get a private link for up to three friends. When they open it, you ride the same mountain and see each other.';
    $('mtSend').firstElementChild.firstChild.textContent = L.length ? 'Send the link again' : 'Send the link'; $('mtSend').querySelector('small').textContent = L.length ? places() : 'to up to three friends'; $('mtSend').style.display = L.length && !left() ? 'none' : ''; $('mtLeave').style.display = on ? '' : 'none';
    const go = L.filter(f => f.pos && f.st && ['ride', 'stand'].includes(f.st.mode)), box = $('mtGos'); if (box.dataset.k !== go.map(f => f.id + f.name).join()) { box.dataset.k = go.map(f => f.id + f.name).join(); box.replaceChildren(...go.map(f => { const b = document.createElement('button'), a = document.createElement('span'), s = document.createElement('small'), r = document.createElement('span'); b.className = 'band'; b.style.cssText = `background:${f.color};color:#fff`; a.append(`Go to ${who(f)}`, s); s.textContent = 'starts a new run next to them'; r.className = 'arr'; r.textContent = '→'; b.append(a, r); b.onclick = () => goTo(f.id); return b; })); }
    for (const [id, r] of [['go1', 'yastrebets'], ['go2', 'markudjik'], ['go3', 'sitnyakovo']]) { const here = L.filter(f => riding(f) && f.st.route === r); if (here.length) $(id).dataset.mate = `${names(here)} ${here.length > 1 ? 'are' : 'is'} here`; else delete $(id).dataset.mate; }
  }
  // the meeting point on the title screen
  let run = 'yastrebets', count = 0; const kind = w => `${RIDERS[w].name} · ${RIDERS[w].skis ? 'skis' : 'snowboard'}`, riding = f => f && f.st && !['title', 'away', 'cocoa'].includes(f.st.mode), onHill = () => { const l = friends.leader; return riding(l) ? l : friends.list.find(riding); };
  const rows = [0, 1, 2].map((_, i) => { const r = document.createElement('div'); r.className = 'mrow'; r.style.display = 'none'; r.append(...['i', 'b', 'span', 'em'].map(t => document.createElement(t))); $('frRows').append(r); return r; });
  function meet(L, st, on) {
    if (mode !== 'title') return; const boss = friends.leader, cap = !boss, up = onHill(), pickd = up ? up.st.route : cap ? run : boss.st && boss.st.run || run, full = st === 'full'; $('eyebrow').textContent = group && !friends.host && on && (boss || !L.length) ? `${boss ? who(boss) : 'A friend'} invited you to ride` : EYE;
    $('meN').textContent = nmIn.value || 'You'; $('meR').textContent = kind(rider.who);
    rows.forEach((r, i) => { const f = L[i]; r.style.display = f ? '' : 'none'; if (!f) return; const [dot, n, k, s] = r.children, here = !!(f.st && f.st.here); dot.style.background = f.color; n.textContent = who(f); k.textContent = RIDERS[f.who] ? kind(f.who) : ''; s.textContent = !f.st || f.st.mode === 'title' ? (here ? 'here' : 'getting ready') : f.st.mode === 'away' ? 'away' : f.st.mode === 'cocoa' ? 'on a break' : 'riding'; r.classList.toggle('here', here); });
    $('invite').style.display = L.length && !left() ? 'none' : ''; $('invT').textContent = full ? 'This ride is full' : L.length ? 'Invite one more' : friends.host ? 'Invite friends' : 'Waiting for your friends'; $('invS').textContent = full ? 'make your own link' : L.length ? places() : st === 'open' ? (friends.host ? 'up to three can join' : 'they opened another app or left') : st === 'lost' ? 'looking for the connection…' : 'connecting…';
    document.querySelectorAll('#runs button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.run === pickd)); b.disabled = !cap || !!up; }); $('runsQ').textContent = up ? `${who(up)} is on` : cap ? 'Choose the run' : `${who(boss)} picks the run`;
    const d = $('drop'), T = (a, b, off) => { d.firstElementChild.firstChild.textContent = a; d.querySelector('small').textContent = b; d.classList.toggle('off', !!off); }; if (count) return; const here = L.filter(f => f.st && f.st.here), slow = L.filter(f => !here.includes(f));
    if (up) T(`Join ${who(up)}`, `on ${RN[up.st.route] || 'the mountain'}`); else if (!cap) T(`${who(boss)} starts the ride`, 'get ready to drop in', true); else if (here.length) T('Drop in together', RN[run] + (slow.length ? ` · ${names(slow)} can join on the way` : '')); else T('Start now', L.length ? `${names(L)} can join you on the way` : 'your friends can join you on the way');
  }
  const EYE = $('eyebrow').textContent;
  function goTo(id) { const f = friends.list.find(p => p.id === id); if (!f || !f.pos || !f.vel) return; sheet(false); const v = Math.hypot(f.vel.x, f.vel.z), h = v > 1 ? Math.atan2(f.vel.x, f.vel.z) : f.h, side = f.slot % 2 ? -1.9 : 1.9, x = f.pos.x - Math.sin(h) * 5 + Math.cos(h) * side, z = f.pos.z - Math.cos(h) * 5 - Math.sin(h) * side, r = f.st.route; spawnAt(x, z, h); route = r || route; rider.S.vel.set(Math.sin(h), 0, Math.cos(h)).multiplyScalar(Math.min(16, v)); }
  function drop(r) {   // three, two, one: both phones count at the same time
    if (count || mode !== 'title') return; if (titleStep !== 3) { toast(`${who(friends.leader)} has started. Get ready and join in`, 2600); return; }
    count = 3; const tick = () => { if (titleStep !== 3 || mode !== 'title') { count = 0; show(); return; } if (!count) { begin(r); return; } $('drop').firstElementChild.firstChild.textContent = String(count); $('drop').querySelector('small').textContent = `${RN[r]}, together`; blip(count === 1 ? 990 : 660, .12, 'triangle', .14); count--; setTimeout(tick, 800); }; tick(); }
  $('drop').onclick = () => { if (count) return; const f = onHill(); if (f) { const r = f.st.route, id = f.id; begin(['yastrebets', 'markudjik', 'sitnyakovo'].includes(r) ? r : 'yastrebets').then(() => { const g = friends.list.find(p => p.id === id); if (g && g.pos && ['ride', 'stand'].includes(g.st.mode)) goTo(id); }); return; }
    if (!friends.captain) return toast(`${who(friends.leader)} sent the invitation and starts the ride`, 2200); if (friends.list.some(p => p.st && p.st.here)) { startAudio(); friends.go(run); drop(run); } else begin(run); };
  document.querySelectorAll('#runs button').forEach(b => b.onclick = () => { run = b.dataset.run; blip(700, .08, 'triangle', .1); show(); });
  $('invite').onclick = () => { if (friends.state === 'full') { friends.leave(); make(); show(); } else if (friends.host || friends.list.length) $('mtSend').onclick(); };
  onStep = () => { if (titleStep === 3 && !friends.room) make(); show(); };
  const RT = local && P.get('rt') || SB.replace('https:', 'wss:').replace('/rest/v1/rpc/', '/realtime/v1/websocket');
  friends = makeFriends({ url: RT, key: SBK, T, scene, cam, rider, input, ws: world.WS, puff, direct: P.get('direct') !== '0', name: () => nameOk() ? nmIn.value : '',
    where: () => { const S = rider.S; return { off: mode !== 'ride' ? null : view.on ? view.planted : yeti.gear, mode: mode === 'ride' ? (['stand', 'walk', 'wave', 'cocoa'].includes(S.mode) ? S.mode : 'ride') : mode === 'hike' ? 'walk' : mode === 'lift' ? (S.mode === 'sit' ? 'lift' : S.mode === 'drag' ? 'drag' : 'ride') : mode === 'gondola' ? 'cabin' : mode, route, lobby: mode === 'title' ? { run, here: titleStep === 3 } : null, paused: paused || photoOpen, p: mode === 'gondola' ? cabin.position : mode === 'bus' ? busRide.pos : rider.root.position }; },
    load: async w => { const b = await makeRider(BASE, scene, { small: true, first: [w] }); b.dress = async w => { await b.ensure(w); b.setWho(w); if (w === 'maya' || w === 'viktor') b.model.traverse(o => { if (o.isSkinnedMesh) cleanLegs(w, o.material); }); b.root.traverse(o => { if (o.material && o.material.map) R.initTexture(o.material.map); }); }; await b.dress(w); return b; },
    on: { change: show, go: r => drop(r), full: () => toast('This ride already has four people', 3000),
      met: f => { countPlay(true); toast(`${who(f)} ${seen.has(f.id) ? 'is back' : 'joined your ride'}`, 2600); seen.add(f.id); blip(660, .12, 'triangle', .12); setTimeout(() => blip(990, .16, 'triangle', .12), 110); },
      gone: (f, why) => toast(why === 'left' ? `${who(f)} left the ride` : `${who(f)} lost the connection`, 2600) } });
  const sheet = v => { show(); $('mates').classList.toggle('on', v); };
  const make = () => { if (!friends.room || friends.state === 'full') { const r = newRoom(); friends.open(r, true); setUrl(r); } };
  const copy = async () => { try { await navigator.clipboard.writeText(link()); toast('Link copied. Send it to your friends', 2400); } catch (_) { const i = $('mtUrl'); i.value = link(); i.style.display = 'block'; sheet(true); i.select(); toast('Copy the link from the box', 2400); } };
  $('mMate').style.display = '';
  $('mMate').onclick = () => sheet(true); $('mtBack').onclick = () => sheet(false);
  $('mtSend').onclick = async () => { make(); if (MOBILE && navigator.share) { try { await navigator.share({ title: 'Bluebird Day', text: 'Ride with me in Borovets', url: link() }); } catch (e) { if (e.name !== 'AbortError') copy(); } } else copy(); };
  $('mtLeave').onclick = () => { friends.leave(); setUrl(''); sheet(false); toast('You are riding alone again', 1800); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && $('mates').classList.contains('on')) { e.stopImmediatePropagation(); sheet(false); } }, true);
  document.addEventListener('visibilitychange', () => document.hidden ? friends.away() : friends.wake()); addEventListener('online', () => friends.wake()); addEventListener('pagehide', () => friends.sayBye());
  // a friend is somewhere you can't see: which way to look, and how far
  const v = new THREE.Vector3(), chips = [0, 1, 2].map(() => { const e = document.createElement('div'); e.append(document.createElement('i'), document.createElement('b')); e.firstChild.textContent = '↑'; $('mateHud').append(e); return e; });
  mateHud = dt => { if ((mateT -= dt) > 0) return; mateT = .12; const L = friends.list; chips.forEach((el, i) => { const f = L[i]; let on = !!(f && f.live && f.pos && mode === 'ride' && !paused);
    if (on) { v.copy(f.pos).setY(f.pos.y + 1).applyMatrix4(cam.matrixWorldInverse); const x = v.x, z = v.z; v.applyMatrix4(cam.projectionMatrix); on = f.far > 6 && (z > 0 || Math.abs(v.x) > .96 || Math.abs(v.y) > 1); if (on) { el.lastChild.textContent = `${who(f)} · ${friends.metres(f.far)}`; el.firstChild.style.transform = `rotate(${Math.atan2(x, -z).toFixed(2)}rad)`; el.style.background = f.color; } }
    el.style.display = on ? 'flex' : 'none'; }); };
  show(); if (okRoom(P.get('room'))) friends.open(P.get('room'));
}
progress(1, 'Ready');
let shown = 0;   // the loading screen stays until the mountain has really been drawn
function reveal() { if (shown > 3 || ++shown < 3) return; shown = 9; $('loading').classList.remove('on'); if (mode === 'title') $('title').classList.add('on'); }
function autopilot(ids) {
  const pts = []; for (const id of ids) { const r = byId[id]; if (r) pts.push(...r.pts); }
  let idx = -1;
  return S => {
    if (idx < 0) { let bd = 1e9; pts.forEach((p, i) => { const d = Math.hypot(p[0] - S.pos.x, p[2] - S.pos.z); if (d < bd) { bd = d; idx = i; } }); }
    while (idx < pts.length - 2 && Math.hypot(pts[idx][0] - S.pos.x, pts[idx][2] - S.pos.z) < 14) idx++;
    for (let k = idx; k < Math.min(pts.length, idx + 40); k++) if (Math.hypot(pts[k][0] - S.pos.x, pts[k][2] - S.pos.z) < Math.hypot(pts[idx][0] - S.pos.x, pts[idx][2] - S.pos.z)) idx = k;
    const tg = pts[Math.min(pts.length - 1, idx + (S.vel.length() > 11 ? 4 : 2))], want = Math.atan2(tg[0] - S.pos.x, tg[2] - S.pos.z); let d = want - S.h; d = Math.atan2(Math.sin(d), Math.cos(d));
    return { steer: clamp(d * 2.2), brake: S.vel.length() > clamp((pts[Math.min(pts.length - 1, idx + 6)][3] || 10) * .85, 7.5, 17), done: idx >= pts.length - 3 };
  };
}
function sim(sec, ids, shotEvery = 0) {
  const ap = autopilot(ids), log = [], wl = []; let t = 0; rider.S.events.length = 0;
  for (; t < sec; t += 1 / 120) {
    const a = ap(rider.S); input.steer = a.steer; input.brake = a.brake; input.tuck = false;
    const px = rider.S.pos.x, pz = rider.S.pos.z, ne = rider.S.events.length; rider.step(1 / 120, T, input, trees); park.lip(rider.S, px, pz); for (let i = ne; i < rider.S.events.length; i++) { const e = rider.S.events[i]; if (e === 'wipe' || e === 'wall') wl.push([e, Math.round(rider.S.pos.x), Math.round(rider.S.pos.z)]); }
    if (rider.S.wipe > 0 && rider.S.wipe < 1 / 60) respawnNear();
    runT += 1 / 120; topSpeed = Math.max(topSpeed, rider.S.vel.length());
    if (Math.round(t * 120) % 240 === 0) log.push([+t.toFixed(1), Math.round(rider.S.pos.x), Math.round(rider.S.pos.y), Math.round(rider.S.pos.z), +(rider.S.vel.length() * 3.6).toFixed(0), rider.S.onPiste ? 1 : 0]);
    if (a.done || Math.hypot(rider.S.pos.x - finish.x, rider.S.pos.z - finish.z) < 28) break;
  }
  rider.sync(1, T); rider.pose(1 / 60, input); trees.update(rider.S.pos.x, rider.S.pos.z, true); camSnap = true; updateCam(1 / 60); for (let i = 0; i < 30; i++) updateCam(1 / 30);
  sun.position.copy(rider.S.pos).addScaledVector(sunDir, 200); sun.target.position.copy(rider.S.pos);
  return { t: +t.toFixed(1), log, wl, wipes: rider.S.events.filter(e => e === 'wipe').length, end: [rider.S.pos.x, rider.S.pos.z].map(Math.round), finish: Math.round(Math.hypot(rider.S.pos.x - finish.x, rider.S.pos.z - finish.z)) };
}
function spawnAt(x, z, h) {
  if (mode !== 'ride') quitToTitle(); togglePause(false); $('title').classList.remove('on'); if (!AC) startAudio(); if (tiltOn && tilt == null) setTilt(true); tilt0 = null;
  resetRun(z > 2300 ? 'markudjik' : 'yastrebets'); setMode('ride'); adminRun = true; const p = new THREE.Vector3(x, 0, z);
  rider.setStart(T, p, h); rider.S.mode = 'ride'; trees.update(x, z, true); camSnap = true; for (const k in keys) keys[k] = 0;
}
let admin = null; adminOn().catch(() => false).then(ok => { admin = makeAdmin({ secrets, key: ok, T, world, park, S: rider.S, COL, toast, spawn: spawnAt, pause: v => { paused = v; if (AC && !muted) v ? AC.suspend() : AC.resume(); } }); });
window.__up = updatePeople; window.__eye = setEye; window.__ok = true; window.__game = { busRide, BUSES, rideBus, dance, startDance, gathered, get friends() { return friends; }, spawnAt, bear, squirrels, npcs, loot, tale, yeti, startYeti, startTale, setWho, get admin() { return admin; }, get adminRun() { return adminRun; }, R, park, get combo() { return { ...combo, best: bestCombo, roofT }; }, puff: (p, v, n, sp, l) => puff(p, v, n, sp, l), snapCam() { camSnap = true; }, get puffs() { return powder.live; }, mus, startHike, arriveSummit, hike, get hikeShown() { return hikeShown; }, crowd, npcs, setCocoaT: v => cocoaT = v, rideLift: k => rideLift(k === 'gondola_mid' ? gondolaMid : lifts.lifts[k]), huts, midSpot, lifts, patrol, toggleCam, get lr() { return lr; }, sim, autopilot, input, rider, T, world, cam, scene, begin, finishRun, rideUp, setMode, get mode() { return mode; }, bear, heart, view, VIEWS, enterView, exitView, resetRun, trees, secrets, diners, showPhoto, hidePhoto, squirrels, HBD };
requestAnimationFrame(frame);
