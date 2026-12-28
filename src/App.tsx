import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from './firebase/config';
import {
  deleteClient,
  deleteInvoice,
  fetchBusinessProfile,
  fetchClients,
  fetchInvoiceItems,
  fetchInvoices,
  saveBusinessProfile,
  saveClient,
  saveInvoice,
  updateInvoiceStatus,
} from './firebase/store';
import {
  EMPTY_BUSINESS_PROFILE,
  type AppView,
  type BusinessProfile,
  type ClientInput,
  type ClientRecord,
  type InvoiceDraft,
  type InvoiceRecord,
  type InvoiceStatus,
} from './types/invoice';
import {
  createBlankDraft,
  generateItemId,
  suggestNextInvoiceNumber,
  todayIso,
} from './utils/invoiceMath';
import { exportInvoiceToPdf } from './utils/pdfExport';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopBar } from './components/TopBar';
import { InvoiceEditor } from './components/InvoiceEditor';
import { InvoiceTracker } from './components/InvoiceTracker';
import { ClientsView } from './components/ClientsView';
import { ProfileView } from './components/ProfileView';

interface ToastState {
  message: string;
  tone: 'neutral' | 'error';
}

function recordToDraft(
  record: InvoiceRecord,
  items: InvoiceDraft['items']
): InvoiceDraft {
  return {
    id: record.id,
    invoiceNumber: record.invoiceNumber,
    status: record.status,
    currency: record.currency,
    paperSize: record.paperSize,
    accentTheme: record.accentTheme,
    issueDate: record.issueDate,
    dueDate: record.dueDate,
    paymentTerms: record.paymentTerms,
    fromName: record.fromName,
    fromEmail: record.fromEmail,
    fromAddress: record.fromAddress,
    fromTaxId: record.fromTaxId,
    clientName: record.clientName,
    clientCompany: record.clientCompany,
    clientEmail: record.clientEmail,
    clientAddress: record.clientAddress,
    discountType: record.discountType,
    discountValue: record.discountValue,
    taxLabel: record.taxLabel,
    taxRate: record.taxRate,
    notes: record.notes,
    paymentDetails: record.paymentDetails,
    paidAt: record.paidAt,
    items:
      items.length > 0
        ? items
        : [{ id: generateItemId(), description: '', quantity: 1, rate: 0 }],
  };
}

function formatUserError(err: unknown): string {
  if (!(err instanceof Error)) return 'An unexpected error occurred.';
  try {
    const parsed = JSON.parse(err.message) as { error?: string };
    if (parsed?.error) return parsed.error;
  } catch {
    // not JSON
  }
  return err.message;
}

function LedgerlineApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeView, setActiveView] = useState<AppView>('editor');
  const [profile, setProfile] = useState<BusinessProfile>(EMPTY_BUSINESS_PROFILE);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);

  const [draft, setDraft] = useState<InvoiceDraft>(() =>
    createBlankDraft(null, [])
  );
  const [savedStatus, setSavedStatus] = useState<InvoiceStatus | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const didSetInitialLandingRef = useRef(false);
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  const handleToggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', next);
      }
      try {
        localStorage.setItem('ledgerline-theme', next ? 'dark' : 'light');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const showToast = useCallback(
    (message: string, tone: 'neutral' | 'error' = 'neutral') => {
      setToast({ message, tone });
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3600);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (!didSetInitialLandingRef.current) {
        didSetInitialLandingRef.current = true;
        if (nextUser) {
          setActiveView('invoices');
        }
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load user data when authenticated
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setInvoices([]);
      setClients([]);
      setSavedStatus(null);
      setIsLoadingData(false);
      return;
    }

    let cancelled = false;
    setIsLoadingData(true);

    (async () => {
      try {
        const [loadedProfile, loadedClients, loadedInvoices] = await Promise.all([
          fetchBusinessProfile(uid),
          fetchClients(uid),
          fetchInvoices(uid),
        ]);
        if (cancelled) return;
        setProfile(loadedProfile);
        setClients(loadedClients);
        setInvoices(loadedInvoices);

        // Gently pre-fill sender fields if the current blank draft hasn't been touched
        setDraft((prev) => {
          if (prev.id || prev.fromName || prev.fromEmail || prev.fromAddress) {
            return prev;
          }
          const nextNumber = suggestNextInvoiceNumber(
            loadedInvoices.map((i) => i.invoiceNumber),
            loadedProfile.invoicePrefix || 'INV-'
          );
          return {
            ...prev,
            invoiceNumber: nextNumber,
            currency: loadedProfile.defaultCurrency || prev.currency,
            paymentTerms: loadedProfile.defaultPaymentTerms || prev.paymentTerms,
            taxLabel: loadedProfile.defaultTaxLabel || prev.taxLabel,
            taxRate: loadedProfile.defaultTaxRate ?? prev.taxRate,
            fromName: loadedProfile.businessName || loadedProfile.contactName || '',
            fromEmail: loadedProfile.email || '',
            fromAddress: loadedProfile.address || '',
            fromTaxId: loadedProfile.taxId || '',
            paymentDetails: loadedProfile.defaultPaymentDetails || prev.paymentDetails,
            notes: loadedProfile.defaultNotes || prev.notes,
          };
        });
      } catch (err) {
        if (!cancelled) {
          showToast(formatUserError(err), 'error');
        }
      } finally {
        if (!cancelled) {
          setIsLoadingData(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, showToast]);

  const handleSignIn = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in successfully.');
    } catch (err) {
      const msg = formatUserError(err);
      if (!msg.includes('popup-closed-by-user')) {
        showToast(msg, 'error');
      }
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOut(auth);
      setProfile(EMPTY_BUSINESS_PROFILE);
      setDraft(createBlankDraft(null, []));
      setSavedStatus(null);
      setHasUnsavedChanges(false);
      showToast('Signed out.');
    } catch (err) {
      showToast(formatUserError(err), 'error');
    }
  }, [showToast]);

  const handleChangeDraft = useCallback(
    (updater: (prev: InvoiceDraft) => InvoiceDraft) => {
      setDraft(updater);
      setHasUnsavedChanges(true);
    },
    []
  );

  const handleNewInvoice = useCallback(() => {
    const fresh = createBlankDraft(
      profile,
      invoices.map((i) => i.invoiceNumber)
    );
    setDraft(fresh);
    setSavedStatus(null);
    setHasUnsavedChanges(false);
    setActiveView('editor');
  }, [profile, invoices]);

  const handleSaveInvoice = useCallback(async () => {
    if (!uid) {
      await handleSignIn();
      return;
    }
    setIsSaving(true);
    try {
      const { record, items } = await saveInvoice(uid, draft, savedStatus ?? undefined);
      setDraft(recordToDraft(record, items));
      setSavedStatus(record.status);
      setHasUnsavedChanges(false);
      setInvoices((prev) => {
        const exists = prev.some((inv) => inv.id === record.id);
        const next = exists
          ? prev.map((inv) => (inv.id === record.id ? record : inv))
          : [record, ...prev];
        return next.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      });
      showToast(`Saved ${record.invoiceNumber} (${record.status}).`);
    } catch (err) {
      showToast(formatUserError(err), 'error');
    } finally {
      setIsSaving(false);
    }
  }, [uid, draft, savedStatus, handleSignIn, showToast]);

  const handleReopenPaidInvoice = useCallback(async () => {
    if (!uid || !draft.id) return;
    setIsSaving(true);
    try {
      const res = await updateInvoiceStatus(uid, draft.id, 'sent');
      setDraft((prev) => ({ ...prev, status: res.status, paidAt: res.paidAt }));
      setSavedStatus(res.status);
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === draft.id
            ? { ...inv, status: res.status, paidAt: res.paidAt, updatedAtMs: Date.now() }
            : inv
        )
      );
      showToast(`${draft.invoiceNumber} reopened as Sent.`);
    } catch (err) {
      showToast(formatUserError(err), 'error');
    } finally {
      setIsSaving(false);
    }
  }, [uid, draft.id, draft.invoiceNumber, showToast]);

  const handleExportCurrentPdf = useCallback(() => {
    try {
      exportInvoiceToPdf(draft, profile.logoDataUrl);
      showToast(`Exported ${draft.invoiceNumber || 'invoice'}.pdf`);
    } catch (err) {
      showToast(formatUserError(err), 'error');
    }
  }, [draft, profile.logoDataUrl, showToast]);

  const handleEditInvoice = useCallback(
    async (record: InvoiceRecord) => {
      if (!uid) return;
      try {
        const items = await fetchInvoiceItems(uid, record.id);
        setDraft(recordToDraft(record, items));
        setSavedStatus(record.status);
        setHasUnsavedChanges(false);
        setActiveView('editor');
      } catch (err) {
        showToast(formatUserError(err), 'error');
      }
    },
    [uid, showToast]
  );

  const handleDuplicateInvoice = useCallback(
    async (record: InvoiceRecord) => {
      if (!uid) return;
      try {
        const items = await fetchInvoiceItems(uid, record.id);
        const clonedItems = items.map((it) => ({ ...it, id: generateItemId() }));
        const nextNum = suggestNextInvoiceNumber(
          invoices.map((i) => i.invoiceNumber),
          profile.invoicePrefix || 'INV-'
        );
        const nextDraft = recordToDraft(record, clonedItems);
        setDraft({
          ...nextDraft,
          id: null,
          invoiceNumber: nextNum,
          status: 'draft',
          paidAt: '',
          issueDate: todayIso(),
        });
        setSavedStatus(null);
        setHasUnsavedChanges(true);
        setActiveView('editor');
        showToast(`Duplicated as draft ${nextNum}.`);
      } catch (err) {
        showToast(formatUserError(err), 'error');
      }
    },
    [uid, invoices, profile.invoicePrefix, showToast]
  );

  const handleDownloadTrackerPdf = useCallback(
    async (record: InvoiceRecord) => {
      if (!uid) return;
      try {
        const items = await fetchInvoiceItems(uid, record.id);
        exportInvoiceToPdf(recordToDraft(record, items), profile.logoDataUrl);
        showToast(`Exported ${record.invoiceNumber}.pdf`);
      } catch (err) {
        showToast(formatUserError(err), 'error');
      }
    },
    [uid, profile.logoDataUrl, showToast]
  );

  const handleChangeInvoiceStatus = useCallback(
    async (record: InvoiceRecord, nextStatus: InvoiceStatus) => {
      if (!uid || record.status === nextStatus) return;
      try {
        const res = await updateInvoiceStatus(uid, record.id, nextStatus);
        setInvoices((prev) =>
          prev.map((inv) =>
            inv.id === record.id
              ? { ...inv, status: res.status, paidAt: res.paidAt, updatedAtMs: Date.now() }
              : inv
          )
        );
        if (draft.id === record.id) {
          setDraft((prev) => ({ ...prev, status: res.status, paidAt: res.paidAt }));
          setSavedStatus(res.status);
        }
        const label =
          nextStatus === 'paid' ? 'Paid' : nextStatus === 'sent' ? 'Sent' : 'Draft';
        showToast(`${record.invoiceNumber} marked ${label}.`);
      } catch (err) {
        showToast(formatUserError(err), 'error');
      }
    },
    [uid, draft.id, showToast]
  );

  const handleDeleteInvoice = useCallback(
    async (record: InvoiceRecord) => {
      if (!uid) return;
      try {
        await deleteInvoice(uid, record.id);
        setInvoices((prev) => prev.filter((inv) => inv.id !== record.id));
        if (draft.id === record.id) {
          setDraft(
            createBlankDraft(
              profile,
              invoices
                .filter((i) => i.id !== record.id)
                .map((i) => i.invoiceNumber)
            )
          );
          setSavedStatus(null);
          setHasUnsavedChanges(false);
        }
        showToast(`Deleted ${record.invoiceNumber}.`);
      } catch (err) {
        showToast(formatUserError(err), 'error');
      }
    },
    [uid, draft.id, profile, invoices, showToast]
  );

  const handleSaveClient = useCallback(
    async (input: ClientInput) => {
      if (!uid) {
        await handleSignIn();
        return;
      }
      const saved = await saveClient(uid, input);
      setClients((prev) => {
        const exists = prev.some((c) => c.id === saved.id);
        const next = exists
          ? prev.map((c) => (c.id === saved.id ? saved : c))
          : [...prev, saved];
        return next.sort((a, b) => a.name.localeCompare(b.name));
      });
      showToast(`Saved client ${saved.name}.`);
    },
    [uid, handleSignIn, showToast]
  );

  const handleDeleteClient = useCallback(
    async (clientId: string) => {
      if (!uid) return;
      try {
        await deleteClient(uid, clientId);
        setClients((prev) => prev.filter((c) => c.id !== clientId));
        showToast('Client deleted.');
      } catch (err) {
        showToast(formatUserError(err), 'error');
      }
    },
    [uid, showToast]
  );

  const handleInvoiceClient = useCallback(
    (client: ClientRecord) => {
      const fresh = createBlankDraft(
        profile,
        invoices.map((i) => i.invoiceNumber)
      );
      setDraft({
        ...fresh,
        clientName: client.name,
        clientCompany: client.company,
        clientEmail: client.email,
        clientAddress: client.address,
      });
      setSavedStatus(null);
      setHasUnsavedChanges(true);
      setActiveView('editor');
    },
    [profile, invoices]
  );

  const handleSaveProfile = useCallback(
    async (nextProfile: BusinessProfile): Promise<boolean> => {
      setIsSavingProfile(true);
      try {
        if (uid) {
          const saved = await saveBusinessProfile(uid, nextProfile);
          setProfile(saved);
          showToast('Business defaults saved.');
        } else {
          setProfile(nextProfile);
          showToast('Defaults applied for this session. Sign in to save permanently.');
        }
        return true;
      } catch (err) {
        showToast(formatUserError(err), 'error');
        return false;
      } finally {
        setIsSavingProfile(false);
      }
    },
    [uid, showToast]
  );

  const handleSaveAvatar = useCallback(
    async (avatarDataUrl: string): Promise<boolean> => {
      if (!uid) return false;
      try {
        const nextProfile: BusinessProfile = { ...profile, avatarDataUrl };
        const saved = await saveBusinessProfile(uid, nextProfile);
        setProfile(saved);
        showToast(avatarDataUrl ? 'Profile photo updated.' : 'Custom photo removed.');
        return true;
      } catch (err) {
        showToast(formatUserError(err), 'error');
        return false;
      }
    },
    [uid, profile, showToast]
  );

  const activeUserAvatar = profile.avatarDataUrl || user?.photoURL || '';
  const activeUserName =
    user?.displayName || profile.contactName || profile.businessName || user?.email || '';

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] flex flex-col transition-colors">
      <TopBar
        activeView={activeView}
        onNavigate={setActiveView}
        onNewInvoice={handleNewInvoice}
        isSignedIn={Boolean(user)}
        userAvatarSrc={activeUserAvatar}
        userName={activeUserName}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
      />

      <main className="flex-1">
        {activeView === 'editor' && (
          <InvoiceEditor
            draft={draft}
            savedStatus={savedStatus}
            clients={clients}
            logoDataUrl={profile.logoDataUrl}
            isSignedIn={Boolean(user)}
            isSaving={isSaving}
            hasUnsavedChanges={hasUnsavedChanges}
            onChangeDraft={handleChangeDraft}
            onSave={handleSaveInvoice}
            onReopenPaidInvoice={handleReopenPaidInvoice}
            onExportPdf={handleExportCurrentPdf}
            onSignInRequest={handleSignIn}
          />
        )}

        {activeView === 'invoices' && (
          <InvoiceTracker
            invoices={invoices}
            senderName={profile.businessName || profile.contactName || user?.displayName || ''}
            isSignedIn={Boolean(user)}
            isLoading={isLoadingData}
            defaultCurrency={profile.defaultCurrency}
            onSignIn={handleSignIn}
            onCreateNew={handleNewInvoice}
            onEditInvoice={handleEditInvoice}
            onDuplicateInvoice={handleDuplicateInvoice}
            onDownloadPdf={handleDownloadTrackerPdf}
            onChangeStatus={handleChangeInvoiceStatus}
            onDeleteInvoice={handleDeleteInvoice}
          />
        )}

        {activeView === 'clients' && (
          <ClientsView
            clients={clients}
            isSignedIn={Boolean(user)}
            isLoading={isLoadingData}
            onSignIn={handleSignIn}
            onSaveClient={handleSaveClient}
            onDeleteClient={handleDeleteClient}
            onInvoiceClient={handleInvoiceClient}
          />
        )}

        {activeView === 'profile' && (
          <ProfileView
            profile={profile}
            userEmail={user?.email ?? null}
            userDisplayName={user?.displayName ?? null}
            userPhotoUrl={user?.photoURL ?? null}
            isSignedIn={Boolean(user)}
            isSaving={isSavingProfile}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSaveProfile={handleSaveProfile}
            onSaveAvatar={handleSaveAvatar}
          />
        )}
      </main>

      {/* Transient Feedback Toast */}
      {toast && (
        <div
          role={toast.tone === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`no-print fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg text-sm font-medium shadow-lg max-w-sm ${
            toast.tone === 'error'
              ? 'bg-[#DC2626] text-white'
              : 'bg-[#0F172A] dark:bg-[#F1F5F9] text-white dark:text-[#0F172A]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LedgerlineApp />
    </ErrorBoundary>
  );
}
