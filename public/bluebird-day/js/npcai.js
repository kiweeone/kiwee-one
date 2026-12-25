// People on the pistes. Each one has a style (beginner, cruiser, racer, freestyler), turns by distance and not by the
// clock, picks a speed for the slope, looks ahead for others, rests, falls, gets up, and notices Maya.
import * as THREE from 'three';
import { figure, rnd, dress } from './npc.js';
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), H = Math.PI / 2;
const KIND = {   // cruising speed, how far the skis turn off the fall line, turns per metre, chance to fall per second
  beginner: { v: [4, 6], a: .95, k: .3, fall: .012 }, cruiser: { v: [8, 11.5], a: .72, k: .2, fall: .0025 },
  racer: { v: [14, 18.5], a: .42, k: .13, fall: .0015 }, free: { v: [9.5, 13.5], a: .62, k: .17, fall: .004 }, kid: { v: [5, 5], a: .85, k: .24, fall: .006 } };
const SAY = { hi: ['Здрасти!', 'Хей!', '👋', 'Чао!'], trick: ['Браво!', 'Еее!', 'Супер!', 'Уаааа!', '👏👏'], wipe: ['Добре ли си?', 'Оле!', 'Ставай!'], close: ['Опа!', 'Уоу!', 'Ей!'], hit: ['Ей, внимавай!', 'Ауч!', 'Леле!'], fell: ['Ох…', 'Опа…', 'Добре съм!'], rest: ['Каква гледка!', 'Малко почивка', '☀️'] };

