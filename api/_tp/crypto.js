// Small crypto helpers for Ten Percent: base64url, SHA-256, HMAC-signed tokens.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const b64url = (buf) => Buffer.from(buf).toString("base64url");
export const fromB64url = (s) => new Uint8Array(Buffer.from(s, "base64url"));
export const sha256hex = (s) => createHash("sha256").update(String(s), "utf8").digest("hex");
export const randomKey = (prefix = "tp_") => prefix + randomBytes(30).toString("base64url"); // ~40 chars, 240 bits

/** Sign a small JSON payload: "<payload>.<mac>". Used for sessions and passkey challenges. */
export function sign(payload, key) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = createHmac("sha256", key).update(body).digest("base64url");
  return `${body}.${mac}`;
}

/** Verify a token from sign(); returns the payload or null (bad signature, malformed or expired). */
export function verify(token, key, now = Date.now()) {
  if (typeof token !== "string" || token.length > 4096) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = createHmac("sha256", key).update(body).digest();
  let given;
  try { given = Buffer.from(mac, "base64url"); } catch { return null; }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  let payload;
  try { payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")); } catch { return null; }
  if (!payload || typeof payload.exp !== "number" || payload.exp < now) return null;
  return payload;
}
