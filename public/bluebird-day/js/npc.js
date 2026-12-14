import * as THREE from 'three';
const rnd = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const M = (c, r = .7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const PALETTE = [['#1f6fd1', '#1b1b22'], ['#f2c230', '#2a2f3a'], ['#2fb38a', '#20252c'], ['#7a3fd0', '#e8e8ee'], ['#e8e3d8', '#2d3d5a'], ['#ff6f91', '#1b1b22'], ['#2b2b2f', '#8c2f2f'], ['#13a3c9', '#efefef'], ['#c4511f', '#2b3a2a'], ['#ffffff', '#1f6fd1']];
const SKIN = ['#e8bfa0', '#d9a27a', '#c48a63', '#f0cdb4', '#a86e4b'];

function capsule(r, len, mat) { const g = new THREE.CapsuleGeometry(r, len, 4, 10); g.translate(0, -len / 2 - r * .6, 0); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; }
function figure(R, board) {
  const [jc, pc] = PALETTE[(R() * PALETTE.length) | 0], skin = M(SKIN[(R() * SKIN.length) | 0], .8), jm = M(jc, .65), pm = M(pc, .75), dark = M('#141418', .5), helmet = M(['#f4f4f4', '#151515', jc, '#ffcf3a'][(R() * 4) | 0], .35, .1);
  const lens = new THREE.MeshStandardMaterial({ color: ['#ff8a1e', '#2d7cff', '#c33cff', '#ffd23a'][(R() * 4) | 0], roughness: .15, metalness: .8 });
  const fig = new THREE.Group(), pelvis = new THREE.Group(); pelvis.position.y = .92; fig.add(pelvis);
  // torso: lathe jacket shape
  const prof = [[0, -.08], [.17, -.06], [.19, .05], [.2, .2], [.21, .38], [.17, .46], [.07, .5], [0, .5]].map(([x, y]) => new THREE.Vector2(x, y));
  const tg = new THREE.LatheGeometry(prof, 14); tg.scale(1, 1, .72); const torso = new THREE.Mesh(tg, jm); torso.castShadow = true;
  const chest = new THREE.Group(); chest.add(torso); pelvis.add(chest);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(.09, .035, 8, 14), jm); collar.rotation.x = Math.PI / 2; collar.position.y = .5; chest.add(collar);
  const head = new THREE.Group(); head.position.y = .62; chest.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(.105, 14, 10), skin); face.scale.set(.95, 1.05, 1); head.add(face);
  const hel = new THREE.Mesh(new THREE.SphereGeometry(.132, 16, 10, 0, Math.PI * 2, 0, Math.PI * .58), helmet); hel.position.y = .02; hel.castShadow = true; head.add(hel);
  const gog = new THREE.Mesh(new THREE.CylinderGeometry(.122, .122, .065, 16, 1, true, -1.1, 2.2), lens); gog.position.set(0, .01, 0); gog.rotation.y = Math.PI / 2 * 0; head.add(gog);
  const strap = new THREE.Mesh(new THREE.CylinderGeometry(.124, .124, .04, 16, 1, true, 1.1, 4.1), dark); strap.position.y = .01; head.add(strap);
  // arms
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * .2, .43, 0); chest.add(sh);
    const ua = capsule(.055, .22, jm); sh.add(ua); const el = new THREE.Group(); el.position.y = -.32; sh.add(el);
    const fa = capsule(.048, .2, jm); el.add(fa); const glove = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), dark); glove.position.y = -.3; glove.scale.set(.9, 1.1, .8); el.add(glove);
    arms.push({ sh, el, s });
  }
  // legs
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * .1, -.04, 0); pelvis.add(hip);
    const th = capsule(.085, .3, pm); hip.add(th); const kn = new THREE.Group(); kn.position.y = -.44; hip.add(kn);
    const sn = capsule(.072, .3, pm); kn.add(sn); const boot = new THREE.Mesh(new THREE.BoxGeometry(.13, .14, .3), dark); boot.position.set(0, -.44, .04); boot.castShadow = true; kn.add(boot);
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
    pelvis.rotation.set(0, Math.PI / 2 - .5, 0); pelvis.position.y = .9 - flex * .14;
    chest.rotation.set(.18, -.35, lean * .2);
    head.rotation.set(0, -.9, 0);
    legs.forEach(({ hip, kn, s }) => { hip.rotation.set(-.35 - flex * .5, 0, s * .32); kn.rotation.set(.75 + flex * .8, 0, 0); hip.position.z = 0; });
    arms.forEach(({ sh, el, s }) => { sh.rotation.set(-.4, 0, s * (.5 + flex * .2)); el.rotation.set(-.4, 0, 0); });
  } else {
    pelvis.rotation.set(0, 0, 0); pelvis.position.y = .88 - flex * .16;
    chest.rotation.set(.32 + flex * .15, 0, lean * .25); head.rotation.set(-.25, 0, 0);
    legs.forEach(({ hip, kn, s }) => { hip.rotation.set(-.55 - flex * .4, 0, s * .03); kn.rotation.set(.85 + flex * .7, 0, 0); });
    arms.forEach(({ sh, el, s, pole }) => { sh.rotation.set(-.55 + Math.sin(t * 2 + s) * .08, 0, s * .22); el.rotation.set(-.75, 0, 0); });
  }
}

