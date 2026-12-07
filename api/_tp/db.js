// Database access for Ten Percent. Every function lives in Postgres (schema ten_percent,
// public.tps_*) and refuses to run without the server secret, which only this server holds.

const FRIENDLY = [
  [/unknown key/, "unknown key", 404],
  [/unknown user/, "unknown user", 401],
  [/invalid amount/, "invalid amount", 400],
  [/too many/, "too many entries today", 429],
  [/capacity/, "capacity reached", 503],
  [/duplicate key/, "already registered", 409],
];

export function makeDb({ url, key, secret, fetchImpl = fetch }) {
  if (!secret) throw new Error("TP_SERVER_SECRET is not set");
  return async function call(fn, args = {}) {
    const r = await fetchImpl(`${url}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_secret: secret, ...args }),
    });
    const text = await r.text();
    let body; try { body = JSON.parse(text); } catch { body = text; }
    if (!r.ok) {
      const msg = String((body && body.message) || text || "");
      const hit = FRIENDLY.find(([re]) => re.test(msg));
      const err = new Error(hit ? hit[1] : "storage error");
      err.status = hit ? hit[2] : 502;
      if (!hit) console.error("ten-percent db error", fn, r.status, msg.slice(0, 300));
      throw err;
    }
    return body;
  };
}
