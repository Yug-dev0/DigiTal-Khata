import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  type User
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDocs,
  onSnapshot,
  writeBatch,
  type Unsubscribe
} from 'firebase/firestore';
import { db, getLocalDateString, type Customer, type Transaction } from './database';

export type CloudSyncStatus = 'connected' | 'syncing' | 'offline' | 'error';

export const firebaseConfig = {
  apiKey: "AIzaSyBPdQqxVDDdh-LSNPz-tw3ZSH6ZcSZxotc",
  authDomain: "diji-khata.firebaseapp.com",
  projectId: "diji-khata",
  storageBucket: "diji-khata.firebasestorage.app",
  messagingSenderId: "29904196899",
  appId: "1:29904196899:web:3601c4b446f0e60fd6a896",
  measurementId: "G-GRF7CG21T7"
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const firestore = getFirestore(app);

export function getMerchantSlug(merchantId: string): string {
  const cleaned = merchantId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'default_enterprise_khata';
}

/**
 * Converts a username/store-name or email into a deterministic Firebase Auth email
 * so the same username + password maps to the exact same account on every device.
 */
export function normalizeAuthEmail(identifier: string): string {
  const trimmed = identifier.trim().toLowerCase();
  if (!trimmed) {
    throw new Error('Please enter your Username, Phone, or Email.');
  }
  if (trimmed.includes('@')) {
    return trimmed;
  }
  const slug = getMerchantSlug(trimmed);
  return `${slug}@khata.digitalkhata.app`;
}

export function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid username/email or password. New here? Switch to "Create Account".';
    case 'auth/email-already-in-use':
      return 'This username/email is already registered. Please switch to "Sign In".';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid username or email address.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Console (Authentication -> Sign-in method).';
    case 'auth/network-request-failed':
      return 'No internet connection. Please connect to the internet to sign in.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export function formatFirestoreError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'permission-denied') {
    return 'Firestore blocked access (permission-denied). Update your Firestore Security Rules for users/{userId}.';
  }
  if (code === 'unauthenticated') {
    return 'Session expired. Please sign out and sign in again.';
  }
  if (code === 'unavailable') {
    return 'Unable to reach Firebase servers. Working offline.';
  }
  return err instanceof Error ? err.message : 'Cloud sync error occurred.';
}

function isNetworkOrUnavailableError(err: unknown): boolean {
  const code = (err as { code?: string })?.code || '';
  if (code === 'unavailable') return true;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  return false;
}

export async function signInMerchant(identifier: string, password: string): Promise<User> {
  const email = normalizeAuthEmail(identifier);
  const cred = await signInWithEmailAndPassword(auth, email, password);

  // Best-effort profile refresh; do not block offline login if Firestore is unreachable
  setDoc(
    doc(firestore, 'users', cred.user.uid),
    {
      email,
      lastLoginAt: new Date().toISOString()
    },
    { merge: true }
  ).catch((e) => console.warn('Profile lastLoginAt update skipped:', e));

  return cred.user;
}

export async function registerMerchant(
  identifier: string,
  password: string,
  businessName?: string
): Promise<User> {
  const email = normalizeAuthEmail(identifier);
  const displayName = businessName?.trim() || identifier.trim();
  const cred = await createUserWithEmailAndPassword(auth, email, password);

  await updateProfile(cred.user, { displayName });

  const now = new Date().toISOString();
  await setDoc(
    doc(firestore, 'users', cred.user.uid),
    {
      username: identifier.trim(),
      displayName,
      email,
      createdAt: now,
      updatedAt: now
    },
    { merge: true }
  ).catch((e) => console.warn('Profile creation deferred:', e));

  return cred.user;
}

export async function logoutMerchant(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

function cleanCloudPayload<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && k !== 'syncState') {
      clean[k] = v;
    }
  }
  return clean;
}

/**
 * One-time adoption of pre-auth local Dexie records so existing device data
 * isn't lost after upgrading to authenticated multi-device sync.
 */
