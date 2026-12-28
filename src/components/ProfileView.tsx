import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { LogIn, LogOut, Pencil, Save, Trash2, Upload } from 'lucide-react';
import {
  CURRENCIES,
  PAYMENT_TERMS_OPTIONS,
  SCHEMA_LIMITS,
  type BusinessProfile,
  type CurrencyCode,
  type PaymentTerms,
} from '../types/invoice';
import { processAvatarFile, processLogoFile } from '../utils/logoUpload';
import { UserAvatar } from './UserAvatar';

interface ProfileViewProps {
  profile: BusinessProfile;
  userEmail: string | null;
  userDisplayName: string | null;
  userPhotoUrl: string | null;
  isSignedIn: boolean;
  isSaving: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveProfile: (profile: BusinessProfile) => Promise<boolean>;
  onSaveAvatar: (avatarDataUrl: string) => Promise<boolean>;
}

function hasSavedDetails(profile: BusinessProfile): boolean {
  return Boolean(
    profile.businessName.trim() ||
      profile.contactName.trim() ||
      profile.email.trim() ||
      profile.phone.trim() ||
      profile.address.trim() ||
      profile.taxId.trim() ||
      profile.defaultPaymentDetails.trim() ||
      profile.logoDataUrl
  );
}

function ReadOnlyField({
  label,
  value,
  mono = false,
  multiline = false,
  fullWidth = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  multiline?: boolean;
  fullWidth?: boolean;
}) {
  const hasValue = Boolean(value.trim());
  return (
    <div className={fullWidth ? 'sm:col-span-2' : undefined}>
      <dt className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">{label}</dt>
      <dd
        className={`mt-1 text-sm ${
          hasValue
            ? 'text-[#0F172A] dark:text-[#F1F5F9]'
            : 'text-[#94A3B8] dark:text-[#64748B]'
        } ${mono ? 'font-mono tabular-nums' : ''} ${
          multiline ? 'whitespace-pre-line leading-relaxed' : 'break-words'
        }`}
      >
        {hasValue ? value : '—'}
      </dd>
    </div>
  );
}

