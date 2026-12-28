import { useState, type FormEvent } from 'react';
import {
  FilePlus2,
  LogIn,
  Pencil,
  Trash2,
  Users,
} from 'lucide-react';
import {
  SCHEMA_LIMITS,
  type ClientInput,
  type ClientRecord,
} from '../types/invoice';

interface ClientsViewProps {
  clients: ClientRecord[];
  isSignedIn: boolean;
  isLoading: boolean;
  onSignIn: () => void;
  onSaveClient: (input: ClientInput) => Promise<void>;
  onDeleteClient: (clientId: string) => Promise<void>;
  onInvoiceClient: (client: ClientRecord) => void;
}

const EMPTY_FORM: ClientInput = {
  name: '',
  company: '',
  email: '',
  phone: '',
  address: '',
  notes: '',
};

export function ClientsView({
  clients,
  isSignedIn,
  isLoading,
  onSignIn,
  onSaveClient,
  onDeleteClient,
  onInvoiceClient,
}: ClientsViewProps) {
  const [form, setForm] = useState<ClientInput>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setErrorMsg('Please enter a client name.');
      return;
    }
    setErrorMsg('');
    setIsSaving(true);
    try {
      await onSaveClient(form);
      setForm(EMPTY_FORM);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save client.');
    } finally {
      setIsSaving(false);
    }
  };

  const inputBase =
    'w-full px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] bg-white dark:bg-[#0F172A] border border-[#E2E6EC] dark:border-[#334155] rounded-lg placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B]';

  if (!isSignedIn) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20">
        <div className="bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#1F2937] rounded-xl p-10 text-center">
          <div className="mx-auto w-11 h-11 rounded-lg bg-[#EFF6FF] dark:bg-[#1D4ED8]/20 text-[#1D4ED8] dark:text-[#93C5FD] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            Save recurring client details
          </h1>
          <p className="mt-2.5 text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed max-w-md mx-auto">
            Sign in with Google to maintain a private client directory and auto-fill
            billing details in one click whenever you draft a new invoice.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-7 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] dark:bg-[#2563EB] rounded-lg hover:bg-[#1E40AF] dark:hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign in with Google</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="pb-6 border-b border-[#E2E6EC] dark:border-[#1F2937]">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
          Clients
        </h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
          Store client contact information once and reuse it on future invoices.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-[minmax(320px,380px)_minmax(0,1fr)] gap-8 items-start">
        {/* Form Panel */}
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#1F2937] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              {form.id ? 'Edit client' : 'Add client'}
            </h2>
            {form.id && (
              <button
                type="button"
                onClick={() => {
                  setForm(EMPTY_FORM);
                  setErrorMsg('');
                }}
                className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          {errorMsg && (
            <p className="text-xs text-[#DC2626] dark:text-[#F87171] font-medium" role="alert">
              {errorMsg}
            </p>
          )}

          <div>
            <label htmlFor="cli-name" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
              Contact name *
            </label>
            <input
              id="cli-name"
              type="text"
              required
              maxLength={SCHEMA_LIMITS.clientName}
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Alex Rivera"
              className={inputBase}
            />
          </div>

          <div>
            <label htmlFor="cli-company" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
              Company
            </label>
            <input
              id="cli-company"
              type="text"
              maxLength={SCHEMA_LIMITS.clientCompany}
              value={form.company}
              onChange={(e) => setForm((p) => ({ ...p, company: e.target.value }))}
              placeholder="Northwind Studio"
              className={inputBase}
            />
          </div>

          <div>
            <label htmlFor="cli-email" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
              Email
            </label>
            <input
              id="cli-email"
              type="email"
              maxLength={SCHEMA_LIMITS.email}
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="billing@company.com"
              className={inputBase}
            />
          </div>

          <div>
            <label htmlFor="cli-phone" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
              Phone
            </label>
            <input
              id="cli-phone"
              type="tel"
              maxLength={SCHEMA_LIMITS.phone}
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="+1 555 010 2030"
              className={inputBase}
            />
          </div>

          <div>
            <label htmlFor="cli-address" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
              Billing address
            </label>
            <textarea
              id="cli-address"
              rows={2}
              maxLength={SCHEMA_LIMITS.address}
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              placeholder="Street, city, postal code"
              className={`${inputBase} resize-none`}
            />
          </div>

          <div>
            <label htmlFor="cli-notes" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
              Internal notes
            </label>
            <textarea
              id="cli-notes"
              rows={2}
              maxLength={SCHEMA_LIMITS.clientNotes}
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Preferred billing cycle or PO reference"
              className={`${inputBase} resize-none`}
            />
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full py-2.5 text-sm font-medium text-white dark:text-[#0F172A] bg-[#0F172A] dark:bg-[#F1F5F9] rounded-lg hover:bg-[#1E293B] dark:hover:bg-white transition-colors cursor-pointer disabled:opacity-60"
          >
            {isSaving ? 'Saving…' : form.id ? 'Update client' : 'Save client'}
          </button>
        </form>

        {/* Directory List */}
        <div className="bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#1F2937] rounded-xl overflow-hidden">
          {isLoading ? (
            <div className="divide-y divide-[#EBEEF2] dark:divide-[#1F2937]">
              {[1, 2, 3].map((k) => (
                <div key={k} className="p-5 animate-pulse space-y-2">
                  <div className="h-4 w-40 bg-[#ECEFF3] dark:bg-[#1E293B] rounded" />
                  <div className="h-3 w-64 bg-[#ECEFF3] dark:bg-[#1E293B] rounded" />
                </div>
              ))}
            </div>
          ) : clients.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <p className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                No saved clients yet
              </p>
              <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
                Add your first client on the left to speed up future invoices.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EBEEF2] dark:divide-[#1F2937]">
              {clients.map((client) => {
                const confirming = confirmDeleteId === client.id;
                return (
                  <li
                    key={client.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                        {client.name}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                        {client.company && <span>{client.company}</span>}
                        {client.company && client.email && <span aria-hidden="true">·</span>}
                        {client.email && <span>{client.email}</span>}
                        {client.phone && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{client.phone}</span>
                          </>
                        )}
                      </div>
                      {client.address && (
                        <p className="mt-1.5 text-xs text-[#475569] dark:text-[#CBD5E1] whitespace-pre-line">
                          {client.address}
                        </p>
                      )}
                      {client.notes && (
                        <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8] italic">{client.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteClient(client.id);
                              setConfirmDeleteId(null);
                              if (form.id === client.id) setForm(EMPTY_FORM);
                            }}
                            className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#DC2626] rounded hover:bg-[#B91C1C] cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1.5 text-xs font-medium text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onInvoiceClient(client)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] dark:text-[#93C5FD] hover:bg-[#EFF6FF] dark:hover:bg-[#1D4ED8]/20 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <FilePlus2 className="w-3.5 h-3.5" />
                            <span>Invoice</span>
                          </button>
                          <button
                            type="button"
                            title="Edit client"
                            aria-label={`Edit ${client.name}`}
                            onClick={() => {
                              setErrorMsg('');
                              setForm({
                                id: client.id,
                                name: client.name,
                                company: client.company,
                                email: client.email,
                                phone: client.phone,
                                address: client.address,
                                notes: client.notes,
                              });
                            }}
                            className="p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#ECEFF3] dark:hover:bg-[#1E293B] rounded-md transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete client"
                            aria-label={`Delete ${client.name}`}
                            onClick={() => setConfirmDeleteId(client.id)}
                            className="p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/25 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
