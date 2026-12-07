// Run: npm test — Ten Percent server: tokens, origin checks, sessions, Shortcut ingest.
import { test } from "node:test";
import assert from "node:assert/strict";
import { sign, verify, sha256hex } from "../api/_tp/crypto.js";
import { createHandler, TERMS_VERSION } from "../api/_tp/handler.js";
import { memoryDb } from "./tp-memdb.js";

const KEY = "test-session-key-0123456789abcdef";
const ORIGIN = "https://www.kiwee.one";

function mockRes() {
  const r = { statusCode: 200, headers: {}, body: undefined };
  r.status = (c) => { r.statusCode = c; return r; };
  r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; };
  r.json = (b) => { r.body = b; return r; };
  r.send = (b) => { r.body = b; return r; };
  return r;
}
const call = async (h, req) => { const res = mockRes(); await h({ headers: {}, ...req }, res); return res; };
const setup = () => { const db = memoryDb(); return { db, h: createHandler({ db: db.call, sessionKey: KEY, rpID: "kiwee.one", origins: [ORIGIN] }) }; };

test("signed tokens: round-trip, tamper, expiry, wrong key", () => {
  const t = sign({ u: "abc", exp: Date.now() + 1000 }, KEY);
  assert.equal(verify(t, KEY).u, "abc");
  assert.equal(verify(t.slice(0, -2) + "xx", KEY), null);
  assert.equal(verify(t, "other-key"), null);
  assert.equal(verify(sign({ u: "abc", exp: Date.now() - 1 }, KEY), KEY), null);
  assert.equal(verify("garbage", KEY), null);
  assert.equal(verify(undefined, KEY), null);
});

test("POST needs the site's own Origin", async () => {
  const { h } = setup();
  assert.equal((await call(h, { method: "POST", headers: { origin: "https://evil.example" }, body: { action: "me" } })).statusCode, 403);
  assert.equal((await call(h, { method: "POST", headers: {}, body: { action: "me" } })).statusCode, 403);
  const ok = await call(h, { method: "POST", headers: { origin: ORIGIN }, body: { action: "me" } });
  assert.deepEqual(ok.body, { signedIn: false });
});

test("account actions need a valid session cookie", async () => {
  const { db, h } = setup();
  const userId = db.seedUser("tp_" + "a".repeat(40));
  const post = (body, cookie) => call(h, { method: "POST", headers: { origin: ORIGIN, cookie }, body });
  assert.equal((await post({ action: "add", amount: "5" })).statusCode, 401);
  assert.equal((await post({ action: "add", amount: "5" }, `tp_s=${sign({ u: userId, exp: Date.now() + 1e4 }, "wrong")}`)).statusCode, 401);
  const cookie = `tp_s=${sign({ u: userId, exp: Date.now() + 1e4 }, KEY)}`;
  const r = await post({ action: "add", amount: "€4,50", merchant: "Kiosk" }, cookie);
  assert.equal(r.statusCode, 200);
  assert.equal(r.body.total, 4.5);
  assert.match(r.body.message, /€4\.50 spent today/);
  assert.equal((await post({ action: "add", amount: "-3" }, cookie)).statusCode, 400);
  const id = r.body.items[0].id;
  assert.equal((await post({ action: "delete-spend", id }, cookie)).body.total, 0);
  const del = await post({ action: "delete-account" }, cookie);
  assert.equal(del.body.deleted, true);
  assert.match(del.headers["set-cookie"], /Max-Age=0/);
  assert.equal((await post({ action: "me" }, cookie)).statusCode, 401); // user is gone
});

test("sign-up refuses without the current terms", async () => {
  const { h } = setup();
  const post = (body) => call(h, { method: "POST", headers: { origin: ORIGIN }, body });
  assert.equal((await post({ action: "register-options" })).statusCode, 400);
  assert.equal((await post({ action: "register-options", terms: "2020-01-01" })).statusCode, 400);
  const ok = await post({ action: "register-options", terms: TERMS_VERSION });
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.body.options.rp.id, "kiwee.one");
  assert.equal(ok.body.options.authenticatorSelection.userVerification, "required");
  // a login challenge can't be replayed as a sign-up state
  const login = await post({ action: "login-options" });
  assert.equal((await post({ action: "register-verify", state: login.body.state, response: {} })).statusCode, 400);
});

test("Shortcut GET: add-only key, plain-text answers", async () => {
  const { db, h } = setup();
  const k = "tp_" + "b".repeat(40);
  const userId = db.seedUser(k);
  const get = (query) => call(h, { method: "GET", query });
  const r = await get({ k, amount: "13,00 €", merchant: "Café" });
  assert.equal(r.statusCode, 200);
  assert.match(r.body, /^€13\.00 spent today\./);
  assert.match((await get({ k })).body, /€13\.00 spent today/);           // no amount: just the total
  assert.equal((await get({ k, amount: "abc" })).statusCode, 400);
  assert.equal((await get({ k: "short" })).statusCode, 400);
  const unknown = await get({ k: "tp_" + "c".repeat(40), amount: "1" });
  assert.equal(unknown.statusCode, 404);
  assert.match(unknown.body, /no longer works/);
  // rotating the key kills the old link
  const cookie = `tp_s=${sign({ u: userId, exp: Date.now() + 1e4 }, KEY)}`;
  const rot = await call(h, { method: "POST", headers: { origin: ORIGIN, cookie }, body: { action: "new-shortcut-key" } });
  assert.match(rot.body.shortcutKey, /^tp_[A-Za-z0-9_-]{40}$/);
  assert.equal((await get({ k, amount: "1" })).statusCode, 404);
  assert.equal((await get({ k: rot.body.shortcutKey, amount: "1" })).statusCode, 200);
  assert.equal(db.wallet(userId).token_hash, sha256hex(rot.body.shortcutKey));
});
