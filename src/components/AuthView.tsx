import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, FileText, Bell, Lock, Mail, Users } from 'lucide-react';

export type OAuthProviderKey = 'google' | 'apple' | 'facebook';

interface AuthViewProps {
  initialMode?: 'signup' | 'login';
  onBack: () => void;
  onEmailSignUp: (email: string, password: string) => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onOAuthSignIn: (provider: OAuthProviderKey) => Promise<void>;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="w-4 h-4 shrink-0">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className="w-4 h-4 shrink-0 text-[#0F172A] dark:text-[#F8FAFC]"
    >
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="w-4 h-4 shrink-0">
      <path
        fill="#1877F2"
        d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073c0 6.026 4.388 11.022 10.125 11.927v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.514c-1.491 0-1.956.93-1.956 1.886v2.268h3.328l-.532 3.49h-2.796v8.437C19.612 23.095 24 18.099 24 12.073z"
      />
    </svg>
  );
}

function getPasswordStrength(pw: string): {
  score: 0 | 1 | 2 | 3;
  label: string;
  barClass: string;
} {
  if (!pw) return { score: 0, label: '', barClass: '' };
  let points = 0;
  if (pw.length >= 6) points += 1;
  if (pw.length >= 10) points += 1;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) points += 1;
  if (/[^A-Za-z0-9]/.test(pw)) points += 1;

  if (points <= 1) {
    return { score: 1, label: 'Weak', barClass: 'bg-[#DC2626] dark:bg-[#F87171]' };
  }
  if (points <= 2) {
    return { score: 2, label: 'Fair', barClass: 'bg-[#D97706] dark:bg-[#FBBF24]' };
  }
  return { score: 3, label: 'Strong', barClass: 'bg-[#16A34A] dark:bg-[#4ADE80]' };
}

