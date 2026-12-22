import * as THREE from 'three';
const rnd = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const M = (c, r = .7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const PALETTE = [['#1f6fd1', '#1b1b22'], ['#f2c230', '#2a2f3a'], ['#2fb38a', '#20252c'], ['#7a3fd0', '#e8e8ee'], ['#e8e3d8', '#2d3d5a'], ['#ff6f91', '#1b1b22'], ['#2b2b2f', '#8c2f2f'], ['#13a3c9', '#efefef'], ['#c4511f', '#2b3a2a'], ['#ffffff', '#1f6fd1']];
const SKIN = ['#e8bfa0', '#d9a27a', '#c48a63', '#f0cdb4', '#a86e4b'];

// tapered limb: rounded ends, radius r1 at the joint (top) to r2 at the far end, hanging down by len
function limb(r1, r2, len, mat) {
  const pts = [], N = 6;
  for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + i / N * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r2, -len + Math.sin(a) * r2)); }
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r1, Math.sin(a) * r1)); }
  const g = new THREE.LatheGeometry(pts, 12); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
}
const lathe = (prof, mat, sz = 1, seg = 16) => { const g = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), seg); g.scale(1, 1, sz); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; };
function figure(R, board) {
  const [jc, pc] = PALETTE[(R() * PALETTE.length) | 0], skin = M(SKIN[(R() * SKIN.length) | 0], .75), jm = M(jc, .62), pm = M(pc, .78), dark = M('#141418', .5), helmet = M(['#f4f4f4', '#151515', jc, '#ffcf3a', '#2a6ad6'][(R() * 5) | 0], .3, .1);
  const lens = new THREE.MeshStandardMaterial({ color: ['#ff8a1e', '#2d7cff', '#c33cff', '#ffd23a', '#9fe8ff'][(R() * 5) | 0], roughness: .1, metalness: .85 });
  const tag = (m, part) => { m.userData.part = part; return m; };
  const slim = .9 + R() * .2, tall = .94 + R() * .12;
  const fig = new THREE.Group(), pelvis = new THREE.Group(); pelvis.position.y = .87; fig.add(pelvis); fig.scale.set(slim, tall, slim);
  // pelvis / seat of the ski pants
  pelvis.add(tag(lathe([[0, -.13], [.11, -.12], [.155, -.06], [.16, .03], [.15, .1], [0, .1]], pm, .72), 'pants'));
  // jacket: waist → chest → square-ish shoulders, a bit of hem flare, flatter front-to-back
  const chest = new THREE.Group(); pelvis.add(chest);
  const jacket = tag(lathe([[0, -.03], [.178, -.02], [.185, .04], [.168, .17], [.172, .28], [.19, .38], [.2, .45], [.185, .5], [.125, .545], [.06, .56], [0, .56]], jm, .66), 'jacket'); chest.add(jacket);
  for (const s of [-1, 1]) { const cap = tag(new THREE.Mesh(new THREE.SphereGeometry(.068, 12, 8), jm), 'jacket'); cap.scale.set(1, .85, .9); cap.position.set(s * .19, .47, 0); cap.castShadow = true; chest.add(cap); }
  const zip = new THREE.Mesh(new THREE.BoxGeometry(.012, .42, .01), dark); zip.position.set(0, .27, .118); chest.add(zip);
  const collar = tag(lathe([[.06, .51], [.078, .55], [.072, .6], [.056, .605]], jm, 1, 14), 'jacket'); chest.add(collar);
  if (R() < .35) { const hood = tag(new THREE.Mesh(new THREE.TorusGeometry(.085, .035, 8, 16, Math.PI * 1.2), jm), 'jacket'); hood.rotation.set(Math.PI / 2 + .3, 0, Math.PI * .9); hood.position.set(0, .53, -.06); chest.add(hood); }
  if (R() < .3) { const bp = new THREE.Mesh(new THREE.BoxGeometry(.24, .3, .1), M(['#1a1a1a', '#2f5f9e', '#6b4a30'][(R() * 3) | 0], .7)); bp.position.set(0, .3, -.16); bp.castShadow = true; chest.add(bp); }
  // neck + head: skin face, helmet shell, goggle band + lens
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.042, .048, .08, 10), M('#1a1a1a', .8)); neck.position.y = .62; chest.add(neck);
  const head = new THREE.Group(); head.position.y = .72; chest.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(.088, 16, 12), skin); face.scale.set(.86, 1.08, .95); face.position.set(0, -.01, .01); head.add(face);
  const hel = new THREE.Mesh(new THREE.SphereGeometry(.112, 18, 12, 0, Math.PI * 2, 0, Math.PI * .56), helmet); hel.scale.set(.95, 1, 1.08); hel.position.y = .012; hel.castShadow = true; head.add(hel);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.103, .103, .045, 20, 1, true), dark); band.position.y = .02; head.add(band);
  const gog = new THREE.Mesh(new THREE.CylinderGeometry(.106, .104, .05, 20, 1, true, -1.05, 2.1), lens); gog.position.y = .02; head.add(gog);
  // arms: tapered sleeves, elbow joint, gloves with a thumb
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * .2, .47, 0); chest.add(sh);
    sh.add(tag(limb(.056, .047, .27, jm), 'jacket')); const el = new THREE.Group(); el.position.y = -.28; sh.add(el);
    el.add(tag(limb(.048, .043, .24, jm), 'jacket'));
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .04, 10), dark); cuff.position.y = -.25; el.add(cuff);
    const glove = new THREE.Mesh(new THREE.BoxGeometry(.075, .1, .05), dark); glove.position.y = -.31; glove.castShadow = true; el.add(glove);
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(.025, .05, .03), dark); thumb.position.set(-s * .045, -.29, .015); el.add(thumb);
    arms.push({ sh, el, s });
  }
  // legs: baggy ski pants, knee, boot cuff, chunky boot
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * .088, -.05, 0); pelvis.add(hip);
    hip.add(tag(limb(.09, .076, .37, pm), 'pants')); const kn = new THREE.Group(); kn.position.y = -.39; hip.add(kn);
    kn.add(tag(limb(.076, .08, .31, pm), 'pants'));
    const boot = new THREE.Mesh(new THREE.BoxGeometry(.12, .15, .29), dark); boot.position.set(0, -.4, .035); boot.castShadow = true; kn.add(boot);
    const toe = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .12, 10, 1, false, 0, Math.PI), dark); toe.rotation.z = Math.PI / 2; toe.position.set(0, -.44, .18); kn.add(toe);
    legs.push({ hip, kn, s });
  }
  // equipment
  const gear = new THREE.Group(); fig.add(gear);
  if (board) {
    const bm = M(['#ffffff', '#1d1d1d', '#e43b2c', '#2a6ad6', '#f6d64a'][(R() * 5) | 0], .4);
    const bg = new THREE.CapsuleGeometry(.13, 1.25, 4, 12); bg.rotateZ(Math.PI / 2); bg.scale(1, .12, 1.65); const bd = new THREE.Mesh(bg, bm); bd.position.y = .02; bd.rotation.y = Math.PI / 2; bd.castShadow = true; gear.add(bd);
  } else {
    const sm = M(['#e43b2c', '#111', '#2a6ad6', '#f6d64a', '#fff'][(R() * 5) | 0], .4);
    for (const s of [-1, 1]) { const ski = new THREE.Mesh(new THREE.BoxGeometry(.085, .025, 1.7), sm); ski.position.set(s * .12, .02, .05); ski.castShadow = true; gear.add(ski);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(.085, .025, .14), sm); tip.position.set(s * .12, .05, .93); tip.rotation.x = -.5; gear.add(tip); }
    for (const a of arms) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1.15, 5), M('#c9ccd2', .4, .6)); pole.position.y = -.5; pole.rotation.x = .35; a.el.add(pole); a.pole = pole; }
  }
  return { fig, pelvis, chest, head, arms, legs, board };
}
function poseFig(f, lean, flex, t) {
  const { pelvis, chest, head, arms, legs, board } = f;
  if (board) {
    pelvis.rotation.set(0, Math.PI / 2 - .5, 0); pelvis.position.y = .84 - flex * .13;
    chest.rotation.set(.18, -.35, lean * .2);
    head.rotation.set(0, -.9, 0);
    legs.forEach(({ hip, kn, s }) => { hip.rotation.set(-.35 - flex * .5, 0, s * .32); kn.rotation.set(.75 + flex * .8, 0, 0); hip.position.z = 0; });
    arms.forEach(({ sh, el, s }) => { sh.rotation.set(-.4, 0, s * (.5 + flex * .2)); el.rotation.set(-.4, 0, 0); });
  } else {
    pelvis.rotation.set(0, 0, 0); pelvis.position.y = .83 - flex * .15;
    chest.rotation.set(.32 + flex * .15, 0, lean * .25); head.rotation.set(-.25, 0, 0);
    legs.forEach(({ hip, kn, s }) => { hip.rotation.set(-.55 - flex * .4, 0, s * .03); kn.rotation.set(.85 + flex * .7, 0, 0); });
    arms.forEach(({ sh, el, s, pole }) => { sh.rotation.set(-.55 + Math.sin(t * 2 + s) * .08, 0, s * .22); el.rotation.set(-.75, 0, 0); });
  }
}

