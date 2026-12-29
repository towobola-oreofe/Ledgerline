import { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  FileText,
  LogIn,
  Mail,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { CurrencyCode, InvoiceRecord, InvoiceStatus } from '../types/invoice';
import {
  formatCurrency,
  formatReadableDate,
  getDueState,
} from '../utils/invoiceMath';
import { ReminderModal } from './ReminderModal';

interface InvoiceTrackerProps {
  invoices: InvoiceRecord[];
  senderName: string;
  isSignedIn: boolean;
  isLoading: boolean;
  defaultCurrency: CurrencyCode;
  onSignIn: () => void;
  onCreateNew: () => void;
  onEditInvoice: (record: InvoiceRecord) => void;
  onDuplicateInvoice: (record: InvoiceRecord) => void;
  onDownloadPdf: (record: InvoiceRecord) => void;
  onChangeStatus: (record: InvoiceRecord, nextStatus: InvoiceStatus) => void;
  onDeleteInvoice: (record: InvoiceRecord) => void;
}

type StatusFilter = 'all' | InvoiceStatus | 'overdue' | 'due-soon';
type SortKey = 'updated' | 'due' | 'amount' | 'number';

function sumByCurrency(rows: InvoiceRecord[], fallback: CurrencyCode): {
  total: number;
  currency: CurrencyCode;
  mixed: boolean;
} {
  if (rows.length === 0) return { total: 0, currency: fallback, mixed: false };
  const currencies = new Set(rows.map((r) => r.currency));
  const primary = rows[0].currency;
  const total = rows
    .filter((r) => r.currency === primary)
    .reduce((acc, r) => acc + r.total, 0);
  return { total, currency: primary, mixed: currencies.size > 1 };
}

export function InvoiceTracker({
  invoices,
  senderName,
  isSignedIn,
  isLoading,
  defaultCurrency,
  onSignIn,
  onCreateNew,
  onEditInvoice,
  onDuplicateInvoice,
  onDownloadPdf,
  onChangeStatus,
  onDeleteInvoice,
}: InvoiceTrackerProps) {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('updated');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [reminderInvoice, setReminderInvoice] = useState<InvoiceRecord | null>(null);

  const counts = useMemo(() => {
    let draft = 0;
    let sent = 0;
    let paid = 0;
    let overdue = 0;
    let dueSoon = 0;
    for (const inv of invoices) {
      if (inv.status === 'draft') draft += 1;
      else if (inv.status === 'sent') {
        sent += 1;
        const due = getDueState(inv.dueDate, inv.status);
        if (due.state === 'overdue') overdue += 1;
        else if (due.state === 'due-today' || due.state === 'due-soon') dueSoon += 1;
      } else if (inv.status === 'paid') paid += 1;
    }
    return { all: invoices.length, draft, sent, paid, overdue, dueSoon };
  }, [invoices]);

  const urgentReminderCandidate = useMemo(() => {
    const actionable = invoices
      .filter((inv) => {
        const due = getDueState(inv.dueDate, inv.status);
        return due.state === 'overdue' || due.state === 'due-today' || due.state === 'due-soon';
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return actionable[0] ?? null;
  }, [invoices]);

  const kpis = useMemo(() => {
    const paidRows = invoices.filter((r) => r.status === 'paid');
    const sentRows = invoices.filter((r) => r.status === 'sent');
    const draftRows = invoices.filter((r) => r.status === 'draft');
    return {
      total: sumByCurrency(invoices, defaultCurrency),
      paid: sumByCurrency(paidRows, defaultCurrency),
      sent: sumByCurrency(sentRows, defaultCurrency),
      draft: sumByCurrency(draftRows, defaultCurrency),
    };
  }, [invoices, defaultCurrency]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = invoices.filter((inv) => {
      if (filter === 'overdue') {
        if (getDueState(inv.dueDate, inv.status).state !== 'overdue') return false;
      } else if (filter === 'due-soon') {
        const st = getDueState(inv.dueDate, inv.status).state;
        if (st !== 'due-today' && st !== 'due-soon') return false;
      } else if (filter !== 'all' && inv.status !== filter) {
        return false;
      }
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.clientName.toLowerCase().includes(q) ||
        inv.clientCompany.toLowerCase().includes(q) ||
        inv.clientEmail.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'due':
          return a.dueDate.localeCompare(b.dueDate);
        case 'amount':
          return b.total - a.total;
        case 'number':
          return a.invoiceNumber.localeCompare(b.invoiceNumber);
        case 'updated':
        default:
          return b.updatedAtMs - a.updatedAtMs;
      }
    });
    return sorted;
  }, [invoices, filter, search, sortBy]);

  if (!isSignedIn) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20">
        <div className="bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#1F2937] rounded-xl p-10 text-center">
          <div className="mx-auto w-11 h-11 rounded-lg bg-accent-soft text-accent-text flex items-center justify-center">
            <FileText className="w-5 h-5" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            Track invoices across sessions
          </h1>
          <p className="mt-2.5 text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed max-w-md mx-auto">
            Sign up to save your invoices, track Draft, Sent, and Paid
            statuses, send due-date reminders, and return to your history anytime.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-accent-fg bg-accent rounded-lg hover:bg-accent-hover transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign up</span>
            </button>
            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#334155] dark:text-[#F1F5F9] bg-white dark:bg-[#1E293B] border border-[#CBD2DC] dark:border-[#334155] rounded-lg hover:bg-[#F6F7F9] dark:hover:bg-[#334155] transition-colors cursor-pointer"
            >
              <span>Back to Editor</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E2E6EC] dark:border-[#1F2937]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
            Invoices
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
            Monitor Draft, Sent, and Paid invoices, send reminders, and export print-ready PDFs.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white dark:text-[#0F172A] bg-[#0F172A] dark:bg-[#F1F5F9] rounded-lg hover:bg-[#1E293B] dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create Invoice</span>
        </button>
      </div>

      {/* KPI Strip — hairline divided, single surface */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-[#111827] border-x border-b border-[#E2E6EC] dark:border-[#1F2937]">
        <div className="p-4 sm:p-6 border-b border-r lg:border-b-0 border-[#E2E6EC] dark:border-[#1F2937]">
          <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">Total billed</p>
          <p className="mt-1.5 sm:mt-2 font-mono text-lg sm:text-2xl font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums truncate">
            {formatCurrency(kpis.total.total, kpis.total.currency)}
          </p>
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
            {counts.all} invoice{counts.all === 1 ? '' : 's'}
            {kpis.total.mixed ? ` · ${kpis.total.currency} total` : ''}
          </p>
        </div>

        <div className="p-4 sm:p-6 border-b lg:border-b-0 lg:border-r border-[#E2E6EC] dark:border-[#1F2937]">
          <p className="text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">Paid</p>
          <p className="mt-1.5 sm:mt-2 font-mono text-lg sm:text-2xl font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums truncate">
            {formatCurrency(kpis.paid.total, kpis.paid.currency)}
          </p>
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
            {counts.paid} settled
            {kpis.paid.mixed ? ` · ${kpis.paid.currency} total` : ''}
          </p>
        </div>

        <div className="p-4 sm:p-6 border-r border-[#E2E6EC] dark:border-[#1F2937]">
          <p className="text-xs font-medium text-[#B45309] dark:text-[#FBBF24]">Awaiting payment</p>
          <p className="mt-1.5 sm:mt-2 font-mono text-lg sm:text-2xl font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums truncate">
            {formatCurrency(kpis.sent.total, kpis.sent.currency)}
          </p>
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
            {counts.sent} sent
            {counts.overdue > 0 && (
              <span className="text-[#DC2626] dark:text-[#F87171]"> · {counts.overdue} overdue</span>
            )}
          </p>
        </div>

        <div className="p-4 sm:p-6">
          <p className="text-xs font-medium text-[#475569] dark:text-[#CBD5E1]">Drafts</p>
          <p className="mt-1.5 sm:mt-2 font-mono text-lg sm:text-2xl font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums truncate">
            {formatCurrency(kpis.draft.total, kpis.draft.currency)}
          </p>
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
            {counts.draft} in progress
            {kpis.draft.mixed ? ` · ${kpis.draft.currency} total` : ''}
          </p>
        </div>
      </div>

      {/* Due-Date Reminders Strip */}
      {(counts.overdue > 0 || counts.dueSoon > 0) && (
        <div
          role="region"
          aria-label="Due date reminders"
          className="mt-5 bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#1F2937] rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="text-sm text-[#0F172A] dark:text-[#F8FAFC] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-display font-semibold">Payment reminders</span>
            <span className="text-[#CBD2DC] dark:text-[#475569]" aria-hidden="true">·</span>
            {counts.overdue > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFilter('overdue');
                  setSortBy('due');
                }}
                className="text-xs font-semibold text-[#DC2626] dark:text-[#F87171] hover:underline cursor-pointer"
              >
                {counts.overdue} overdue
              </button>
            )}
            {counts.overdue > 0 && counts.dueSoon > 0 && (
              <span className="text-[#94A3B8] dark:text-[#64748B]" aria-hidden="true">·</span>
            )}
            {counts.dueSoon > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFilter('due-soon');
                  setSortBy('due');
                }}
                className="text-xs font-semibold text-[#B45309] dark:text-[#FBBF24] hover:underline cursor-pointer"
              >
                {counts.dueSoon} due within 7 days
              </button>
            )}
          </div>

          {urgentReminderCandidate && (
            <button
              type="button"
              onClick={() => setReminderInvoice(urgentReminderCandidate)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-accent-text bg-accent-soft hover:bg-accent-soft-hover rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Remind {urgentReminderCandidate.invoiceNumber}</span>
            </button>
          )}
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="mt-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Filter invoices by status"
          className="inline-flex items-center p-1 bg-[#E8ECF1] dark:bg-[#1E293B] rounded-lg self-start overflow-x-auto max-w-full"
        >
          {(
            [
              { id: 'all', label: 'All', count: counts.all },
              { id: 'draft', label: 'Draft', count: counts.draft },
              { id: 'sent', label: 'Sent', count: counts.sent },
              { id: 'paid', label: 'Paid', count: counts.paid },
              ...(counts.overdue > 0
                ? [{ id: 'overdue' as const, label: 'Overdue', count: counts.overdue }]
                : []),
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] shadow-xs'
                    : 'text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                {tab.label}
                <span className="ml-1.5 text-[#64748B] dark:text-[#94A3B8] font-mono tabular-nums">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#94A3B8] dark:text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice # or client…"
              aria-label="Search invoices"
              className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#334155] rounded-lg text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B]"
            />
          </div>

          <select
            aria-label="Sort invoices"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="px-3 py-2 text-sm bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#334155] rounded-lg text-[#334155] dark:text-[#F1F5F9] cursor-pointer"
          >
            <option value="updated">Sort: Recently updated</option>
            <option value="due">Sort: Due date</option>
            <option value="amount">Sort: Highest amount</option>
            <option value="number">Sort: Invoice #</option>
          </select>
        </div>
      </div>

      {/* Data Table */}
      <div className="mt-4 bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#1F2937] rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="divide-y divide-[#EBEEF2] dark:divide-[#1F2937]" aria-busy="true">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-14 px-5 flex items-center justify-between gap-4 animate-pulse"
              >
                <div className="h-3.5 w-24 bg-[#ECEFF3] dark:bg-[#1E293B] rounded" />
                <div className="h-3.5 w-44 bg-[#ECEFF3] dark:bg-[#1E293B] rounded" />
                <div className="h-3.5 w-20 bg-[#ECEFF3] dark:bg-[#1E293B] rounded hidden sm:block" />
                <div className="h-3.5 w-24 bg-[#ECEFF3] dark:bg-[#1E293B] rounded" />
              </div>
            ))}
          </div>
        ) : invoices.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <p className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              No invoices yet
            </p>
            <p className="mt-1.5 text-sm text-[#64748B] dark:text-[#94A3B8] max-w-sm mx-auto">
              Draft your first invoice in the editor, preview it live, export a PDF,
              and track payment status here.
            </p>
            <button
              type="button"
              onClick={onCreateNew}
              className="mt-6 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-accent-fg bg-accent rounded-lg hover:bg-accent-hover transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Invoice</span>
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <p className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">
              No matching invoices
            </p>
            <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
              Try clearing your search or switching the status filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setSearch('');
              }}
              className="mt-4 px-3.5 py-1.5 text-xs font-medium text-accent-text hover:bg-accent-soft rounded-lg transition-colors cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Stacked Invoice List */}
            <ul className="md:hidden divide-y divide-[#EBEEF2] dark:divide-[#1F2937]">
              {filtered.map((inv) => {
                const due = getDueState(inv.dueDate, inv.status);
                const dueTextClass =
                  due.state === 'overdue'
                    ? 'text-[#DC2626] dark:text-[#F87171] font-medium'
                    : due.state === 'due-today' || due.state === 'due-soon'
                      ? 'text-[#B45309] dark:text-[#FBBF24] font-medium'
                      : 'text-[#64748B] dark:text-[#94A3B8]';
                const statusTextClass =
                  inv.status === 'paid'
                    ? 'text-[#15803D] dark:text-[#4ADE80]'
                    : inv.status === 'sent'
                      ? 'text-[#B45309] dark:text-[#FBBF24]'
                      : 'text-[#475569] dark:text-[#CBD5E1]';
                const confirming = confirmDeleteId === inv.id;

                return (
                  <li key={inv.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onEditInvoice(inv)}
                          className="font-mono text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] hover:text-accent-text hover:underline cursor-pointer"
                        >
                          {inv.invoiceNumber}
                        </button>
                        <p className="mt-0.5 text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] truncate">
                          {inv.clientName || 'Untitled client'}
                          {inv.clientCompany ? (
                            <span className="text-xs font-normal text-[#64748B] dark:text-[#94A3B8]">
                              {' '}· {inv.clientCompany}
                            </span>
                          ) : null}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums shrink-0">
                        {formatCurrency(inv.total, inv.currency)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                      <span className={dueTextClass}>
                        Due {formatReadableDate(inv.dueDate)}
                        {(due.state === 'overdue' ||
                          due.state === 'due-today' ||
                          due.state === 'due-soon') && (
                          <span className="ml-1">· {due.label}</span>
                        )}
                      </span>

                      <select
                        aria-label={`Status for invoice ${inv.invoiceNumber}`}
                        value={inv.status}
                        onChange={(e) =>
                          onChangeStatus(inv, e.target.value as InvoiceStatus)
                        }
                        className={`bg-transparent text-xs font-semibold py-0.5 pr-1 rounded cursor-pointer ${statusTextClass}`}
                      >
                        <option value="draft" className="bg-white dark:bg-[#111827] text-[#475569] dark:text-[#CBD5E1]">
                          Draft
                        </option>
                        <option value="sent" className="bg-white dark:bg-[#111827] text-[#B45309] dark:text-[#FBBF24]">
                          Sent
                        </option>
                        <option value="paid" className="bg-white dark:bg-[#111827] text-[#15803D] dark:text-[#4ADE80]">
                          Paid
                        </option>
                      </select>
                    </div>

                    <div className="flex items-center justify-end gap-1 pt-1">
                      {confirming ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteInvoice(inv);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#DC2626] rounded hover:bg-[#B91C1C] cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1.5 text-xs font-medium text-[#475569] dark:text-[#CBD5E1] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          {inv.status === 'sent' && (
                            <button
                              type="button"
                              aria-label={`Send reminder for ${inv.invoiceNumber}`}
                              onClick={() => setReminderInvoice(inv)}
                              className="p-2 text-[#B45309] dark:text-[#FBBF24] hover:bg-[#FEF3C7]/60 dark:hover:bg-[#78350F]/30 rounded-md cursor-pointer"
                            >
                              <Mail className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Edit invoice ${inv.invoiceNumber}`}
                            onClick={() => onEditInvoice(inv)}
                            className="p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#ECEFF3] dark:hover:bg-[#1E293B] rounded-md cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Duplicate invoice ${inv.invoiceNumber}`}
                            onClick={() => onDuplicateInvoice(inv)}
                            className="p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#ECEFF3] dark:hover:bg-[#1E293B] rounded-md cursor-pointer"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Download PDF for ${inv.invoiceNumber}`}
                            onClick={() => onDownloadPdf(inv)}
                            className="p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-accent-text hover:bg-accent-soft rounded-md cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete invoice ${inv.invoiceNumber}`}
                            onClick={() => setConfirmDeleteId(inv.id)}
                            className="p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/25 rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Desktop Data Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-left min-w-[820px]">
              <thead>
                <tr className="bg-[#F6F7F9] dark:bg-[#0F172A] border-b border-[#E2E6EC] dark:border-[#1F2937] text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                  <th className="py-3 pl-5 pr-3">Invoice #</th>
                  <th className="py-3 px-3">Client</th>
                  <th className="py-3 px-3">Issued</th>
                  <th className="py-3 px-3">Due</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBEEF2] dark:divide-[#1F2937] text-sm">
                {filtered.map((inv) => {
                  const due = getDueState(inv.dueDate, inv.status);
                  const dueTextClass =
                    due.state === 'overdue'
                      ? 'text-[#DC2626] dark:text-[#F87171] font-medium'
                      : due.state === 'due-today' || due.state === 'due-soon'
                        ? 'text-[#B45309] dark:text-[#FBBF24] font-medium'
                        : 'text-[#475569] dark:text-[#CBD5E1]';
                  const statusTextClass =
                    inv.status === 'paid'
                      ? 'text-[#15803D] dark:text-[#4ADE80]'
                      : inv.status === 'sent'
                        ? 'text-[#B45309] dark:text-[#FBBF24]'
                        : 'text-[#475569] dark:text-[#CBD5E1]';
                  const confirming = confirmDeleteId === inv.id;

                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/60 transition-colors h-12"
                    >
                      <td className="py-2.5 pl-5 pr-3 font-mono font-medium text-[#0F172A] dark:text-[#F8FAFC] tabular-nums whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onEditInvoice(inv)}
                          className="hover:text-accent-text hover:underline cursor-pointer"
                        >
                          {inv.invoiceNumber}
                        </button>
                      </td>

                      <td className="py-2.5 px-3 max-w-[240px]">
                        <div className="font-medium text-[#0F172A] dark:text-[#F8FAFC] truncate">
                          {inv.clientName || 'Untitled client'}
                        </div>
                        {inv.clientCompany && (
                          <div className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                            {inv.clientCompany}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-3 text-xs text-[#475569] dark:text-[#CBD5E1] tabular-nums whitespace-nowrap">
                        {formatReadableDate(inv.issueDate)}
                      </td>

                      <td className="py-2.5 px-3 text-xs tabular-nums whitespace-nowrap">
                        <span className={dueTextClass}>
                          {formatReadableDate(inv.dueDate)}
                        </span>
                        {(due.state === 'overdue' ||
                          due.state === 'due-today' ||
                          due.state === 'due-soon') && (
                          <span className={`ml-1 ${dueTextClass}`}>· {due.label}</span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <select
                          aria-label={`Status for invoice ${inv.invoiceNumber}`}
                          value={inv.status}
                          onChange={(e) =>
                            onChangeStatus(inv, e.target.value as InvoiceStatus)
                          }
                          className={`bg-transparent text-xs font-semibold py-1 pr-2 rounded cursor-pointer hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] ${statusTextClass}`}
                        >
                          <option value="draft" className="bg-white dark:bg-[#111827] text-[#475569] dark:text-[#CBD5E1]">
                            Draft
                          </option>
                          <option value="sent" className="bg-white dark:bg-[#111827] text-[#B45309] dark:text-[#FBBF24]">
                            Sent
                          </option>
                          <option value="paid" className="bg-white dark:bg-[#111827] text-[#15803D] dark:text-[#4ADE80]">
                            Paid
                          </option>
                        </select>
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono font-medium text-[#0F172A] dark:text-[#F8FAFC] tabular-nums whitespace-nowrap">
                        {formatCurrency(inv.total, inv.currency)}
                      </td>

                      <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                        {confirming ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteInvoice(inv);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-[#DC2626] rounded hover:bg-[#B91C1C] cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 text-xs font-medium text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            {inv.status === 'sent' && (
                              <button
                                type="button"
                                title="Send payment reminder"
                                aria-label={`Send reminder for ${inv.invoiceNumber}`}
                                onClick={() => setReminderInvoice(inv)}
                                className="p-2 text-[#B45309] dark:text-[#FBBF24] hover:text-[#92400E] dark:hover:text-[#FDE68A] hover:bg-[#FEF3C7]/60 dark:hover:bg-[#78350F]/30 rounded-md transition-colors cursor-pointer"
                              >
                                <Mail className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              title="Edit invoice"
                              aria-label={`Edit invoice ${inv.invoiceNumber}`}
                              onClick={() => onEditInvoice(inv)}
                              className="p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#ECEFF3] dark:hover:bg-[#1E293B] rounded-md transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Duplicate as new draft"
                              aria-label={`Duplicate invoice ${inv.invoiceNumber}`}
                              onClick={() => onDuplicateInvoice(inv)}
                              className="p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#ECEFF3] dark:hover:bg-[#1E293B] rounded-md transition-colors cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Download PDF"
                              aria-label={`Download PDF for ${inv.invoiceNumber}`}
                              onClick={() => onDownloadPdf(inv)}
                              className="p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-accent-text hover:bg-accent-soft rounded-md transition-colors cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Delete invoice"
                              aria-label={`Delete invoice ${inv.invoiceNumber}`}
                              onClick={() => setConfirmDeleteId(inv.id)}
                              className="p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/25 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {reminderInvoice && (
        <ReminderModal
          invoice={reminderInvoice}
          senderName={senderName}
          onClose={() => setReminderInvoice(null)}
        />
      )}
    </div>
  );
}
