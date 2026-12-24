// The big map: anyone can pick a spot and ride from there. With the private key also a position readout, for checking updates.
const HASH = 'ce02c1022e856d35f49b925e2eb8bb84cc665b52d8174857d297dc2011e91c68';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export async function adminOn() {
  const m = /[#&]admin=([^&]+)/.exec(location.hash); let k = m && decodeURIComponent(m[1]); if (m) history.replaceState(null, '', location.pathname + location.search + location.hash.replace(/([#&])admin=[^&]+&?/, '$1').replace(/[#&]$/, ''));
  try { if (k === 'off') { localStorage.removeItem('bbd-admin'); return false; } k = k || localStorage.getItem('bbd-admin'); } catch (_) {}
  if (!k || !crypto.subtle) return false;
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k)))].map(b => b.toString(16).padStart(2, '0')).join(''); if (h !== HASH) return false;
  try { localStorage.setItem('bbd-admin', k); } catch (_) {} return true;
}
export function makeAdmin({ T, world, park, spawn, pause, S, COL, toast, key }) {
  const st = document.createElement('style'); st.textContent = `
#admB{position:fixed;left:10px;top:50%;z-index:45;border:0;background:#1a1a1a;color:#fff;font:900 13px var(--font);padding:12px 12px;cursor:pointer}#admR{position:fixed;left:10px;top:calc(50% + 48px);z-index:24;font:700 11px/1.4 ui-monospace,Menlo,monospace;color:#1a1a1a;background:rgba(255,255,255,.8);padding:5px 7px;pointer-events:none;white-space:pre}
#adm{position:fixed;inset:0;height:100dvh;z-index:70;background:#dfe8f2;display:none;flex-direction:column}#adm.on{display:flex}#adm canvas{flex:1;min-height:0;width:100%;touch-action:none;cursor:crosshair}
#admT{display:flex;align-items:center;gap:12px;background:#1a1a1a;color:#fff;font:800 15px var(--font);padding:10px 14px}#admT span{flex:1}#admT button{border:0;background:var(--lime);color:#1a1a1a;font:900 14px var(--font);padding:10px 14px;cursor:pointer}
#admP{display:flex;gap:6px;overflow-x:auto;background:#fff;padding:8px 10px;flex:none}#admP button{flex:none;border:0;background:#e8eef5;color:#1a1a1a;font:800 13px var(--font);padding:10px 12px;cursor:pointer;white-space:nowrap}#admP button:hover{background:var(--lime)}`; document.head.appendChild(st);
  const el = (t, id, h = '') => { const e = document.createElement(t); e.id = id; e.innerHTML = h; return e; };
  const btn = el('button', 'admB', '📍 MAP'), read = el('div', 'admR'), box = el('div', 'adm', '<div id="admT"><span id="admI">Tap anywhere to ride from there</span><button id="admX">CLOSE</button></div><div id="admP"></div>'), cv = document.createElement('canvas'); box.appendChild(cv); document.body.append(btn, read, box);
  const G = T.G, g = cv.getContext('2d'), info = box.querySelector('#admI'), RP = { x0: G.x0, z0: G.z0, x1: G.x0 + T.W, z1: G.z0 + T.D };
  // shaded relief: the same height field she rides on
  const shade = (x0, z0, w, h, st) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d'), im = q.createImageData(w, h), e = Math.max(1, st * .6);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + i * st, z = z0 + j * st, o = (j * w + i) * 4; if (x < RP.x0 || x > RP.x1 || z < RP.z0 || z > RP.z1) continue;
      const y = T.heightAt(x, z), gx = (T.heightAt(x + e, z) - y) / e, gz = (T.heightAt(x, z + e) - y) / e, l = clamp(.62 + (gx * .55 + (rot ? -gz : gz) * .45) / Math.sqrt(1 + gx * gx + gz * gz) * .95, .18, 1), d = T.sample(T.dens, x, z) / 255 * .55;
      im.data[o] = 255 * l * (1 - d * .72); im.data[o + 1] = 255 * l * (1 - d * .42); im.data[o + 2] = 255 * Math.min(1, l * 1.04) * (1 - d * .6); im.data[o + 3] = 255; }
    q.putImageData(im, 0, 0); return { c, x0, z0, st, w, h }; };
  let rot = false, bases = {}, base = null, det = null, detT = 0, sc = 1, cx = 0, cz = 0, open = false, dpr = 1, last = null;
  // lying down on a wide screen: Musala on the left, the village on the right (north points right). Upright on a phone held upright
  const X = (x, z) => (rot ? cz - z : x - cx) * sc + cv.width / 2, Z = (x, z) => (rot ? x - cx : z - cz) * sc + cv.height / 2, wx = (p, q) => cx + (rot ? q - cv.height / 2 : p - cv.width / 2) / sc, wz = (p, q) => cz + (rot ? cv.width / 2 - p : q - cv.height / 2) / sc;
  const line = (pts, col, w, dash = []) => { g.strokeStyle = col; g.lineWidth = w * dpr; g.setLineDash(dash.map(v => v * dpr)); g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p[0], p[2]), Z(p[0], p[2])) : g.moveTo(X(p[0], p[2]), Z(p[0], p[2]))); g.stroke(); g.setLineDash([]); };
  const used = []; const label = (t, x, z, col) => { g.font = `800 ${11 * dpr}px Inter, sans-serif`; const w = g.measureText(t).width, a = X(x, z) + 7 * dpr, b = Z(x, z); if (used.some(u => a < u[2] && a + w > u[0] && Math.abs(b - u[1]) < 14 * dpr)) return; used.push([a, b, a + w]); g.textBaseline = 'middle'; g.lineWidth = 3.5 * dpr; g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText(t, a, b); g.fillStyle = col; g.fillText(t, a, b); };
  const dot = (x, z, r, col) => { g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 2 * dpr; g.beginPath(); g.arc(X(x, z), Z(x, z), r * dpr, 0, 7); g.fill(); g.stroke(); };
  const im = r => { if (!r) return; if (rot) g.setTransform(0, sc, -sc, 0, cv.width / 2 + cz * sc, cv.height / 2 - cx * sc); else g.setTransform(sc, 0, 0, sc, cv.width / 2 - cx * sc, cv.height / 2 - cz * sc); g.drawImage(r.c, r.x0 - r.st / 2, r.z0 - r.st / 2, r.w * r.st, r.h * r.st); g.setTransform(1, 0, 0, 1, 0, 0); };
  function draw() { if (!open) return; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#c9d6e4'; g.fillRect(0, 0, cv.width, cv.height); g.imageSmoothingEnabled = true; im(base); im(det); g.lineCap = g.lineJoin = 'round'; used.length = 0;
    for (const [k, l] of Object.entries(world.lifts)) line(l.path, k === 'gondola' ? '#f07800' : '#555', 1.4, k === 'gondola' ? [] : [4, 4]);
    for (const r of world.runs) if (!r.hidden) line(r.pts, COL[r.color] || '#3447e8', r.link ? 1.6 : 2.8);
    for (const p of spots) if (p.dot) dot(p.x, p.z, 4, p.dot); const P = S.pos; dot(P.x, P.z, 6, '#e10600'); label('Maya', P.x, P.z, '#e10600'); if (last) dot(last.x, last.z, 4, '#c8f169');
    for (const p of spots) label(p.n, p.x, p.z, '#1a1a1a'); const seen = new Set(); for (const r of world.runs) { if (!r.name || r.hidden || seen.has(r.name)) continue; seen.add(r.name); const p = r.pts[r.pts.length >> 1]; label(r.name, p[0], p[2], COL[r.color] || '#3447e8'); } }
  const later = () => { draw(); clearTimeout(detT); detT = setTimeout(() => { if (!open) return; const st = Math.max(.5, 2.5 * dpr / sc); if (st > 6) { det = null; return draw(); } const a = rot ? cv.height : cv.width, b = rot ? cv.width : cv.height; det = shade(cx - a / 2 / sc, cz - b / 2 / sc, Math.ceil(a / sc / st), Math.ceil(b / sc / st), st); draw(); }, 160); };
  // which way to face: down the run she is put on, otherwise down the slope
  function facing(x, z) { const hp = T.pipe.near(x, z); if (hp && Math.abs(hp.t) < T.pipe.W && hp.s > 0) { const a = hp.s < T.pipe.L / 2 ? 1 : -1; return Math.atan2(hp.tx * a, hp.tz * a); }
    let b = null, bd = 1e9; for (const r of world.runs) for (let i = 0; i < r.pts.length - 1; i++) { const p = r.pts[i], d = Math.hypot(p[0] - x, p[2] - z); if (d < bd && d < p[3] + 5) { bd = d; b = [p, r.pts[i + 1]]; } }
    if (b) { const f = b[1][1] > b[0][1] + .3 ? -1 : 1; return Math.atan2((b[1][0] - b[0][0]) * f, (b[1][2] - b[0][2]) * f); } const e = 6; return Math.atan2(T.heightAt(x - e, z) - T.heightAt(x + e, z), T.heightAt(x, z - e) - T.heightAt(x, z + e)); }
  function go(x, z, h, name) { x = clamp(x, RP.x0 + 20, RP.x1 - 20); z = clamp(z, RP.z0 + 20, RP.z1 - 20);
    const bad = (a, b) => T.wallAt(a, b, T.heightAt(a, b) + .1); if (bad(x, z)) out: for (let r = 2; r < 40; r += 2) for (let a = 0; a < 6.28; a += .4) if (!bad(x + Math.cos(a) * r, z + Math.sin(a) * r)) { x += Math.cos(a) * r; z += Math.sin(a) * r; break out; }   // not inside a building
    last = { x, z, h: h ?? facing(x, z) }; show(false); spawn(last.x, last.z, last.h); toast(`📍 ${name || Math.round(x) + ', ' + Math.round(z)}`, 1500); }
  const spots = [], add = (n, x, z, h, d) => spots.push({ n, x, z, h, dot: d }), run = (n, id, i = 2) => { const r = world.runs.find(q => q.id === id); if (r) { const p = r.pts[i < 0 ? r.pts.length + i : i]; add(n, p[0], p[2]); } };
  { const p = T.pipe; let q = p.point(p.L - 8, 0); add('Half pipe', q[0], q[1], undefined, '#1640c8'); add('Gorge rim', 552, -1012, Math.PI, '#ffc400'); }
  { const r = world.runs.find(q => q.id === 'popangelov_lower'); if (r) { const p = r.pts[r.pts.length - 12]; add('Popangelov link', p[0], p[2]); } } add('Finish Line hut', 490, -3408, Math.PI + .35); add('Upper path', 501, -3392, 2.4); add('Express · Airstream', 752, -3566, 2.1); add('Musala path · road', 1560, -3604, -2.2); if (key) add('🏰 hidden path', 984, -3276, 2.6); { const r = world.runs.find(q => q.id === 'yastrebets_3_lower'), p = r.pts.reduce((a, b) => Math.abs(b[0] - 400) < Math.abs(a[0] - 400) ? b : a); add('Lower path', p[0], p[2]); }
  run('Yastrebets top', 'haramia', 1); run('Yastrebets 1 start', 'yastrebets_1'); run('Markudjik top', 'link_646083', 1); run('Musala', 'musala_freeride', 1); if (park.entry) add('Snow park', park.entry.x, park.entry.z, park.entry.h);
  { const e = world.lifts.yastrebets_express; if (e) for (const [n, p] of [['Express base', e.path[0]], ['Express top', e.path[e.path.length - 1]]]) add(n, p[0], p[2] + 16); }
  for (const k of park.kickers) if (!/Bluebird|container/i.test(k.name || '')) add('Kicker · ' + (k.label || k.name || ''), k.x - k.ux * (k.len + 42), k.z - k.uz * (k.len + 42), Math.atan2(k.ux, k.uz), '#00a2ff');
  const row = box.querySelector('#admP'); for (const p of spots) { const b = document.createElement('button'); b.textContent = p.n; b.onclick = () => go(p.x, p.z, p.h, p.n); row.appendChild(b); }
  function show(v) { open = v; box.classList.toggle('on', v); pause(v); if (!v) return; dpr = Math.min(2, devicePixelRatio || 1); size(); fitAll(); later(); }
  const BB = [1e9, 1e9, -1e9, -1e9]; for (const r of world.runs) for (const p of r.pts) { BB[0] = Math.min(BB[0], p[0]); BB[1] = Math.min(BB[1], p[2]); BB[2] = Math.max(BB[2], p[0]); BB[3] = Math.max(BB[3], p[2]); }
  function size() { cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr; rot = cv.width > cv.height; det = null; base = bases[rot] = bases[rot] || shade(RP.x0, RP.z0, Math.ceil(T.W / 10), Math.ceil(T.D / 10), 10); }
  function fitAll() { const w = BB[2] - BB[0] + 260, h = BB[3] - BB[1] + 320; sc = Math.min(cv.width / (rot ? h : w), cv.height / (rot ? w : h)); cx = (BB[0] + BB[2]) / 2; cz = (BB[1] + BB[3]) / 2; }
  const zoom = (f, px, pz) => { const x = wx(px, pz), z = wz(px, pz); sc = clamp(sc * f, .06 * dpr, 12 * dpr); cx += x - wx(px, pz); cz += z - wz(px, pz); later(); }, slide = (dx, dy) => { if (rot) { cz += dx / sc; cx -= dy / sc; } else { cx -= dx / sc; cz -= dy / sc; } };
  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr]; }, P = new Map(); let mv = 0, multi = false;
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), ...pt(e)); }, { passive: false });
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); if (!P.size) { mv = 0; multi = false; } P.set(e.pointerId, pt(e)); if (P.size > 1) multi = true; });
  cv.addEventListener('pointermove', e => { const n = pt(e), o = P.get(e.pointerId); if (!o) { const x = wx(...n), z = wz(...n); info.textContent = `Ride from here · x ${Math.round(x)}, z ${Math.round(z)} · ${Math.round(T.heightAt(x, z) + 1250)} m`; return; }
    if (P.size === 1) { mv += Math.hypot(n[0] - o[0], n[1] - o[1]); if (mv > 7 * dpr) { slide(n[0] - o[0], n[1] - o[1]); later(); } } else { const q = [...P].find(([k]) => k !== e.pointerId)[1], d0 = Math.hypot(o[0] - q[0], o[1] - q[1]), d1 = Math.hypot(n[0] - q[0], n[1] - q[1]); slide((n[0] - o[0]) / 2, (n[1] - o[1]) / 2); zoom(d1 / Math.max(1, d0), (n[0] + q[0]) / 2, (n[1] + q[1]) / 2); }
    P.set(e.pointerId, n); });
  const upE = e => { if (!P.delete(e.pointerId) || P.size || multi || mv > 7 * dpr || e.type !== 'pointerup') return; const n = pt(e); go(wx(...n), wz(...n)); }; cv.addEventListener('pointerup', upE); cv.addEventListener('pointercancel', upE);
  btn.onclick = () => show(true); box.querySelector('#admX').onclick = () => show(false); addEventListener('resize', () => { if (open) { const r = rot; size(); if (r !== rot) fitAll(); later(); } });
  addEventListener('keydown', e => { if (e.repeat || /INPUT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey) return; if (e.code === 'KeyT') show(!open); else if (open && e.code === 'Escape') show(false); else if (!open && e.code === 'KeyB' && last) go(last.x, last.z, last.h, 'Back to the last spot'); else if (!open) return; e.stopImmediatePropagation(); e.preventDefault(); }, true);
  setInterval(() => { const p = S.pos, on = key && !open && document.body.dataset.mode === 'ride'; btn.style.display = /ride|lift/.test(document.body.dataset.mode || '') && !document.querySelector('#pause.on,#photo.on,#cocoa.on') ? '' : 'none'; read.style.display = on ? '' : 'none'; if (on) read.textContent = `x ${p.x.toFixed(0)}  z ${p.z.toFixed(0)}\n${(p.y + 1250).toFixed(0)} m`; }, 150);
  const at = /[#&]at=(-?[\d.]+),(-?[\d.]+)(?:,(-?[\d.]+))?/.exec(location.hash); if (at) go(+at[1], +at[2], at[3] === undefined ? undefined : +at[3] * Math.PI / 180);
  return { show, go, spots, get open() { return open; }, view: () => ({ sc, cx, cz, X, Z, dpr }) };
}
