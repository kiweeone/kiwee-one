import * as THREE from 'three';
import { cloth, piece, part, plank, watch } from './cast.js';
const rnd = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const M = (c, r = .7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const PALETTE = [['#2b63a8', '#23242b'], ['#d9a92f', '#2f3542'], ['#2f8f77', '#22262d'], ['#5d3a94', '#d9d9de'], ['#d8d2c4', '#33425c'], ['#c9566f', '#25252c'], ['#2c2d32', '#7d2f2f'], ['#2a8fae', '#e2e2e2'], ['#b34d22', '#31402f'], ['#e9eaec', '#2f5f9e'], ['#6d7a3a', '#2b2a28'], ['#1f3b57', '#b9a488']];
const SKIN = ['#e8bfa0', '#d9a27a', '#c48a63', '#f0cdb4', '#a86e4b'];

const HAIR = ['#2a1b12', '#17120f', '#5b3a22', '#a37a45', '#c9a468', '#7a3318', '#8d8a86'], WOOL = ['#c23b2e', '#21476b', '#e0a528', '#1f1f24', '#e9e3d6', '#2c6b57', '#8a4a7d', '#d9d9dc'];
const pickC = (R, a) => a[(R() * a.length) | 0];
// A person made of clothes: pelvis > chest > head and arms, hips > knees. The joints are what the poses and the riding move.
// o.hat: 'helmet' (riding), 'wool' (standing or sitting around), or nothing for a mix of both
function figure(R, board, o = {}) {
  const [jc, pc] = PALETTE[(R() * PALETTE.length) | 0], skinC = SKIN[(R() * SKIN.length) | 0], w = R() < .45, puffy = R() < .4, q = puffy ? 'B' : 'A', jm = cloth(jc, puffy ? .5 : .72), pm = cloth(pc, .82), skin = cloth(skinC, .62), dark = cloth(pickC(R, ['#17171b', '#24262c', '#2e2420']), .7), bootM = cloth(pickC(R, ['#1b1b1f', '#e9e9ea', '#2b2f38', '#b3271f']), .42), hc = pickC(R, HAIR);
  const slim = (w ? .87 : .95) + R() * .12, tall = (w ? .93 : .97) + R() * .08, fig = new THREE.Group(), pelvis = new THREE.Group(); pelvis.position.y = .87; fig.add(pelvis); fig.scale.set(slim, tall, slim);
  pelvis.add(piece('m.seat', pm, 'pants'));
  const chest = new THREE.Group(); pelvis.add(chest); chest.add(piece('m.jacket' + q, jm, 'jacket'), piece('m.trim' + q, TRIM));
  if (R() < .45) chest.add(piece('m.hood', jm, 'jacket')); else if (R() < .45) chest.add(piece('m.pack', cloth(pickC(R, ['#1d1f24', '#2f5f9e', '#5b4632', '#a3352a', '#3f5a3a']), .75)));
  const head = new THREE.Group(); head.position.y = .72; chest.add(head); head.add(piece(w ? 'm.faceF' : 'm.faceM', skin)); if (w) head.scale.setScalar(.96);
  if (R() < .55) head.add(piece('m.gaiter', cloth(R() < .4 ? jc : pickC(R, WOOL), .95)));
  const wool = o.hat === 'wool' ? R() < .72 : false;
  if (w && R() < .8) { const h = part('m.hairL', { rough: .7, fur: [.05, 170, 1.1] }); tintHair(h, hc); head.add(h); } 
  if (wool) { const bc = pickC(R, WOOL); head.add(piece('m.beanie', cloth(bc, .98))); if (!w) { const h = part('m.hairS', { rough: .8, fur: [.05, 200, .9] }); tintHair(h, hc); head.add(h); } if (R() < .5) head.add(part('m.pom', { rough: 1, fur: [.03, 230, .1] })); }
  else head.add(piece('m.helmet', cloth(R() < .3 ? jc : pickC(R, ['#f2f2f2', '#17171a', '#2a2d33', '#d9d2c2', '#2a6ad6', '#c4511f']), .34)), piece('m.vents', TRIM));
  const eyes = () => { for (const s of [-1, 1]) { const e = new THREE.Mesh(EYE, EYEM); e.position.set(s * .031, .0145, .0685); head.add(e); } };
  if (!wool) { const g = new THREE.Group(), lens = new THREE.MeshStandardMaterial({ color: pickC(R, ['#ff8a1e', '#2d7cff', '#7c4dff', '#ffc53a', '#3fd0b0', '#22252b']), roughness: .09, metalness: .55, envMapIntensity: 1.6 }); lens.emissive.copy(lens.color).multiplyScalar(.12); g.add(piece('m.goggles', dark), piece('m.lens', lens)); head.add(g); if (o.hat === 'wool' && R() < .75) { g.rotation.x = -.62; g.position.set(0, .038, -.004); eyes(); } }
  else if (R() < .4) { const sg = new THREE.MeshStandardMaterial({ color: '#0d0d10', roughness: .1, metalness: .4 }); for (const s of [-1, 1]) { const l = new THREE.Mesh(LENS, sg); l.position.set(s * .031, .013, .083); l.rotation.y = s * .22; head.add(l); const t = new THREE.Mesh(TEMPLE, sg); t.position.set(s * .068, .018, .035); t.rotation.y = s * .12; head.add(t); } }
  else eyes();
  const arms = []; for (const s of [-1, 1]) { const sh = new THREE.Group(); sh.position.set(s * .19, .465, 0); chest.add(sh); sh.add(piece('m.up' + q, jm, 'jacket')); const el = new THREE.Group(); el.position.y = -.28; sh.add(el); el.add(piece('m.fo' + q, jm, 'jacket')); const gl = piece('m.glove', dark); gl.scale.x = -s; el.add(gl); arms.push({ sh, el, s }); }
  for (const a of arms) if (a.s > 0) a.el.children[1].material = a.el.children[1].material;
  const legs = []; for (const s of [-1, 1]) { const hip = new THREE.Group(); hip.position.set(s * .088, -.05, 0); pelvis.add(hip); hip.add(piece('m.thigh', pm, 'pants')); const kn = new THREE.Group(); kn.position.y = -.39; hip.add(kn); kn.add(piece('m.shin', pm, 'pants')); const b = piece('m.boot', bootM); b.scale.x = s; kn.add(b); legs.push({ hip, kn, s }); }
  fig.traverse(m => { if (m.isMesh && m.scale.x < 0) { m.material = m.material.clone(); m.material.side = THREE.DoubleSide; } });
  // equipment
  const gear = new THREE.Group(); fig.add(gear); const a = pickC(R, ['#ffffff', '#1d1d1f', '#e43b2c', '#2a6ad6', '#f6d64a', '#1fa38a']), b = pickC(R, ['#1d1d1f', '#f4f4f4', '#ff7a2f', '#123a6b', '#d9376e']);
  if (board) {
    const g = plank(1.55, .3, .25, .3, .1, .1, (u, v) => Math.abs(u - .5) < .1 ? b : (u * 3 + v * .35) % 1 < .16 ? b : a), bd = new THREE.Mesh(g, cloth('#ffffff', .35)); bd.castShadow = true; bd.position.y = .006; gear.add(bd);
    for (const z of [-.25, .25]) { const d = new THREE.Mesh(BIND, DARK); d.position.set(0, .035, z); gear.add(d); const h = new THREE.Mesh(HIGH, DARK); h.position.set(-.115, .1, z); gear.add(h); }
  } else {
    const g = plank(1.72, .118, .078, .105, .025, .14, (u, v) => u > .82 ? b : Math.abs(v) > .72 ? b : u > .3 && u < .42 ? '#2a2b2f' : a), sm = cloth('#ffffff', .35);
    for (const s of [-1, 1]) { const ski = new THREE.Mesh(g, sm); ski.position.set(s * .12, .006, .05); ski.castShadow = true; gear.add(ski); { const d = new THREE.Mesh(TOE, DARK); d.position.set(s * .12, .024, .06); gear.add(d); } }
    for (const m of arms) { const pole = new THREE.Group(); const t = new THREE.Mesh(SHAFT, POLE); t.castShadow = true; const gr = new THREE.Mesh(GRIP, DARK); gr.position.y = .5; const bk = new THREE.Mesh(BASKET, DARK); bk.position.y = -.5; pole.add(t, gr, bk); pole.position.set(0, -.8, .19); pole.rotation.x = .35 - .72; pole.position.set(0, -.5, 0); pole.rotation.x = .35; m.el.add(pole); m.pole = pole; }
  }
  watch(fig); return { fig, pelvis, chest, head, arms, legs, gear, board, hands: true, cols: { jacket: jc, pants: pc } };
}
const EYE = new THREE.SphereGeometry(.0128, 12, 9), EYEM = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#e2dbd3'; g.fillRect(0, 0, 64, 32); g.fillStyle = '#4a3322'; g.beginPath(); g.ellipse(16, 16, 5.6, 7.6, 0, 0, 7); g.fill(); g.fillStyle = '#0c0806'; g.beginPath(); g.ellipse(16, 16, 2.7, 3.6, 0, 0, 7); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.offset.x = .0; return new THREE.MeshStandardMaterial({ map: t, roughness: .12 }); })();
const LENS = new THREE.SphereGeometry(.024, 14, 10); LENS.scale(1, .78, .28); const TEMPLE = new THREE.BoxGeometry(.004, .008, .09), DARK = M('#1a1b1f', .55), POLE = M('#c9ccd2', .35, .6), SHAFT = new THREE.CylinderGeometry(.0085, .006, 1.12, 7), GRIP = new THREE.CapsuleGeometry(.016, .1, 3, 8), BASKET = new THREE.CylinderGeometry(.045, .03, .012, 12), BIND = new THREE.BoxGeometry(.24, .03, .13), HIGH = new THREE.BoxGeometry(.014, .13, .1), TOE = new THREE.BoxGeometry(.066, .022, .4), TRIM = cloth('#131316', .5), HM = {};
function tintHair(h, c) { for (const m of [h, h.children[0]]) { const k = m.material.uuid + c; if (!HM[k]) { HM[k] = m.material.clone(); HM[k].onBeforeCompile = m.material.onBeforeCompile; HM[k].customProgramCacheKey = m.material.customProgramCacheKey; HM[k].color.set(c); } m.material = HM[k]; } }
export { figure, rnd };
// recolour a figure's jacket (used for the ski patrol and the injured skier)
export function dress(f, jacket, pants) { f.cols = { jacket, pants: pants || f.cols.pants }; const jm = cloth(jacket, .66), pm = pants ? cloth(pants, .8) : null; f.fig.traverse(o => { if (!o.isMesh) return; if (o.userData.part === 'jacket') o.material = jm; else if (pm && o.userData.part === 'pants') o.material = pm; }); }

// ---------- après-ski crowd: little groups standing and chatting at the bottom ----------
export function makeCrowd(T, scene, spots) {
  const R = rnd(4242), people = [];
  const cupM = M('#f3efe6', .5), bevM = M('#5a3221', .3);
  for (let [gx, gz, n] of spots) {
    for (let k = 0; k < 15 && T.sample(T.groom, gx, gz) > 20; k++) gx += 3;   // never stand on a piste
    const gy = T.heightAt(gx, gz), speaker0 = (R() * n) | 0;
    for (let i = 0; i < n; i++) {
      const board = R() < .5, f = figure(R, board, { hat: 'wool' }); const gear = f.fig.children[1]; f.fig.remove(gear);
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
      const gc = '#' + gm.color.getHexString();
      if (board) { const bd = new THREE.Mesh(plank(1.5, .3, .25, .3, .1, .1, (u, v) => (u * 2.5 + v * .4) % 1 < .2 ? '#1b1b1f' : gc), cloth('#ffffff', .35)); bd.position.set(x + out.x + tan.x, f.fig.position.y + .6, z + out.z + tan.z); bd.rotation.set(-Math.PI / 2 - .1, 0, 0); bd.rotation.order = 'YXZ'; bd.rotation.y = a; bd.castShadow = true; scene.add(bd); }
      else for (const k of [-.055, .055]) { const sk = new THREE.Mesh(plank(1.7, .118, .078, .105, .025, .14, (u, v) => u > .82 || Math.abs(v) > .72 ? '#1b1b1f' : gc), cloth('#ffffff', .35)); sk.position.set(x + out.x + tan.x + Math.cos(a) * k, f.fig.position.y + .72, z + out.z + tan.z - Math.sin(a) * k); sk.rotation.order = 'YXZ'; sk.rotation.set(-Math.PI / 2 - .06, a, 0); sk.castShadow = true; scene.add(sk); }
      // some hold a drink
      let cup = null; if (R() < .45) { cup = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(.04, .034, .1, 12), cupM), top = new THREE.Mesh(new THREE.CylinderGeometry(.036, .036, .005, 12), bevM); top.position.y = .048; cup.add(c, top); cup.position.set(0, -.34, .03); f.arms[1].el.add(cup); }
      people.push({ f, cup, ph: R() * 6.28, sp: .7 + R() * .6, talk: i === speaker0, grp: people.length - i, i, n, yaw0: f.fig.rotation.y });
    }
  }
  let swapT = 0;
  function update(dt, t, near, me) {
    if (!near) return;
    swapT -= dt; if (swapT < 0) { swapT = 2.5 + Math.random() * 3; for (let g = 0; g < people.length;) { const n = people[g].n, s = (Math.random() * n) | 0; for (let i = 0; i < n; i++) people[g + i].talk = i === s; g += n; } }
    for (const p of people) {
      const { f } = p, w = t * p.sp + p.ph;
      f.pelvis.rotation.z = Math.sin(w * .6) * .03; f.chest.rotation.y = Math.sin(w * .4) * .12;
      let look = Math.sin(w * .5) * .35; const md = me ? Math.hypot(me.x - f.fig.position.x, me.z - f.fig.position.z) : 99;   // Maya arrives: heads turn, some wave
      if (md < 16) { const r = Math.atan2(me.x - f.fig.position.x, me.z - f.fig.position.z) - f.fig.rotation.y, q = Math.atan2(Math.sin(r), Math.cos(r)); if (Math.abs(q) < 2) look = Math.max(-1.2, Math.min(1.2, q)); if (!p.seen) { p.seen = true; p.wv = p.ph > 3.4 ? 2.4 : 0; } } else if (md > 45) p.seen = false;
      p.hy = (p.hy || 0) + (look - (p.hy || 0)) * Math.min(1, dt * 5); p.wv = Math.max(0, (p.wv || 0) - dt);
      f.head.rotation.set(p.talk ? Math.sin(w * 3) * .06 - .05 : -.08, p.hy, 0);
      f.arms.forEach(({ sh, el, s }, k) => {
        if (p.wv > 0 && k === 0) { sh.rotation.set(0, 0, s * 2.6); el.rotation.set(0, 0, s * Math.sin(t * 9) * .5); return; }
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
    const f = figure(R, false, { hat: 'wool' }); const gear = f.fig.children[1]; f.fig.remove(gear); f.arms.forEach(a => a.pole && a.el.remove(a.pole));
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