export async function adoptLegacyLocalRecords(uid: string): Promise<number> {
  if (!uid) return 0;
  const alreadyMigrated = localStorage.getItem('khata_legacy_migrated_uid');
  if (alreadyMigrated) return 0;

  const now = new Date().toISOString();
  let migrated = 0;

  await db.transaction('rw', db.customers, db.transactions, async () => {
    const legacyCustomers = await db.customers.filter((c) => !c.ownerUid).toArray();
    for (const c of legacyCustomers) {
      if (!c.id) continue;
      await db.customers.put({
        ...c,
        ownerUid: uid,
        updatedAt: c.updatedAt || c.createdAt || now,
        deletedAt: c.deletedAt ?? null,
        syncState: 'pending'
      });
      migrated++;
    }

    const legacyTxns = await db.transactions.filter((t) => !t.ownerUid).toArray();
    for (const t of legacyTxns) {
      if (!t.id) continue;
      await db.transactions.put({
        ...t,
        ownerUid: uid,
        updatedAt: t.updatedAt || t.createdAt || now,
        deletedAt: t.deletedAt ?? null,
        syncState: 'pending'
      });
      migrated++;
    }
  });

  localStorage.setItem('khata_legacy_migrated_uid', uid);
  return migrated;
}

const pushInFlight = new Map<string, Promise<void>>();
const pushNeedsRerun = new Set<string>();

/**
 * Pushes all local pending mutations (adds, edits, soft-deletes) to Firestore
 * in batches and marks them synced only after commit succeeds.
 */
export async function pushPendingChanges(uid: string): Promise<void> {
  if (!uid) return;

  const existing = pushInFlight.get(uid);
  if (existing) {
    pushNeedsRerun.add(uid);
    return existing;
  }

  const run = (async () => {
    do {
      pushNeedsRerun.delete(uid);

      const [pendingCustomers, pendingTxns] = await Promise.all([
        db.customers
          .where('ownerUid')
          .equals(uid)
          .filter((c) => c.syncState === 'pending')
          .toArray(),
        db.transactions
          .where('ownerUid')
          .equals(uid)
          .filter((t) => t.syncState === 'pending')
          .toArray()
      ]);

      const ops: Array<{
        kind: 'customer' | 'transaction';
        id: number;
        updatedAt: string;
        payload: Record<string, unknown>;
      }> = [];

      for (const c of pendingCustomers) {
        if (!c.id) continue;
        const updatedAt = c.updatedAt || c.createdAt || new Date().toISOString();
        ops.push({
          kind: 'customer',
          id: c.id,
          updatedAt,
          payload: cleanCloudPayload({
            ...c,
            ownerUid: uid,
            updatedAt,
            deletedAt: c.deletedAt ?? null,
            syncedAt: new Date().toISOString()
          })
        });
      }

      for (const t of pendingTxns) {
        if (!t.id) continue;
        const updatedAt = t.updatedAt || t.createdAt || new Date().toISOString();
        ops.push({
          kind: 'transaction',
          id: t.id,
          updatedAt,
          payload: cleanCloudPayload({
            ...t,
            ownerUid: uid,
            updatedAt,
            deletedAt: t.deletedAt ?? null,
            syncedAt: new Date().toISOString()
          })
        });
      }

      const CHUNK_SIZE = 400;
      for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
        const chunk = ops.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(firestore);

        for (const op of chunk) {
          const collName = op.kind === 'customer' ? 'customers' : 'transactions';
          const docRef = doc(firestore, 'users', uid, collName, op.id.toString());
          batch.set(docRef, op.payload, { merge: true });
        }

        await batch.commit();

        // Mark committed records as synced only if not modified again mid-flight
        await db.transaction('rw', db.customers, db.transactions, async () => {
          for (const op of chunk) {
            if (op.kind === 'customer') {
              const curr = await db.customers.get(op.id);
              if (curr && curr.ownerUid === uid && curr.updatedAt === op.updatedAt) {
                await db.customers.update(op.id, { syncState: 'synced' });
              }
            } else {
              const curr = await db.transactions.get(op.id);
              if (
                curr &&
                curr.ownerUid === uid &&
                (curr.updatedAt || curr.createdAt) === op.updatedAt
              ) {
                await db.transactions.update(op.id, { syncState: 'synced' });
              }
            }
          }
        });
      }
    } while (pushNeedsRerun.has(uid));
  })();

  pushInFlight.set(uid, run);
  try {
    await run;
  } finally {
    pushInFlight.delete(uid);
  }
}

function buildCustomerFromCloud(uid: string, docId: string, data: Record<string, unknown>): Customer {
  const id = Number(data.id || docId);
  const now = new Date().toISOString();
  const item: Customer = {
    id,
    ownerUid: uid,
    name: typeof data.name === 'string' ? data.name : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : now,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : now,
    deletedAt: typeof data.deletedAt === 'string' ? data.deletedAt : null,
    syncState: 'synced'
  };
  if (typeof data.email === 'string' && data.email) item.email = data.email;
  if (typeof data.address === 'string' && data.address) item.address = data.address;
  if (typeof data.notes === 'string' && data.notes) item.notes = data.notes;
  return item;
}