export function makeNPCs(T, world, scene, count = 14) {
  const R = rnd(77), byId = Object.fromEntries(world.runs.map(r => [r.id, r]));
  const ROUTES = [
    ['haramia', 'yastrebets_1', 'yastrebets_1_mid', 'yastrebets_1_lower'],
    ['haramia', 'popangelov', 'popangelov_lower', 'popangelov_path', 'yastrebets_1_lower'],
    ['haramia', 'yastrebets_3', 'yastrebets_3_lower', 'yastrebets_1_lower'],
    ['popangelov', 'popangelov_lower', 'popangelov_path'], ['yastrebets_3', 'yastrebets_3_lower'], ['markudjik_3'], ['markudjik_2b'], ['markudjik_1'], ['suhar'], ['fonfon', 'yastrebets_1', 'yastrebets_1_mid'], ['markudjik_2a'], ['link_646083', 'musala_pathway', 'musala_pathway_to_gondola_base'], ['suhar_1'], ['yastrebets_1_mid', 'yastrebets_1_lower'], ['haramia', 'fonfon'],
  ].map(ids => { const pts = []; for (const id of ids) { const r = byId[id]; if (!r) continue; for (const p of r.pts) pts.push({ x: p[0], z: p[2], w: p[3] }); } const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)); return { pts, s, L: s[s.length - 1] }; }).filter(r => r.L > 200);
  const npcs = [];
  for (let i = 0; i < count; i++) {
    const f = figure(R, R() < .45); scene.add(f.fig);
    const route = ROUTES[i % ROUTES.length];
    npcs.push({ f, route, d: R() * route.L, v: 7 + R() * 5, ph: R() * 6.28, freq: .35 + R() * .3, amp: .25 + R() * .35, prev: new THREE.Vector3(), lean: 0, yaw: 0 });
  }
  const at = (r, d) => { let i = 1; while (i < r.s.length - 1 && r.s[i] < d) i++; const a = r.pts[i - 1], b = r.pts[i], t = (d - r.s[i - 1]) / ((r.s[i] - r.s[i - 1]) || 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, w: a.w + (b.w - a.w) * t, dx: b.x - a.x, dz: b.z - a.z }; };
  const tmp = new THREE.Vector3();
  function update(dt, t, player) {
    for (const n of npcs) {
      const r = n.route; n.d += n.v * dt;
      if (n.d > r.L) { n.d = 0; n.v = 7 + Math.random() * 5; }
      const c = at(r, n.d), L = Math.hypot(c.dx, c.dz) || 1, nx = -c.dz / L, nz = c.dx / L;
      const o = Math.sin(t * n.freq * 2 + n.ph) * c.w * n.amp;
      let x = c.x + nx * o, z = c.z + nz * o; if (T.pushOff) [x, z] = T.pushOff(x, z, 4);
      // give the player some room
      const px = player.x - x, pz = player.z - z, pd = Math.hypot(px, pz); if (pd < 6) { x -= px / pd * (6 - pd); z -= pz / pd * (6 - pd); }
      const y = T.heightAt(x, z); tmp.set(x, y, z);
      const vx = tmp.x - n.prev.x, vz = tmp.z - n.prev.z;
      if (vx * vx + vz * vz > 1e-6) { const yaw = Math.atan2(vx, vz); let d = yaw - n.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); n.yaw += d * Math.min(1, dt * 6); }
      const latA = Math.cos(t * n.freq * 2 + n.ph) * n.freq * 2 * c.w * n.amp * n.freq * 2;
      n.lean += (-latA * .05 - n.lean) * Math.min(1, dt * 4);
      n.prev.copy(tmp);
      n.f.fig.position.copy(tmp); n.f.fig.rotation.set(0, n.yaw, 0); n.f.fig.rotateZ(n.lean);
      poseFig(n.f, n.lean * 3, .4 + Math.abs(n.lean) * 2, t);
      // speed: a bit faster on steep parts
      const ahead = at(r, Math.min(r.L, n.d + 10)), drop = y - T.heightAt(ahead.x, ahead.z); n.v += (6 + drop * .9 - n.v) * dt * .3; n.v = Math.max(4, Math.min(18, n.v));
    }
  }
  return { npcs, update };
}

