import type {
  BusinessProfile,
  CurrencyCode,
  InvoiceDraft,
  InvoiceTotals,
  PaymentTerms,
} from '../types/invoice';

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function computeInvoiceTotals(
  items: { quantity: number; rate: number }[],
  discountType: 'percent' | 'fixed',
  discountValue: number,
  taxRate: number
): InvoiceTotals {
  const lineAmounts = items.map((item) => {
    const qty = clampNumber(Number(item.quantity) || 0, 0, 1_000_000);
    const rate = clampNumber(Number(item.rate) || 0, 0, 100_000_000);
    return roundMoney(qty * rate);
  });

  const subtotal = roundMoney(lineAmounts.reduce((sum, amt) => sum + amt, 0));

  const safeDiscountVal = clampNumber(Number(discountValue) || 0, 0, 100_000_000);
  const rawDiscount =
    discountType === 'percent'
      ? subtotal * (Math.min(safeDiscountVal, 100) / 100)
      : safeDiscountVal;
  const discountAmount = roundMoney(Math.min(rawDiscount, subtotal));

  const taxableAmount = roundMoney(Math.max(0, subtotal - discountAmount));
  const safeTaxRate = clampNumber(Number(taxRate) || 0, 0, 100);
  const taxAmount = roundMoney(taxableAmount * (safeTaxRate / 100));
  const total = roundMoney(taxableAmount + taxAmount);

  return {
    lineAmounts,
    subtotal,
    discountAmount,
    taxableAmount,
    taxAmount,
    total,
  };
}

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const fractionDigits = currency === 'JPY' ? 0 : 2;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(safe);
  } catch {
    return `${currency} ${safe.toFixed(fractionDigits)}`;
  }
}

/**
 * Formats currency with WinAnsi-safe symbols for jsPDF built-in Helvetica font
 * (avoids garbled glyphs for currencies such as NGN ₦).
 */
export function formatCurrencyPdf(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const fractionDigits = currency === 'JPY' ? 0 : 2;
  const numPart = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(safe);

  switch (currency) {
    case 'USD':
      return `$${numPart}`;
    case 'EUR':
      return `EUR ${numPart}`;
    case 'GBP':
      return `GBP ${numPart}`;
    case 'CAD':
      return `CA$${numPart}`;
    case 'AUD':
      return `A$${numPart}`;
    case 'NGN':
      return `NGN ${numPart}`;
    case 'JPY':
      return `JPY ${numPart}`;
    default:
      return `${currency} ${numPart}`;
  }
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(baseIso: string, days: number): string {
  const parts = baseIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return todayIso();
  }
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysForTerms(terms: PaymentTerms): number {
  switch (terms) {
    case 'Due on Receipt':
      return 0;
    case 'Net 7':
      return 7;
    case 'Net 15':
      return 15;
    case 'Net 30':
      return 30;
    case 'Net 60':
      return 60;
    default:
      return 15;
  }
}

export function formatReadableDate(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(dt);
}

export function generateItemId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `item_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `item_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function generateDocId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 18)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function suggestNextInvoiceNumber(
  existingNumbers: string[],
  prefix: string
): string {
  const safePrefix = (prefix || 'INV-').slice(0, 16);
  let maxNum = 1000;

  for (const raw of existingNumbers) {
    const match = raw.match(/(\d+)\s*$/);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNum && parsed < 10_000_000) {
        maxNum = parsed;
      }
    }
  }
  return `${safePrefix}${maxNum + 1}`;
}

export function createBlankDraft(
  profile: BusinessProfile | null,
  existingInvoiceNumbers: string[]
): InvoiceDraft {
  const prefix = profile?.invoicePrefix || 'INV-';
  const terms = profile?.defaultPaymentTerms || 'Net 15';
  const issueDate = todayIso();
  const dueDate = addDaysIso(issueDate, daysForTerms(terms));
  const fromName = profile?.businessName || profile?.contactName || '';

  return {
    id: null,
    invoiceNumber: suggestNextInvoiceNumber(existingInvoiceNumbers, prefix),
    status: 'draft',
    currency: profile?.defaultCurrency || 'USD',
    paperSize: 'letter',
    accentTheme: 'cobalt',
    issueDate,
    dueDate,
    paymentTerms: terms,
    fromName,
    fromEmail: profile?.email || '',
    fromAddress: profile?.address || '',
    fromTaxId: profile?.taxId || '',
    clientName: '',
    clientCompany: '',
    clientEmail: '',
    clientAddress: '',
    discountType: 'percent',
    discountValue: 0,
    taxLabel: profile?.defaultTaxLabel || 'Tax',
    taxRate: profile?.defaultTaxRate ?? 0,
    notes:
      profile?.defaultNotes ||
      'Thank you for your business. Please reach out if you have any questions about this invoice.',
    paymentDetails: profile?.defaultPaymentDetails || '',
    paidAt: '',
    items: [
      {
        id: generateItemId(),
        description: '',
        quantity: 1,
        rate: 0,
      },
    ],
  };
}

export function isOverdue(dueDateIso: string, status: string): boolean {
  if (status !== 'sent' || !/^\d{4}-\d{2}-\d{2}$/.test(dueDateIso)) return false;
  return dueDateIso < todayIso();
}

export type DueState = 'overdue' | 'due-today' | 'due-soon' | 'upcoming' | 'none';

export function daysUntilDue(dueDateIso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDateIso)) return null;
  const [ty, tm, td] = todayIso().split('-').map(Number);
  const [dy, dm, dd] = dueDateIso.split('-').map(Number);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const dueUtc = Date.UTC(dy, dm - 1, dd);
  return Math.round((dueUtc - todayUtc) / 86_400_000);
}

export function getDueState(
  dueDateIso: string,
  status: string,
  soonThresholdDays = 7
): { state: DueState; days: number | null; label: string } {
  if (status !== 'sent') {
    return { state: 'none', days: null, label: '' };
  }
  const days = daysUntilDue(dueDateIso);
  if (days === null) {
    return { state: 'none', days: null, label: '' };
  }
  if (days < 0) {
    const overdueDays = Math.abs(days);
    return {
      state: 'overdue',
      days,
      label: `Overdue ${overdueDays}d`,
    };
  }
  if (days === 0) {
    return { state: 'due-today', days: 0, label: 'Due today' };
  }
  if (days <= soonThresholdDays) {
    return { state: 'due-soon', days, label: `Due in ${days}d` };
  }
  return { state: 'upcoming', days, label: `Due in ${days}d` };
}
