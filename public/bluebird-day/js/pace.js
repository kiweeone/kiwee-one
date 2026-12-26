// Keeps the game smooth: measures how long each picture takes and trades a little sharpness for speed when the computer can't keep up.
import * as THREE from 'three';
export function graphics() {   // which chip does the browser really use?
  let name = ''; try { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('webgl2', { powerPreference: 'high-performance' }) || c.getContext('webgl'); const e = g.getExtension('WEBGL_debug_renderer_info'); name = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER) || ''); const l = g.getExtension('WEBGL_lose_context'); l && l.loseContext(); } catch (_) {}
  const fake = new URLSearchParams(location.search).get('gpu'); if (fake) name = fake;   // for testing
  const win = /Windows/i.test(navigator.userAgent) || /Direct3D/.test(fake || ''), soft = /swiftshader|basic render|llvmpipe|software/i.test(name), strong = /nvidia|geforce|quadro|rtx|gtx|radeon (rx|pro)|\barc\b/i.test(name), small = !soft && !strong && /intel|uhd|iris|hd graphics|radeon/i.test(name);
  const short = (name.match(/(NVIDIA [^,(/]*(?:\([^)]*\))?[^,(/]*|Intel\(R\)[^,]*?Graphics[^,(]*|AMD Radeon[^,(]*(?:\(TM\)[^,(]*)?|Apple [^,)]*|SwiftShader|Microsoft Basic Render[^,]*)/i) || [])[1] || name.slice(0, 48) || 'unknown';
  return { name, short: short.replace(/\s+(Direct3D|0x).*$/i, '').trim(), win, soft, small, strong };
}
const STEPS = [{ s: 1 }, { s: .85 }, { s: .72, sh: 1024, n: 1 }, { s: .6, sh: 1024, n: 2 }, { s: .5, sh: 768, n: 2 }], med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
export function makePace({ R, sun, gpu, max, shadow, near, fit }) {
  const o = { lv: 0, ms: 16.7, fps: 60, slow: false, counter: null }, q = new URLSearchParams(location.search), key = 'bbd-pace', fixed = q.has('q') ? Math.max(0, Math.min(4, +q.get('q') || 0)) : -1; let win = [], last = 0, hold = 0, good = 0, from = null, wall = -1, wallT = 0, idle = 0, cur = shadow, tries = 0, rest = 15, need = 10, upAt = -1e9;
  const floor = l => Math.max(Math.min(max, .6), max * STEPS[l].s);
  function set(l) { l = Math.max(0, Math.min(4, l)); o.lv = l; const st = STEPS[l], pr = floor(l); if (Math.abs(R.getPixelRatio() - pr) > .001) { R.setPixelRatio(pr); fit(); }
    const sh = Math.min(shadow, st.sh || shadow); if (sh !== cur) { cur = sh; sun.shadow.mapSize.setScalar(sh); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } R.shadowMap.needsUpdate = true; }
    near(st.n || 0); win = []; hold = last ? last + 900 : 0; if (fixed < 0) try { localStorage.setItem(key, JSON.stringify([gpu.short, l])); } catch (_) {} }
  o.set = set;
  { let l = gpu.soft ? 4 : gpu.small && gpu.win ? 2 : 0; try { const s = JSON.parse(localStorage.getItem(key) || 'null'); if (s && s[0] === gpu.short) l = s[1]; } catch (_) {} if (fixed >= 0) l = fixed; if (l) set(l); }
  if (q.has('fps')) { const d = o.counter = document.createElement('div'); d.id = 'fps'; d.style.cssText = 'position:fixed;left:50%;top:max(6px,env(safe-area-inset-top));transform:translateX(-50%);z-index:80;background:rgba(20,20,24,.82);color:#fff;font:700 13px/1.35 ui-monospace,Consolas,monospace;padding:6px 10px;border-radius:8px;pointer-events:none;white-space:pre;text-align:center'; d.textContent = 'measuring…\n' + gpu.short; document.body.appendChild(d); }
  // called once per picture, before it is drawn
  o.tick = (now, active) => {
    if (!last) { last = now; hold = now + 2500; return; }   // let everything load and warm up first
    const d = now - last; last = now; if (!active || document.hidden || d > 400 || d <= 0) { if (d > 400 || !active) { win = []; hold = Math.max(hold, now + 700); } return; } if (now < hold) return; win.push(d); if (win.length < 40) return;
    const m = med(win); win = []; o.ms = m; o.fps = Math.round(1000 / m); if (m > 24) idle++; else idle = 0; if (idle >= 2) o.slow = true;
    if (o.counter) o.counter.textContent = `${o.fps} fps · sharpness ${Math.round(R.getPixelRatio() / max * 100)}% (step ${o.lv}) · ${R.info.render.calls} orders\n${gpu.short}`;
    if (fixed >= 0) return;
    if (from && from.dir > 0) {   // did the last step down help? If two of them changed nothing, something else sets the pace (a 30 Hz battery mode): give the sharpness back
      if (m > from.m * .94) { if (++tries >= 2) { const b = from.base; from = null; tries = 0; wall = b; wallT = now + (rest *= 4) * 1000; set(b); return; } } else { tries = 0; from.base = o.lv; from.m = m; } }
    if (m > 19.5 && o.lv < 4) { if (wall >= 0 && now < wallT && o.lv >= wall && from === null) return; const base = from && from.dir > 0 ? from.base : o.lv; if (from && from.dir < 0) { wall = -1; if (now - upAt < 9000) need = Math.min(400, need * 4); } const n = o.lv + (m > 40 ? 2 : 1); from = { dir: 1, m, base }; set(n); return; }
    from = from && from.dir > 0 && m <= 19.5 ? null : from; if (m < 17.6 && o.lv > 0) { if (++good >= need) { good = 0; upAt = now; from = { dir: -1, m }; set(o.lv - 1); } } else if (good > 0) good = 0; };
  // Windows laptops with two graphics chips: say how to use the strong one
  o.hint = (show, bg) => { let h = document.getElementById('gpuhint'); const seen = (() => { try { return sessionStorage.getItem('bbd-gpuhint') === '1'; } catch (_) { return false; } })(); if (!q.has('hint') && (!gpu.win || !(gpu.small || gpu.soft) || !o.slow && o.lv < 3) || seen || !show) { if (h) h.classList.remove('on'); return; }
    if (!h) { h = document.createElement('div'); h.id = 'gpuhint'; h.setAttribute('role', 'status'); const T = gpu.soft ? (bg ? ['Играта върви бавно?', 'Браузърът рисува без графична карта. Включи „Използване на графично ускорение“ в настройките на браузъра и го рестартирай.'] : ['Is the game slow?', 'Your browser is drawing without a graphics card. Turn on “Use graphics acceleration when available” in its settings, then restart it.'])
        : (bg ? ['Играта върви бавно?', 'Браузърът използва малкия графичен чип. Ако лаптопът има и карта NVIDIA или AMD: <b>Настройки на Windows → Система → Дисплей → Графика</b>, добави браузъра, избери <b>Висока производителност</b> и го рестартирай.'] : ['Is the game slow?', 'Your browser is using the small built-in graphics chip. If the laptop also has an NVIDIA or AMD card: <b>Windows Settings → System → Display → Graphics</b>, add your browser, choose <b>High performance</b>, then restart it.']);
      h.innerHTML = `<div><b class="h">${T[0]}</b><p>${T[1]}</p></div><button type="button" aria-label="${bg ? 'Затвори' : 'Close'}">✕</button>`; h.querySelector('button').onclick = () => { try { sessionStorage.setItem('bbd-gpuhint', '1'); } catch (_) {} h.classList.remove('on'); }; document.body.appendChild(h); }
    h.classList.add('on'); };
  return o;
}
