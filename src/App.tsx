import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  appleProvider,
  auth,
  facebookProvider,
  googleProvider,
} from './firebase/config';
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
  PALETTE_STORAGE_KEY,
  resolvePaletteId,
  type ColorPaletteId,
} from './types/palette';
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
import { AuthView, type OAuthProviderKey } from './components/AuthView';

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

function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return '';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email. Try logging in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Incorrect email or password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'This sign-in method is not enabled yet. Enable it in Firebase Console under Authentication → Sign-in method.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for sign-in in Firebase Authentication settings.';
    default:
      return formatUserError(err);
  }
}

function LedgerlineApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [isCheckingVerification, setIsCheckingVerification] = useState(false);

  const [activeView, setActiveView] = useState<AppView>('editor');
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup');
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
  const previousViewRef = useRef<AppView>('editor');
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  const [palette, setPalette] = useState<ColorPaletteId>(() => {
    if (typeof document !== 'undefined') {
      return resolvePaletteId(document.documentElement.getAttribute('data-palette'));
    }
    return 'cobalt';
  });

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

  const handleSelectPalette = useCallback((next: ColorPaletteId) => {
    setPalette(next);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-palette', next);
    }
    try {
      localStorage.setItem(PALETTE_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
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
      setIsEmailVerified(Boolean(nextUser?.emailVerified));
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

  // Load user data when authenticated and email is verified
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady) return;
    if (!uid || !isEmailVerified) {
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
  }, [authReady, uid, isEmailVerified, showToast]);

  const openAuthPage = useCallback((mode: 'signup' | 'login') => {
    setAuthMode(mode);
    setActiveView((current) => {
      if (current !== 'signup') {
        previousViewRef.current = current;
      }
      return 'signup';
    });
  }, []);

  const openSignUpPage = useCallback(() => openAuthPage('signup'), [openAuthPage]);
  const openLogInPage = useCallback(() => openAuthPage('login'), [openAuthPage]);

  const handleCloseAuthPage = useCallback(() => {
    setActiveView(previousViewRef.current === 'signup' ? 'editor' : previousViewRef.current);
  }, []);

  const finishAuthNavigation = useCallback(() => {
    setActiveView(previousViewRef.current === 'signup' ? 'invoices' : previousViewRef.current);
  }, []);

  const handleEmailSignUp = useCallback(
    async (email: string, password: string) => {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        try {
          await sendEmailVerification(cred.user);
          showToast('Account created. Check your inbox to verify your email.');
        } catch {
          showToast('Account created. Please verify your email to sync data.');
        }
        finishAuthNavigation();
      } catch (err) {
        const message = mapAuthError(err);
        throw new Error(message || 'Unable to create account.');
      }
    },
    [finishAuthNavigation, showToast]
  );

  const handleEmailSignIn = useCallback(
    async (email: string, password: string) => {
      try {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        setIsEmailVerified(Boolean(cred.user.emailVerified));
        showToast(
          cred.user.emailVerified
            ? 'Signed in successfully.'
            : 'Signed in. Please verify your email to sync data.'
        );
        finishAuthNavigation();
      } catch (err) {
        const message = mapAuthError(err);
        throw new Error(message || 'Unable to sign in.');
      }
    },
    [finishAuthNavigation, showToast]
  );

  const handleOAuthSignIn = useCallback(
    async (providerKey: OAuthProviderKey) => {
      const provider =
        providerKey === 'apple'
          ? appleProvider
          : providerKey === 'facebook'
            ? facebookProvider
            : googleProvider;
      try {
        const cred = await signInWithPopup(auth, provider);
        setIsEmailVerified(Boolean(cred.user.emailVerified));
        showToast('Signed in successfully.');
        finishAuthNavigation();
      } catch (err) {
        const message = mapAuthError(err);
        if (message) {
          throw new Error(message);
        }
      }
    },
    [finishAuthNavigation, showToast]
  );

  const handleResendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('Verification email sent. Check your inbox.');
    } catch (err) {
      showToast(mapAuthError(err) || 'Unable to send verification email.', 'error');
    }
  }, [showToast]);

  const handleRefreshVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    setIsCheckingVerification(true);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const verified = Boolean(auth.currentUser.emailVerified);
      setIsEmailVerified(verified);
      showToast(
        verified
          ? 'Email verified! Your data is now syncing.'
          : 'Not verified yet. Open the link in your email and try again.'
      );
    } catch (err) {
      showToast(mapAuthError(err) || 'Unable to refresh account status.', 'error');
    } finally {
      setIsCheckingVerification(false);
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOut(auth);
      setProfile(EMPTY_BUSINESS_PROFILE);
      setDraft(createBlankDraft(null, []));
      setSavedStatus(null);
      setHasUnsavedChanges(false);
      setIsEmailVerified(false);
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
      openSignUpPage();
      return;
    }
    if (!isEmailVerified) {
      showToast('Please verify your email address before saving invoices.', 'error');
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
  }, [uid, isEmailVerified, draft, savedStatus, openSignUpPage, showToast]);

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
        openSignUpPage();
        return;
      }
      if (!isEmailVerified) {
        throw new Error('Please verify your email address before saving clients.');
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
    [uid, isEmailVerified, openSignUpPage, showToast]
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
        if (uid && isEmailVerified) {
          const saved = await saveBusinessProfile(uid, nextProfile);
          setProfile(saved);
          showToast('Business defaults saved.');
        } else {
          setProfile(nextProfile);
          showToast(
            uid
              ? 'Defaults applied for this session. Verify your email to save permanently.'
              : 'Defaults applied for this session. Sign up to save permanently.'
          );
        }
        return true;
      } catch (err) {
        showToast(formatUserError(err), 'error');
        return false;
      } finally {
        setIsSavingProfile(false);
      }
    },
    [uid, isEmailVerified, showToast]
  );

  const handleSaveAvatar = useCallback(
    async (avatarDataUrl: string): Promise<boolean> => {
      if (!uid) return false;
      if (!isEmailVerified) {
        showToast('Please verify your email address before updating your photo.', 'error');
        return false;
      }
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
    [uid, isEmailVerified, profile, showToast]
  );

  const activeUserAvatar = profile.avatarDataUrl || user?.photoURL || '';
  const activeUserName =
    user?.displayName || profile.contactName || profile.businessName || user?.email || '';

  return (
    <div className="min-h-screen bg-canvas text-[#0F172A] dark:text-[#F1F5F9] flex flex-col transition-colors">
      {activeView !== 'signup' && (
        <TopBar
          activeView={activeView}
          onNavigate={setActiveView}
          onNewInvoice={handleNewInvoice}
          isSignedIn={Boolean(user)}
          userAvatarSrc={activeUserAvatar}
          userName={activeUserName}
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
          palette={palette}
          onSelectPalette={handleSelectPalette}
          onLogIn={openLogInPage}
        />
      )}

      <main className="flex-1">
        {user && !isEmailVerified && activeView !== 'signup' && (
          <div className="no-print bg-[#FEF3C7] dark:bg-[#78350F]/35 border-b border-[#FDE68A] dark:border-[#92400E] px-4 sm:px-6 lg:px-8 py-2.5">
            <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-[#92400E] dark:text-[#FDE68A]">
              <span>
                Please verify <strong>{user.email}</strong> to save and sync your invoices and clients.
              </span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={handleResendVerification}
                  className="font-semibold underline hover:opacity-80 cursor-pointer"
                >
                  Resend email
                </button>
                <button
                  type="button"
                  disabled={isCheckingVerification}
                  onClick={handleRefreshVerification}
                  className="font-semibold underline hover:opacity-80 cursor-pointer disabled:opacity-50"
                >
                  {isCheckingVerification ? 'Checking…' : "I've verified"}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeView === 'signup' && (
          <AuthView
            key={authMode}
            initialMode={authMode}
            onBack={handleCloseAuthPage}
            onEmailSignUp={handleEmailSignUp}
            onEmailSignIn={handleEmailSignIn}
            onOAuthSignIn={handleOAuthSignIn}
          />
        )}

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
            onSignInRequest={openSignUpPage}
          />
        )}

        {activeView === 'invoices' && (
          <InvoiceTracker
            invoices={invoices}
            senderName={profile.businessName || profile.contactName || user?.displayName || ''}
            isSignedIn={Boolean(user)}
            isLoading={isLoadingData}
            defaultCurrency={profile.defaultCurrency}
            onSignIn={openSignUpPage}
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
            onSignIn={openSignUpPage}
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
            onSignIn={openSignUpPage}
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
