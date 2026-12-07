// In-memory stand-in for the ten_percent Postgres functions (same names, arguments and errors),
// used by the unit tests and the local browser test.
import { randomUUID } from "node:crypto";

const fail = (message) => { const e = new Error(message); e.status = { "unknown key": 404, "unknown user": 401, "invalid amount": 400 }[message] || 500; throw e; };

export function memoryDb() {
  const users = new Map(), creds = new Map(), wallets = new Map(); // wallets keyed by user id
  const spends = []; let nextId = 1;
  const walletByHash = (h) => [...wallets.values(), ...legacy.values()].find((w) => w.token_hash === h);
  const today = (w) => spends.filter((s) => s.wallet === w && new Date(s.at).toDateString() === new Date().toDateString());
  const summary = (w) => {
    const items = today(w).sort((a, b) => b.at.localeCompare(a.at));
    const total = Math.round(items.reduce((t, s) => t + s.amount, 0) * 100) / 100;
    return { total, count: items.length, daily_limit: w.daily_limit, save_pct: w.save_pct, currency: w.currency, tz: w.tz,
      items: items.map((s) => ({ id: s.id, amount: s.amount, merchant: s.merchant, source: s.source, at: s.at })),
      week: [{ day: new Date().toISOString().slice(0, 10), total }] };
  };
  const userWallet = (u) => wallets.get(u) || fail("unknown user");
  const add = (w, amount, merchant, source) => {
    if (!(amount > 0 && amount < 100000)) fail("invalid amount");
    spends.push({ id: nextId++, wallet: w, amount: Math.round(amount * 100) / 100, merchant: merchant || null, source, at: new Date().toISOString() });
  };

  const fns = {
    tps_create_user(a) {
      if (creds.has(a.p_cred_id)) fail("duplicate key");
      const id = randomUUID(); users.set(id, { terms: a.p_terms });
      creds.set(a.p_cred_id, { id: a.p_cred_id, user_id: id, public_key: a.p_public_key, counter: a.p_counter, transports: a.p_transports });
      const settings = { daily_limit: a.p_daily_limit, save_pct: a.p_save_pct, currency: a.p_currency, tz: a.p_tz };
      const old = a.p_claim_hash && legacy.get(a.p_claim_hash);
      if (old) { legacy.delete(a.p_claim_hash); wallets.set(id, old); return { user_id: id, claimed: true }; } // claimed wallet keeps its own settings, like the SQL
      wallets.set(id, { token_hash: a.p_ingest_hash, ...settings });
      return { user_id: id, claimed: false };
    },
    tps_get_credential: (a) => creds.get(a.p_cred_id) || null,
    tps_login(a) { const c = creds.get(a.p_cred_id); if (c) c.counter = a.p_counter; return null; },
    tps_delete_user(a) {
      const w = wallets.get(a.p_user); if (!w) return false;
      for (let i = spends.length - 1; i >= 0; i--) if (spends[i].wallet === w) spends.splice(i, 1);
      wallets.delete(a.p_user); users.delete(a.p_user);
      for (const [k, c] of creds) if (c.user_id === a.p_user) creds.delete(k);
      return true;
    },
    tps_summary: (a) => summary(userWallet(a.p_user)),
    tps_settings(a) { const w = userWallet(a.p_user); Object.assign(w, { daily_limit: a.p_daily_limit, save_pct: a.p_save_pct, currency: a.p_currency, tz: a.p_tz }); return summary(w); },
    tps_add_spend(a) { const w = userWallet(a.p_user); add(w, a.p_amount, a.p_merchant, "manual"); return summary(w); },
    tps_delete_spend(a) { const w = userWallet(a.p_user); const i = spends.findIndex((s) => s.id === a.p_id && s.wallet === w); if (i >= 0) spends.splice(i, 1); return summary(w); },
    tps_rotate_ingest(a) { userWallet(a.p_user).token_hash = a.p_new_hash; return null; },
    tps_ingest(a) {
      const w = walletByHash(a.p_ingest_hash) || fail("unknown key");
      if (a.p_amount != null) add(w, a.p_amount, a.p_merchant, "applepay");
      const { total, count, daily_limit, save_pct, currency } = summary(w);
      return { total, count, daily_limit, save_pct, currency };
    },
  };
  const legacy = new Map(); // unowned v1 wallets, keyed by token hash

  return {
    async call(fn, args) { if (!fns[fn]) throw new Error("no such function " + fn); return structuredClone(fns[fn](args)); },
    seedUser(ingestKey) {
      const id = randomUUID(); users.set(id, {});
      wallets.set(id, { token_hash: sha(ingestKey), daily_limit: 20, save_pct: 10, currency: "EUR", tz: "Europe/Sofia" });
      return id;
    },
    seedLegacy(key) { legacy.set(sha(key), { token_hash: sha(key), daily_limit: 15, save_pct: 10, currency: "EUR", tz: "Europe/Sofia" }); },
    wallet: (u) => wallets.get(u),
    counts: () => ({ users: users.size, creds: creds.size, spends: spends.length }),
  };
}

import { createHash } from "node:crypto";
const sha = (s) => createHash("sha256").update(s).digest("hex");
