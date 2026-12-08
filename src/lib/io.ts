import type { AppData } from './types';
import { normalise } from './store.svelte';
import { effectiveRate, today, workAmount } from './calc';

function download(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  Object.assign(document.createElement('a'), { href: url, download: filename }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function exportJson(db: AppData) {
  download(JSON.stringify(db, null, 2), `invoicer-backup-${today()}.json`, 'application/json');
}

export async function readBackup(file: File): Promise<AppData> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('The file is not valid JSON.');
  }
  return normalise(parsed);
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (rows: unknown[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\r\n');

export function exportWorkCsv(db: AppData) {
  const cust = new Map(db.customers.map((c) => [c.id, c.name]));
  const svc = new Map(db.services.map((s) => [s.id, s]));
  const inv = new Map(db.invoices.map((i) => [i.id, i.number]));
  const rows: unknown[][] = [['Date', 'Customer', 'Service', 'Quantity', 'Unit', 'Rate', 'Amount', 'Notes', 'Invoice']];
  for (const w of [...db.work].sort((a, b) => a.date.localeCompare(b.date))) {
    const s = svc.get(w.serviceId);
    rows.push([w.date, cust.get(w.customerId), s?.name, w.quantity, s?.unit, effectiveRate(db, w), workAmount(db, w),
      w.notes, w.invoiceId ? inv.get(w.invoiceId) : '']);
  }
  download(toCsv(rows), `work-log-${today()}.csv`, 'text/csv');
}

export function exportInvoicesCsv(db: AppData, totalsOf: (id: string) => { net: number; vat: number; total: number }) {
  const cust = new Map(db.customers.map((c) => [c.id, c.name]));
  const rows: unknown[][] = [['Number', 'Issue date', 'Due date', 'Customer', 'Net', 'VAT', 'Total', 'Status', 'Paid date']];
  for (const i of [...db.invoices].sort((a, b) => a.issueDate.localeCompare(b.issueDate))) {
    const t = totalsOf(i.id);
    rows.push([i.number, i.issueDate, i.dueDate, cust.get(i.customerId), t.net, t.vat, t.total, i.status, i.paidDate ?? '']);
  }
  download(toCsv(rows), `invoices-${today()}.csv`, 'text/csv');
}
