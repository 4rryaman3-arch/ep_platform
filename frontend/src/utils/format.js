const CURRENCY = import.meta.env.VITE_CURRENCY || "USD";

const moneyFmt = new Intl.NumberFormat(undefined, { style: "currency", currency: CURRENCY, maximumFractionDigits: 2 });
const compactFmt = new Intl.NumberFormat(undefined, { style: "currency", currency: CURRENCY, notation: "compact", maximumFractionDigits: 1 });

export const money = (v) => (v === null || v === undefined || v === "" ? "—" : moneyFmt.format(Number(v)));
export const moneyCompact = (v) => compactFmt.format(Number(v || 0));
export const number = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString());

export const date = (v) => (v ? new Date(v.length === 10 ? `${v}T00:00:00` : v).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—");
export const datetime = (v) => (v ? new Date(v).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—");

/** ISO string -> value for <input type="datetime-local"> */
export const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const humanize = (s) => (s ? String(s).replace(/[_.]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "");

export function downloadCsv(filename, columns, rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [columns.map((c) => esc(c.label)).join(",")];
  rows.forEach((r) => lines.push(columns.map((c) => esc(c.csv ? c.csv(r) : r[c.key])).join(",")));
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
