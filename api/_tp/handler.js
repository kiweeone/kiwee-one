// Ten Percent request handler. Built as a factory so tests can plug in an in-memory database
// and local origins; api/tp.js wires it to production settings.
//
//   GET  /api/tp?k=<shortcut key>&amount=€13.00[&merchant=…]   iPhone Shortcut → plain-text notification
//   POST /api/tp {action, …}                                    the web page (JSON, needs same-origin)
//
// Accounts are passkeys (WebAuthn). The browser holds only an HttpOnly session cookie.
// The Shortcut key can add payments and read today's totals — nothing else.
import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from "@simplewebauthn/server";
import { parseAmount, notificationText } from "./core.js";
import { b64url, fromB64url, sha256hex, randomKey, sign, verify } from "./crypto.js";

export const TERMS_VERSION = "2026-12-07";
const COOKIE = "tp_s";
const SESSION_DAYS = 90;
const validKey = (k) => typeof k === "string" && k.length >= 32 && k.length <= 128 && /^[A-Za-z0-9_-]+$/.test(k);

function readCookie(req, name) {
  const raw = req.headers?.cookie || "";
  for (const part of raw.split(/;\s*/)) { const i = part.indexOf("="); if (i > 0 && part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1)); }
  return null;
}
const cookieHeader = (value, maxAgeSec) =>
  `${COOKIE}=${value}; Path=/api/tp; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAgeSec}`;

