// /api/tp — Ten Percent (kiwee.one/ten-percent)
//
// GET  /api/tp?k=KEY&amount=€13.00&merchant=Lidl   ← called by the iPhone Shortcut after each Apple Pay tap.
//      Logs the spend and answers with plain text for a notification:
//      "€13.00 spent today. €7.00 left of €20.00. Put €1.30 into savings (10%)."
// POST /api/tp {action: register|today|log|delete|forget, k, ...}  ← called by the web page. Answers JSON.
//
// Storage: Supabase, schema `ten_percent`, reachable only through the tp_* RPC functions.
// People are identified by a random key only; the database stores its SHA-256 hash.
import { parseAmount, notificationText } from "./tp-core.js";

const SUPABASE_URL = process.env.TP_SUPABASE_URL || "https://sjxakaecslrhnumnhfqb.supabase.co";
// Publishable (public) key — safe to ship; the tables themselves are not exposed.
const SUPABASE_KEY = process.env.TP_SUPABASE_KEY || "sb_publishable_xK8JyfpeyOGaVq63Puu9AQ_Rn8OXQ-S";

async function rpc(fn, args) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const text = await r.text();
  let body; try { body = JSON.parse(text); } catch { body = text; }
  if (!r.ok) {
    const msg = (body && body.message) || "storage error";
    const err = new Error(/unknown key/.test(msg) ? "unknown key" : /invalid amount/.test(msg) ? "invalid amount" : /too many/.test(msg) ? "too many entries today" : /invalid key/.test(msg) ? "invalid key" : "storage error");
    err.status = /unknown key/.test(msg) ? 404 : r.status >= 500 ? 502 : 400;
    throw err;
  }
  return body;
}

const validKey = (k) => typeof k === "string" && k.length >= 32 && k.length <= 128 && /^[A-Za-z0-9_-]+$/.test(k);

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  try {
    // ── Shortcut: log one tap, reply with notification text ──
    if (req.method === "GET") {
      const { k, amount, merchant } = req.query;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      if (!validKey(k)) return res.status(400).send("Ten Percent: this link is missing its key. Copy it again from kiwee.one/ten-percent.");
      if (amount === undefined || amount === "") {
        const s = await rpc("tp_today", { p_token: k });
        return res.status(200).send(notificationText(s));
      }
      const value = parseAmount(String(amount));
      if (value == null) return res.status(400).send(`Ten Percent: couldn't read the amount "${String(amount).slice(0, 30)}".`);
      const s = await rpc("tp_log", { p_token: k, p_amount: value, p_merchant: merchant ? String(merchant).slice(0, 80) : null, p_source: "applepay" });
      return res.status(200).send(notificationText(s));
    }

    // ── Web page ──
    if (req.method === "POST") {
      const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
      if (!validKey(b.k)) return res.status(400).json({ error: "invalid key" });
      let out;
      switch (b.action) {
        case "register":
          out = await rpc("tp_register", { p_token: b.k, p_daily_limit: Number(b.daily_limit) || null, p_save_pct: Number(b.save_pct ?? 10), p_currency: String(b.currency || "EUR"), p_tz: String(b.tz || "Europe/Sofia") });
          break;
        case "today":
          out = await rpc("tp_today", { p_token: b.k });
          break;
        case "log": {
          const value = parseAmount(typeof b.amount === "number" ? b.amount : String(b.amount ?? ""));
          if (value == null) return res.status(400).json({ error: "invalid amount" });
          out = await rpc("tp_log", { p_token: b.k, p_amount: value, p_merchant: b.merchant ? String(b.merchant).slice(0, 80) : null, p_source: "manual" });
          break;
        }
        case "delete":
          out = await rpc("tp_delete", { p_token: b.k, p_id: Number(b.id) });
          break;
        case "forget":
          out = { forgotten: await rpc("tp_forget", { p_token: b.k }) };
          break;
        default:
          return res.status(400).json({ error: "unknown action" });
      }
      return res.status(200).json({ ...out, message: out.total !== undefined ? notificationText(out) : undefined });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "method not allowed" });
  } catch (e) {
    const status = e.status || 500;
    if (req.method === "GET") {
      return res.status(status).send(status === 404 ? "Ten Percent: this key isn't set up yet — open kiwee.one/ten-percent and tap 'Connect Apple Pay'." : `Ten Percent: ${e.message}.`);
    }
    return res.status(status).json({ error: e.message });
  }
}
