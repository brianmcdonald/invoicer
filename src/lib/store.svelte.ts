import type { AppData } from './types';
import { uid } from './calc';

const KEY = 'farm-invoicer:v1';

export function defaultData(): AppData {
  const year = String(new Date().getFullYear());
  const services = [
    { name: 'Round baling', unit: 'bale' },
    { name: 'Bale wrapping', unit: 'bale' },
    { name: 'Mowing', unit: 'acre' },
    { name: 'Hedge cutting', unit: 'hour' },
  ].map((s) => ({ id: uid(), archived: false, ...s }));
  return {
    version: 1,
    business: {
      name: 'William & Paul Mc Donald',
      tagline: 'Agricultural Contractor',
      address: '',
      phone: '',
      email: '',
      vatNumber: '',
      accountName: 'William & Paul Mc Donald',
      bankName: '',
      iban: '',
      bic: '',
      footer: 'William & Paul Mc Donald · Agricultural Contractor',
    },
    settings: {
      invoicePrefix: 'INV-',
      nextInvoiceNumber: 1,
      paymentTermsDays: 30,
      vatEnabled: true,
      vatRate: 13.5,
      defaultTemplate: 'classic',
      accent: '#2f6b3a',
      defaultNotes: 'Thank you for your business.',
    },
    customers: [],
    services,
    rates: { [year]: {} },
    work: [],
    invoices: [],
  };
}

/** Fill in any fields missing from older/partial data so the app never crashes on import. */
export function normalise(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') throw new Error('Not a valid backup file.');
  const r = raw as Partial<AppData>;
  const arrays = ['customers', 'services', 'work', 'invoices'] as const;
  for (const k of arrays) {
    if (r[k] !== undefined && !Array.isArray(r[k])) throw new Error(`"${k}" should be a list.`);
  }
  if (!r.business && !r.customers && !r.work) throw new Error('This file does not look like an invoicer backup.');
  const d = defaultData();
  return {
    version: 1,
    business: { ...d.business, ...(r.business ?? {}) },
    settings: { ...d.settings, ...(r.settings ?? {}) },
    customers: r.customers ?? [],
    services: r.services ?? d.services,
    rates: r.rates ?? {},
    work: r.work ?? [],
    invoices: r.invoices ?? [],
  };
}

function load(): AppData {
  try {
    const s = localStorage.getItem(KEY);
    if (s) return normalise(JSON.parse(s));
  } catch (e) {
    console.error('Could not load saved data', e);
  }
  return defaultData();
}

export const db: AppData = $state(load());

export const saveError = $state({ message: '' });

$effect.root(() => {
  $effect(() => {
    const json = JSON.stringify(db);
    try {
      localStorage.setItem(KEY, json);
      saveError.message = '';
    } catch (e) {
      saveError.message = 'Could not save to browser storage: ' + (e as Error).message;
    }
  });
});

export function replaceAll(next: AppData) {
  for (const k of Object.keys(next) as (keyof AppData)[]) {
    (db as any)[k] = next[k];
  }
}
