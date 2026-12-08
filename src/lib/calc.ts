import type { AppData, Invoice, InvoiceLine, RateTable, WorkEntry } from './types';

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

const eur = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
export const money = (n: number) => eur.format(n);

export const fmtQty = (n: number) =>
  new Intl.NumberFormat('en-IE', { maximumFractionDigits: 2 }).format(n);

export function fmtDate(iso: string, style: 'short' | 'long' = 'short'): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return style === 'long'
    ? dt.toLocaleDateString('en-IE', { day: 'numeric', month: 'short', year: 'numeric' })
    : dt.toLocaleDateString('en-IE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export const today = () => toISO(new Date());
export function toISO(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function addDays(iso: string, days: number) {
  const [y, m, d] = iso.split('-').map(Number);
  return toISO(new Date(y, m - 1, d + days));
}
export const yearOf = (iso: string) => iso.slice(0, 4);

export function plural(unit: string, qty: number) {
  if (!unit || qty === 1) return unit;
  if (/(s|x|ch|sh)$/i.test(unit)) return unit + 'es';
  return unit + 's';
}

/** Rate for a service in the year the work was done (undefined if not configured). */
export function rateFor(rates: RateTable, serviceId: string, date: string): number | undefined {
  return rates[yearOf(date)]?.[serviceId];
}

export function effectiveRate(data: AppData, w: WorkEntry): number | undefined {
  return w.rateOverride ?? rateFor(data.rates, w.serviceId, w.date);
}

export function workAmount(data: AppData, w: WorkEntry): number | undefined {
  const r = effectiveRate(data, w);
  return r === undefined ? undefined : round2(w.quantity * r);
}

export function workToLine(data: AppData, w: WorkEntry): InvoiceLine {
  const svc = data.services.find((s) => s.id === w.serviceId);
  return {
    workId: w.id,
    date: w.date,
    description: svc?.name + (w.notes ? ` — ${w.notes}` : ''),
    quantity: w.quantity,
    unit: svc?.unit ?? '',
    rate: effectiveRate(data, w) ?? 0,
  };
}

export const lineAmount = (l: InvoiceLine) => round2(l.quantity * l.rate);

export interface Totals {
  subtotal: number;
  discount: number;
  net: number;
  vat: number;
  total: number;
}

export function invoiceTotals(inv: Pick<Invoice, 'lines' | 'discountType' | 'discountValue' | 'vatEnabled' | 'vatRate'>): Totals {
  const subtotal = round2(inv.lines.reduce((s, l) => s + lineAmount(l), 0));
  let discount = 0;
  if (inv.discountType === 'percent') discount = round2((subtotal * inv.discountValue) / 100);
  else if (inv.discountType === 'fixed') discount = round2(inv.discountValue);
  discount = Math.min(Math.max(discount, 0), subtotal);
  const net = round2(subtotal - discount);
  const vat = inv.vatEnabled ? round2((net * inv.vatRate) / 100) : 0;
  return { subtotal, discount, net, vat, total: round2(net + vat) };
}

export function discountLabel(inv: Pick<Invoice, 'discountType' | 'discountValue' | 'discountLabel'>) {
  const base = inv.discountLabel.trim() || 'Discount';
  return inv.discountType === 'percent' ? `${base} (${fmtQty(inv.discountValue)}%)` : base;
}

export const uid = () =>
  (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));
