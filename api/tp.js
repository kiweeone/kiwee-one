// /api/tp — Ten Percent (kiwee.one/ten-percent). Logic lives in api/_tp/handler.js.
import { createHandler } from "./_tp/handler.js";
import { makeDb } from "./_tp/db.js";

const db = makeDb({
  url: process.env.TP_SUPABASE_URL || "https://sjxakaecslrhnumnhfqb.supabase.co",
  // Publishable key: public by design. The functions it can reach all demand TP_SERVER_SECRET.
  key: process.env.TP_SUPABASE_KEY || "sb_publishable_xK8JyfpeyOGaVq63Puu9AQ_Rn8OXQ-S",
  secret: process.env.TP_SERVER_SECRET,
});

export default createHandler({
  db,
  sessionKey: process.env.TP_SESSION_KEY,
  rpID: "kiwee.one",
  origins: ["https://www.kiwee.one", "https://kiwee.one"],
});
