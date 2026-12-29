import { useEffect, useState } from 'react';
import { Download, Eye, Lock, Plus, Printer, RotateCcw, Save, Trash2, X } from 'lucide-react';
import {
  ACCENT_THEMES,
  CURRENCIES,
  PAYMENT_TERMS_OPTIONS,
  SCHEMA_LIMITS,
  type AccentTheme,
  type ClientRecord,
  type CurrencyCode,
  type InvoiceDraft,
  type InvoiceStatus,
  type PaymentTerms,
} from '../types/invoice';
import {
  addDaysIso,
  computeInvoiceTotals,
  daysForTerms,
  formatCurrency,
  generateItemId,
  todayIso,
} from '../utils/invoiceMath';
import { InvoicePreview } from './InvoicePreview';

interface InvoiceEditorProps {
  draft: InvoiceDraft;
  savedStatus: InvoiceStatus | null;
  clients: ClientRecord[];
  logoDataUrl?: string;
  isSignedIn: boolean;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  onChangeDraft: (updater: (prev: InvoiceDraft) => InvoiceDraft) => void;
  onSave: () => void;
  onReopenPaidInvoice: () => void;
  onExportPdf: () => void;
  onSignInRequest: () => void;
}

const STATUS_OPTIONS: { value: InvoiceStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'sent', label: 'Sent' },
  { value: 'paid', label: 'Paid' },
];

const ACCENT_KEYS: AccentTheme[] = ['ink', 'cobalt', 'forest', 'slate'];