function buildTransactionFromCloud(uid: string, docId: string, data: Record<string, unknown>): Transaction {
  const id = Number(data.id || docId);
  const now = new Date().toISOString();
  const createdAt = typeof data.createdAt === 'string' ? data.createdAt : now;
  const item: Transaction = {
    id,
    ownerUid: uid,
    customerId: Number(data.customerId),
    type: data.type === 'GOT' ? 'GOT' : 'GAVE',
    amount: Number(data.amount) || 0,
    date: typeof data.date === 'string' ? data.date : getLocalDateString(),
    time: typeof data.time === 'string' ? data.time : '',
    paymentMode: (data.paymentMode as Transaction['paymentMode']) || 'Cash',
    createdAt,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : createdAt,
    deletedAt: typeof data.deletedAt === 'string' ? data.deletedAt : null,
    syncState: 'synced'
  };
  if (typeof data.notes === 'string' && data.notes) item.notes = data.notes;
  if (typeof data.statusNote === 'string' && data.statusNote) item.statusNote = data.statusNote;
  if (typeof data.billImage === 'string' && data.billImage) item.billImage = data.billImage;
  return item;
}

async function mergeCloudCustomers(uid: string, items: Customer[]): Promise<void> {
  if (items.length === 0) return;
  await db.transaction('rw', db.customers, async () => {
    for (const incoming of items) {
      if (!incoming.id || Number.isNaN(incoming.id)) continue;
      const existing = await db.customers.get(incoming.id);
      if (existing && existing.ownerUid === uid && existing.syncState === 'pending') {
        const localTs = existing.updatedAt || existing.createdAt || '';
        const cloudTs = incoming.updatedAt || incoming.createdAt || '';
        if (localTs > cloudTs) {
          continue; // Local pending edit is newer; wait for push
        }
      }
      await db.customers.put(incoming);
    }
  });
}

async function mergeCloudTransactions(uid: string, items: Transaction[]): Promise<void> {
  if (items.length === 0) return;
  await db.transaction('rw', db.transactions, async () => {
    for (const incoming of items) {
      if (!incoming.id || Number.isNaN(incoming.id)) continue;
      const existing = await db.transactions.get(incoming.id);
      if (existing && existing.ownerUid === uid && existing.syncState === 'pending') {
        const localTs = existing.updatedAt || existing.createdAt || '';
        const cloudTs = incoming.updatedAt || incoming.createdAt || '';
        if (localTs > cloudTs) {
          continue;
        }
      }
      await db.transactions.put(incoming);
    }
  });
}

/**
 * Full bidirectional sync:
 * 1. Push only pending local changes (adds, edits, soft-deletes)
 * 2. Pull latest cloud state and merge by timestamp without resurrecting deletions
 */
export async function forceFullSync(uid: string): Promise<{ customers: number; transactions: number }> {
  if (!uid) return { customers: 0, transactions: 0 };

  await adoptLegacyLocalRecords(uid);
  await pushPendingChanges(uid);

  const [custSnap, txnSnap] = await Promise.all([
    getDocs(collection(firestore, 'users', uid, 'customers')),
    getDocs(collection(firestore, 'users', uid, 'transactions'))
  ]);

  const cloudCustomers = custSnap.docs.map((d) =>
    buildCustomerFromCloud(uid, d.id, d.data() as Record<string, unknown>)
  );
  const cloudTransactions = txnSnap.docs.map((d) =>
    buildTransactionFromCloud(uid, d.id, d.data() as Record<string, unknown>)
  );

  await mergeCloudCustomers(uid, cloudCustomers);
  await mergeCloudTransactions(uid, cloudTransactions);

  const activeCustCount = cloudCustomers.filter((c) => !c.deletedAt).length;
  const activeTxnCount = cloudTransactions.filter((t) => !t.deletedAt).length;
  return { customers: activeCustCount, transactions: activeTxnCount };
}

export interface RealtimeSyncCallbacks {
  onStatusChange?: (status: CloudSyncStatus) => void;
  onError?: (message: string | null) => void;
}

const activeCallbacks = new Map<string, RealtimeSyncCallbacks>();

/**
 * Fires a background push for pending changes and updates the active UI sync status.
 */
export function triggerBackgroundPush(uid: string): void {
  if (!uid) return;
  const cb = activeCallbacks.get(uid);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    cb?.onStatusChange?.('offline');
    return;
  }

  cb?.onStatusChange?.('syncing');
  pushPendingChanges(uid)
    .then(() => {
      cb?.onError?.(null);
      cb?.onStatusChange?.('connected');
    })
    .catch((err) => {
      console.warn('Background push error:', err);
      if (isNetworkOrUnavailableError(err)) {
        cb?.onStatusChange?.('offline');
      } else {
        cb?.onStatusChange?.('error');
        cb?.onError?.(formatFirestoreError(err));
      }
    });
}

