export type ID = string;

export interface Business {
  name: string;
  tagline: string;
  address: string; // multi-line
  phone: string;
  email: string;
  vatNumber: string;
  accountName: string;
  bankName: string;
  iban: string;
  bic: string;
  footer: string;
}

export interface Settings {
  invoicePrefix: string;
  nextInvoiceNumber: number;
  paymentTermsDays: number;
  vatEnabled: boolean;
  vatRate: number; // percent
  defaultTemplate: TemplateId;
  accent: string; // hex colour
  defaultNotes: string;
}

export interface Customer {
  id: ID;
  name: string;
  address: string; // multi-line
  phone: string;
  email: string;
  notes: string;
  archived: boolean;
}

/** A type of work William & Paul Mc Donald charge for, e.g. "Round baling" per "bale". */
export interface Service {
  id: ID;
  name: string;
  unit: string; // singular label: hour, acre, bale, load…
  archived: boolean;
}

/** rates[year][serviceId] = price per unit (EUR) */
export type RateTable = Record<string, Record<ID, number>>;

export interface WorkEntry {
  id: ID;
  customerId: ID;
  serviceId: ID;
  date: string; // YYYY-MM-DD
  quantity: number;
  rateOverride: number | null; // null = use the rate for the year
  notes: string;
  invoiceId: ID | null;
}

export interface InvoiceLine {
  workId: ID | null;
  date: string;
  description: string;
  quantity: number;
  unit: string;
  rate: number;
}

export type DiscountType = 'none' | 'percent' | 'fixed';
export type InvoiceStatus = 'draft' | 'issued' | 'paid';
export type TemplateId = 'classic' | 'modern' | 'minimal';

export interface Invoice {
  id: ID;
  number: string;
  customerId: ID;
  issueDate: string;
  dueDate: string;
  lines: InvoiceLine[]; // snapshot taken when the invoice is created
  discountType: DiscountType;
  discountValue: number;
  discountLabel: string;
  vatEnabled: boolean;
  vatRate: number;
  template: TemplateId;
  notes: string;
  status: InvoiceStatus;
  paidDate: string | null;
}

export interface AppData {
  version: 1;
  business: Business;
  settings: Settings;
  customers: Customer[];
  services: Service[];
  rates: RateTable;
  work: WorkEntry[];
  invoices: Invoice[];
}