export function createHandler({ db, sessionKey, rpID, rpName = "Ten Percent", origins, now = () => Date.now() }) {
  if (!sessionKey) throw new Error("TP_SESSION_KEY is not set");

  const session = (req) => verify(readCookie(req, COOKIE), sessionKey, now());
  const startSession = (res, userId) => {
    const token = sign({ u: userId, exp: now() + SESSION_DAYS * 864e5 }, sessionKey);
    res.setHeader("Set-Cookie", cookieHeader(token, SESSION_DAYS * 86400));
  };
  const settingsArgs = (s = {}) => ({
    p_daily_limit: Number(s.daily_limit) > 0 ? Number(s.daily_limit) : null,
    p_save_pct: Number.isFinite(Number(s.save_pct)) ? Number(s.save_pct) : 10,
    p_currency: String(s.currency || "EUR").slice(0, 3),
    p_tz: String(s.tz || "Europe/Sofia").slice(0, 64),
  });

  async function post(req, res, b) {
    switch (b.action) {
      // ── passkey: create account ──
      case "register-options": {
        if (b.terms !== TERMS_VERSION) return res.status(400).json({ error: "please accept the terms" });
        const options = await generateRegistrationOptions({
          rpName, rpID,
          userName: `Ten Percent · ${new Date(now()).toISOString().slice(0, 10)}`,
          userDisplayName: "Ten Percent",
          attestationType: "none",
          authenticatorSelection: { residentKey: "required", userVerification: "required" },
        });
        const state = sign({ t: "reg", c: options.challenge, terms: TERMS_VERSION, exp: now() + 5 * 60e3 }, sessionKey);
        return res.status(200).json({ options, state });
      }
      case "register-verify": {
        const st = verify(b.state, sessionKey, now());
        if (!st || st.t !== "reg") return res.status(400).json({ error: "sign-up expired, try again" });
        const v = await verifyRegistrationResponse({ response: b.response, expectedChallenge: st.c, expectedOrigin: origins, expectedRPID: rpID, requireUserVerification: true });
        if (!v.verified) return res.status(400).json({ error: "passkey could not be verified" });
        const cred = v.registrationInfo.credential;
        const claim = validKey(b.claimKey) ? b.claimKey : null;  // a Shortcut link made before accounts existed
        const ingest = randomKey();
        const out = await db("tps_create_user", {
          p_terms: st.terms, p_cred_id: cred.id, p_public_key: b64url(cred.publicKey), p_counter: cred.counter,
          p_transports: cred.transports || null, p_ingest_hash: sha256hex(ingest), p_claim_hash: claim ? sha256hex(claim) : null,
          ...settingsArgs(b.settings),
        });
        startSession(res, out.user_id);
        return res.status(200).json({ ok: true, shortcutKey: out.claimed ? claim : ingest, claimed: !!out.claimed });
      }
      // ── passkey: sign in ──
      case "login-options": {
        const options = await generateAuthenticationOptions({ rpID, userVerification: "required" });
        const state = sign({ t: "auth", c: options.challenge, exp: now() + 5 * 60e3 }, sessionKey);
        return res.status(200).json({ options, state });
      }
      case "login-verify": {
        const st = verify(b.state, sessionKey, now());
        if (!st || st.t !== "auth") return res.status(400).json({ error: "sign-in expired, try again" });
        const c = b.response?.id ? await db("tps_get_credential", { p_cred_id: String(b.response.id) }) : null;
        if (!c) return res.status(404).json({ error: "this passkey isn't registered here" });
        const v = await verifyAuthenticationResponse({
          response: b.response, expectedChallenge: st.c, expectedOrigin: origins, expectedRPID: rpID, requireUserVerification: true,
          credential: { id: c.id, publicKey: fromB64url(c.public_key), counter: Number(c.counter) || 0, transports: c.transports || undefined },
        });
        if (!v.verified) return res.status(401).json({ error: "passkey could not be verified" });
        await db("tps_login", { p_cred_id: c.id, p_counter: v.authenticationInfo.newCounter });
        startSession(res, c.user_id);
        return res.status(200).json({ ok: true });
      }
      case "logout":
        res.setHeader("Set-Cookie", cookieHeader("", 0));
        return res.status(200).json({ ok: true });
    }

    // ── everything below needs a signed-in session ──
    const s = session(req);
    if (b.action === "me" && !s) return res.status(200).json({ signedIn: false });
    if (!s) return res.status(401).json({ error: "please sign in" });
    const u = { p_user: s.u };
    let data;
    switch (b.action) {
      case "me": data = await db("tps_summary", u); break;
      case "settings": data = await db("tps_settings", { ...u, ...settingsArgs(b.settings) }); break;
      case "add": {
        const amount = parseAmount(typeof b.amount === "number" ? b.amount : String(b.amount ?? ""));
        if (amount == null) return res.status(400).json({ error: "invalid amount" });
        data = await db("tps_add_spend", { ...u, p_amount: amount, p_merchant: b.merchant ? String(b.merchant).slice(0, 80) : null });
        break;
      }
      case "delete-spend": data = await db("tps_delete_spend", { ...u, p_id: Number(b.id) }); break;
      case "new-shortcut-key": {
        const key = randomKey();
        await db("tps_rotate_ingest", { ...u, p_new_hash: sha256hex(key) });
        return res.status(200).json({ shortcutKey: key });
      }
      case "delete-account":
        await db("tps_delete_user", u);
        res.setHeader("Set-Cookie", cookieHeader("", 0));
        return res.status(200).json({ deleted: true });
      default:
        return res.status(400).json({ error: "unknown action" });
    }
    return res.status(200).json({ signedIn: true, ...data, message: notificationText(data) });
  }

  return async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");
    try {
      if (req.method === "GET") {
        res.setHeader("Content-Type", "text/plain; charset=utf-8");
        const { k, amount, merchant } = req.query || {};
        if (!validKey(k)) return res.status(400).send("Ten Percent: this link is missing its key. Make a new one at kiwee.one/ten-percent.");
        let value = null;
        if (amount !== undefined && amount !== "") {
          value = parseAmount(String(amount));
          if (value == null) return res.status(400).send(`Ten Percent: couldn't read the amount "${String(amount).slice(0, 30)}".`);
        }
        const s = await db("tps_ingest", { p_ingest_hash: sha256hex(k), p_amount: value, p_merchant: merchant ? String(merchant).slice(0, 80) : null });
        return res.status(200).send(notificationText(s));
      }
      if (req.method === "POST") {
        // Same-origin only: the browser always sends Origin on POST fetches.
        if (!origins.includes(req.headers?.origin)) return res.status(403).json({ error: "forbidden" });
        const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
        return await post(req, res, b);
      }
      res.setHeader("Allow", "GET, POST");
      return res.status(405).json({ error: "method not allowed" });
    } catch (e) {
      const status = e.status || 500;
      if (status >= 500 && !e.status) console.error("ten-percent", e);
      if (req.method === "GET") {
        return res.status(status).send(status === 404 ? "Ten Percent: this link no longer works — make a new one at kiwee.one/ten-percent." : `Ten Percent: ${e.status ? e.message : "something went wrong"}.`);
      }
      return res.status(status).json({ error: e.status ? e.message : (e.message?.includes("verif") ? "passkey could not be verified" : "something went wrong") });
    }
  };
}
