import { ACCENT_THEMES, type InvoiceDraft } from '../types/invoice';
import {
  computeInvoiceTotals,
  formatCurrency,
  formatReadableDate,
} from '../utils/invoiceMath';

interface InvoicePreviewProps {
  invoice: InvoiceDraft;
  logoDataUrl?: string;
}

export function InvoicePreview({ invoice, logoDataUrl = '' }: InvoicePreviewProps) {
  const accent = ACCENT_THEMES[invoice.accentTheme] || ACCENT_THEMES.ink;
  const totals = computeInvoiceTotals(
    invoice.items,
    invoice.discountType,
    invoice.discountValue,
    invoice.taxRate
  );

  const statusText =
    invoice.status === 'paid'
      ? `Paid${invoice.paidAt ? ` · ${formatReadableDate(invoice.paidAt)}` : ''}`
      : invoice.status === 'sent'
        ? 'Sent'
        : 'Draft';

  const statusColorClass =
    invoice.status === 'paid'
      ? 'text-[#15803D]'
      : invoice.status === 'sent'
        ? 'text-[#B45309]'
        : 'text-[#475569]';

  const sheetRatioClass =
    invoice.paperSize === 'a4' ? 'max-w-[794px] min-h-[1040px]' : 'max-w-[816px] min-h-[990px]';

  const hasNotes = Boolean(invoice.notes.trim());
  const hasPayment = Boolean(invoice.paymentDetails.trim());

  return (
    <article
      aria-label="Live print-ready invoice preview"
      className={`print-only-sheet w-full mx-auto bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.06),0_12px_32px_rgba(15,23,42,0.07)] flex flex-col justify-between overflow-hidden ${sheetRatioClass}`}
    >
      <div>
        {/* Thin editorial top rule */}
        <div className="h-[5px] w-full" style={{ backgroundColor: accent.hex }} />

        <div className="px-5 sm:px-12 pt-7 sm:pt-10 pb-6 sm:pb-8">
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6 pb-8 border-b border-[#E2E6EC]">
            <div>
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#0F172A]">
                INVOICE
              </h2>
              <p className={`mt-1.5 text-xs font-medium ${statusColorClass}`}>
                Status: {statusText}
              </p>
            </div>

            <div className="sm:text-right max-w-xs">
              {logoDataUrl && (
                <img
                  src={logoDataUrl}
                  alt={invoice.fromName.trim() ? `${invoice.fromName.trim()} logo` : 'Business logo'}
                  referrerPolicy="no-referrer"
                  className="max-h-12 max-w-[160px] object-contain mb-2.5 sm:ml-auto"
                />
              )}
              <p className="font-display text-base font-bold text-[#0F172A]">
                {invoice.fromName.trim() || 'Your Business Name'}
              </p>
              {invoice.fromEmail.trim() && (
                <p className="mt-1 text-xs text-[#475569]">{invoice.fromEmail.trim()}</p>
              )}
              {invoice.fromAddress.trim() && (
                <p className="mt-1 text-xs text-[#475569] whitespace-pre-line leading-relaxed">
                  {invoice.fromAddress.trim()}
                </p>
              )}
              {invoice.fromTaxId.trim() && (
                <p className="mt-1 text-xs text-[#64748B] font-mono tabular-nums">
                  Tax ID: {invoice.fromTaxId.trim()}
                </p>
              )}
            </div>
          </div>

          {/* Bill To + Meta Row */}
          <div className="grid grid-cols-1 sm:grid-cols-[1.15fr_0.85fr] gap-8 py-8">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-[#64748B]">
                BILL TO
              </p>
              <p className="mt-2 font-display text-base font-bold text-[#0F172A]">
                {invoice.clientName.trim() || 'Client Name'}
              </p>
              {invoice.clientCompany.trim() && (
                <p className="mt-0.5 text-xs font-medium text-[#334155]">
                  {invoice.clientCompany.trim()}
                </p>
              )}
              {invoice.clientEmail.trim() && (
                <p className="mt-1 text-xs text-[#475569]">{invoice.clientEmail.trim()}</p>
              )}
              {invoice.clientAddress.trim() && (
                <p className="mt-1 text-xs text-[#475569] whitespace-pre-line leading-relaxed">
                  {invoice.clientAddress.trim()}
                </p>
              )}
            </div>

            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#64748B]">Invoice #</dt>
                <dd className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {invoice.invoiceNumber || '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#64748B]">Issue date</dt>
                <dd className="font-medium text-[#0F172A] tabular-nums">
                  {formatReadableDate(invoice.issueDate)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#64748B]">Due date</dt>
                <dd className="font-medium text-[#0F172A] tabular-nums">
                  {formatReadableDate(invoice.dueDate)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#64748B]">Terms</dt>
                <dd className="font-medium text-[#0F172A]">{invoice.paymentTerms}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#64748B]">Currency</dt>
                <dd className="font-mono font-medium text-[#0F172A]">{invoice.currency}</dd>
              </div>
            </dl>
          </div>

          {/* Line Items Table */}
          <div className="mt-1">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr
                  className="bg-[#F6F7F9] text-[11px] font-semibold tracking-wider text-[#334155]"
                  style={{ borderBottom: `2px solid ${accent.hex}` }}
                >
                  <th className="py-2.5 pl-3 pr-4">Description</th>
                  <th className="py-2.5 px-3 text-right w-20">Qty</th>
                  <th className="py-2.5 px-3 text-right w-28">Rate</th>
                  <th className="py-2.5 pl-3 pr-3 text-right w-32">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBEEF2]">
                {invoice.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-6 px-3 text-xs text-[#64748B] italic"
                    >
                      No line items added yet.
                    </td>
                  </tr>
                ) : (
                  invoice.items.map((item, idx) => (
                    <tr key={item.id} className="align-top">
                      <td className="py-3.5 pl-3 pr-4 text-[13px] text-[#0F172A] leading-relaxed whitespace-pre-wrap">
                        {item.description.trim() || (
                          <span className="text-[#94A3B8]">Line item description</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[12.5px] text-[#475569] tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-[12.5px] text-[#475569] tabular-nums">
                        {formatCurrency(Number(item.rate) || 0, invoice.currency)}
                      </td>
                      <td className="py-3.5 pl-3 pr-3 text-right font-mono text-[12.5px] font-medium text-[#0F172A] tabular-nums">
                        {formatCurrency(totals.lineAmounts[idx] ?? 0, invoice.currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Totals Block */}
          <div className="mt-8 flex justify-end">
            <div className="w-full sm:w-72 space-y-2.5 text-xs">
              <div className="flex items-center justify-between px-3">
                <span className="text-[#475569]">Subtotal</span>
                <span className="font-mono text-[#0F172A] tabular-nums">
                  {formatCurrency(totals.subtotal, invoice.currency)}
                </span>
              </div>

              {totals.discountAmount > 0 && (
                <div className="flex items-center justify-between px-3">
                  <span className="text-[#64748B]">
                    Discount
                    {invoice.discountType === 'percent'
                      ? ` (${invoice.discountValue}%)`
                      : ''}
                  </span>
                  <span className="font-mono text-[#475569] tabular-nums">
                    -{formatCurrency(totals.discountAmount, invoice.currency)}
                  </span>
                </div>
              )}

              {invoice.taxRate > 0 && (
                <div className="flex items-center justify-between px-3">
                  <span className="text-[#475569]">
                    {invoice.taxLabel.trim() || 'Tax'} ({invoice.taxRate}%)
                  </span>
                  <span className="font-mono text-[#0F172A] tabular-nums">
                    {formatCurrency(totals.taxAmount, invoice.currency)}
                  </span>
                </div>
              )}

              <div
                className="flex items-center justify-between px-3.5 py-3 text-white mt-2"
                style={{ backgroundColor: accent.hex }}
              >
                <span className="font-display text-sm font-semibold">Total Due</span>
                <span className="font-mono text-base font-semibold tabular-nums">
                  {formatCurrency(totals.total, invoice.currency)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Notes & Payment Details */}
      <div className="px-8 sm:px-12 pb-10 pt-6">
        {(hasPayment || hasNotes) && (
          <div
            className={`pt-6 border-t border-[#E2E6EC] grid grid-cols-1 gap-6 ${
              hasPayment && hasNotes ? 'sm:grid-cols-2' : ''
            }`}
          >
            {hasPayment && (
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-[#64748B]">
                  PAYMENT DETAILS
                </p>
                <p className="mt-2 text-xs text-[#334155] whitespace-pre-line leading-relaxed">
                  {invoice.paymentDetails.trim()}
                </p>
              </div>
            )}
            {hasNotes && (
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-[#64748B]">
                  NOTES
                </p>
                <p className="mt-2 text-xs text-[#334155] whitespace-pre-line leading-relaxed">
                  {invoice.notes.trim()}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="mt-8 pt-4 border-t border-[#F1F5F9] flex items-center justify-between text-[11px] text-[#94A3B8]">
          <span>
            {invoice.fromName.trim() ? `${invoice.fromName.trim()} · ` : ''}
            {invoice.invoiceNumber || 'Invoice'}
          </span>
          <span className="uppercase tracking-wider">
            {invoice.paperSize === 'a4' ? 'A4' : 'US Letter'}
          </span>
        </div>
      </div>
    </article>
  );
}
