import { useEffect, useState } from 'react';
import { Check, Copy, Mail, X } from 'lucide-react';
import type { InvoiceRecord } from '../types/invoice';
import {
  formatCurrency,
  formatReadableDate,
  getDueState,
} from '../utils/invoiceMath';

interface ReminderModalProps {
  invoice: InvoiceRecord;
  senderName: string;
  onClose: () => void;
}

function buildDefaultSubject(invoice: InvoiceRecord, senderName: string): string {
  const due = getDueState(invoice.dueDate, invoice.status);
  const suffix = senderName ? ` from ${senderName}` : '';
  if (due.state === 'overdue') {
    return `Overdue reminder: Invoice ${invoice.invoiceNumber}${suffix}`;
  }
  if (due.state === 'due-today') {
    return `Due today: Invoice ${invoice.invoiceNumber}${suffix}`;
  }
  if (due.state === 'due-soon') {
    return `Friendly reminder: Invoice ${invoice.invoiceNumber} due ${formatReadableDate(invoice.dueDate)}`;
  }
  return `Invoice ${invoice.invoiceNumber}${suffix}`;
}

function buildDefaultBody(invoice: InvoiceRecord, senderName: string): string {
  const due = getDueState(invoice.dueDate, invoice.status);
  const greeting = invoice.clientName ? `Hi ${invoice.clientName},` : 'Hello,';
  const amount = formatCurrency(invoice.total, invoice.currency);
  const dueDateText = formatReadableDate(invoice.dueDate);

  let lead = `I hope you're doing well. This is a quick note regarding invoice ${invoice.invoiceNumber} for ${amount}, due on ${dueDateText}.`;
  if (due.state === 'overdue') {
    const days = Math.abs(due.days ?? 0);
    lead = `I hope you're doing well. This is a friendly reminder that invoice ${invoice.invoiceNumber} for ${amount} was due on ${dueDateText} (${days} day${days === 1 ? '' : 's'} ago).`;
  } else if (due.state === 'due-today') {
    lead = `I hope you're doing well. Just a quick reminder that invoice ${invoice.invoiceNumber} for ${amount} is due today (${dueDateText}).`;
  } else if (due.state === 'due-soon') {
    const days = due.days ?? 0;
    lead = `I hope you're doing well. This is a friendly heads-up that invoice ${invoice.invoiceNumber} for ${amount} is due in ${days} day${days === 1 ? '' : 's'} (${dueDateText}).`;
  }

  const lines = [greeting, '', lead];

  if (invoice.paymentDetails.trim()) {
    lines.push('', 'Payment details:', invoice.paymentDetails.trim());
  }

  lines.push(
    '',
    'Please let me know if you need another copy of the PDF or have any questions.',
    '',
    'Best regards,',
    senderName || invoice.fromName || 'Your Name'
  );

  return lines.join('\n');
}

export function ReminderModal({
  invoice,
  senderName,
  onClose,
}: ReminderModalProps) {
  const resolvedSender = senderName || invoice.fromName || '';
  const [toEmail, setToEmail] = useState(invoice.clientEmail || '');
  const [subject, setSubject] = useState(() =>
    buildDefaultSubject(invoice, resolvedSender)
  );
  const [body, setBody] = useState(() =>
    buildDefaultBody(invoice, resolvedSender)
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const handleCopy = async () => {
    const text = `Subject: ${subject}\n\n${body}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback unavailable
    }
  };

  const mailtoHref = `mailto:${encodeURIComponent(toEmail.trim())}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;

  const due = getDueState(invoice.dueDate, invoice.status);
  const dueBadgeColor =
    due.state === 'overdue'
      ? 'text-[#DC2626] dark:text-[#F87171]'
      : due.state === 'due-today' || due.state === 'due-soon'
        ? 'text-[#B45309] dark:text-[#FBBF24]'
        : 'text-[#64748B] dark:text-[#94A3B8]';

  const inputBase =
    'w-full px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] bg-white dark:bg-[#0F172A] border border-[#E2E6EC] dark:border-[#334155] rounded-lg placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Send invoice payment reminder"
      className="fixed inset-0 z-50 bg-[#0F172A]/60 dark:bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#1F2937] rounded-xl w-full max-w-xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E2E6EC] dark:border-[#1F2937] flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Payment reminder
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              {invoice.invoiceNumber} · {formatCurrency(invoice.total, invoice.currency)} · Due{' '}
              {formatReadableDate(invoice.dueDate)}
              {due.label && (
                <span className={`font-medium ml-1 ${dueBadgeColor}`}>
                  · {due.label}
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reminder dialog"
            className="p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4 overflow-y-auto">
          <div>
            <label htmlFor="rem-to" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
              Recipient email
            </label>
            <input
              id="rem-to"
              type="email"
              value={toEmail}
              onChange={(e) => setToEmail(e.target.value)}
              placeholder="client@company.com"
              className={inputBase}
            />
          </div>

          <div>
            <label htmlFor="rem-subject" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
              Subject
            </label>
            <input
              id="rem-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className={inputBase}
            />
          </div>

          <div>
            <label htmlFor="rem-body" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
              Message
            </label>
            <textarea
              id="rem-body"
              rows={9}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className={`${inputBase} resize-y leading-relaxed`}
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-[#F6F7F9] dark:bg-[#0F172A] border-t border-[#E2E6EC] dark:border-[#1F2937] flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] bg-white dark:bg-[#1E293B] border border-[#CBD2DC] dark:border-[#334155] rounded-lg hover:bg-[#ECEFF3] dark:hover:bg-[#334155] transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#4ADE80]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy message</span>
              </>
            )}
          </button>

          <a
            href={mailtoHref}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] dark:bg-[#2563EB] rounded-lg hover:bg-[#1E40AF] dark:hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Open in email app</span>
          </a>
        </div>
      </div>
    </div>
  );
}
