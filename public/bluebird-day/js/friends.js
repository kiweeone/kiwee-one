// Ride together: up to four players in one private room. Each phone runs its own mountain (own skiers, bear, flakes) and only tells the
// others where its rider is and how he stands; nobody bumps into anybody. Friends are extra riders, drawn a moment behind.
// Every pair tries to open a direct line; whoever can't be reached directly gets the same news through the room on the server.
import * as THREE from 'three';
import { joinRoom } from './net.js';
import { makeLink } from './direct.js';
const V3 = THREE.Vector3, Q = THREE.Quaternion, AL = 'abcdefghjkmnpqrstuvwxyz23456789', RATE = 125, FAST = 50, GONE = 9000, MAX = 4;
export const COLORS = ['#1640c8', '#0f7a6b', '#a3195b'];   // one for each friend: name tag, map, meeting point
export const newRoom = () => [...crypto.getRandomValues(new Uint8Array(10))].map(b => AL[b % AL.length]).join('');
export const okRoom = r => /^[a-z0-9]{8,16}$/.test(r || '');
const WHO = ['maya', 'viktor', 'nia', 'zhelyo'], MODES = ['ride', 'walk', 'sit', 'stand', 'drag', 'lift', 'cabin', 'cocoa', 'title', 'away', 'wave', 'bus', 'dance'], ROUTES = ['yastrebets', 'markudjik', 'sitnyakovo', 'musala', 'park'], GRABS = ['indy', 'nose', 'tail', 'method'];
// numbers of the pose that change smoothly, and the yes / no ones
const NUM = ['edge', 'airT', 'charge', 'tuck', 'ftuck', 'brake', 'grab', 'flip', 'spin', 'wipe', 'pl', 'pu', 'pt', 'lookAt', 'lean', 'crouch', 'walkPh', 'dnc'], BIT = ['air', 'switch', 'pk', 'onPiste', 'inPipe', 'onRoof'];
const r2 = v => Math.round((+v || 0) * 100) / 100, r3 = v => Math.round((+v || 0) * 1000) / 1000, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function makeFriends({ url, key, T, scene, cam, rider, input, where, name, load, puff, on, ws = .5, direct = true }) {
  let me; try { me = sessionStorage.getItem('bbd-id'); } catch (_) {} if (!okRoom(me)) { me = newRoom(); try { sessionStorage.setItem('bbd-id', me); } catch (_) {} }
  let host = false, net = null, room = '', netState = '', full = false, openedAt = 0, lastNet = 0, keyNet = '', lastDir = 0, keyDir = '', lastHello = 0; const peers = new Map(), pool = [], all = () => [...peers.values()].sort((a, b) => a.slot - b.slot);

  // ---------- telling the friend about us ----------
  const hello = (to = '', ask = 0) => { if (!to) lastHello = performance.now(); if (net) net.send('hi', { i: me, n: name(), w: rider.who, c: host ? 1 : 0, to, a: ask }); };
  function pack() {
    const w = where(), S = rider.S, rt = rider.root, tl = rider.tilt, still = w.paused;
    return { i: me, t: Math.round(performance.now()), n: name(), w: WHO.indexOf(rider.who), m: MODES.indexOf(w.mode), r: ROUTES.indexOf(w.route), z: still ? 1 : 0,
      p: w.p.toArray().map(r2), q: rt.quaternion.toArray().map(r3), k: [tl.rotation.x, tl.rotation.z, tl.position.y, tl.position.z].map(r3), v: still ? [0, 0, 0] : S.vel.toArray().map(r2), h: r2(wrap(S.h)), e: r2(still ? 0 : input.steer),
      d: NUM.map(k => r2(S[k])), b: BIT.reduce((a, k, i) => a | (S[k] ? 1 << i : 0), 0) | (S.rail ? 64 : 0) | (S.pow > .5 ? 128 : 0) | (S.still ? 256 : 0), f: Math.sign(S.flipDir || 0), g: GRABS.indexOf(S.grabType), ...(S.bp ? { j: r2(S.bp) } : {}), u: S.pm || '', c: host ? 1 : 0, ...(w.lobby ? { l: ROUTES.indexOf(w.lobby.run), y: w.lobby.here ? 1 : 0 } : {}), ...(w.off ? { o: [w.off.position.x, w.off.position.y, w.off.position.z, w.off.rotation.y].map(r2) } : {}) };
  }
  function tell(now) {
    if (!net || full) return; if (!peers.size) { if (now - lastHello > 4000) hello('', 1); return; }   // nobody there yet: only say hello now and then
    if (now - lastHello > 12000) hello('', 0);   // so that everyone knows of everyone, even if a message got lost
    let viaNet = false, viaDir = false; for (const p of peers.values()) { if (p.link && p.link.open) viaDir = true; if (!(p.link && p.link.open && p.ack && now - p.hd < 1600) && !(p.st && p.st.mode === 'away')) viaNet = true; }
    const dueN = viaNet && now - lastNet >= (peers.size > 2 ? 200 : RATE) - 6, dueD = viaDir && now - lastDir >= FAST - 6; if (!dueN && !dueD) return;
    const m = pack(), k = m.m + m.p.join() + m.q.join() + m.k.join() + m.z + m.w + m.n + m.r + (m.o || '') + m.c + m.l + m.y; m.x = []; for (const p of peers.values()) if (now - p.hd < 1600) m.x.push(p.id);   // x: whom I hear directly
    if (dueD && (k !== keyDir || now - lastDir > 900)) { const t = JSON.stringify(['at', m]); for (const p of peers.values()) if (p.link) p.link.send(t); lastDir = now; keyDir = k; }   // standing still: once a second is enough
    if (dueN && (k !== keyNet || now - lastNet > 900) && net.send('at', m)) { lastNet = now; keyNet = k; } }

  // ---------- hearing from the friend ----------
  const num = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite), okName = n => /^[A-Z0-9]{3}$/.test(n) ? n : '';
  function hear(ev, m, via) {
    if (!m || !okRoom(m.i) || m.i === me || via && m.i !== via) return; const now = performance.now(); let F = peers.get(m.i);
    if (ev === 'full') { if (m.to === me && (!peers.size || now - openedAt < 6000)) { for (const p of all()) lose(p, ''); full = true; net.close(); net = null; netState = ''; on.change(); on.full(); } return; }
    if (ev === 'bye') { if (F) lose(F, 'left'); return; }
    if (ev === 'rtc') { if (F && m.to === me && F.link) F.link.take(m.d); return; }
    if (!F && ev !== 'hi') { if (now - (asked[m.i] || 0) > 1500) { asked[m.i] = now; hello(m.i, 1); } return; }   // someone is riding here: ask first, the ride may be full
    if (!F) { if (peers.size >= MAX - 1) { const old = all().find(p => now - p.heard > 5000 && !(p.st && p.st.mode === 'away')); if (!old) { net.send('full', { i: me, to: m.i }); return; } lose(old, ''); }
      let slot = 0; while (all().some(p => p.slot === slot)) slot++;
      F = { id: m.i, slot, color: COLORS[slot], name: okName(m.n), who: WHO.includes(m.w) ? m.w : '', host: !!m.c, q: [], off: null, jit: 40, gap: RATE, lt: -1, late: 0, heard: now, hd: -1e9, ack: false, st: null, live: false, body: null, gear: null, left: null, leftKey: '', lastTag: '', tagT: 0, said: 0 }; F.tag = makeTag(F.color); peers.set(F.id, F); keyNet = keyDir = '';
      const id = F.id; if (direct) F.link = makeLink({ lead: me < id, signal: d => net && net.send('rtc', { i: me, to: id, d }), onMsg: (e, x) => hear(e, x, id), onState: v => { keyDir = ''; on.change(); } });
      on.met(F); on.change(); }
    F.heard = now; if (via) F.hd = now; if (m.n !== undefined) { const n = okName(m.n); if (n !== F.name) { F.name = n; F.tag.dirty = true; on.change(); } }
    if (m.c !== undefined && F.host !== !!m.c) { F.host = !!m.c; on.change(); }
    if (ev === 'go') { if (ROUTES[m.r]) on.go(ROUTES[m.r]); return; }
    if (ev === 'hi') { if (WHO.includes(m.w)) F.who = m.w; if (m.a && (!m.to || m.to === me) && now - F.said > 500 || !F.said) { F.said = now; hello(m.i, 0); } return; }
    if (ev !== 'at' || !Number.isFinite(m.t) || m.t <= F.lt && F.lt - m.t < 2000 || !num(m.p, 3) || !num(m.q, 4) || !num(m.k, 4) || !num(m.v, 3) || !num(m.d, NUM.length) || m.o !== undefined && !num(m.o, 4) || !MODES[m.m]) return;
    if (m.t <= F.lt) { F.q.length = 0; F.off = null; } else if (m.t - F.lt < 400) F.gap += (m.t - F.lt - F.gap) * .12; F.lt = m.t; F.ack = Array.isArray(m.x) && m.x.includes(me);   /* their page was loaded again: a new clock */ F.who = WHO[m.w] || 'maya';
    // their clock against ours: the quickest message shows the true difference, the slower ones show how uneven the line is
    const o = now - m.t; F.late = F.off !== null && o - F.off > 900 ? F.late + 1 : 0; if (F.late > 5) { F.off = null; F.late = 0; F.q.length = 0; }   // their clock stood still while the phone slept
    F.off = F.off === null || o < F.off ? o : F.off + Math.min(.6, (o - F.off) * .01); F.jit += ((o - F.off) - F.jit) * ((o - F.off) > F.jit ? .25 : .02);
    F.q.push(m); if (F.q.length > 40) F.q.shift(); const was = F.st; F.st = { mode: MODES[m.m], route: ROUTES[m.r] || '', paused: !!m.z, run: ROUTES[m.l] || '', here: !!m.y, who: F.who }; if (!was || was.run !== F.st.run || was.here !== F.st.here || was.who !== F.who || was.mode !== F.st.mode || was.route !== F.st.route || was.paused !== F.st.paused) { F.tag.dirty = true; on.change(); }
  }
  const asked = {};
  function dress(F) {   // a friend's body is fetched when there is someone to wear it, and again if that failed; bodies of people who left are used again
    if (F.body || F.loading || performance.now() < (F.dressT || 0)) return; F.dressT = performance.now() + 5000; const w = F.who || 'maya', i = Math.max(0, pool.findIndex(b => b.who === w)), old = pool.splice(i, 1)[0];
    F.loading = (old ? old.dress(w).then(() => old) : load(w)).then(b => { F.loading = null; b.root.visible = b.root2.visible = b.mug.visible = false; b.S.gnd = (x, z) => T.heightAt(x, z); if (!peers.has(F.id) || peers.get(F.id) !== F) return pool.push(b); F.body = b; F.gear = null; }).catch(e => { console.warn(e); F.loading = null; }); }
  function lose(F, why) { if (peers.get(F.id) !== F) return; peers.delete(F.id); if (F.link) F.link.close(); hide(F); scene.remove(F.tag); F.tag.material.map.dispose(); F.tag.material.dispose(); if (F.body) pool.push(F.body); keyNet = keyDir = ''; on.change(); if (why) on.gone(F, why); }
  // off the board or the skis (looking at the view, sitting with the yeti): their gear stands in the snow where they left it
  const leave = (F, o) => { const k = o ? F.body.who + o.join() : ''; if (k === F.leftKey) return; F.leftKey = k; if (F.left) scene.remove(F.left); F.left = null; if (o) { F.left = F.body.planted(); F.left.position.set(o[0], o[1], o[2]); F.left.rotation.y = o[3]; scene.add(F.left); } };
  const hide = F => { if (F.body) { F.body.root.visible = false; leave(F, null); } F.tag.visible = false; };

  // ---------- drawing the friend ----------
  const makeTag = color => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); s.center.set(.5, 0); s.renderOrder = 50; s.visible = false; scene.add(s);
    s.write = (a, b) => { const g = c.getContext('2d'); g.clearRect(0, 0, 512, 128); g.font = '900 54px Inter, -apple-system, Helvetica, sans-serif'; const wa = g.measureText(a).width; g.font = '800 46px Inter, -apple-system, Helvetica, sans-serif'; const wb = b ? g.measureText(b).width + 18 : 0, w = Math.min(508, wa + wb + 48), x = 256 - w / 2;
      g.fillStyle = color; g.fillRect(x, 10, w, 84); g.beginPath(); g.moveTo(238, 94); g.lineTo(274, 94); g.lineTo(256, 116); g.fill(); g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = '900 54px Inter, -apple-system, Helvetica, sans-serif'; g.fillText(a, x + 24, 55); if (b) { g.fillStyle = '#C8F169'; g.font = '800 46px Inter, -apple-system, Helvetica, sans-serif'; g.fillText(b, x + 24 + wa + 18, 56); } t.needsUpdate = true; };
    s.dirty = true; return s; };
  const pos = new V3(), vel = new V3(), q0 = new Q(), q1 = new Q(), look = new V3(), to = new V3(), steer = { steer: 0 };
  const metres = d => (d /= ws) < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km';   // the mountain is built at half size, distances are the real ones
  const A2 = (a, b, k, i) => a[i] + (b[i] - a[i]) * k;
  let tick = 0; function update(dt) { const now = performance.now(); tick++; tell(now); for (const F of all()) draw(F, dt, now); }
  function draw(F, dt, now) {
    const body = F.body, tag = F.tag; if (now - F.heard > (F.st && F.st.mode === 'away' ? 120000 : GONE)) return lose(F, 'lost'); if (!body) dress(F);
    if (!F.q.length || F.off === null) return hide(F);
    const back = Math.min(420, F.gap * 1.25 + F.jit * 1.6 + 15); F.back = F.back ? F.back + (back - F.back) * Math.min(1, dt * .8) : back; const t = now - F.off - F.back, L = F.q; while (L.length > 2 && L[1].t <= t) L.shift();
    let a = L[0], b = L[1] || a, k = b.t > a.t ? Math.max(0, (t - a.t) / (b.t - a.t)) : 0, over = 0; if (k > 1 || a === b) { over = Math.min(.3, Math.max(0, (t - b.t) / 1000)); k = 1; }   // nothing newer has come: glide on for a moment, then wait
    if (b.t - a.t > 700 && t < b.t) k = t < b.t - F.gap ? 0 : 1 - (b.t - t) / F.gap;   // stood still in between
    const jump = Math.hypot(b.p[0] - a.p[0], b.p[2] - a.p[2]) > 12 + Math.hypot(...b.v) * (b.t - a.t) / 700; if (jump) { a = b; k = 1; }
    const S = b.m === a.m || k > .5 ? b : a, mode = MODES[S.m];
    vel.set(A2(a.v, b.v, k, 0), A2(a.v, b.v, k, 1), A2(a.v, b.v, k, 2)); pos.set(A2(a.p, b.p, k, 0), A2(a.p, b.p, k, 1), A2(a.p, b.p, k, 2)); if (over && b.t > a.t) { const u = over * 1000 / (b.t - a.t); pos.x += (b.p[0] - a.p[0]) * u; pos.y += (b.p[1] - a.p[1]) * u; pos.z += (b.p[2] - a.p[2]) * u; if (!(b.b & 1)) pos.y = Math.max(pos.y, T.heightAt(pos.x, pos.z)); }
    F.pos = F.pos || new V3(); F.pos.copy(pos); F.vel = (F.vel || new V3()).copy(vel); F.h = S.h; F.mode = mode; const dist = F.dist = pos.distanceTo(cam.position), me0 = rider.root.position, far = Math.hypot(pos.x - me0.x, pos.z - me0.z); F.far = far; F.live = mode !== 'title' && mode !== 'away';
    if (!F.live) return hide(F);
    const shown = body && ['ride', 'walk', 'stand', 'drag', 'cocoa', 'wave', 'dance'].includes(mode) && dist < 900; look.copy(pos).sub(cam.position); const front = look.dot(cam.getWorldDirection(to)) > -4;
    if (body) { body.root.visible = !!shown && front; if (!shown) leave(F, null);
      if (shown && (front || dist < 30)) { const D = body.S; const w = WHO[S.w] || 'maya'; if (body.who !== w && F.dressing !== w) { const f = F; f.dressing = w; body.dress(w).then(() => { f.gear = null; f.dressing = ''; }, () => { setTimeout(() => { f.dressing = ''; }, 4000); }); }
        D.mode = mode === 'cocoa' || mode === 'dance' ? 'stand' : mode === 'drag' ? 'ride' : mode; leave(F, S.o || null); const on = !S.o && mode !== 'cocoa' && mode !== 'dance'; if (F.gear !== on) { F.gear = on; body.setGear(on); } D.still = !!(S.b & 256);
        D.pos.copy(pos); D.vel.copy(vel); D.h = S.h; NUM.forEach((n, i) => { D[n] = n === 'pu' || n === 'spin' || n === 'walkPh' || n === 'pt' ? (Math.abs(b.d[i] - a.d[i]) > .5 && n === 'pu' ? S.d[i] : A2(a.d, b.d, k, i)) : A2(a.d, b.d, k, i); }); BIT.forEach((n, i) => { D[n] = !!(S.b & 1 << i); });
        D.rail = S.b & 64 ? { side: 0 } : null; D.pow = S.b & 128 ? 1 : 0; D.flipDir = S.f; D.grabType = GRABS[S.g] || 'indy'; D.bp = Number.isFinite(S.j) ? Math.max(-1, Math.min(1, S.j)) : 0; D.pm = ['un', 'go', 'in'].includes(S.u) ? S.u : null;
        body.root.position.copy(pos); body.root.quaternion.copy(q0.fromArray(a.q)).slerp(q1.fromArray(b.q), k).normalize();
        const tl = body.tilt; tl.rotation.set(a.k[0] + wrap(b.k[0] - a.k[0]) * k, 0, a.k[1] + wrap(b.k[1] - a.k[1]) * k); tl.position.set(0, A2(a.k, b.k, k, 2), A2(a.k, b.k, k, 3)); if (D.wipe > 0) { D.spin = S.d[NUM.indexOf('spin')]; body.fallen(); }
        steer.steer = a.e + (b.e - a.e) * k; F.dt = (F.dt || 0) + dt; if (dist < 260 && (dist < 60 || (tick + F.slot) % 3 === 0)) { body.pose(Math.max(F.dt, 1e-3), steer); F.dt = 0; }   // far away every third picture is enough
        const sp = Math.hypot(vel.x, vel.z), ed = Math.abs(D.edge); if (mode === 'ride' && !D.air && !D.rail && !D.onRoof && dist < 90 && sp > 2.5) { const n = Math.floor(Math.min(8, sp * (.04 + Math.max(0, ed - .12) * 1.5 + D.brake * 1.6) * dt * 30) + Math.random()); if (n) { const tx = vel.x / sp, tz = vel.z / sp, sg = Math.sign(D.edge || 1); puff(look.set(pos.x - tx * .45 - tz * .3 * sg, pos.y, pos.z - tz * .45 + tx * .3 * sg), to.set(tx * sp * .34 - tz * sg * (1 + ed * 5) * Math.min(1.3, sp / 9), .7 + ed * 2.6, tz * sp * .34 + tx * sg * (1 + ed * 5) * Math.min(1.3, sp / 9)), n, 1.1, .95, .5 + ed * .4); } } } }
    // the name over the head: always the same size on the screen, with the distance once they are away from you
    F.tagT -= dt; const note = F.st.paused ? 'paused' : mode === 'lift' || mode === 'sit' || mode === 'drag' ? 'on the lift' : mode === 'cabin' ? 'in the gondola' : mode === 'bus' ? 'on the ski bus' : mode === 'dance' ? 'dancing' : mode === 'cocoa' ? '☕' : far > 30 ? metres(far) : '', txt = (F.name || 'Friend') + '|' + note;
    if (txt !== F.lastTag && F.tagT <= 0 || tag.dirty) { F.lastTag = txt; F.tagT = .4; tag.dirty = false; tag.write(F.name || 'Friend', note); }
    const s = Math.max(1.1, dist * .21) * Math.tan(cam.fov * Math.PI / 360) * (innerHeight > innerWidth ? 1 : 1.15); tag.visible = front && dist > 1.5; tag.scale.set(s * 1.7, s * 1.7 / 4, 1); tag.position.copy(pos); tag.position.y += (shown ? 2 : 1.2) + dist * .004; }

  const leader = () => { const a = [...all().map(p => ({ id: p.id, h: p.host, p })), { id: me, h: host, p: null }].sort((x, y) => y.h - x.h || (x.id < y.id ? -1 : 1)); return a[0].p; };   // whoever sent the invitation; null: that is us
  return {
    update, metres, max: MAX, get room() { return room; }, get list() { return all(); }, get friend() { return all()[0] || null; }, get state() { return full ? 'full' : netState; }, get why() { return net ? net.why : ''; }, get id() { return me; },
    get rank() { return all().filter(p => p.id < me).length; },   // at the start of a run everyone stands side by side
    get host() { return host; }, get leader() { return leader(); }, get captain() { return !leader(); },   // the one who sent the invitation picks the run
    go(r) { const m = { i: me, r: ROUTES.indexOf(r) }, t = JSON.stringify(['go', m]); for (const p of all()) if (p.link) p.link.send(t); return !!net && net.send('go', m); },
    open(r, mine) { if (net) net.close(); for (const p of all()) lose(p, ''); room = r; try { if (mine) sessionStorage.setItem('bbd-host', r); host = mine || sessionStorage.getItem('bbd-host') === r; } catch (_) { host = !!mine; } full = false; openedAt = performance.now(); net = joinRoom({ url, key, room, onMsg: hear, onState: s => { netState = s; if (s === 'open') hello('', 1); on.change(); } }); on.change(); },
    sayBye() { if (net) net.send('bye', { i: me }); },
    away() { if (net && peers.size) { const m = pack(); m.m = MODES.indexOf('away'); net.send('at', m); const t = JSON.stringify(['at', m]); for (const p of all()) if (p.link) p.link.send(t); } }, wake() { if (net) { net.wake(); keyNet = keyDir = ''; hello('', 1); for (const p of all()) { p.heard = performance.now(); if (p.link) p.link.kick(); } } },
    leave() { if (net) { net.send('bye', { i: me }); net.close(); } net = null; netState = ''; room = ''; full = false; for (const p of all()) lose(p, ''); on.change(); } };
}