export function AuthView({
  initialMode = 'signup',
  onBack,
  onEmailSignUp,
  onEmailSignIn,
  onOAuthSignIn,
}: AuthViewProps) {
  const [mode, setMode] = useState<'signup' | 'login'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const isBusy = busyAction !== null;
  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const switchMode = (nextMode: 'signup' | 'login') => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setErrorMsg('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setBusyAction('email');
    try {
      if (mode === 'signup') {
        await onEmailSignUp(trimmedEmail, password);
      } else {
        await onEmailSignIn(trimmedEmail, password);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to complete authentication.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleProviderClick = async (provider: OAuthProviderKey) => {
    setErrorMsg('');
    setBusyAction(provider);
    try {
      await onOAuthSignIn(provider);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to sign in with that provider.';
      if (msg) {
        setErrorMsg(msg);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const inputBase =
    'w-full px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#CBD2DC] dark:border-[#334155] rounded-lg placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus:bg-white dark:focus:bg-[#0B1120] transition-colors disabled:opacity-60';

  return (
    <div className="min-h-screen flex items-center justify-center px-3.5 sm:px-6 lg:px-8 py-5 sm:py-12">
      <div className="w-full max-w-5xl bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#1F2937] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-[1fr_1.06fr] items-stretch">
        {/* Right Editorial Ledger Showcase (Desktop) */}
        <aside
          aria-label="Ledgerline preview"
          className="relative hidden lg:flex lg:order-2 flex-col justify-between p-10 bg-accent text-accent-fg overflow-hidden"
        >
          {/* Subtle ruled ledger-line background pattern */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.11]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(to bottom, currentColor 0px, currentColor 1px, transparent 1px, transparent 36px)',
            }}
          />

          <div className="relative z-10">
            <p className="font-display text-xs font-semibold tracking-wide opacity-80">
              {mode === 'signup' ? 'Freelance billing workspace' : 'Your invoice ledger'}
            </p>
            <h2 className="mt-3 font-display text-3xl font-extrabold leading-[1.12] tracking-tight text-balance max-w-sm">
              {mode === 'signup'
                ? 'Clean invoices, clear cash flow.'
                : 'Pick up right where you left off.'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed opacity-85 max-w-sm">
              {mode === 'signup'
                ? 'Draft polished invoices in seconds, send timely payment reminders, and keep every client neatly organized in one calm place.'
                : 'Check awaiting balances, send quick payment reminders, and export past PDFs from any device.'}
            </p>
          </div>

          {/* Crisp miniature card reflecting the current mode */}
          {mode === 'signup' ? (
            <div
              aria-hidden="true"
              className="relative z-10 my-8 bg-white text-[#0F172A] rounded-xl border border-black/10 p-5 shadow-xl max-w-sm"
            >
              <div className="flex items-start justify-between gap-4 pb-3.5 border-b border-[#E2E6EC]">
                <div>
                  <p className="font-display text-sm font-extrabold tracking-tight text-[#0F172A]">
                    Invoice
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#64748B] tabular-nums">
                    INV-1042
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-medium text-[#64748B]">Northwind Studio</p>
                  <p className="mt-0.5 text-[11px] font-semibold text-[#15803D]">
                    Paid · Mar 18
                  </p>
                </div>
              </div>

              <div className="py-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#475569] truncate">Brand identity &amp; guidelines</span>
                  <span className="font-mono font-medium text-[#0F172A] tabular-nums shrink-0">
                    $2,400.00
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#475569] truncate">Design system handoff</span>
                  <span className="font-mono font-medium text-[#0F172A] tabular-nums shrink-0">
                    $850.00
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E6EC] flex items-center justify-between">
                <span className="text-xs font-medium text-[#64748B]">Total received</span>
                <span className="font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                  $3,250.00
                </span>
              </div>
            </div>
          ) : (
            <div
              aria-hidden="true"
              className="relative z-10 my-8 bg-white text-[#0F172A] rounded-xl border border-black/10 p-5 shadow-xl max-w-sm"
            >
              <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E2E6EC]">
                <p className="font-display text-sm font-extrabold tracking-tight text-[#0F172A]">
                  Recent activity
                </p>
                <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                  3 invoices
                </span>
              </div>

              <div className="divide-y divide-[#EBEEF2] text-xs">
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono font-medium text-[#0F172A] tabular-nums">
                      INV-1048
                    </p>
                    <p className="text-[11px] font-medium text-[#B45309]">Due in 3 days</p>
                  </div>
                  <span className="font-mono font-medium text-[#0F172A] tabular-nums shrink-0">
                    $1,200.00
                  </span>
                </div>

                <div className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono font-medium text-[#0F172A] tabular-nums">
                      INV-1045
                    </p>
                    <p className="text-[11px] font-medium text-[#15803D]">Paid</p>
                  </div>
                  <span className="font-mono font-medium text-[#0F172A] tabular-nums shrink-0">
                    $2,750.00
                  </span>
                </div>

                <div className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono font-medium text-[#0F172A] tabular-nums">
                      INV-1041
                    </p>
                    <p className="text-[11px] font-medium text-[#64748B]">Draft</p>
                  </div>
                  <span className="font-mono font-medium text-[#0F172A] tabular-nums shrink-0">
                    $640.00
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E6EC] flex items-center justify-between">
                <span className="text-xs font-medium text-[#64748B]">Awaiting payment</span>
                <span className="font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                  $1,200.00
                </span>
              </div>
            </div>
          )}

          {/* Quiet hairline feature list */}
          <ul className="relative z-10 space-y-2.5 pt-5 border-t border-current/20 text-xs font-medium opacity-90">
            {mode === 'signup' ? (
              <>
                <li className="flex items-center gap-2.5">
                  <FileText className="w-3.5 h-3.5 shrink-0 opacity-85" />
                  <span>Print-ready previews and instant PDF export</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Bell className="w-3.5 h-3.5 shrink-0 opacity-85" />
                  <span>Overdue and upcoming due-date reminders</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Users className="w-3.5 h-3.5 shrink-0 opacity-85" />
                  <span>Saved client directory and reusable defaults</span>
                </li>
              </>
            ) : (
              <>
                <li className="flex items-center gap-2.5">
                  <FileText className="w-3.5 h-3.5 shrink-0 opacity-85" />
                  <span>All Draft, Sent, and Paid invoices synced</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Bell className="w-3.5 h-3.5 shrink-0 opacity-85" />
                  <span>One-click reminders ready to copy or email</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Users className="w-3.5 h-3.5 shrink-0 opacity-85" />
                  <span>Your saved logo, client list, and defaults</span>
                </li>
              </>
            )}
          </ul>
        </aside>

        {/* Left Interactive Auth Form */}
        <section
          aria-label={mode === 'signup' ? 'Create account' : 'Log in'}
          className="lg:order-1 flex flex-col justify-between p-5 sm:p-10 lg:p-11"
        >
          <div>
            {/* Top Utility Row: Back + Mode Switch */}
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              <div
                role="tablist"
                aria-label="Account mode"
                className="inline-flex items-center p-0.5 bg-[#F1F5F9] dark:bg-[#1E293B] rounded-lg shrink-0"
              >
                <button
                  role="tab"
                  type="button"
                  aria-selected={mode === 'signup'}
                  onClick={() => switchMode('signup')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] shadow-xs'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                  }`}
                >
                  Sign up
                </button>
                <button
                  role="tab"
                  type="button"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] shadow-xs'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                  }`}
                >
                  Log in
                </button>
              </div>
            </div>

            {/* Heading */}
            <div className="mt-6 sm:mt-8">
              <p className="lg:hidden font-display text-sm font-extrabold tracking-tight text-accent-text mb-1.5">
                Ledgerline
              </p>
              <h1 className="font-display text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] text-balance">
                {mode === 'signup' ? 'Create your account' : 'Welcome back'}
              </h1>
              <p className="mt-1.5 text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                {mode === 'signup'
                  ? 'Save invoices, track payments, and sync across devices.'
                  : 'Enter your details to open your saved invoices and clients.'}
              </p>
            </div>

            {/* Email & Password Form */}
            <form onSubmit={handleSubmit} noValidate className="mt-6 sm:mt-7 space-y-4">
              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1] mb-1.5"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail
                    aria-hidden="true"
                    className="w-4 h-4 text-[#94A3B8] dark:text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    disabled={isBusy}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@studio.com"
                    className={`${inputBase} pl-10`}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    aria-hidden="true"
                    className="w-4 h-4 text-[#94A3B8] dark:text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    minLength={mode === 'signup' ? 6 : 1}
                    disabled={isBusy}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'signup' ? 'At least 6 characters' : 'Enter your password'
                    }
                    className={`${inputBase} pl-10 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] rounded transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Subtle password strength indicator during Sign up */}
                {mode === 'signup' && password.length > 0 && (
                  <div className="mt-2 flex items-center gap-2" aria-live="polite">
                    <div className="flex-1 grid grid-cols-3 gap-1">
                      {[1, 2, 3].map((step) => (
                        <span
                          key={step}
                          className={`h-1 rounded-full transition-colors ${
                            strength.score >= step
                              ? strength.barClass
                              : 'bg-[#E2E6EC] dark:bg-[#1F2937]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] w-11 text-right">
                      {strength.label}
                    </span>
                  </div>
                )}
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-[#FEF2F2] dark:bg-[#7F1D1D]/25 border border-[#FECACA] dark:border-[#991B1B] text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5] leading-relaxed"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={isBusy}
                className="w-full min-h-[44px] py-2.5 px-4 text-sm font-semibold text-accent-fg bg-accent hover:bg-accent-hover rounded-lg transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-1"
              >
                {busyAction === 'email'
                  ? mode === 'signup'
                    ? 'Creating account…'
                    : 'Signing in…'
                  : mode === 'signup'
                    ? 'Create account'
                    : 'Log in'}
              </button>
            </form>

            {/* Sign in using divider & provider buttons */}
            <div className="mt-6 sm:mt-7">
              <div className="flex items-center gap-3">
                <span
                  className="h-px flex-1 bg-[#E2E6EC] dark:bg-[#1F2937]"
                  aria-hidden="true"
                />
                <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                  Sign in using
                </span>
                <span
                  className="h-px flex-1 bg-[#E2E6EC] dark:bg-[#1F2937]"
                  aria-hidden="true"
                />
              </div>

              <div className="mt-3.5 sm:mt-4 grid grid-cols-3 gap-2 sm:gap-2.5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleProviderClick('google')}
                  className="inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 py-2.5 px-2 sm:px-3 text-[11px] sm:text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] bg-white dark:bg-[#0F172A] border border-[#E2E6EC] dark:border-[#334155] rounded-lg hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] hover:border-[#CBD2DC] dark:hover:border-[#475569] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <GoogleIcon />
                  <span>{busyAction === 'google' ? '…' : 'Google'}</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleProviderClick('apple')}
                  className="inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 py-2.5 px-2 sm:px-3 text-[11px] sm:text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] bg-white dark:bg-[#0F172A] border border-[#E2E6EC] dark:border-[#334155] rounded-lg hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] hover:border-[#CBD2DC] dark:hover:border-[#475569] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <AppleIcon />
                  <span>{busyAction === 'apple' ? '…' : 'Apple'}</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleProviderClick('facebook')}
                  className="inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 py-2.5 px-2 sm:px-3 text-[11px] sm:text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] bg-white dark:bg-[#0F172A] border border-[#E2E6EC] dark:border-[#334155] rounded-lg hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] hover:border-[#CBD2DC] dark:hover:border-[#475569] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <FacebookIcon />
                  <span>{busyAction === 'facebook' ? '…' : 'Facebook'}</span>
                </button>
              </div>
            </div>
          </div>

          <p className="mt-6 sm:mt-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
            {mode === 'signup' ? 'Already have an account?' : 'New to Ledgerline?'}{' '}
            <button
              type="button"
              onClick={() => switchMode(mode === 'signup' ? 'login' : 'signup')}
              className="font-semibold text-accent-text hover:underline cursor-pointer"
            >
              {mode === 'signup' ? 'Log in' : 'Sign up'}
            </button>
          </p>
        </section>
      </div>
    </div>
  );
}