export { figure, rnd };
// recolour a figure's jacket (used for the ski patrol and the injured skier)
export function dress(f, jacket, pants) { const jm = M(jacket, .6), pm = pants ? M(pants, .75) : null; f.fig.traverse(o => { if (!o.isMesh) return; if (o.userData.part === 'jacket') o.material = jm; else if (pm && o.userData.part === 'pants') o.material = pm; }); }

// ---------- après-ski crowd: little groups standing and chatting at the bottom ----------
export function makeCrowd(T, scene, spots) {
  const R = rnd(4242), people = [];
  const cupM = M('#f3efe6', .5), bevM = M('#5a3221', .3);
  for (let [gx, gz, n] of spots) {
    for (let k = 0; k < 15 && T.sample(T.groom, gx, gz) > 20; k++) gx += 3;   // never stand on a piste
    const gy = T.heightAt(gx, gz), speaker0 = (R() * n) | 0;
    for (let i = 0; i < n; i++) {
      const board = R() < .5, f = figure(R, board); const gear = f.fig.children[1]; f.fig.remove(gear);
      f.arms.forEach(a => a.pole && a.el.remove(a.pole));
      if (i === 0 && T.pushOff) [gx, gz] = T.pushOff(gx, gz, 5.5);   // no group on the magic carpet
      const a = i / n * Math.PI * 2 + R() * .4, r = .85 + R() * .25, x = gx + Math.cos(a) * r, z = gz + Math.sin(a) * r;
      f.fig.position.set(x, T.heightAt(x, z), z); f.fig.rotation.y = Math.atan2(gx - x, gz - z) + (R() - .5) * .3; scene.add(f.fig);
      // stand-up pose
      f.pelvis.rotation.set(0, 0, 0); f.pelvis.position.y = .86; f.chest.rotation.set(.04, 0, 0);
      f.legs.forEach(({ hip, kn, s }) => { hip.rotation.set(-.05, 0, s * .06); kn.rotation.set(.08, 0, 0); });
      // gear planted in the snow beside them
      const gm = M(['#e43b2c', '#1d1d1d', '#2a6ad6', '#f6d64a', '#ffffff'][(R() * 5) | 0], .4), side = R() < .5 ? -1 : 1;
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(.75), tan = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(.35 * side);
      if (board) { const bg = new THREE.CapsuleGeometry(.13, 1.15, 4, 12); bg.scale(1.65, 1, .12); const bd = new THREE.Mesh(bg, gm); bd.position.set(x + out.x + tan.x, f.fig.position.y + .72, z + out.z + tan.z); bd.rotation.set(-.12, a, 0); bd.castShadow = true; scene.add(bd); }
      else for (const k of [-.06, .06]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(.085, 1.7, .025), gm); sk.position.set(x + out.x + tan.x + k, f.fig.position.y + .8, z + out.z + tan.z); sk.rotation.set(0, a, k * 1.5); sk.castShadow = true; scene.add(sk); }
      // some hold a drink
      let cup = null; if (R() < .45) { cup = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(.04, .034, .1, 12), cupM), top = new THREE.Mesh(new THREE.CylinderGeometry(.036, .036, .005, 12), bevM); top.position.y = .048; cup.add(c, top); cup.position.set(0, -.34, .03); f.arms[1].el.add(cup); }
      people.push({ f, cup, ph: R() * 6.28, sp: .7 + R() * .6, talk: i === speaker0, grp: people.length - i, i, n, yaw0: f.fig.rotation.y });
    }
  }
  let swapT = 0;
  function update(dt, t, near) {
    if (!near) return;
    swapT -= dt; if (swapT < 0) { swapT = 2.5 + Math.random() * 3; for (let g = 0; g < people.length;) { const n = people[g].n, s = (Math.random() * n) | 0; for (let i = 0; i < n; i++) people[g + i].talk = i === s; g += n; } }
    for (const p of people) {
      const { f } = p, w = t * p.sp + p.ph;
      f.pelvis.rotation.z = Math.sin(w * .6) * .03; f.chest.rotation.y = Math.sin(w * .4) * .12;
      f.head.rotation.set(p.talk ? Math.sin(w * 3) * .06 - .05 : -.08, Math.sin(w * .5) * .35, 0);
      f.arms.forEach(({ sh, el, s }, k) => {
        if (p.cup && k === 1) { sh.rotation.set(-.35, 0, s * .12); el.rotation.set(-1.25 - (Math.sin(w * .5) > .93 ? .5 : 0), 0, 0); return; }
        if (p.talk) { sh.rotation.set(-.5 - Math.sin(w * 2.2 + k) * .2, 0, s * (.2 + Math.sin(w * 1.7 + k) * .1)); el.rotation.set(-1.1 - Math.sin(w * 3.1 + k) * .35, 0, 0); }
        else { sh.rotation.set(-.08, 0, s * .1); el.rotation.set(-.25, 0, 0); }
      });
    }
  }
  return { update, people };
}

