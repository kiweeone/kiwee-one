// A small private channel between the players of one room. Everything that knows about Supabase is in this file: the rest of the
// game only sees send() and onMsg(), so the room can move to a direct phone-to-phone connection later without touching anything else.
export function joinRoom({ url, key, room, onMsg, onState }) {
  const topic = 'realtime:bbd-' + room; let ws = null, ref = 0, joinRef = null, up = false, closed = false, tries = 0, beat = 0, wait = 0, joinT = 0, beatRef = null, state = '', bare = false, why = '';
  const say = s => { if (s !== state) { state = s; onState(s); } };
  const put = (top, event, payload, jr = joinRef) => { const r = String(++ref); ws.send(JSON.stringify({ topic: top, event, payload, ref: r, join_ref: jr })); return r; };
  function drop() { clearInterval(beat); clearTimeout(joinT); up = false; beatRef = null; const w = ws; ws = null; if (w) { w.onopen = w.onmessage = w.onclose = w.onerror = null; try { w.close(); } catch (_) {} } }
  function again() { drop(); if (closed) return; tries++; say('lost'); clearTimeout(wait); wait = setTimeout(open, Math.min(8000, 400 * 2 ** Math.min(5, tries)) * (.8 + Math.random() * .4)); }
  function open() {
    if (closed) return; clearTimeout(wait); drop(); say(tries ? 'lost' : 'joining');
    try { ws = new WebSocket(`${url}?apikey=${encodeURIComponent(key)}&vsn=1.0.0`); } catch (_) { return again(); }
    joinT = setTimeout(again, 9000);
    ws.onopen = () => { joinRef = String(ref + 1); put(topic, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { enabled: false, key: '' }, postgres_changes: [], private: false }, ...(bare ? {} : { access_token: key }) }); };
    ws.onclose = ws.onerror = again;
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (_) { return; }
      if (m.event === 'broadcast' && m.topic === topic && m.payload && m.payload.payload) return onMsg(m.payload.event, m.payload.payload);
      if (m.event === 'phx_reply' && m.ref === joinRef && m.topic === topic) { if (!m.payload || m.payload.status !== 'ok') { why = JSON.stringify(m.payload && m.payload.response || '').slice(0, 160); console.warn('room refused', why); bare = !bare; return again(); }
        clearTimeout(joinT); tries = 0; why = ''; up = true; beat = setInterval(() => { if (beatRef) return again(); beatRef = put('phoenix', 'heartbeat', {}, null); }, 20000); say('open'); return; }
      if (m.event === 'phx_reply' && m.ref === beatRef) { beatRef = null; return; }
      if ((m.event === 'phx_close' || m.event === 'phx_error') && m.topic === topic) again(); };
  }
  open();
  return {
    get up() { return up; }, get why() { return why; },
    send(event, payload) { if (!up || ws.readyState !== 1 || ws.bufferedAmount > 6000) return false; put(topic, 'broadcast', { type: 'broadcast', event, payload }); return true; },   // a slow line drops old positions instead of queueing them
    wake() { if (!closed && (!ws || ws.readyState > 1)) { tries = 0; open(); } },   // back from another app
    close() { closed = true; clearTimeout(wait); if (up) try { put(topic, 'phx_leave', {}); } catch (_) {} drop(); state = ''; } };
}
