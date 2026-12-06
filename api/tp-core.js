// Shared logic for /api/tp (Ten Percent). Pure functions — unit-tested in api/tp.test.js.

/**
 * Parse an amount as the iPhone Wallet hands it over: "€13.00", "13,00 €", "BGN 1 234,56",
 * "CHF 1'234.50", "$1,234.56", or a plain number.
 */
export function parseAmount(input) {
  if (typeof input === "number") return Number.isFinite(input) && input > 0 && input < 100000 ? Math.round(input * 100) / 100 : null;
  if (typeof input !== "string") return null;
  if (/-\s*[\d.,]/.test(input)) return null; // refunds / negatives aren't spending
  let s = input.replace(/[^\d.,]/g, "");
  if (!s) return null;
  const lastDot = s.lastIndexOf("."), lastComma = s.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    // the later separator is the decimal one
    const dec = lastDot > lastComma ? "." : ",";
    const thou = dec === "." ? "," : ".";
    s = s.split(thou).join("").replace(dec, ".");
  } else if (lastComma >= 0) {
    // "13,50" → decimal; "1,234" → thousands
    s = /,\d{1,2}$/.test(s) && s.split(",").length === 2 ? s.replace(",", ".") : s.split(",").join("");
  } else if (lastDot >= 0 && s.split(".").length > 2) {
    // "1.234.567" → thousands separators only
    s = s.split(".").join("");
  }
  const n = Number(s);
  return Number.isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) / 100 : null;
}

export function money(value, currency = "EUR") {
  try {
    return new Intl.NumberFormat("en-IE", { style: "currency", currency, minimumFractionDigits: 2 }).format(value);
  } catch {
    return `${Number(value).toFixed(2)} ${currency}`;
  }
}

/** The one-line message the Shortcut shows as a notification after each tap. */
export function notificationText(summary) {
  const cur = summary.currency || "EUR";
  const total = Number(summary.total) || 0;
  const pct = Number(summary.save_pct ?? 10);
  const limit = summary.daily_limit == null ? null : Number(summary.daily_limit);
  const save = Math.round(total * pct) / 100;
  const parts = [`${money(total, cur)} spent today.`];
  if (limit != null && limit > 0) {
    parts.push(total <= limit ? `${money(limit - total, cur)} left of ${money(limit, cur)}.` : `${money(total - limit, cur)} over your ${money(limit, cur)}.`);
  }
  parts.push(`Put ${money(save, cur)} into savings (${pct % 1 ? pct : pct.toFixed(0)}%).`);
  return parts.join(" ");
}
