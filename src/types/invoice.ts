export type InvoiceStatus = 'draft' | 'sent' | 'paid';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'NGN' | 'JPY';
export type PaymentTerms = 'Due on Receipt' | 'Net 7' | 'Net 15' | 'Net 30' | 'Net 60';
export type PaperSize = 'letter' | 'a4';
export type AccentTheme = 'ink' | 'cobalt' | 'forest' | 'slate';
export type DiscountType = 'percent' | 'fixed';

export type AppView = 'editor' | 'invoices' | 'clients' | 'profile' | 'signup';

export const CURRENCIES: { code: CurrencyCode; label: string; symbol: string }[] = [
  { code: 'USD', label: 'USD — US Dollar', symbol: '$' },
  { code: 'EUR', label: 'EUR — Euro', symbol: '€' },
  { code: 'GBP', label: 'GBP — British Pound', symbol: '£' },
  { code: 'CAD', label: 'CAD — Canadian Dollar', symbol: 'CA$' },
  { code: 'AUD', label: 'AUD — Australian Dollar', symbol: 'A$' },
  { code: 'NGN', label: 'NGN — Nigerian Naira', symbol: '₦' },
  { code: 'JPY', label: 'JPY — Japanese Yen', symbol: '¥' },
];

export const PAYMENT_TERMS_OPTIONS: PaymentTerms[] = [
  'Due on Receipt',
  'Net 7',
  'Net 15',
  'Net 30',
  'Net 60',
];

export const ACCENT_THEMES: Record<
  AccentTheme,
  { label: string; hex: string; softBg: string; borderHex: string; rgb: [number, number, number] }
> = {
  ink: {
    label: 'Classic Ink',
    hex: '#0F172A',
    softBg: '#F1F5F9',
    borderHex: '#CBD5E1',
    rgb: [15, 23, 42],
  },
  cobalt: {
    label: 'Cobalt',
    hex: '#1D4ED8',
    softBg: '#EFF6FF',
    borderHex: '#BFDBFE',
    rgb: [29, 78, 216],
  },
  forest: {
    label: 'Forest',
    hex: '#14532D',
    softBg: '#F0FDF4',
    borderHex: '#BBF7D0',
    rgb: [20, 83, 45],
  },
  slate: {
    label: 'Slate',
    hex: '#334155',
    softBg: '#F8FAFC',
    borderHex: '#CBD5E1',
    rgb: [51, 65, 85],
  },
};

/** Validation bounds mirrored verbatim from firebase-blueprint.json */
export const SCHEMA_LIMITS = {
  ownerId: 128,
  businessName: 120,
  contactName: 120,
  email: 160,
  phone: 40,
  address: 400,
  taxId: 64,
  taxLabel: 32,
  invoiceNumber: 40,
  invoicePrefix: 16,
  clientName: 120,
  clientCompany: 120,
  clientNotes: 600,
  notes: 1000,
  paymentDetails: 1000,
  itemDescription: 500,
  maxItems: 50,
  logoDataUrl: 80000,
  avatarDataUrl: 40000,
} as const;

export const PATTERNS = {
  id: /^[a-zA-Z0-9_\-]+$/,
  prefix: /^[a-zA-Z0-9\-_]{0,16}$/,
  isoDate: /^\d{4}-\d{2}-\d{2}$/,
  logoDataUrl: /^(|data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+)$/,
  avatarDataUrl: /^(|data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+)$/,
} as const;

export interface InvoiceItemDraft {
  id: string;
  description: string;
  quantity: number;
  rate: number;
}

export interface InvoiceDraft {
  id: string | null;
  invoiceNumber: string;
  status: InvoiceStatus;
  currency: CurrencyCode;
  paperSize: PaperSize;
  accentTheme: AccentTheme;
  issueDate: string;
  dueDate: string;
  paymentTerms: PaymentTerms;
  fromName: string;
  fromEmail: string;
  fromAddress: string;
  fromTaxId: string;
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  clientAddress: string;
  discountType: DiscountType;
  discountValue: number;
  taxLabel: string;
  taxRate: number;
  notes: string;
  paymentDetails: string;
  paidAt: string;
  items: InvoiceItemDraft[];
}

export interface InvoiceRecord {
  id: string;
  ownerId: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  currency: CurrencyCode;
  paperSize: PaperSize;
  accentTheme: AccentTheme;
  issueDate: string;
  dueDate: string;
  paymentTerms: PaymentTerms;
  fromName: string;
  fromEmail: string;
  fromAddress: string;
  fromTaxId: string;
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  clientAddress: string;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  taxLabel: string;
  taxRate: number;
  taxAmount: number;
  subtotal: number;
  total: number;
  itemCount: number;
  notes: string;
  paymentDetails: string;
  paidAt: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ClientRecord {
  id: string;
  ownerId: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ClientInput {
  id?: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
}

export interface BusinessProfile {
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
  taxId: string;
  defaultCurrency: CurrencyCode;
  defaultTaxLabel: string;
  defaultTaxRate: number;
  defaultPaymentTerms: PaymentTerms;
  defaultNotes: string;
  defaultPaymentDetails: string;
  invoicePrefix: string;
  logoDataUrl: string;
  avatarDataUrl: string;
}

export const EMPTY_BUSINESS_PROFILE: BusinessProfile = {
  businessName: '',
  contactName: '',
  email: '',
  phone: '',
  address: '',
  taxId: '',
  defaultCurrency: 'USD',
  defaultTaxLabel: 'Tax',
  defaultTaxRate: 0,
  defaultPaymentTerms: 'Net 15',
  defaultNotes: 'Thank you for your business. Please reach out if you have any questions about this invoice.',
  defaultPaymentDetails: '',
  invoicePrefix: 'INV-',
  logoDataUrl: '',
  avatarDataUrl: '',
};

export interface InvoiceTotals {
  lineAmounts: number[];
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  total: number;
}