export function ProfileView({
  profile,
  userEmail,
  userDisplayName,
  userPhotoUrl,
  isSignedIn,
  isSaving,
  onSignIn,
  onSignOut,
  onSaveProfile,
  onSaveAvatar,
}: ProfileViewProps) {
  const [form, setForm] = useState<BusinessProfile>(profile);
  const [isEditing, setIsEditing] = useState<boolean>(() => !hasSavedDetails(profile));
  const [isProcessingLogo, setIsProcessingLogo] = useState(false);
  const [logoError, setLogoError] = useState('');
  const [isUpdatingAvatar, setIsUpdatingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const handleLogoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError('');
    setIsProcessingLogo(true);
    try {
      const dataUrl = await processLogoFile(file);
      setForm((prev) => ({ ...prev, logoDataUrl: dataUrl }));
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Unable to upload logo.');
    } finally {
      setIsProcessingLogo(false);
    }
  };

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarError('');
    setIsUpdatingAvatar(true);
    try {
      const dataUrl = await processAvatarFile(file);
      const ok = await onSaveAvatar(dataUrl);
      if (ok) {
        setForm((prev) => ({ ...prev, avatarDataUrl: dataUrl }));
      }
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Unable to update photo.');
    } finally {
      setIsUpdatingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarError('');
    setIsUpdatingAvatar(true);
    try {
      const ok = await onSaveAvatar('');
      if (ok) {
        setForm((prev) => ({ ...prev, avatarDataUrl: '' }));
      }
    } finally {
      setIsUpdatingAvatar(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await onSaveProfile(form);
    if (ok) {
      setLogoError('');
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    setForm(profile);
    setLogoError('');
    setIsEditing(false);
  };

  const currencyLabel =
    CURRENCIES.find((c) => c.code === profile.defaultCurrency)?.label ??
    profile.defaultCurrency;

  const inputBase =
    'w-full px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] bg-white dark:bg-[#0F172A] border border-[#E2E6EC] dark:border-[#334155] rounded-lg placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B]';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div className="pb-6 border-b border-[#E2E6EC] dark:border-[#1F2937]">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
          Business profile
        </h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
          Set your default sender details, tax rate, and payment instructions for every new invoice.
        </p>
      </div>

      {/* Account Block */}
      <div className="bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#1F2937] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {isSignedIn ? (
          <>
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative shrink-0">
                <UserAvatar
                  src={profile.avatarDataUrl || userPhotoUrl || ''}
                  name={userDisplayName || profile.contactName || userEmail || 'User'}
                  sizeClass="w-14 h-14"
                  textClass="text-base"
                />
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarChange}
                  className="sr-only"
                />
                <button
                  type="button"
                  disabled={isUpdatingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  title="Change profile picture"
                  aria-label="Change profile picture"
                  className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-white dark:bg-[#1E293B] border border-[#CBD2DC] dark:border-[#475569] text-[#334155] dark:text-[#F1F5F9] hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F6F7F9] dark:hover:bg-[#334155] shadow-xs inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              </div>

              <div className="min-w-0">
                <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                  Signed in with Google
                </p>
                <p className="mt-0.5 font-display text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                  {userDisplayName || userEmail}
                </p>
                {userDisplayName && userEmail && (
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                    {userEmail}
                  </p>
                )}
                {profile.avatarDataUrl && (
                  <button
                    type="button"
                    disabled={isUpdatingAvatar}
                    onClick={handleRemoveAvatar}
                    className="mt-1 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-[#F87171] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    Remove custom photo
                  </button>
                )}
                {avatarError && (
                  <p className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]" role="alert">
                    {avatarError}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-[#334155] dark:text-[#F1F5F9] bg-white dark:bg-[#1E293B] border border-[#CBD2DC] dark:border-[#334155] rounded-lg hover:bg-[#F6F7F9] dark:hover:bg-[#334155] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </>
        ) : (
          <>
            <div>
              <p className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Sync your invoices and defaults
              </p>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                Sign in with Google to save your business profile, clients, and invoice history.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] dark:bg-[#2563EB] rounded-lg hover:bg-[#1E40AF] dark:hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in with Google</span>
            </button>
          </>
        )}
      </div>

      {/* Business Defaults — Read-Only View */}
      {!isEditing ? (
        <section
          aria-label="Saved business profile"
          className="relative bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#1F2937] rounded-xl p-6 sm:p-8 space-y-6"
        >
          <button
            type="button"
            title="Edit profile"
            aria-label="Edit business profile"
            onClick={() => {
              setForm(profile);
              setIsEditing(true);
            }}
            className="absolute top-5 right-5 sm:top-6 sm:right-6 inline-flex items-center justify-center p-2 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] rounded-lg transition-colors cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </button>

          <div className="pr-10">
            <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Sender details
            </h2>
            {profile.logoDataUrl && (
              <div className="mt-4">
                <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-2">
                  Business logo
                </p>
                <div className="inline-flex items-center p-3 bg-[#F6F7F9] border border-[#E2E6EC] dark:border-[#334155] rounded-lg">
                  <img
                    src={profile.logoDataUrl}
                    alt={profile.businessName ? `${profile.businessName} logo` : 'Business logo'}
                    referrerPolicy="no-referrer"
                    className="max-h-12 max-w-[180px] object-contain"
                  />
                </div>
              </div>
            )}
            <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <ReadOnlyField label="Business / studio name" value={profile.businessName} />
              <ReadOnlyField label="Your name" value={profile.contactName} />
              <ReadOnlyField label="Billing email" value={profile.email} />
              <ReadOnlyField label="Phone" value={profile.phone} />
              <ReadOnlyField
                label="Business address"
                value={profile.address}
                multiline
                fullWidth
              />
              <ReadOnlyField label="Tax ID / VAT number" value={profile.taxId} mono />
              <ReadOnlyField label="Invoice prefix" value={profile.invoicePrefix} mono />
            </dl>
          </div>

          <hr className="border-[#E2E6EC] dark:border-[#1F2937]" />

          <div>
            <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Invoice defaults
            </h2>
            <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <ReadOnlyField label="Default currency" value={currencyLabel} />
              <ReadOnlyField label="Default payment terms" value={profile.defaultPaymentTerms} />
              <ReadOnlyField label="Default tax label" value={profile.defaultTaxLabel} />
              <ReadOnlyField
                label="Default tax rate"
                value={`${profile.defaultTaxRate}%`}
                mono
              />
              <ReadOnlyField
                label="Default payment instructions"
                value={profile.defaultPaymentDetails}
                multiline
                fullWidth
              />
              <ReadOnlyField
                label="Default invoice notes"
                value={profile.defaultNotes}
                multiline
                fullWidth
              />
            </dl>
          </div>
        </section>
      ) : (
        /* Business Defaults — Edit Form */
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#1F2937] rounded-xl p-6 sm:p-8 space-y-6"
        >
          <div>
            <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Sender details
            </h2>

            {/* Business Logo Upload */}
            <div className="mt-4 flex flex-wrap items-center gap-4 pb-5 border-b border-[#EBEEF2] dark:border-[#1F2937]">
              <div className="h-14 w-36 bg-[#F6F7F9] border border-[#E2E6EC] dark:border-[#334155] rounded-lg flex items-center justify-center overflow-hidden shrink-0 px-2">
                {form.logoDataUrl ? (
                  <img
                    src={form.logoDataUrl}
                    alt="Uploaded business logo preview"
                    referrerPolicy="no-referrer"
                    className="max-h-11 max-w-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-[#64748B]">No logo</span>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoChange}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    disabled={isProcessingLogo}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] bg-white dark:bg-[#1E293B] border border-[#CBD2DC] dark:border-[#334155] rounded-lg hover:bg-[#F6F7F9] dark:hover:bg-[#334155] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {isProcessingLogo
                        ? 'Processing…'
                        : form.logoDataUrl
                          ? 'Replace logo'
                          : 'Upload logo'}
                    </span>
                  </button>

                  {form.logoDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setForm((p) => ({ ...p, logoDataUrl: '' }));
                        setLogoError('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#7F1D1D]/25 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  PNG, JPEG, or WebP. Shown on your invoice preview and exported PDF.
                </p>
                {logoError && (
                  <p className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]" role="alert">
                    {logoError}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-biz" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Business / studio name
                </label>
                <input
                  id="prof-biz"
                  type="text"
                  maxLength={SCHEMA_LIMITS.businessName}
                  value={form.businessName}
                  onChange={(e) => setForm((p) => ({ ...p, businessName: e.target.value }))}
                  placeholder="Studio Name LLC"
                  className={inputBase}
                />
              </div>

              <div>
                <label htmlFor="prof-contact" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Your name
                </label>
                <input
                  id="prof-contact"
                  type="text"
                  maxLength={SCHEMA_LIMITS.contactName}
                  value={form.contactName}
                  onChange={(e) => setForm((p) => ({ ...p, contactName: e.target.value }))}
                  placeholder="Full name"
                  className={inputBase}
                />
              </div>

              <div>
                <label htmlFor="prof-email" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Billing email
                </label>
                <input
                  id="prof-email"
                  type="email"
                  maxLength={SCHEMA_LIMITS.email}
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="hello@studio.com"
                  className={inputBase}
                />
              </div>

              <div>
                <label htmlFor="prof-phone" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Phone
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  maxLength={SCHEMA_LIMITS.phone}
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+1 555 019 9000"
                  className={inputBase}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="prof-address" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Business address
                </label>
                <textarea
                  id="prof-address"
                  rows={2}
                  maxLength={SCHEMA_LIMITS.address}
                  value={form.address}
                  onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Street, city, state/region, postal code"
                  className={`${inputBase} resize-none`}
                />
              </div>

              <div>
                <label htmlFor="prof-taxid" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Tax ID / VAT number
                </label>
                <input
                  id="prof-taxid"
                  type="text"
                  maxLength={SCHEMA_LIMITS.taxId}
                  value={form.taxId}
                  onChange={(e) => setForm((p) => ({ ...p, taxId: e.target.value }))}
                  placeholder="Optional"
                  className={`${inputBase} font-mono`}
                />
              </div>

              <div>
                <label htmlFor="prof-prefix" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Invoice prefix
                </label>
                <input
                  id="prof-prefix"
                  type="text"
                  maxLength={SCHEMA_LIMITS.invoicePrefix}
                  value={form.invoicePrefix}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      invoicePrefix: e.target.value.replace(/[^a-zA-Z0-9\-_]/g, ''),
                    }))
                  }
                  placeholder="INV-"
                  className={`${inputBase} font-mono`}
                />
              </div>
            </div>
          </div>

          <hr className="border-[#E2E6EC] dark:border-[#1F2937]" />

          <div>
            <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Invoice defaults
            </h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-currency" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Default currency
                </label>
                <select
                  id="prof-currency"
                  value={form.defaultCurrency}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      defaultCurrency: e.target.value as CurrencyCode,
                    }))
                  }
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
                <label htmlFor="prof-terms" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Default payment terms
                </label>
                <select
                  id="prof-terms"
                  value={form.defaultPaymentTerms}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      defaultPaymentTerms: e.target.value as PaymentTerms,
                    }))
                  }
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
                <label htmlFor="prof-taxlabel" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Default tax label
                </label>
                <input
                  id="prof-taxlabel"
                  type="text"
                  maxLength={SCHEMA_LIMITS.taxLabel}
                  value={form.defaultTaxLabel}
                  onChange={(e) => setForm((p) => ({ ...p, defaultTaxLabel: e.target.value }))}
                  placeholder="Tax, VAT, GST"
                  className={inputBase}
                />
              </div>

              <div>
                <label htmlFor="prof-taxrate" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Default tax rate (%)
                </label>
                <input
                  id="prof-taxrate"
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={form.defaultTaxRate === 0 ? '' : form.defaultTaxRate}
                  onChange={(e) => {
                    const val = e.target.value === '' ? 0 : Number(e.target.value);
                    setForm((p) => ({
                      ...p,
                      defaultTaxRate: Number.isFinite(val)
                        ? Math.min(100, Math.max(0, val))
                        : 0,
                    }));
                  }}
                  placeholder="0"
                  className={`${inputBase} text-right font-mono tabular-nums`}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="prof-pay" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Default payment instructions
                </label>
                <textarea
                  id="prof-pay"
                  rows={3}
                  maxLength={SCHEMA_LIMITS.paymentDetails}
                  value={form.defaultPaymentDetails}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, defaultPaymentDetails: e.target.value }))
                  }
                  placeholder="Bank name, IBAN / routing number, account details, or payment link"
                  className={`${inputBase} resize-y`}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="prof-notes" className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                  Default invoice notes
                </label>
                <textarea
                  id="prof-notes"
                  rows={3}
                  maxLength={SCHEMA_LIMITS.notes}
                  value={form.defaultNotes}
                  onChange={(e) => setForm((p) => ({ ...p, defaultNotes: e.target.value }))}
                  placeholder="Thank you note or standard terms"
                  className={`${inputBase} resize-y`}
                />
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            {hasSavedDetails(profile) && (
              <button
                type="button"
                onClick={handleCancel}
                disabled={isSaving}
                className="px-4 py-2.5 text-sm font-medium text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium text-white dark:text-[#0F172A] bg-[#0F172A] dark:bg-[#F1F5F9] rounded-lg hover:bg-[#1E293B] dark:hover:bg-white transition-colors cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>
                {isSaving ? 'Saving…' : isSignedIn ? 'Save Defaults' : 'Apply Defaults'}
              </span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