/**
 * Starts real-time 2-way sync scoped to the authenticated user's UID.
 */
export function startRealtimeCloudSync(
  uid: string,
  callbacks: RealtimeSyncCallbacks = {}
): () => void {
  if (!uid) return () => {};

  activeCallbacks.set(uid, callbacks);
  const { onStatusChange, onError } = callbacks;
  let disposed = false;
  let unsubscribeCustomers: Unsubscribe | null = null;
  let unsubscribeTransactions: Unsubscribe | null = null;

  const handleSyncFailure = (err: unknown) => {
    if (disposed) return;
    if (isNetworkOrUnavailableError(err)) {
      onStatusChange?.('offline');
      onError?.(null);
    } else {
      onStatusChange?.('error');
      onError?.(formatFirestoreError(err));
    }
  };

  const runInitialAndAttach = async () => {
    onStatusChange?.(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'syncing');

    try {
      await forceFullSync(uid);
      if (!disposed) {
        onError?.(null);
        onStatusChange?.(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'connected');
      }
    } catch (err) {
      console.warn('Initial cloud sync error:', err);
      handleSyncFailure(err);
    }

    if (disposed) return;

    const customersColl = collection(firestore, 'users', uid, 'customers');
    unsubscribeCustomers = onSnapshot(
      customersColl,
      async (snapshot) => {
        if (disposed) return;
        try {
          const toMerge: Customer[] = [];
          const toDeleteIds: number[] = [];

          for (const change of snapshot.docChanges()) {
            const data = change.doc.data() as Record<string, unknown>;
            const id = Number(data.id || change.doc.id);
            if (change.type === 'removed') {
              if (!Number.isNaN(id)) toDeleteIds.push(id);
            } else {
              toMerge.push(buildCustomerFromCloud(uid, change.doc.id, data));
            }
          }

          await mergeCloudCustomers(uid, toMerge);
          if (toDeleteIds.length > 0) {
            await db.customers.bulkDelete(toDeleteIds);
          }

          if (!snapshot.metadata.fromCache) {
            onError?.(null);
            onStatusChange?.('connected');
          }
        } catch (e) {
          console.warn('Customer snapshot merge failed:', e);
        }
      },
      (err) => {
        console.warn('Customers snapshot error:', err);
        handleSyncFailure(err);
      }
    );

    const transactionsColl = collection(firestore, 'users', uid, 'transactions');
    unsubscribeTransactions = onSnapshot(
      transactionsColl,
      async (snapshot) => {
        if (disposed) return;
        try {
          const toMerge: Transaction[] = [];
          const toDeleteIds: number[] = [];

          for (const change of snapshot.docChanges()) {
            const data = change.doc.data() as Record<string, unknown>;
            const id = Number(data.id || change.doc.id);
            if (change.type === 'removed') {
              if (!Number.isNaN(id)) toDeleteIds.push(id);
            } else {
              toMerge.push(buildTransactionFromCloud(uid, change.doc.id, data));
            }
          }

          await mergeCloudTransactions(uid, toMerge);
          if (toDeleteIds.length > 0) {
            await db.transactions.bulkDelete(toDeleteIds);
          }

          if (!snapshot.metadata.fromCache) {
            onError?.(null);
            onStatusChange?.('connected');
          }
        } catch (e) {
          console.warn('Transaction snapshot merge failed:', e);
        }
      },
      (err) => {
        console.warn('Transactions snapshot error:', err);
        handleSyncFailure(err);
      }
    );
  };

  const handleOnline = async () => {
    if (disposed) return;
    onStatusChange?.('syncing');
    try {
      await forceFullSync(uid);
      if (!disposed) {
        onError?.(null);
        onStatusChange?.('connected');
      }
    } catch (err) {
      handleSyncFailure(err);
    }
  };

  const handleOffline = () => {
    if (!disposed) {
      onStatusChange?.('offline');
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
  }

  runInitialAndAttach();

  return () => {
    disposed = true;
    activeCallbacks.delete(uid);
    if (unsubscribeCustomers) {
      unsubscribeCustomers();
      unsubscribeCustomers = null;
    }
    if (unsubscribeTransactions) {
      unsubscribeTransactions();
      unsubscribeTransactions = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    }
  };
}