export function makeNPCs(T, world, scene, count, { puff } = {}) {
  const R = rnd(77), byId = Object.fromEntries(world.runs.map(r => [r.id, r])), rr = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0];
  const ROUTES = [['haramia', 'yastrebets_1', 'yastrebets_1_direct'], ['haramia', 'popangelov', 'popangelov_lower', 'popangelov_path', 'yastrebets_1_lower'], ['haramia', 'yastrebets_3', 'yastrebets_3_lower', 'yastrebets_1_lower'], ['popangelov', 'popangelov_lower', 'popangelov_path'], ['yastrebets_3', 'yastrebets_3_lower'], ['markudjik_3'], ['markudjik_2b'], ['markudjik_1'], ['suhar'], ['fonfon', 'yastrebets_1', 'yastrebets_1_direct'], ['markudjik_2a'], ['link_646083', 'musala_pathway', 'musala_pathway_to_gondola_base'], ['suhar_1'], ['yastrebets_1_lower'], ['haramia', 'fonfon'], ['sitnyakovo_1', 'kings_way_lower'], ['sitnyakovo_2'], ['sitnyakovo_3', 'martinovi_1'], ['martinovi_2', 'rila'], ['martinovi_3', 'iglika'], ['martinovi_4', 'rotata'], ['rotata'], ['rila'], ['kings_way'], ['ski_way', 'musala_pathway_to_gondola_base']]
    .map(ids => { const pts = []; let hard = 0; for (const id of ids) { const r = byId[id]; if (!r) continue; if (r.color === 'black') hard = 2; else if (r.color === 'red') hard = Math.max(hard, 1); for (const p of r.pts) { const q = pts[pts.length - 1]; if (!q || Math.hypot(q.x - p[0], q.z - p[2]) > 1) pts.push({ x: p[0], z: p[2], w: p[3] }); } } const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)); return { pts, s, L: s[s.length - 1], hard }; }).filter(r => r.L > 200);
  const at = (n, d) => { const r = n.route, s = r.s; let i = cl(n.i || 1, 1, s.length - 1); while (i < s.length - 1 && s[i] < d) i++; while (i > 1 && s[i - 1] > d) i--; n.i = i; const a = r.pts[i - 1], b = r.pts[i], L = s[i] - s[i - 1] || 1, t = cl((d - s[i - 1]) / L, 0, 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, w: a.w + (b.w - a.w) * t, ux: (b.x - a.x) / L, uz: (b.z - a.z) / L }; };
  const spots = []; ROUTES.forEach(r => { for (let d = 30; d < r.L - 120; d += 22) { const p = at({ route: r }, d); spots.push({ r, d, x: p.x, z: p.z, w: p.w }); } });

  // ---------- cast ----------
  const npcs = [], person = (kind, board, o = {}) => { const f = figure(R, board); if (o.scale) f.fig.scale.multiplyScalar(o.scale); if (o.dress) dress(f, ...o.dress); scene.add(f.fig); const K = KIND[kind], n = { f, gear: f.fig.children[1], kind, K, board, vb: K.v[0] + R() * (K.v[1] - K.v[0]), k: K.k * (.85 + R() * .3), a: K.a * (.85 + R() * .25), ph: R() * 6.28, home: 0, side: R() * 2 - 1, d: 0, o: 0, v: 6, phi: 0, yaw: 0, lean: 0, flex: .4, y: 0, vy: 0, vg: 0, air: false, spin: 0, spun: 0, state: 'ride', st: 0, restIn: 15 + R() * 60, hopIn: 4 + R() * 12, arm: 0, armT: 0, head: 0, talkIn: R() * 6, skid: 0, pos: new THREE.Vector3(), lead: null, gap: 0, team: [], route: ROUTES[0], ...o.n }; npcs.push(n); return n; };
  const team = (lead, others, gap) => { lead.team = others; others.forEach((n, i) => { n.lead = lead; n.gap = gap * (i + 1); n.k = lead.k; n.a = lead.a; }); };
  const small = count < 20;
  { const t = person('beginner', false, { dress: ['#d01f1f', '#1a1a22'], n: { teach: true } }); t.K = KIND.kid; t.vb = 5; t.k = .24; t.a = .85; const kids = []; for (let i = 0; i < (small ? 3 : 4); i++) kids.push(person('kid', false, { scale: .66, dress: ['#ffd23a', ['#2a6ad6', '#e43b2c', '#2fb38a', '#7a3fd0'][i % 4]] })); team(t, kids, 3.6); t.easy = true; }   // the ski school snake
  for (let g = 0; g < (small ? 1 : 3); g++) { const b = g === 1, k = g === 2 ? 'beginner' : 'cruiser', l = person(k, b); team(l, [person(k, b), ...(g === 0 && !small ? [person(k, !b)] : [])], 6 + g * 2); }
  { const mix = ['cruiser', 'free', 'racer', 'beginner', 'cruiser', 'free']; let i = 0; while (npcs.length < count) { const k = mix[i++ % mix.length]; person(k, k === 'free' || k === 'cruiser' && R() < .35); } }
  const leads = npcs.filter(n => !n.lead);

  // ---------- speech ----------
  const texc = {}, bubbles = [], bub = txt => texc[txt] || (texc[txt] = (() => { const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = '900 44px Inter, sans-serif'; const w = Math.ceil(g.measureText(txt).width) + 44; c.width = w; c.height = 92; const q = c.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, w, 68); q.beginPath(); q.moveTo(w / 2 - 14, 66); q.lineTo(w / 2, 90); q.lineTo(w / 2 + 14, 66); q.fill(); q.fillStyle = '#1a1a1a'; q.font = '900 44px Inter, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(txt, w / 2, 36); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { t, r: w / 92 }; })());
  for (let i = 0; i < 5; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false })); s.visible = false; s.center.set(.5, 0); scene.add(s); bubbles.push({ s, n: null, t: 0 }); }
  const say = (n, kind, force) => { if (!force && (n.talkIn > 0 || !n.near)) return; if (bubbles.some(b => b.n === n && b.t > .3) && !force) return; const b = bubbles.reduce((a, c) => c.t < a.t ? c : a), x = bub(pick(SAY[kind])); b.n = n; b.t = 2.1; b.r = x.r; b.s.material.map = x.t; b.s.material.needsUpdate = true; b.s.visible = true; n.talkIn = 5 + Math.random() * 6; };
  const arms = (n, kind, t) => { n.arm = kind; n.armT = t; };

  // ---------- life on the mountain ----------
  const cd = new THREE.Vector3(), P = { x: 0, z: 0, y: 0, v: 0, vx: 0, vz: 0, ride: false, air: false }; let moveT = 0, started = false;
  function place(n, r, d) { n.route = r; n.i = 1; n.d = d; n.state = 'ride'; n.st = 0; n.v = n.vb * .8; n.phi = 0; n.air = false; n.vy = 0; n.restIn = 14 + Math.random() * 60; const c = at(n, d); n.phase = n.ph; n.done = false; n.stopAt = n.lead ? 3 : 5 + Math.random() * 90; n.stopSide = Math.random() * 1.9 - .95; n.home = n.side * Math.max(0, c.w * .45); n.o = n.home; put(n, c); n.y = T.heightAt(n.pos.x, n.pos.z); n.yaw = Math.atan2(c.ux, c.uz); n.team.forEach(m => { m.side = n.side; m.home = n.home; m.ph = n.ph - n.k * m.gap; place(m, r, Math.max(0, d - m.gap)); }); }
  const put = (n, c) => { let x = c.x - c.uz * n.o, z = c.z + c.ux * n.o; if (T.pushOff) [x, z] = T.pushOff(x, z, 4); n.pos.x = x; n.pos.z = z; n.pos.y = n.y; };
  // the piste she is on right now, so that she meets people on it and not only on the one next to it
  let on = null; const lane = s => !on || s.r === on.r && s.d > on.d - 260 && s.d < on.d + 360 || Math.random() < .12, locate = () => { let b = 45 * 45; on = null; for (const s of spots) { const d = (s.x - P.x) ** 2 + (s.z - P.z) ** 2; if (d < b) { b = d; on = s; } } };
  // bring people to where she is, always out of sight
  function relocate(n) { const fit = s => (n.easy || n.kind === 'beginner' ? s.r.hard < 2 && s.w > 5 : true); for (let k = 0; k < 160; k++) { const s = spots[(Math.random() * spots.length) | 0], dx = s.x - P.x, dz = s.z - P.z, D = Math.hypot(dx, dz); if (D < 60 || D > 340 || !fit(s)) continue; const front = (dx * cd.x + dz * cd.z) / D; if (front > .25 ? D < 150 : n.kind !== 'racer' && Math.random() < .8) continue; if (k < 130 && !lane(s)) continue; { let c = 0; for (const m of npcs) if (m !== n && m.lead !== n && Math.hypot(m.pos.x - s.x, m.pos.z - s.z) < 45) c++; if (c > (n.team.length ? 0 : 1)) continue; } place(n, s.r, s.d); return true; } return false; }
  for (const n of leads) { const c = spots.filter(s => (n.easy ? s.r.hard < 2 && s.w > 6 : true)), s = c[(R() * c.length) | 0]; place(n, s.r, s.d); }

  function think(n, dt, t) {
    const c = at(n, n.d), S = n.state, L = n.lead, lim = Math.max(.6, c.w * .78); n.st += dt; n.talkIn -= dt; n.w = c.w;
    const dx = P.x - n.pos.x, dz = P.z - n.pos.z, pd = Math.hypot(dx, dz), slope = cl((T.heightAt(n.pos.x - Math.sin(n.yaw) * 2, n.pos.z - Math.cos(n.yaw) * 2) - T.heightAt(n.pos.x + Math.sin(n.yaw) * 4, n.pos.z + Math.cos(n.yaw) * 4)) / 6, -.2, .7); n.slope = slope;
    let av = 0, brake = 1;
    if (S === 'ride' || S === 'stop') {
      // eyes: everyone within a couple of seconds ahead, and Maya coming from behind
      const fx = Math.sin(n.yaw), fz = Math.cos(n.yaw), see = 5 + n.v * 1.5, look = (x, z, r, me) => { const ax = x - n.pos.x, az = z - n.pos.z, f = ax * fx + az * fz; if (f > see || f < (me ? -13 : -1.5)) return; const l = ax * fz - az * fx, need = r + Math.abs(f) * .05; if (Math.abs(l) > need) return; const k = f > 0 ? 1 - f / see : me && P.v > n.v ? .7 : 0, sg = Math.abs(l) < .15 ? (n.o > 0 ? -1 : 1) * 1 : Math.sign(l); av += sg * k * (1 - Math.abs(l) / need * .5) * 1.1; if (f > 0 && f < 2.5 + n.v * .45 && Math.abs(l) < 1.1) brake = Math.min(brake, .35); };
      for (const m of npcs) if (m !== n && m.lead !== n && L !== m && (!L || m.lead !== L) && Math.abs(m.pos.x - n.pos.x) < 30 && Math.abs(m.pos.z - n.pos.z) < 30) look(m.pos.x, m.pos.z, 2, false);
      if (pd < 32) look(P.x, P.z, 2.9, true);
      n.phase = (n.phase || n.ph) + n.k * n.v * dt; const A = Math.min(n.a * (.55 + slope * 1.6), lim * .62 * n.k), want = cl(n.home, -lim + A / n.k, lim - A / n.k) || 0;
      if (L) { n.home = L.home; const gap = L.state === 'rest' ? n.gap * .55 + 1.2 : n.gap; n.err = L.d - gap - n.d; }
      let ft = A * Math.cos(n.phase) - (n.o - want - A / n.k * Math.sin(n.phase)) * .09 + av; if (n.o > lim) ft = Math.min(ft, -.35); if (n.o < -lim) ft = Math.max(ft, .35);
      if (S === 'stop') ft = -(n.o - n.home) * .12;
      const turn = cl(ft, -1.15, 1.15) - n.phi; n.phi += turn * Math.min(1, dt * (n.kind === 'racer' ? 4.5 : 3.4)); n.rate = turn;
      // speed: skill, steepness, and room ahead
      let vT = n.vb * cl(.5 + slope * 2.7, .45, 1.45) * brake; if (L) vT = cl(L.v + n.err * .7, 0, L.v + 6); if (S === 'stop') vT = 0;
      if (!L && n.team.some(m => n.d - m.d > m.gap + 26)) vT = Math.min(vT, 1.5);   // wait for the others
      n.v += (vT - n.v) * Math.min(1, dt * (vT < n.v ? 1.5 : .7)); n.v = Math.max(S === 'stop' ? 0 : .3, n.v);
      n.d += n.v * Math.cos(n.phi) * dt; n.o += n.v * Math.sin(n.phi) * dt; if (n.d < 0) n.d = 0;
      // plans
      if (!L) { n.restIn -= dt; if (S === 'ride' && n.restIn < 0 && n.d < n.route.L - 80) { if (c.w > 5.5) { n.state = 'stop'; n.st = 0; n.home = (n.o >= 0 ? 1 : -1) * c.w * .82; } else n.restIn = 6; } if (S === 'stop' && (n.v < .5 || n.st > 9)) { n.state = 'rest'; n.st = 0; n.restFor = rr(7, 18); n.v = 0; } }
      else if (L.state === 'rest' && n.err < .6 && n.err > -4) { n.state = 'rest'; n.st = 0; n.restFor = 99; n.v = 0; n.o += (Math.random() - .5); }
      const end = n.route.L - n.stopAt; if (n.d > end - 22 && !L) { n.home = n.stopSide * lim; n.v = Math.min(n.v, Math.max(1.6, (end - n.d) * .45)); } if (n.d > end) { n.state = 'rest'; n.st = 0; n.restFor = 1e9; n.done = true; n.v = 0; }
      if (S === 'ride' && !n.air && n.near && Math.random() < n.K.fall * dt * (n.kind === 'beginner' ? 1 + slope * 3 : 1) * (n.v > 4 ? 1 : 0)) fall(n);
      if (n.kind === 'free' && n.near && !n.air && S === 'ride') { n.hopIn -= dt; if (n.hopIn < 0 && slope > .08 && n.v > 6) { n.hopIn = 6 + Math.random() * 12; n.vy = n.vg + 3.1 + Math.random() * 1.3; n.air = true; n.spin = Math.random() < .55 ? 0 : (Math.random() < .5 ? 1 : -1) * Math.PI * 2; n.spun = 0; n.airT = 0; } }
    } else if (S === 'rest') {
      const side = n.o >= 0 ? 1 : -1, tgt = n.board ? 0 : side * -1.25; n.phi += (tgt - n.phi) * Math.min(1, dt * 2.5); n.v = 0; n.rate = 0;
      if (n.done) { if (pd > 80 || (pd > 22 && (dx * cd.x + dz * cd.z) > 0)) { if (!L) { n.done = false; n.team.forEach(m => m.done = false); if (!relocate(n)) { const s = spots[(Math.random() * spots.length) | 0]; place(n, s.r, s.d); } } } }
      else if (L ? L.state === 'ride' && L.d - n.d > n.gap * .7 : n.st > n.restFor && !(pd < 7 && P.v > 3)) { n.state = 'ride'; n.st = 0; n.restIn = rr(35, 95); n.home = n.side * c.w * .45; }
      if (n.near && pd < 40 && Math.random() < dt * .05) say(n, 'rest');
    } else if (S === 'fall') { n.v *= Math.exp(-1.7 * dt); n.d += n.v * dt; n.o = cl(n.o, -lim, lim); if (n.st > n.down) { n.state = 'ride'; n.st = 0; n.v = 1; n.phi = 0; } }
    put(n, at(n, n.d)); n.c = c;
    // Maya: greet her, get out of the way, or get knocked over
    if (P.ride && pd < 24) {
      const rv = Math.hypot(P.vx - Math.sin(n.yaw) * n.v, P.vz - Math.cos(n.yaw) * n.v);
      if (pd < 1.15 && Math.abs(P.y - n.y) < 1.4 && rv > 3.5 && S !== 'fall') { fall(n); n.o += Math.sign(dx * c.uz - dz * c.ux || 1) * .5; say(n, 'hit', true); hit && hit(n); }
      else if (pd < 3 && rv > 8 && n.talkIn < 0) say(n, 'close');
      else if (S === 'rest' && pd < 16 && n.armT <= 0 && n.talkIn < 0) { arms(n, 'wave', 2.2); if (Math.random() < .6) say(n, 'hi'); else n.talkIn = 4; }
    }
    // ground, small jumps over rolls and kickers
    const g = T.heightAt(n.pos.x, n.pos.z); if (!n.near || n.jump) { n.y = g; n.air = false; n.jump = false; n.vg = 0; n.gy = g; } else {
      const vg = cl((g - n.gy) / Math.max(dt, .004), -16, 9); n.gy = g; if (n.air) { n.airT += dt; n.vy -= 9.8 * dt; n.y += n.vy * dt; n.spun += (n.spin - n.spun) * Math.min(1, dt * 4.5); if (n.y <= g) { n.y = g; n.air = false; n.vg = vg; if (n.airT > .25) { n.flex = 1; puff && puff(new THREE.Vector3(n.pos.x, g + .1, n.pos.z), new THREE.Vector3(0, 1.4, 0), 6, 1.2, .6); if (n.airT > 1.1 && Math.random() < .3) fall(n); } } }
      else { if (n.vg > vg + 2.2 && n.v > 5) { n.air = true; n.airT = 0; n.spin = 0; n.spun = 0; n.vy = Math.min(5, n.vg); } n.vg += (vg - n.vg) * Math.min(1, dt * 14); n.y = g; } }
    const yw = Math.atan2(c.ux, c.uz) - n.phi; n.yaw += wrap(yw - n.yaw) * Math.min(1, dt * 7);
  }
  let hit = null; const fall = n => { n.state = 'fall'; n.st = 0; n.down = 2.6 + Math.random() * 1.4; n.fs = Math.random() < .5 ? -1 : 1; n.armT = 0; puff && n.near && puff(new THREE.Vector3(n.pos.x, n.y + .3, n.pos.z), new THREE.Vector3(Math.sin(n.yaw) * n.v * .3, 2, Math.cos(n.yaw) * n.v * .3), 14, 2, .8); };

  // ---------- body ----------
  function pose(n, dt, t) {
    const { pelvis, chest, head, arms: A, legs, fig } = n.f, S = n.state, B = n.board, sit = S === 'rest' && B && n.st > .8 || S === 'fall' && n.st > 1.1, tumble = S === 'fall' && !sit, e = Math.min(1, dt * 7);
    const leanT = S === 'ride' && !n.air ? cl((n.rate || 0) * n.v * .14, -.6, .6) : 0; n.lean += (leanT - n.lean) * Math.min(1, dt * 5);
    const fx = n.air ? .75 : S === 'ride' ? .28 + Math.abs(n.lean) * 1.1 + (n.kind === 'racer' ? .5 : 0) : .05; n.flex += (fx - n.flex) * Math.min(1, dt * 6); const x = n.flex, l = n.lean;
    fig.position.set(n.pos.x, n.y + (tumble ? .22 : 0), n.pos.z); fig.rotation.set(0, n.yaw + n.spun * (n.air ? 1 : 0), 0); if (!n.air) n.spun = 0; if (tumble) { fig.rotateZ(n.fs * Math.min(1.4, n.st * 5)); fig.rotateX(Math.sin(n.st * 7) * .5); } else fig.rotateZ(l);
    n.gear.rotation.x = sit ? 0 : cl(Math.atan(n.slope || 0), -.4, .6) * (n.air ? .4 : 1); n.gear.position.set(0, sit ? .1 : 0, sit ? .72 : 0); n.gear.rotation.y = sit ? H : 0;
    const set = (o, a, b, c) => { o.rotation.x += (a - o.rotation.x) * e; o.rotation.y += (b - o.rotation.y) * e; o.rotation.z += (c - o.rotation.z) * e; }, py = y => pelvis.position.y += (y - pelvis.position.y) * e;
    // head: at Maya when she is close, otherwise where the turn goes
    const rel = wrap(Math.atan2(P.x - n.pos.x, P.z - n.pos.z) - n.yaw), pd = Math.hypot(P.x - n.pos.x, P.z - n.pos.z), hy = pd < 18 && Math.abs(rel) < 1.9 ? cl(rel, -1.2, 1.2) : -l * 1.1 + Math.sin(t * .5 + n.ph) * (S === 'rest' ? .7 : .12), bt = B && !sit ? H - .5 : 0;
    set(head, S === 'rest' ? 0 : -.22 - (n.kind === 'racer' ? .35 : 0), cl(hy - (B && !sit ? 1.15 : 0), -1.4, 1.4), 0);
    if (sit) { py(.2); set(pelvis, 0, 0, 0); set(chest, .28, Math.sin(t * .4 + n.ph) * .1, 0); legs.forEach(({ hip, kn, s }) => { set(hip, -1.52, 0, s * .16); set(kn, .42, 0, 0); }); A.forEach(({ sh, el, s }) => { set(sh, .35, 0, s * .5); set(el, -.2, 0, 0); }); }
    else if (tumble) { set(chest, .4, 0, 0); legs.forEach(({ hip, kn, s }) => { set(hip, -.7 + Math.sin(n.st * 9 + s) * .5, 0, s * .4); set(kn, 1, 0, 0); }); A.forEach(({ sh, el, s }) => { set(sh, -1 + Math.sin(n.st * 11 + s * 2), 0, s * 1.4); set(el, -.5, 0, 0); }); }
    else if (B) { py(.85 - x * .17); set(pelvis, 0, bt, 0); set(chest, .15 + x * .2, -.4 + l * .6, l * .3); legs.forEach(({ hip, kn, s }) => { set(hip, -.3 - x * .6, 0, s * .3); set(kn, .65 + x * .95, 0, 0); }); A.forEach(({ sh, el, s }) => { set(sh, -.35 - (n.air ? .3 : 0), 0, s * (.45 + x * .55 + Math.abs(l) * .5)); set(el, -.45, 0, 0); }); }
    else if (S === 'rest') { py(.86); set(pelvis, 0, 0, 0); set(chest, .1, Math.sin(t * .35 + n.ph) * .15, Math.sin(t * .6 + n.ph) * .03); legs.forEach(({ hip, kn, s }) => { set(hip, -.08, 0, s * .05); set(kn, .12, 0, 0); }); A.forEach(({ sh, el, s }) => { set(sh, -.45, 0, s * .28); set(el, -.75, 0, 0); }); }
    else { const pl = n.kind === 'beginner' || n.kind === 'kid', tk = n.kind === 'racer' && (n.slope > .1), cp = Math.cos(n.phase || 0), plant = Math.max(0, 1 - Math.abs(cp) * 4) * (tk ? .3 : 1); py(.85 - x * .19); set(pelvis, 0, l * .5, 0); set(chest, (tk ? .95 : pl ? .12 : .34) + x * .2, -l * .5, -l * .35); legs.forEach(({ hip, kn, s }) => { set(hip, -.45 - x * .6 - l * s * .35, pl ? -s * .22 : 0, s * (pl ? .2 : .04) - l * .35); set(kn, .72 + x * .95 + l * s * .4, 0, 0); });
      A.forEach(({ sh, el, s }) => { const on = plant * (Math.sin(n.phase || 0) * s > 0 ? 1 : 0); set(sh, (tk ? -1.15 : -.55) - on * .65, 0, s * (tk ? .02 : pl ? .5 : .28)); set(el, tk ? -1.4 : -.75 + on * .5, 0, 0); }); n.gear.children.forEach((sk, i) => { const q = i < 2 ? -1 : 1, w = pl && S === 'ride' ? .17 : 0; sk.rotation.y = -q * w; sk.position.x = q * (w ? .22 : .12) + (i % 2 ? -q * w * .9 : 0); }); }
    if (n.armT > 0) { n.armT -= dt; const up = n.arm === 'cheer', w = Math.sin(t * (up ? 13 : 9) + n.ph); A.forEach(({ sh, el, s }) => { if (!up && s < 0) return; sh.rotation.set(0, 0, s * (2.55 + w * .15)); el.rotation.set(0, 0, s * (up ? .25 : w * .5)); }); }
    if (puff && S === 'ride' && !n.air && n.v > 5 && pd < 55 && Math.abs(l) > .16 && Math.random() < dt * 14) puff(new THREE.Vector3(n.pos.x, n.y + .06, n.pos.z), new THREE.Vector3(Math.cos(n.yaw) * Math.sign(l) * 2.2, 1.3 + Math.abs(l) * 2, -Math.sin(n.yaw) * Math.sign(l) * 2.2), 2, .8, .5);
  }

  function update(dt, t, player, o = {}) {
    dt = Math.min(dt, .05); const cam = o.cam, v = o.vel; P.x = player.x; P.y = player.y; P.z = player.z; P.vx = v ? v.x : 0; P.vz = v ? v.z : 0; P.v = Math.hypot(P.vx, P.vz); P.ride = !!o.ride; P.air = !!o.air; hit = o.hit; if (cam) { cam.getWorldDirection(cd); cd.y = 0; cd.normalize(); }
    moveT -= dt; if (moveT < 0) { moveT = started ? .35 : .02; let far = null, fd = 360; for (const n of leads) { const d = Math.hypot(n.pos.x - P.x, n.pos.z - P.z); if (d > fd) { fd = d; far = n; } } locate(); if (!far && started) {   // thin out a busy spot: whoever she cannot see right now moves on, those who have finished first
        let worst = 4; for (const n of leads) { const dx = n.pos.x - P.x, dz = n.pos.z - P.z, D = Math.hypot(dx, dz), front = (dx * cd.x + dz * cd.z) / (D || 1); if (front > -.1 ? D < 110 : D < 18) continue; let c = n.done ? 1.5 : 0; for (const m of npcs) if (m !== n && m.lead !== n && Math.hypot(m.pos.x - n.pos.x, m.pos.z - n.pos.z) < 32) c++; if (c > worst) { worst = c; far = n; } } }
      if (far) { far.done = false; relocate(far); } else started = true; }
    for (const n of npcs) { const d = cam ? Math.hypot(n.pos.x - cam.position.x, n.pos.z - cam.position.z, n.y - cam.position.y) : 0, was = n.near; n.near = d < 260; if (n.near && !was) n.jump = true; if (!n.near && (n.skid = (n.skid + 1) % 6)) { n.f.fig.visible = false; continue; } think(n, n.near ? dt : dt * 6, t); n.f.fig.visible = n.near; if (n.near) pose(n, dt, t); }
    for (const b of bubbles) if (b.t > 0) { b.t -= dt; const n = b.n; if (b.t <= 0 || !n.near) { b.t = 0; b.s.visible = false; continue; } const h = (n.state === 'fall' || n.board && n.state === 'rest' ? 1.35 : 2.05) * (n.kind === 'kid' ? .75 : 1), D = cam ? cam.position.distanceTo(n.pos) : 10, s = cl(D * .03, .26, 1.25) * Math.min(1, (2.1 - b.t) * 9) * Math.min(1, b.t * 6); b.s.position.set(n.pos.x, n.y + h, n.pos.z); b.s.scale.set(s * b.r, s, 1); }
  }
  // she landed a trick or crashed: the people nearby see it
  function react(kind, pos) { let k = 0; for (const n of npcs.slice().sort((a, b) => a.pos.distanceToSquared(pos) - b.pos.distanceToSquared(pos))) { const d = Math.hypot(n.pos.x - pos.x, n.pos.z - pos.z); if (d > 48 || k > 3 || n.state === 'fall') continue; if (kind === 'trick') arms(n, 'cheer', 1.5 + Math.random()); if (k++ < 2) { n.talkIn = 0; n.near && say(n, kind); } } }
  return { npcs, update, react, ROUTES, relocate, say, fall };
}
