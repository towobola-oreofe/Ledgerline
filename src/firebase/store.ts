import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  EMPTY_BUSINESS_PROFILE,
  PATTERNS,
  SCHEMA_LIMITS,
  type BusinessProfile,
  type ClientInput,
  type ClientRecord,
  type CurrencyCode,
  type InvoiceDraft,
  type InvoiceItemDraft,
  type InvoiceRecord,
  type InvoiceStatus,
  type PaymentTerms,
} from '../types/invoice';
import {
  clampNumber,
  computeInvoiceTotals,
  generateDocId,
  generateItemId,
  roundMoney,
  todayIso,
} from '../utils/invoiceMath';
import { db, handleFirestoreError, OperationType } from './config';

function clip(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

function toIsoDate(value: string | undefined, fallback: string): string {
  const cleaned = (value ?? '').trim();
  return PATTERNS.isoDate.test(cleaned) ? cleaned : fallback;
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  return Date.now();
}

function sanitizePrefix(prefix: string | undefined): string {
  const cleaned = (prefix ?? '').replace(/[^a-zA-Z0-9\-_]/g, '').slice(0, SCHEMA_LIMITS.invoicePrefix);
  return PATTERNS.prefix.test(cleaned) ? cleaned : 'INV-';
}

// ---- Business Profile ----

export async function fetchBusinessProfile(uid: string): Promise<BusinessProfile> {
  const path = `users/${uid}/profile/business`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'profile', 'business'));
    if (!snap.exists()) {
      return { ...EMPTY_BUSINESS_PROFILE };
    }
    const data = snap.data();
    return {
      businessName: String(data.businessName ?? ''),
      contactName: String(data.contactName ?? ''),
      email: String(data.email ?? ''),
      phone: String(data.phone ?? ''),
      address: String(data.address ?? ''),
      taxId: String(data.taxId ?? ''),
      defaultCurrency: (data.defaultCurrency ?? 'USD') as CurrencyCode,
      defaultTaxLabel: String(data.defaultTaxLabel ?? 'Tax'),
      defaultTaxRate: Number(data.defaultTaxRate ?? 0),
      defaultPaymentTerms: (data.defaultPaymentTerms ?? 'Net 15') as PaymentTerms,
      defaultNotes: String(data.defaultNotes ?? ''),
      defaultPaymentDetails: String(data.defaultPaymentDetails ?? ''),
      invoicePrefix: String(data.invoicePrefix ?? 'INV-'),
      logoDataUrl: PATTERNS.logoDataUrl.test(String(data.logoDataUrl ?? ''))
        ? String(data.logoDataUrl ?? '').slice(0, SCHEMA_LIMITS.logoDataUrl)
        : '',
      avatarDataUrl: PATTERNS.avatarDataUrl.test(String(data.avatarDataUrl ?? ''))
        ? String(data.avatarDataUrl ?? '').slice(0, SCHEMA_LIMITS.avatarDataUrl)
        : '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveBusinessProfile(
  uid: string,
  profile: BusinessProfile
): Promise<BusinessProfile> {
  const path = `users/${uid}/profile/business`;
  const clean: BusinessProfile = {
    businessName: clip(profile.businessName, SCHEMA_LIMITS.businessName),
    contactName: clip(profile.contactName, SCHEMA_LIMITS.contactName),
    email: clip(profile.email, SCHEMA_LIMITS.email),
    phone: clip(profile.phone, SCHEMA_LIMITS.phone),
    address: clip(profile.address, SCHEMA_LIMITS.address),
    taxId: clip(profile.taxId, SCHEMA_LIMITS.taxId),
    defaultCurrency: profile.defaultCurrency,
    defaultTaxLabel: clip(profile.defaultTaxLabel, SCHEMA_LIMITS.taxLabel) || 'Tax',
    defaultTaxRate: clampNumber(roundMoney(Number(profile.defaultTaxRate) || 0), 0, 100),
    defaultPaymentTerms: profile.defaultPaymentTerms,
    defaultNotes: clip(profile.defaultNotes, SCHEMA_LIMITS.notes),
    defaultPaymentDetails: clip(profile.defaultPaymentDetails, SCHEMA_LIMITS.paymentDetails),
    invoicePrefix: sanitizePrefix(profile.invoicePrefix),
    logoDataUrl:
      profile.logoDataUrl &&
      profile.logoDataUrl.length <= SCHEMA_LIMITS.logoDataUrl &&
      PATTERNS.logoDataUrl.test(profile.logoDataUrl)
        ? profile.logoDataUrl
        : '',
    avatarDataUrl:
      profile.avatarDataUrl &&
      profile.avatarDataUrl.length <= SCHEMA_LIMITS.avatarDataUrl &&
      PATTERNS.avatarDataUrl.test(profile.avatarDataUrl)
        ? profile.avatarDataUrl
        : '',
  };

  try {
    await setDoc(doc(db, 'users', uid, 'profile', 'business'), {
      ownerId: uid,
      ...clean,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Clients ----

export async function fetchClients(uid: string): Promise<ClientRecord[]> {
  const path = `users/${uid}/clients`;
  try {
    const q = query(
      collection(db, 'users', uid, 'clients'),
      where('ownerId', '==', uid),
      limit(150)
    );
    const snap = await getDocs(q);
    const rows: ClientRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        name: String(data.name ?? ''),
        company: String(data.company ?? ''),
        email: String(data.email ?? ''),
        phone: String(data.phone ?? ''),
        address: String(data.address ?? ''),
        notes: String(data.notes ?? ''),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
    return rows.sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveClient(uid: string, input: ClientInput): Promise<ClientRecord> {
  const isUpdate = Boolean(input.id && PATTERNS.id.test(input.id));
  const clientId = isUpdate ? (input.id as string) : generateDocId('cli');
  const path = `users/${uid}/clients/${clientId}`;
  const cleanName = clip(input.name, SCHEMA_LIMITS.clientName);
  if (!cleanName) {
    throw new Error('Client name is required.');
  }

  const basePayload = {
    name: cleanName,
    company: clip(input.company, SCHEMA_LIMITS.clientCompany),
    email: clip(input.email, SCHEMA_LIMITS.email),
    phone: clip(input.phone, SCHEMA_LIMITS.phone),
    address: clip(input.address, SCHEMA_LIMITS.address),
    notes: clip(input.notes, SCHEMA_LIMITS.clientNotes),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'users', uid, 'clients', clientId);
    if (isUpdate) {
      await updateDoc(ref, basePayload);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
    const now = Date.now();
    return {
      id: clientId,
      ownerId: uid,
      name: basePayload.name,
      company: basePayload.company,
      email: basePayload.email,
      phone: basePayload.phone,
      address: basePayload.address,
      notes: basePayload.notes,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(
      error,
      isUpdate ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteClient(uid: string, clientId: string): Promise<void> {
  const path = `users/${uid}/clients/${clientId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'clients', clientId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Invoices ----

export async function fetchInvoices(uid: string): Promise<InvoiceRecord[]> {
  const path = `users/${uid}/invoices`;
  try {
    const q = query(
      collection(db, 'users', uid, 'invoices'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    const rows: InvoiceRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        invoiceNumber: String(data.invoiceNumber ?? ''),
        status: (data.status ?? 'draft') as InvoiceStatus,
        currency: (data.currency ?? 'USD') as CurrencyCode,
        paperSize: data.paperSize === 'a4' ? 'a4' : 'letter',
        accentTheme: (data.accentTheme ?? 'cobalt') as InvoiceRecord['accentTheme'],
        issueDate: String(data.issueDate ?? todayIso()),
        dueDate: String(data.dueDate ?? todayIso()),
        paymentTerms: (data.paymentTerms ?? 'Net 15') as PaymentTerms,
        fromName: String(data.fromName ?? ''),
        fromEmail: String(data.fromEmail ?? ''),
        fromAddress: String(data.fromAddress ?? ''),
        fromTaxId: String(data.fromTaxId ?? ''),
        clientName: String(data.clientName ?? ''),
        clientCompany: String(data.clientCompany ?? ''),
        clientEmail: String(data.clientEmail ?? ''),
        clientAddress: String(data.clientAddress ?? ''),
        discountType: data.discountType === 'fixed' ? 'fixed' : 'percent',
        discountValue: Number(data.discountValue ?? 0),
        discountAmount: Number(data.discountAmount ?? 0),
        taxLabel: String(data.taxLabel ?? 'Tax'),
        taxRate: Number(data.taxRate ?? 0),
        taxAmount: Number(data.taxAmount ?? 0),
        subtotal: Number(data.subtotal ?? 0),
        total: Number(data.total ?? 0),
        itemCount: Number(data.itemCount ?? 0),
        notes: String(data.notes ?? ''),
        paymentDetails: String(data.paymentDetails ?? ''),
        paidAt: String(data.paidAt ?? ''),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
    return rows.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchInvoiceItems(
  uid: string,
  invoiceId: string
): Promise<InvoiceItemDraft[]> {
  const path = `users/${uid}/invoices/${invoiceId}/items`;
  try {
    const q = query(
      collection(db, 'users', uid, 'invoices', invoiceId, 'items'),
      where('ownerId', '==', uid),
      where('invoiceId', '==', invoiceId),
      limit(100)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        position: Number(data.position ?? 0),
        description: String(data.description ?? ''),
        quantity: Number(data.quantity ?? 0),
        rate: Number(data.rate ?? 0),
      };
    });
    rows.sort((a, b) => a.position - b.position);
    return rows.map(({ id, description, quantity, rate }) => ({
      id,
      description,
      quantity,
      rate,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveInvoice(
  uid: string,
  draft: InvoiceDraft,
  existingStatus?: InvoiceStatus
): Promise<{ record: InvoiceRecord; items: InvoiceItemDraft[] }> {
  const isUpdate = Boolean(draft.id && PATTERNS.id.test(draft.id));
  const invoiceId = isUpdate ? (draft.id as string) : generateDocId('inv');
  const path = `users/${uid}/invoices/${invoiceId}`;

  if (isUpdate && existingStatus === 'paid') {
    throw new Error('Paid invoices are locked. Mark as Sent before editing totals or line items.');
  }

  const trimmedItems = draft.items.slice(0, SCHEMA_LIMITS.maxItems).map((item) => ({
    id: item.id && PATTERNS.id.test(item.id) ? item.id : generateItemId(),
    description: clip(item.description, SCHEMA_LIMITS.itemDescription),
    quantity: clampNumber(Number(item.quantity) || 0, 0, 1_000_000),
    rate: clampNumber(roundMoney(Number(item.rate) || 0), 0, 100_000_000),
  }));

  const totals = computeInvoiceTotals(
    trimmedItems,
    draft.discountType,
    draft.discountValue,
    draft.taxRate
  );

  const invoiceNumber = clip(draft.invoiceNumber, SCHEMA_LIMITS.invoiceNumber) || 'INV-1001';
  const issueDate = toIsoDate(draft.issueDate, todayIso());
  const dueDate = toIsoDate(draft.dueDate, issueDate);
  const paidAt =
    draft.status === 'paid'
      ? toIsoDate(draft.paidAt, todayIso())
      : '';

  const fieldsPayload = {
    invoiceNumber,
    status: draft.status,
    currency: draft.currency,
    paperSize: draft.paperSize,
    accentTheme: draft.accentTheme,
    issueDate,
    dueDate,
    paymentTerms: draft.paymentTerms,
    fromName: clip(draft.fromName, SCHEMA_LIMITS.businessName),
    fromEmail: clip(draft.fromEmail, SCHEMA_LIMITS.email),
    fromAddress: clip(draft.fromAddress, SCHEMA_LIMITS.address),
    fromTaxId: clip(draft.fromTaxId, SCHEMA_LIMITS.taxId),
    clientName: clip(draft.clientName, SCHEMA_LIMITS.clientName),
    clientCompany: clip(draft.clientCompany, SCHEMA_LIMITS.clientCompany),
    clientEmail: clip(draft.clientEmail, SCHEMA_LIMITS.email),
    clientAddress: clip(draft.clientAddress, SCHEMA_LIMITS.address),
    discountType: draft.discountType,
    discountValue: clampNumber(roundMoney(Number(draft.discountValue) || 0), 0, 100_000_000),
    discountAmount: totals.discountAmount,
    taxLabel: clip(draft.taxLabel, SCHEMA_LIMITS.taxLabel) || 'Tax',
    taxRate: clampNumber(roundMoney(Number(draft.taxRate) || 0), 0, 100),
    taxAmount: totals.taxAmount,
    subtotal: totals.subtotal,
    total: totals.total,
    itemCount: trimmedItems.length,
    notes: clip(draft.notes, SCHEMA_LIMITS.notes),
    paymentDetails: clip(draft.paymentDetails, SCHEMA_LIMITS.paymentDetails),
    paidAt,
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    const invRef = doc(db, 'users', uid, 'invoices', invoiceId);

    if (isUpdate) {
      batch.update(invRef, fieldsPayload);

      // Remove deleted line items
      const oldSnap = await getDocs(
        query(
          collection(db, 'users', uid, 'invoices', invoiceId, 'items'),
          where('ownerId', '==', uid),
          where('invoiceId', '==', invoiceId),
          limit(100)
        )
      );
      const keepIds = new Set(trimmedItems.map((it) => it.id));
      for (const oldDoc of oldSnap.docs) {
        if (!keepIds.has(oldDoc.id)) {
          batch.delete(oldDoc.ref);
        }
      }
      const existingIds = new Set(oldSnap.docs.map((d) => d.id));
      trimmedItems.forEach((item, index) => {
        const itemRef = doc(db, 'users', uid, 'invoices', invoiceId, 'items', item.id);
        const itemData = {
          position: index,
          description: item.description,
          quantity: item.quantity,
          rate: item.rate,
          amount: totals.lineAmounts[index] ?? 0,
        };
        if (existingIds.has(item.id)) {
          batch.update(itemRef, itemData);
        } else {
          batch.set(itemRef, {
            ownerId: uid,
            invoiceId,
            ...itemData,
          });
        }
      });
    } else {
      batch.set(invRef, {
        ownerId: uid,
        ...fieldsPayload,
        createdAt: serverTimestamp(),
      });
      trimmedItems.forEach((item, index) => {
        const itemRef = doc(db, 'users', uid, 'invoices', invoiceId, 'items', item.id);
        batch.set(itemRef, {
          ownerId: uid,
          invoiceId,
          position: index,
          description: item.description,
          quantity: item.quantity,
          rate: item.rate,
          amount: totals.lineAmounts[index] ?? 0,
        });
      });
    }

    await batch.commit();

    const now = Date.now();
    const record: InvoiceRecord = {
      id: invoiceId,
      ownerId: uid,
      ...fieldsPayload,
      createdAtMs: now,
      updatedAtMs: now,
    };

    return { record, items: trimmedItems };
  } catch (error) {
    handleFirestoreError(
      error,
      isUpdate ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function updateInvoiceStatus(
  uid: string,
  invoiceId: string,
  nextStatus: InvoiceStatus
): Promise<{ status: InvoiceStatus; paidAt: string }> {
  const path = `users/${uid}/invoices/${invoiceId}`;
  const paidAt = nextStatus === 'paid' ? todayIso() : '';
  try {
    await updateDoc(doc(db, 'users', uid, 'invoices', invoiceId), {
      status: nextStatus,
      paidAt,
      updatedAt: serverTimestamp(),
    });
    return { status: nextStatus, paidAt };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInvoice(uid: string, invoiceId: string): Promise<void> {
  const path = `users/${uid}/invoices/${invoiceId}`;
  try {
    const batch = writeBatch(db);
    const itemsSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'invoices', invoiceId, 'items'),
        where('ownerId', '==', uid),
        where('invoiceId', '==', invoiceId),
        limit(100)
      )
    );
    for (const itemDoc of itemsSnap.docs) {
      batch.delete(itemDoc.ref);
    }
    batch.delete(doc(db, 'users', uid, 'invoices', invoiceId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
