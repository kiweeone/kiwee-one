// A direct line between two phones (WebRTC). They swap addresses through signal() and then talk without a server in between.
// If no line can be opened, open stays false and friends.js keeps using the room on the server.
const ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }], WAIT = [1500, 8000, 20000, 60000];
export function makeLink({ lead, signal, onMsg, onState }) {
  let pc = null, dc = null, open = false, tries = 0, timer = 0, sick = 0, n = 0, dead = false, early = [];
  const say = v => { if (v !== open) { open = v; onState(v); } }, can = typeof RTCPeerConnection !== 'undefined';
  function drop() { clearTimeout(timer); clearTimeout(sick); const p = pc, d = dc; pc = dc = null; early = []; if (d) d.onopen = d.onclose = d.onmessage = null; if (p) { p.onicecandidate = p.onconnectionstatechange = p.ondatachannel = null; try { p.close(); } catch (_) {} } say(false); }
  function retry() { drop(); if (dead || !can || ++tries > 6) return; if (lead) timer = setTimeout(start, WAIT[Math.min(tries, WAIT.length) - 1]); else signal({ again: 1 }); }
  function wire(d) { dc = d; d.onopen = () => { clearTimeout(timer); tries = 0; say(true); }; d.onclose = retry; d.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (_) { return; } if (Array.isArray(m)) onMsg(m[0], m[1]); }; if (d.readyState === 'open') d.onopen(); }
  function make() { const p = pc = new RTCPeerConnection({ iceServers: ICE }); p.said = false;
    p.onicecandidate = e => { if (p === pc && p.said && e.candidate) signal({ n, c: e.candidate.toJSON() }); };   // addresses found after the first letter was sent
    p.onconnectionstatechange = () => { if (p !== pc) return; const s = p.connectionState; clearTimeout(sick); if (s === 'failed' || s === 'closed') retry(); else if (s === 'disconnected') sick = setTimeout(() => p === pc && p.connectionState !== 'connected' && retry(), 3000); }; return p; }
  const settled = p => p.iceGatheringState === 'complete' ? null : new Promise(r => { const t = setTimeout(r, 900); p.addEventListener('icegatheringstatechange', () => { if (p.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); });
  async function letter(p) { await settled(p); if (p !== pc) return; p.said = true; signal({ n, s: { type: p.localDescription.type, sdp: p.localDescription.sdp } }); }   // one letter with all addresses instead of a dozen
  async function start() { if (dead || !can) return; drop(); n = Math.floor(Math.random() * 1e9); const p = make(); try { wire(p.createDataChannel('ride', { ordered: false, maxRetransmits: 0 })); await p.setLocalDescription(await p.createOffer()); await letter(p); } catch (_) { if (p === pc) retry(); return; } if (p === pc && !open) timer = setTimeout(() => !open && retry(), 10000); }
  async function take(m) {
    if (dead || !can || !m) return; if (m.again) { if (lead && (pc || open)) retry(); return; }
    if (m.s && typeof m.s.sdp === 'string' && m.s.sdp.length < 20000 && Number.isFinite(m.n)) {
      if (m.s.type === 'offer' && !lead) { drop(); n = m.n; const p = make(); p.ondatachannel = e => p === pc && wire(e.channel); try { await p.setRemoteDescription({ type: 'offer', sdp: m.s.sdp }); if (p !== pc) return; p.ready = true; flush(p); await p.setLocalDescription(await p.createAnswer()); await letter(p); } catch (_) { if (p === pc) drop(); } }
      else if (m.s.type === 'answer' && lead && m.n === n && pc && !pc.ready) { const p = pc; try { await p.setRemoteDescription({ type: 'answer', sdp: m.s.sdp }); p.ready = true; flush(p); } catch (_) { if (p === pc) retry(); } } }
    else if (m.c && m.n === n && pc) { early.push(m.c); if (pc.ready) flush(pc); } }
  const flush = p => { for (const c of early.splice(0)) p.addIceCandidate(c).catch(() => {}); };
  if (lead) timer = setTimeout(start, 250);
  return { get open() { return open; }, take, send(t) { if (!open || !dc || dc.readyState !== 'open' || dc.bufferedAmount > 16000) return false; try { dc.send(t); return true; } catch (_) { return false; } }, kick() { if (!open && !dead) { tries = 0; if (lead) start(); else signal({ again: 1 }); } }, close() { dead = true; drop(); } };
}