export function InvoiceEditor({
  draft,
  savedStatus,
  clients,
  logoDataUrl = '',
  isSignedIn,
  isSaving,
  hasUnsavedChanges,
  onChangeDraft,
  onSave,
  onReopenPaidInvoice,
  onExportPdf,
  onSignInRequest,
}: InvoiceEditorProps) {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  useEffect(() => {
    if (!isPreviewOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPreviewOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isPreviewOpen]);

  const isLockedPaid = Boolean(draft.id && savedStatus === 'paid');
  const totals = computeInvoiceTotals(
    draft.items,
    draft.discountType,
    draft.discountValue,
    draft.taxRate
  );

  const updateField = <K extends keyof InvoiceDraft>(key: K, value: InvoiceDraft[K]) => {
    onChangeDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleStatusChange = (nextStatus: InvoiceStatus) => {
    if (isLockedPaid) return;
    onChangeDraft((prev) => ({
      ...prev,
      status: nextStatus,
      paidAt: nextStatus === 'paid' ? prev.paidAt || todayIso() : '',
    }));
  };

  const handleTermsChange = (terms: PaymentTerms) => {
    onChangeDraft((prev) => ({
      ...prev,
      paymentTerms: terms,
      dueDate: addDaysIso(prev.issueDate, daysForTerms(terms)),
    }));
  };

  const handleIssueDateChange = (dateStr: string) => {
    onChangeDraft((prev) => ({
      ...prev,
      issueDate: dateStr,
      dueDate: addDaysIso(dateStr, daysForTerms(prev.paymentTerms)),
    }));
  };

  const handlePickClient = (clientId: string) => {
    const found = clients.find((c) => c.id === clientId);
    if (!found) return;
    onChangeDraft((prev) => ({
      ...prev,
      clientName: found.name,
      clientCompany: found.company,
      clientEmail: found.email,
      clientAddress: found.address,
    }));
  };

  const handleItemChange = (
    itemId: string,
    field: 'description' | 'quantity' | 'rate',
    rawValue: string
  ) => {
    onChangeDraft((prev) => ({
      ...prev,
      items: prev.items.map((item) => {
        if (item.id !== itemId) return item;
        if (field === 'description') {
          return { ...item, description: rawValue.slice(0, SCHEMA_LIMITS.itemDescription) };
        }
        const parsed = rawValue === '' ? 0 : Number(rawValue);
        return { ...item, [field]: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0 };
      }),
    }));
  };

  const handleAddItem = () => {
    if (draft.items.length >= SCHEMA_LIMITS.maxItems) return;
    onChangeDraft((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { id: generateItemId(), description: '', quantity: 1, rate: 0 },
      ],
    }));
  };

  const handleRemoveItem = (itemId: string) => {
    onChangeDraft((prev) => {
      if (prev.items.length <= 1) {
        return {
          ...prev,
          items: [{ id: generateItemId(), description: '', quantity: 1, rate: 0 }],
        };
      }
      return {
        ...prev,
        items: prev.items.filter((item) => item.id !== itemId),
      };
    });
  };

  const inputBase =
    'w-full px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] bg-white dark:bg-[#0F172A] border border-[#E2E6EC] dark:border-[#334155] rounded-lg placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] transition-colors disabled:bg-[#F6F7F9] dark:disabled:bg-[#1E293B] disabled:text-[#64748B] dark:disabled:text-[#94A3B8] disabled:cursor-not-allowed';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8">
      {/* Editor Form */}
      <section
        aria-label="Invoice details editor"
        className="no-print bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#1F2937] rounded-xl"
      >
        {/* Editor Action Toolbar */}
        <div
          role="toolbar"
          aria-label="Invoice actions"
          className="md:sticky md:top-16 z-20 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-sm border-b border-[#E2E6EC] dark:border-[#1F2937] rounded-t-xl px-4 sm:px-8 py-3 sm:py-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 md:gap-4"
        >
          {/* Status Segmented Control */}
          <div
            role="group"
            aria-label="Invoice status"
            className="grid grid-cols-3 md:inline-flex items-center p-1 bg-[#F1F5F9] dark:bg-[#1E293B] rounded-lg w-full md:w-auto"
          >
            {STATUS_OPTIONS.map((opt) => {
              const active = draft.status === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={isLockedPaid}
                  onClick={() => handleStatusChange(opt.value)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md text-center transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed ${
                    active
                      ? 'bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] shadow-xs'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-3 md:flex items-center gap-2 w-full md:w-auto">
            <button
              type="button"
              onClick={() => setIsPreviewOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs font-medium text-accent-text bg-accent-soft rounded-lg hover:bg-accent-soft-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>Preview</span>
            </button>

            <button
              type="button"
              onClick={onExportPdf}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] bg-white dark:bg-[#1E293B] border border-[#CBD2DC] dark:border-[#334155] rounded-lg hover:bg-[#F6F7F9] dark:hover:bg-[#334155] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">PDF</span>
              <span className="hidden sm:inline">Export PDF</span>
            </button>

            {isLockedPaid ? (
              <button
                type="button"
                onClick={onReopenPaidInvoice}
                disabled={isSaving}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] bg-[#F1F5F9] dark:bg-[#1E293B] rounded-lg hover:bg-[#E2E6EC] dark:hover:bg-[#334155] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Reopen</span>
                <span className="hidden sm:inline">Reopen as Sent</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={isSignedIn ? onSave : onSignInRequest}
                disabled={isSaving}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs font-medium text-white dark:text-[#0F172A] bg-[#0F172A] dark:bg-[#F1F5F9] rounded-lg hover:bg-[#1E293B] dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">
                  {isSaving ? 'Saving…' : isSignedIn ? 'Save' : 'Sign up'}
                </span>
                <span className="hidden sm:inline">
                  {isSaving ? 'Saving…' : isSignedIn ? 'Save Invoice' : 'Sign up to Save'}
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="px-4 sm:px-8 py-5 sm:py-6 space-y-7 sm:space-y-8">
            {/* Locked Paid Notice */}
            {isLockedPaid && (
              <div className="flex items-start gap-3 p-4 bg-[#F0FDF4] dark:bg-[#14532D]/25 border border-[#BBF7D0] dark:border-[#166534] rounded-lg text-sm text-[#14532D] dark:text-[#BBF7D0]">
                <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium">This invoice is marked as Paid and locked for editing.</p>
                  <p className="mt-0.5 text-xs text-[#166534] dark:text-[#86EFAC]">
                    You can still export PDF or print it. Click &ldquo;Reopen as Sent&rdquo; above if you need to adjust amounts or line items.
                  </p>
                </div>
              </div>
            )}

            {/* Section 1: Invoice Metadata */}
            <div>
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  Invoice details
                </h2>
                {hasUnsavedChanges && !isLockedPaid && (
                  <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                    Unsaved changes
                  </span>
                )}
              </div>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="inv-number"
                  className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  Invoice number
                </label>
                <input
                  id="inv-number"
                  type="text"
                  maxLength={SCHEMA_LIMITS.invoiceNumber}
                  disabled={isLockedPaid}
                  value={draft.invoiceNumber}
                  onChange={(e) => updateField('invoiceNumber', e.target.value)}
                  placeholder="INV-1001"
                  className={`${inputBase} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label
                  htmlFor="inv-currency"
                  className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  Currency
                </label>
                <select
                  id="inv-currency"
                  disabled={isLockedPaid}
                  value={draft.currency}
                  onChange={(e) => updateField('currency', e.target.value as CurrencyCode)}
                  className={inputBase}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="inv-issue-date"
                  className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  Issue date
                </label>
                <input
                  id="inv-issue-date"
                  type="date"
                  disabled={isLockedPaid}
                  value={draft.issueDate}
                  onChange={(e) => handleIssueDateChange(e.target.value)}
                  className={`${inputBase} tabular-nums`}
                />
              </div>

              <div>
                <label
                  htmlFor="inv-terms"
                  className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  Payment terms
                </label>
                <select
                  id="inv-terms"
                  disabled={isLockedPaid}
                  value={draft.paymentTerms}
                  onChange={(e) => handleTermsChange(e.target.value as PaymentTerms)}
                  className={inputBase}
                >
                  {PAYMENT_TERMS_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="inv-due-date"
                  className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  Due date
                </label>
                <input
                  id="inv-due-date"
                  type="date"
                  disabled={isLockedPaid}
                  value={draft.dueDate}
                  onChange={(e) => updateField('dueDate', e.target.value)}
                  className={`${inputBase} tabular-nums`}
                />
              </div>

              {draft.status === 'paid' && (
                <div>
                  <label
                    htmlFor="inv-paid-date"
                    className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                  >
                    Paid on
                  </label>
                  <input
                    id="inv-paid-date"
                    type="date"
                    disabled={isLockedPaid}
                    value={draft.paidAt || todayIso()}
                    onChange={(e) => updateField('paidAt', e.target.value)}
                    className={`${inputBase} tabular-nums`}
                  />
                </div>
              )}
            </div>
          </div>

          <hr className="border-[#E2E6EC] dark:border-[#1F2937]" />

          {/* Section 2: From (Sender) */}
          <div>
            <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              From (your business)
            </h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="from-name"
                  className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  Name or business
                </label>
                <input
                  id="from-name"
                  type="text"
                  maxLength={SCHEMA_LIMITS.businessName}
                  disabled={isLockedPaid}
                  value={draft.fromName}
                  onChange={(e) => updateField('fromName', e.target.value)}
                  placeholder="Studio or freelancer name"
                  className={inputBase}
                />
              </div>

              <div>
                <label
                  htmlFor="from-email"
                  className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  Email
                </label>
                <input
                  id="from-email"
                  type="email"
                  maxLength={SCHEMA_LIMITS.email}
                  disabled={isLockedPaid}
                  value={draft.fromEmail}
                  onChange={(e) => updateField('fromEmail', e.target.value)}
                  placeholder="billing@yourdomain.com"
                  className={inputBase}
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="from-address"
                  className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  Address
                </label>
                <textarea
                  id="from-address"
                  rows={2}
                  maxLength={SCHEMA_LIMITS.address}
                  disabled={isLockedPaid}
                  value={draft.fromAddress}
                  onChange={(e) => updateField('fromAddress', e.target.value)}
                  placeholder="Street, city, state/region, postal code"
                  className={`${inputBase} resize-none`}
                />
              </div>

              <div className="sm:col-span-2 sm:max-w-xs">
                <label
                  htmlFor="from-tax-id"
                  className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  Tax ID / VAT (optional)
                </label>
                <input
                  id="from-tax-id"
                  type="text"
                  maxLength={SCHEMA_LIMITS.taxId}
                  disabled={isLockedPaid}
                  value={draft.fromTaxId}
                  onChange={(e) => updateField('fromTaxId', e.target.value)}
                  placeholder="EIN, VAT, or registration ID"
                  className={`${inputBase} font-mono`}
                />
              </div>
            </div>
          </div>

          <hr className="border-[#E2E6EC] dark:border-[#1F2937]" />

          {/* Section 3: Client Details */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Bill to (client)
              </h2>

              {clients.length > 0 && !isLockedPaid && (
                <select
                  aria-label="Fill from saved client"
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      handlePickClient(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#334155] dark:text-[#F1F5F9] bg-[#F6F7F9] dark:bg-[#1E293B] border border-[#E2E6EC] dark:border-[#334155] rounded-lg cursor-pointer"
                >
                  <option value="">Fill from saved client…</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.company ? ` — ${c.company}` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="client-name"
                  className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  Client name
                </label>
                <input
                  id="client-name"
                  type="text"
                  maxLength={SCHEMA_LIMITS.clientName}
                  disabled={isLockedPaid}
                  value={draft.clientName}
                  onChange={(e) => updateField('clientName', e.target.value)}
                  placeholder="Contact person"
                  className={inputBase}
                />
              </div>

              <div>
                <label
                  htmlFor="client-company"
                  className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  Company (optional)
                </label>
                <input
                  id="client-company"
                  type="text"
                  maxLength={SCHEMA_LIMITS.clientCompany}
                  disabled={isLockedPaid}
                  value={draft.clientCompany}
                  onChange={(e) => updateField('clientCompany', e.target.value)}
                  placeholder="Client organization"
                  className={inputBase}
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="client-email"
                  className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  Email
                </label>
                <input
                  id="client-email"
                  type="email"
                  maxLength={SCHEMA_LIMITS.email}
                  disabled={isLockedPaid}
                  value={draft.clientEmail}
                  onChange={(e) => updateField('clientEmail', e.target.value)}
                  placeholder="accounts@client.com"
                  className={inputBase}
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="client-address"
                  className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  Billing address
                </label>
                <textarea
                  id="client-address"
                  rows={2}
                  maxLength={SCHEMA_LIMITS.address}
                  disabled={isLockedPaid}
                  value={draft.clientAddress}
                  onChange={(e) => updateField('clientAddress', e.target.value)}
                  placeholder="Street, city, state/region, postal code"
                  className={`${inputBase} resize-none`}
                />
              </div>
            </div>
          </div>

          <hr className="border-[#E2E6EC] dark:border-[#1F2937]" />

          {/* Section 4: Line Items */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Line items
              </h2>
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8] font-mono tabular-nums">
                {draft.items.length} / {SCHEMA_LIMITS.maxItems}
              </span>
            </div>

            {/* Desktop Column Labels */}
            <div className="hidden sm:grid sm:grid-cols-[minmax(0,1fr)_80px_112px_96px_32px] gap-2.5 mt-4 pb-2 border-b border-[#E2E6EC] dark:border-[#1F2937] text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
              <span>Description</span>
              <span className="text-right">Qty</span>
              <span className="text-right">Rate</span>
              <span className="text-right">Amount</span>
              <span aria-hidden="true" />
            </div>

            <div className="divide-y divide-[#EBEEF2] dark:divide-[#1F2937]">
              {draft.items.map((item, index) => (
                <div
                  key={item.id}
                  className="py-3 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_80px_112px_96px_32px] gap-2.5 items-start"
                >
                  <div>
                    <label htmlFor={`desc-${item.id}`} className="sr-only">
                      Item {index + 1} description
                    </label>
                    <input
                      id={`desc-${item.id}`}
                      type="text"
                      maxLength={SCHEMA_LIMITS.itemDescription}
                      disabled={isLockedPaid}
                      value={item.description}
                      onChange={(e) =>
                        handleItemChange(item.id, 'description', e.target.value)
                      }
                      placeholder="Design, development, consulting…"
                      className={inputBase}
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:contents gap-2.5">
                    <div>
                      <label htmlFor={`qty-${item.id}`} className="sm:sr-only block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                        Qty
                      </label>
                      <input
                        id={`qty-${item.id}`}
                        type="number"
                        min={0}
                        max={1000000}
                        step="any"
                        disabled={isLockedPaid}
                        value={item.quantity === 0 ? '' : item.quantity}
                        onChange={(e) =>
                          handleItemChange(item.id, 'quantity', e.target.value)
                        }
                        placeholder="0"
                        className={`${inputBase} text-right font-mono tabular-nums`}
                      />
                    </div>

                    <div>
                      <label htmlFor={`rate-${item.id}`} className="sm:sr-only block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                        Rate
                      </label>
                      <input
                        id={`rate-${item.id}`}
                        type="number"
                        min={0}
                        max={100000000}
                        step="any"
                        disabled={isLockedPaid}
                        value={item.rate === 0 ? '' : item.rate}
                        onChange={(e) =>
                          handleItemChange(item.id, 'rate', e.target.value)
                        }
                        placeholder="0.00"
                        className={`${inputBase} text-right font-mono tabular-nums`}
                      />
                    </div>

                    <div className="col-span-2 flex items-center justify-between sm:contents pt-0.5 sm:pt-0">
                      <span className="sm:hidden text-xs text-[#64748B] dark:text-[#94A3B8]">
                        Amount
                      </span>
                      <div className="flex items-center gap-2 sm:contents">
                        <div className="flex items-center justify-end sm:h-[38px] text-right font-mono text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                          {formatCurrency(totals.lineAmounts[index] ?? 0, draft.currency)}
                        </div>
                        <div className="flex justify-end sm:justify-center sm:pt-1">
                          <button
                            type="button"
                            disabled={isLockedPaid}
                            aria-label={`Remove line item ${index + 1}`}
                            onClick={() => handleRemoveItem(item.id)}
                            className="p-2 text-[#94A3B8] dark:text-[#64748B] hover:text-[#DC2626] dark:hover:text-[#F87171] rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {!isLockedPaid && (
              <button
                type="button"
                disabled={draft.items.length >= SCHEMA_LIMITS.maxItems}
                onClick={handleAddItem}
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-accent-text hover:bg-accent-soft rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>Add line item</span>
              </button>
            )}
          </div>

          <hr className="border-[#E2E6EC] dark:border-[#1F2937]" />

          {/* Section 5: Discounts & Tax */}
          <div>
            <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Discount &amp; tax
            </h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label
                  htmlFor="inv-discount"
                  className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                >
                  Discount
                </label>
                <div className="flex items-center gap-2">
                  <div className="inline-flex p-0.5 bg-[#F1F5F9] dark:bg-[#1E293B] rounded-lg shrink-0">
                    <button
                      type="button"
                      disabled={isLockedPaid}
                      onClick={() => updateField('discountType', 'percent')}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        draft.discountType === 'percent'
                          ? 'bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] shadow-xs'
                          : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                      }`}
                    >
                      %
                    </button>
                    <button
                      type="button"
                      disabled={isLockedPaid}
                      onClick={() => updateField('discountType', 'fixed')}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        draft.discountType === 'fixed'
                          ? 'bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] shadow-xs'
                          : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                      }`}
                    >
                      Fixed
                    </button>
                  </div>
                  <input
                    id="inv-discount"
                    type="number"
                    min={0}
                    max={draft.discountType === 'percent' ? 100 : 100000000}
                    step="any"
                    disabled={isLockedPaid}
                    value={draft.discountValue === 0 ? '' : draft.discountValue}
                    onChange={(e) => {
                      const val = e.target.value === '' ? 0 : Number(e.target.value);
                      updateField('discountValue', Number.isFinite(val) && val >= 0 ? val : 0);
                    }}
                    placeholder="0"
                    className={`${inputBase} text-right font-mono tabular-nums`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-[1fr_100px] gap-2">
                <div>
                  <label
                    htmlFor="inv-tax-label"
                    className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                  >
                    Tax label
                  </label>
                  <input
                    id="inv-tax-label"
                    type="text"
                    maxLength={SCHEMA_LIMITS.taxLabel}
                    disabled={isLockedPaid}
                    value={draft.taxLabel}
                    onChange={(e) => updateField('taxLabel', e.target.value)}
                    placeholder="Tax, VAT, GST"
                    className={inputBase}
                  />
                </div>
                <div>
                  <label
                    htmlFor="inv-tax-rate"
                    className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
                  >
                    Rate (%)
                  </label>
                  <input
                    id="inv-tax-rate"
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    disabled={isLockedPaid}
                    value={draft.taxRate === 0 ? '' : draft.taxRate}
                    onChange={(e) => {
                      const val = e.target.value === '' ? 0 : Number(e.target.value);
                      updateField(
                        'taxRate',
                        Number.isFinite(val) ? Math.min(100, Math.max(0, val)) : 0
                      );
                    }}
                    placeholder="0"
                    className={`${inputBase} text-right font-mono tabular-nums`}
                  />
                </div>
              </div>
            </div>

            {/* Compact Totals Summary */}
            <dl className="mt-5 pt-4 border-t border-[#EBEEF2] dark:border-[#1F2937] space-y-1.5 text-sm max-w-xs ml-auto">
              <div className="flex items-center justify-between text-[#475569] dark:text-[#CBD5E1]">
                <dt>Subtotal</dt>
                <dd className="font-mono tabular-nums">
                  {formatCurrency(totals.subtotal, draft.currency)}
                </dd>
              </div>
              {totals.discountAmount > 0 && (
                <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
                  <dt>Discount</dt>
                  <dd className="font-mono tabular-nums">
                    -{formatCurrency(totals.discountAmount, draft.currency)}
                  </dd>
                </div>
              )}
              {draft.taxRate > 0 && (
                <div className="flex items-center justify-between text-[#475569] dark:text-[#CBD5E1]">
                  <dt>
                    {draft.taxLabel.trim() || 'Tax'} ({draft.taxRate}%)
                  </dt>
                  <dd className="font-mono tabular-nums">
                    {formatCurrency(totals.taxAmount, draft.currency)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between pt-2 border-t border-[#E2E6EC] dark:border-[#1F2937] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                <dt className="font-display">Total due</dt>
                <dd className="font-mono text-base tabular-nums">
                  {formatCurrency(totals.total, draft.currency)}
                </dd>
              </div>
            </dl>
          </div>

          <hr className="border-[#E2E6EC] dark:border-[#1F2937]" />

          {/* Section 6: Payment Details & Notes */}
          <div className="grid grid-cols-1 gap-5 pb-4">
            <div>
              <label
                htmlFor="inv-payment-details"
                className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
              >
                Payment instructions
              </label>
              <textarea
                id="inv-payment-details"
                rows={3}
                maxLength={SCHEMA_LIMITS.paymentDetails}
                disabled={isLockedPaid}
                value={draft.paymentDetails}
                onChange={(e) => updateField('paymentDetails', e.target.value)}
                placeholder="Bank name, routing/IBAN, account number, or payment link"
                className={`${inputBase} resize-y`}
              />
            </div>

            <div>
              <label
                htmlFor="inv-notes"
                className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5"
              >
                Notes
              </label>
              <textarea
                id="inv-notes"
                rows={3}
                maxLength={SCHEMA_LIMITS.notes}
                disabled={isLockedPaid}
                value={draft.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                placeholder="Thank you note or delivery terms"
                className={`${inputBase} resize-y`}
              />
            </div>
          </div>
          {/* Bottom Action Bar */}
          <div className="pt-6 border-t border-[#E2E6EC] dark:border-[#1F2937] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Total due:{' '}
              <span className="font-mono font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                {formatCurrency(totals.total, draft.currency)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-accent-text bg-accent-soft rounded-lg hover:bg-accent-soft-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Eye className="w-4 h-4 shrink-0" />
                <span>Preview Invoice</span>
              </button>

              <button
                type="button"
                onClick={onExportPdf}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] bg-white dark:bg-[#1E293B] border border-[#CBD2DC] dark:border-[#334155] rounded-lg hover:bg-[#F6F7F9] dark:hover:bg-[#334155] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Export PDF</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Preview Modal Dialog */}
      {isPreviewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Invoice preview"
          className="fixed inset-0 z-50 bg-[#0F172A]/60 dark:bg-black/80 backdrop-blur-[2px] flex flex-col print:static print:bg-transparent print:backdrop-blur-none"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsPreviewOpen(false);
          }}
        >
          {/* Modal Toolbar */}
          <div className="no-print bg-white dark:bg-[#111827] border-b border-[#E2E6EC] dark:border-[#1F2937] px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
            <div className="flex items-center justify-between gap-3 sm:gap-4">
              <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                <span className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap">
                  Invoice preview
                </span>

                {/* Paper Size Switch */}
                <div className="inline-flex items-center p-0.5 bg-[#F1F5F9] dark:bg-[#1E293B] rounded-lg">
                  {(['letter', 'a4'] as const).map((size) => (
                    <button
                      key={size}
                      type="button"
                      disabled={isLockedPaid}
                      onClick={() => updateField('paperSize', size)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed ${
                        draft.paperSize === size
                          ? 'bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] shadow-xs'
                          : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                      }`}
                    >
                      {size === 'letter' ? 'Letter' : 'A4'}
                    </button>
                  ))}
                </div>

                {/* Accent Color Swatches */}
                <div
                  role="group"
                  aria-label="Invoice accent color"
                  className="flex items-center gap-1.5"
                >
                  {ACCENT_KEYS.map((key) => {
                    const theme = ACCENT_THEMES[key];
                    const active = draft.accentTheme === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={isLockedPaid}
                        title={theme.label}
                        aria-label={theme.label}
                        aria-pressed={active}
                        onClick={() => updateField('accentTheme', key)}
                        className={`w-5 h-5 rounded-full transition-transform cursor-pointer disabled:cursor-not-allowed ${
                          active
                            ? 'ring-2 ring-offset-2 ring-[#0F172A] dark:ring-[#F8FAFC] dark:ring-offset-[#111827] scale-105'
                            : 'hover:scale-110'
                        }`}
                        style={{ backgroundColor: theme.hex }}
                      />
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsPreviewOpen(false)}
                aria-label="Close preview"
                className="sm:hidden inline-flex items-center justify-center p-2 text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] rounded-lg transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-medium text-[#334155] dark:text-[#CBD5E1] border border-[#E2E6EC] dark:border-[#334155] sm:border-transparent hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>

              <button
                type="button"
                onClick={onExportPdf}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-1.5 text-xs font-medium text-accent-fg bg-accent hover:bg-accent-hover rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </button>

              <button
                type="button"
                onClick={() => setIsPreviewOpen(false)}
                aria-label="Close preview"
                className="hidden sm:inline-flex items-center justify-center p-2 text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Preview Sheet Area */}
          <div
            className="flex-1 overflow-y-auto bg-desk p-4 sm:p-8 lg:p-10 print:p-0 print:bg-white print:overflow-visible"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsPreviewOpen(false);
            }}
          >
            <InvoicePreview invoice={draft} logoDataUrl={logoDataUrl} />
          </div>
        </div>
      )}

      {/* Hidden print-only sheet so browser Print works even when preview modal is closed */}
      {!isPreviewOpen && (
        <div className="hidden print:block">
          <InvoicePreview invoice={draft} logoDataUrl={logoDataUrl} />
        </div>
      )}
    </div>
  );
}