// ---------- people sitting at the terrace tables, chatting, eating and drinking ----------
export function makeDiners(T, scene, seats, frac = .62) {
  const R = rnd(9090), diners = []; if (!seats) return { update() {}, diners };
  const plateM = M('#f4f2ec', .4), foodM = [M('#c8742c', .7), M('#e2c15a', .7), M('#8a3b2a', .6), M('#5f8f3a', .7)], mugM = M('#d9472b', .5), beerM = M('#c98a12', .2), bottleM = M('#3e6b2a', .2);
  for (const s of seats) {
    if (R() > frac) continue;
    const f = figure(R, false); const gear = f.fig.children[1]; f.fig.remove(gear); f.arms.forEach(a => a.pole && a.el.remove(a.pole));
    f.fig.position.set(s.p.x, s.p.y - .47, s.p.z); f.fig.rotation.y = s.yaw; scene.add(f.fig);
    // sitting pose: thighs forward on the bench, shins down
    f.pelvis.position.y = .53; f.pelvis.rotation.set(0, 0, 0); f.chest.rotation.set(.12, 0, 0);
    f.legs.forEach(({ hip, kn, s: sd }) => { hip.rotation.set(-1.5, 0, sd * .08); kn.rotation.set(1.45, 0, 0); });
    // something on the table in front of each of them
    const tdir = new THREE.Vector3(s.p.x - s.table.x, 0, s.p.z - s.table.z).normalize(), tp = s.table.clone().addScaledVector(tdir, .2);
    const kind = R();
    if (kind < .55) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(.13, .11, .025, 18), plateM); pl.position.copy(tp); scene.add(pl);
      for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.035 + R() * .02, 8, 6), foodM[(R() * 4) | 0]); b.scale.y = .6; b.position.set(tp.x + (R() - .5) * .14, tp.y + .03, tp.z + (R() - .5) * .14); scene.add(b); } }
    const side = new THREE.Vector3(-tdir.z, 0, tdir.x).multiplyScalar(.18);
    if (R() < .6) { const mg = new THREE.Mesh(new THREE.CylinderGeometry(.045, .04, .1, 12), R() < .5 ? mugM : beerM); mg.position.copy(tp).add(side); mg.position.y += .05; scene.add(mg); }
    else { const bt = new THREE.Mesh(new THREE.CylinderGeometry(.03, .035, .24, 10), bottleM); bt.position.copy(tp).add(side); bt.position.y += .12; scene.add(bt); }
    diners.push({ f, ph: R() * 6.28, sp: .6 + R() * .5, talk: R() < .4, eat: kind < .55 });
  }
  function update(dt, t, near) {
    if (!near) return;
    for (const d of diners) {
      const { f } = d, w = t * d.sp + d.ph;
      if (Math.random() < dt * .15) d.talk = !d.talk;
      f.chest.rotation.set(.12 + Math.sin(w * .5) * .04, Math.sin(w * .3) * .15, 0);
      f.head.rotation.set(d.talk ? Math.sin(w * 3) * .07 - .02 : .15, Math.sin(w * .45) * .5, 0);
      f.arms.forEach(({ sh, el, s }, k) => {
        if (d.eat && k === 1) { const bite = Math.max(0, Math.sin(w * .9)) ** 6; sh.rotation.set(-.55 - bite * .5, 0, s * .15); el.rotation.set(-1.0 - bite * 1.0, 0, 0); return; }   // fork to mouth now and then
        if (d.talk) { sh.rotation.set(-.6 - Math.sin(w * 2 + k) * .2, 0, s * (.25 + Math.sin(w * 1.6 + k) * .1)); el.rotation.set(-1.0 - Math.sin(w * 2.8 + k) * .35, 0, 0); }
        else { sh.rotation.set(-.55, 0, s * .2); el.rotation.set(-1.1, 0, 0); }                                  // forearms resting on the table
      });
    }
  }
  return { update, diners };
}
