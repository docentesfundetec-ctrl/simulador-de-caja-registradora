export const MAX_ENTRY = 999999999;
const currency = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
export const formatCurrency = value => currency.format(value);

export function parseEntry(value) {
  return /^\d{1,9}$/.test(String(value)) ? Number(value) : 0;
}

export function appendDigits(previous, digits, replace = false) {
  if (!/^\d{1,2}$/.test(digits)) return previous;
  const candidate = ((replace || previous === '0' ? '' : previous) + digits).replace(/^0+(?=\d)/, '');
  return candidate.length <= 9 ? candidate : (replace ? '0' : previous);
}

export function saleResult(total, entered, balance) {
  const tendered = entered || total;
  const change = tendered - total;
  if (![total, tendered, balance].every(Number.isSafeInteger) || total <= 0 || balance < 0 || tendered < total || balance + total > MAX_ENTRY) return { ok: false };
  return { ok: true, tendered, change };
}
