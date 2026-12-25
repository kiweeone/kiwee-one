// The secret list: hidden spots and tricks. It is locked until she lands the Fonfon big air on the blue path below.
export function makeSecrets({ T, world, park, HBD, onFind, onUnlock }) {
  const L = [
    ['fonfon', '✈️', 'Fonfon big air', 'Left of the mid station there is a bump. Fly, and land on the blue path', 803, -2050],
    ['crazy', '💀', 'Crazy Downhill', 'The wild line from the Yastrebets hut straight down to the Musala pathway, without a wipeout', 48, 109],
    ['pipe', '🌊', 'The half pipe', 'Look at the bottom of the gorge', ...T.pipe.point(T.pipe.L * .5, 0)],
    ['yeti', '🧌', 'Someone in the hole', 'Beside the drop-in there is a place nobody can ride out of', 570, -1071],
    ['palace', '🏰', 'Tsarska Bistritsa', 'A path leaves Yastrebets 1 into the forest, on the right', 1205, -3470],
    ['deer', '🦌', 'The storyteller', 'Someone in the palace yard knows every story. Hear him out', 1209, -3486],
    ['king', '👑', "The King's Cottage", 'The long green way round from the top of Sitnyakovo passes a royal door', 2703, -1842],
    ['splash', '💦', 'Cold feet', 'The river behind the palace never freezes', 1275, -3470],
    ['hut', '🏠', 'Over the Musala Hut', 'There is a huge kicker above the hut', world.musala.hut.x, world.musala.hut.z],
    ['roof', '🛖', 'Roof ride', 'Some kickers point at a roof'],
    ['tree', '🌲', 'Tree run', '8 seconds between the trees at speed, no wipeout'],
    ['slide', '📦', 'Slide the park', 'Ride the container or the pipe in Bluebird Park', park.entry ? park.entry.x : 1366, park.entry ? park.entry.z : -3945],
    ['honey', '🍯', 'A gift from the bear', 'Be patient with the bear on the Musala pathway'],
    ['flip', '🤸', 'Backflip', 'Land one clean'],
    ['spin', '🌀', '720', 'Two full turns in the air, landed clean'],
  ]; if (HBD) L.push(['heart', '❤️', 'The birthday heart', 'Somewhere on Yastrebets 1']);
  const all = L.map(([id, ic, name, hint, x, z]) => ({ id, ic, name, hint, x, z })), got = new Set(); let open = false;
  try { const s = JSON.parse(localStorage.getItem('bbd-secrets') || '{}'); open = !!s.open; for (const i of s.got || []) if (all.some(a => a.id === i)) got.add(i); } catch (_) {}
  const save = () => { try { localStorage.setItem('bbd-secrets', JSON.stringify({ open, got: [...got] })); } catch (_) {} };
  const o = { all, got, get open() { return open; },
    find(id) { if (got.has(id)) return false; const s = all.find(a => a.id === id); if (!s) return false; got.add(id); const first = id === 'fonfon' && !open; if (first) open = true; save(); if (first) onUnlock(s); else onFind(s, open); return true; },
    html() { const n = `<span>${got.size} of ${all.length} found</span>`; if (!open) return `<div class="h">🔒 Secret list ${n}</div><p>Hidden spots and tricks are waiting on this mountain. To open the list: ride Fonfon, find the bump left of the mid station, fly very far and land on the blue path below.</p>`;
      return `<div class="h">🔓 Secret list ${n}</div><ul>` + all.map(s => got.has(s.id) ? `<li class="ok"><i>${s.ic}</i><b>${s.name}</b><em>✓</em></li>` : `<li><i>?</i><b>${s.name}<small>${s.hint}</small></b><em></em></li>`).join('') + '</ul>'; } };

  // ---------- watching her ride ----------
  const blue = world.runs.find(r => r.id === 'link_939646').pts.filter(p => p[2] < -2085), cz = world.runs.find(r => r.id === 'crazy'), CP = cz.pts, st = { air: false, x: 0, z: 0, tree: 0, cz: -1, wait: null };
  const nearBlue = (x, z) => blue.some(p => Math.hypot(p[0] - x, p[2] - z) < p[3] + 9);
  o.update = (dt, S, trees) => {
    if (S.wipe > 0) { st.cz = -1; st.tree = 0; st.wait = null; st.air = false; return; }
    if (S.air && !st.air) { st.air = true; st.x = S.pos.x; st.z = S.pos.z; }
    else if (!S.air && st.air) { st.air = false; const d = Math.hypot(S.pos.x - st.x, S.pos.z - st.z);
      if (d > 60 && Math.hypot(st.x - 800, st.z + 2048) < 45 && nearBlue(S.pos.x, S.pos.z)) st.wait = { id: 'fonfon', t: .7, d };
      const h = world.musala.hut; if (d > 30 && park.hutKick && Math.hypot(st.x - park.hutKick.x, st.z - park.hutKick.z) < 16) st.wait = { id: 'hut', t: .5, d }; }
    if (st.wait && (st.wait.t -= dt) <= 0) { o.lastD = st.wait.d; const i = st.wait.id; st.wait = null; if (i === 'fonfon' && got.has(i)) o.again && o.again(o.lastD); o.find(i); }
    // Crazy Downhill from top to bottom
    if (!S.air && S.pos.x > 30 && S.pos.x < 1000 && S.pos.z > 80 && S.pos.z < 400) { let b = 1e9, k = 0; for (let i = 0; i < CP.length; i++) { const d = Math.hypot(CP[i][0] - S.pos.x, CP[i][2] - S.pos.z); if (d < b) { b = d; k = i; } } if (b > 32) st.cz = -1; else if (k < 14) st.cz = k; else if (st.cz >= 0) { st.cz = Math.max(st.cz, k); if (k > CP.length - 14) { st.cz = -1; o.find('crazy'); } } }
    // between the trees
    const sp = Math.hypot(S.vel.x, S.vel.z); let close = 0; if (!S.onPiste && !S.air && sp > 5) for (const t of trees.nearby(S.pos.x, S.pos.z)) if (!t.dwarf && (t.x - S.pos.x) ** 2 + (t.z - S.pos.z) ** 2 < 64 && ++close > 2) break;
    if (close > 2) { st.tree += dt; if (st.tree > 8) { st.tree = 0; o.find('tree'); } } else st.tree = Math.max(0, st.tree - dt * .7);
  };
  o.st = st; return o;
}