export function makeNPCs(T, world, scene, count = 14) {
  const R = rnd(77), byId = Object.fromEntries(world.runs.map(r => [r.id, r]));
  const ROUTES = [
    ['haramia', 'yastrebets_1', 'yastrebets_1_to_gondola_base'],
    ['haramia', 'popangelov', 'lower_traverse_to_express_base', 'express_base_to_yastrebets_1', 'yastrebets_1_to_gondola_base'],
    ['haramia', 'yastrebets_3', 'lower_traverse_to_express_base', 'express_base_to_yastrebets_1', 'yastrebets_1_to_gondola_base'],
    ['popangelov'], ['yastrebets_3'], ['markudjik_3'], ['markudjik_2b'], ['markudjik_1'], ['suhar'], ['fonfon', 'yastrebets_1'],
  ].map(ids => { const pts = []; for (const id of ids) { const r = byId[id]; if (!r) continue; for (const p of r.pts) pts.push({ x: p[0], z: p[2], w: r.w }); } const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)); return { pts, s, L: s[s.length - 1] }; }).filter(r => r.L > 200);
  const npcs = [];
  for (let i = 0; i < count; i++) {
    const f = figure(R, R() < .45); scene.add(f.fig);
    const route = ROUTES[i % ROUTES.length];
    npcs.push({ f, route, d: R() * route.L, v: 7 + R() * 5, ph: R() * 6.28, freq: .35 + R() * .3, amp: .25 + R() * .35, prev: new THREE.Vector3(), lean: 0, yaw: 0 });
  }
  const at = (r, d) => { let i = 1; while (i < r.s.length - 1 && r.s[i] < d) i++; const a = r.pts[i - 1], b = r.pts[i], t = (d - r.s[i - 1]) / ((r.s[i] - r.s[i - 1]) || 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, w: a.w, dx: b.x - a.x, dz: b.z - a.z }; };
  const tmp = new THREE.Vector3();
  function update(dt, t, player) {
    for (const n of npcs) {
      const r = n.route; n.d += n.v * dt;
      if (n.d > r.L) { n.d = 0; n.v = 7 + Math.random() * 5; }
      const c = at(r, n.d), L = Math.hypot(c.dx, c.dz) || 1, nx = -c.dz / L, nz = c.dx / L;
      const o = Math.sin(t * n.freq * 2 + n.ph) * c.w * n.amp;
      let x = c.x + nx * o, z = c.z + nz * o;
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
export function dress(f, jacket, pants) { f.chest.children[0].material = M(jacket, .6); f.chest.traverse(o => { if (o.isMesh && o.material.color && o.geometry.type === 'TorusGeometry') o.material = f.chest.children[0].material; }); f.arms.forEach(a => a.sh.traverse(o => { if (o.isMesh && o.geometry.type === 'CapsuleGeometry') o.material = f.chest.children[0].material; })); if (pants) { const pm = M(pants, .75); f.legs.forEach(l => l.hip.traverse(o => { if (o.isMesh && o.geometry.type === 'CapsuleGeometry') o.material = pm; })); } }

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
      const a = i / n * Math.PI * 2 + R() * .4, r = .85 + R() * .25, x = gx + Math.cos(a) * r, z = gz + Math.sin(a) * r;
      f.fig.position.set(x, T.heightAt(x, z), z); f.fig.rotation.y = Math.atan2(gx - x, gz - z) + (R() - .5) * .3; scene.add(f.fig);
      // stand-up pose
      f.pelvis.rotation.set(0, 0, 0); f.pelvis.position.y = .9; f.chest.rotation.set(.04, 0, 0);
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
