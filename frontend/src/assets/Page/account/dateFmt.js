// "2026-12-07" -> "Mon, 7 Dec 2026" (or Khmer). Parsed as a local date so it never shifts a day.
export function fmtDate(iso, isKhmer) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!m) return iso || "";
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.toLocaleDateString(isKhmer ? "km-KH" : "en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
