// Typst → PDF, entirely in the browser via the typst.ts WebAssembly compiler.
import { createTypstCompiler, type TypstCompiler } from '@myriaddreamin/typst.ts/compiler';
import { loadFonts } from '@myriaddreamin/typst.ts/options.init';
import wasmUrl from '@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm?url';

import classic from './templates/classic.typ?raw';
import modern from './templates/modern.typ?raw';
import minimal from './templates/minimal.typ?raw';
import type { AppData, Invoice, TemplateId } from './types';
import { discountLabel, fmtDate, fmtQty, invoiceTotals, lineAmount, money, plural } from './calc';

export const TEMPLATES: Record<TemplateId, { label: string; source: string; blurb: string }> = {
  classic: { label: 'Classic', source: classic, blurb: 'Serif letterhead, ruled table' },
  modern: { label: 'Modern', source: modern, blurb: 'Colour header band, striped rows' },
  minimal: { label: 'Minimal', source: minimal, blurb: 'Light and airy, monospaced figures' },
};

const FONTS = [
  'LibertinusSerif-Regular.otf',
  'LibertinusSerif-Bold.otf',
  'LibertinusSerif-Italic.otf',
  'LibertinusSerif-Semibold.otf',
  'IBMPlexSans-Regular.ttf',
  'IBMPlexSans-Medium.ttf',
  'IBMPlexSans-Bold.ttf',
  'IBMPlexSans-Light.ttf',
  'DejaVuSansMono.ttf',
  'DejaVuSansMono-Bold.ttf',
].map((f) => new URL(`${import.meta.env.BASE_URL}fonts/${f}`, location.href).href);

let compilerP: Promise<TypstCompiler> | null = null;

function getCompiler() {
  compilerP ??= (async () => {
    const c = createTypstCompiler();
    await c.init({
      getModule: () => wasmUrl,
      beforeBuild: [loadFonts(FONTS, { assets: false })],
    });
    return c;
  })().catch((e) => {
    compilerP = null;
    throw e;
  });
  return compilerP;
}

/** Start loading the compiler in the background so the first PDF is quick. */
export const warmUp = () => getCompiler().catch(() => {});

const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);

export function invoiceData(db: AppData, inv: Invoice) {
  const b = db.business;
  const c = db.customers.find((x) => x.id === inv.customerId);
  const t = invoiceTotals(inv);
  const terms = db.settings.paymentTermsDays > 0
    ? `Payment due within ${db.settings.paymentTermsDays} days.`
    : 'Payment due on receipt.';
  return {
    accent: db.settings.accent || '#2f6b3a',
    business: { ...b, address: lines(b.address) },
    customer: { name: c?.name ?? 'Unknown customer', address: lines(c?.address ?? '') },
    invoice: {
      number: inv.number,
      issueDate: fmtDate(inv.issueDate, 'long'),
      dueDate: fmtDate(inv.dueDate, 'long'),
      notes: inv.notes,
      terms,
    },
    lines: [...inv.lines]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((l) => ({
        date: fmtDate(l.date),
        description: l.description,
        qty: fmtQty(l.quantity),
        unit: plural(l.unit, l.quantity),
        rate: money(l.rate),
        amount: money(lineAmount(l)),
      })),
    totals: {
      subtotal: money(t.subtotal),
      showDiscount: t.discount > 0,
      discountLabel: discountLabel(inv),
      discount: money(t.discount),
      showVat: inv.vatEnabled,
      net: money(t.net),
      vatLabel: `VAT @ ${fmtQty(inv.vatRate)}%`,
      vat: money(t.vat),
      total: money(t.total),
    },
  };
}

// The compiler holds one in-memory filesystem, so serialise compiles.
let queue: Promise<unknown> = Promise.resolve();

export function renderPdf(db: AppData, inv: Invoice): Promise<Uint8Array> {
  const job = queue.then(async () => {
    const c = await getCompiler();
    c.addSource('/main.typ', TEMPLATES[inv.template]?.source ?? classic);
    c.mapShadow('/data.json', new TextEncoder().encode(JSON.stringify(invoiceData(db, inv))));
    const r = await c.compile({ mainFilePath: '/main.typ', format: 1 /* pdf */, diagnostics: 'unix' });
    if (!r.result) {
      throw new Error('Typst failed: ' + (r.diagnostics ?? []).map((d: unknown) => String(d)).join('\n'));
    }
    return r.result as Uint8Array;
  });
  queue = job.catch(() => {});
  return job;
}

export const pdfBlobUrl = (bytes: Uint8Array) =>
  URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));

export function downloadPdf(bytes: Uint8Array, filename: string) {
  const url = pdfBlobUrl(bytes);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Print via a hidden iframe; falls back to opening the PDF in a new tab. */
export function printPdf(bytes: Uint8Array) {
  const url = pdfBlobUrl(bytes);
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  frame.src = url;
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch {
      window.open(url, '_blank');
    }
    setTimeout(() => { frame.remove(); URL.revokeObjectURL(url); }, 60_000);
  };
  document.body.appendChild(frame);
}
