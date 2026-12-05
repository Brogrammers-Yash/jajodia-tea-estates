export const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

// Turns a typed value into a number of zero or more, or null when blank.
export function num(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = parseFloat(v);
  return Number.isNaN(n) ? null : Math.max(0, n);
}

export function money(x) {
  const t = Math.abs(x).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${x < 0 ? '-' : ''}₹${t}`;
}

export const kgf = (x) => String(Number(x.toFixed(2)));
const trim = (n, d) => String(parseFloat(n.toFixed(d)));

// Short numbers for chart axes: 12K, 1.25L (lakh)
export function axisFmt(v) {
  const a = Math.abs(v);
  const s = v < 0 ? '-' : '';
  if (a >= 1e5) return `${s}${trim(a / 1e5, 2)}L`;
  if (a >= 1e4) return `${s}${trim(a / 1e3, 1)}K`;
  return s + Math.round(a).toLocaleString('en-IN');
}
export function tipFmt(v) {
  const a = Math.abs(v);
  const s = v < 0 ? '-' : '';
  if (a >= 1e5) return `${s}₹${trim(a / 1e5, 2)}L`;
  if (a >= 1e4) return `${s}₹${trim(a / 1e3, 1)}K`;
  return `${s}₹${Math.round(a).toLocaleString('en-IN')}`;
}
export const kgAxis = (v) => Math.round(v).toLocaleString('en-IN');
