import {
  db,
  generateId,
  getLocalDateString,
  getActiveCustomers,
  getActiveTransactions,
  getPendingSyncCount,
  KhataDatabase,
  type Customer,
  type Transaction,
  type TransactionType,
  type SyncState
} from './database';
import {
  forceFullSync,
  pushPendingChanges,
  triggerBackgroundPush
} from './firebase';

export {
  db,
  generateId,
  getLocalDateString,
  getActiveCustomers,
  getActiveTransactions,
  getPendingSyncCount,
  KhataDatabase,
  forceFullSync,
  pushPendingChanges,
  type Customer,
  type Transaction,
  type TransactionType,
  type SyncState
};

// Request persistent storage from browser so IndexedDB is never purged
export async function requestPersistentStorage() {
  if (typeof window !== 'undefined' && navigator.storage && navigator.storage.persist) {
    try {
      const isPersisted = await navigator.storage.persisted();
      if (!isPersisted) {
        await navigator.storage.persist();
      }
    } catch (e) {
      console.warn('Storage persistence request error:', e);
    }
  }
}

export async function seedInitialDataIfNeeded() {
  await requestPersistentStorage();
}

/**
 * High-level synced customer operations (scoped by ownerUid)
 */
export async function addCustomerSynced(
  ownerUid: string,
  data: Omit<Customer, 'id' | 'ownerUid' | 'syncState' | 'deletedAt'>
): Promise<number> {
  const id = generateId();
  const now = new Date().toISOString();
  const customer: Customer = {
    ...data,
    id,
    ownerUid,
    createdAt: data.createdAt || now,
    updatedAt: data.updatedAt || now,
    deletedAt: null,
    syncState: 'pending'
  };
  await db.customers.put(customer);
  triggerBackgroundPush(ownerUid);
  return id;
}

export async function updateCustomerSynced(
  ownerUid: string,
  id: number,
  changes: Partial<Customer>
): Promise<void> {
  const existing = await db.customers.get(id);
  if (!existing || existing.ownerUid !== ownerUid) return;
  const updated: Customer = {
    ...existing,
    ...changes,
    id,
    ownerUid,
    updatedAt: new Date().toISOString(),
    syncState: 'pending'
  };
  await db.customers.put(updated);
  triggerBackgroundPush(ownerUid);
}

export async function deleteCustomerSynced(ownerUid: string, id: number): Promise<void> {
  const now = new Date().toISOString();
  await db.transaction('rw', db.customers, db.transactions, async () => {
    const existing = await db.customers.get(id);
    if (existing && existing.ownerUid === ownerUid) {
      await db.customers.put({
        ...existing,
        deletedAt: now,
        updatedAt: now,
        syncState: 'pending'
      });
    }

    const txns = await db.transactions
      .where('ownerUid')
      .equals(ownerUid)
      .filter((t) => t.customerId === id && !t.deletedAt)
      .toArray();

    for (const t of txns) {
      if (t.id) {
        await db.transactions.put({
          ...t,
          deletedAt: now,
          updatedAt: now,
          syncState: 'pending'
        });
      }
    }
  });

  triggerBackgroundPush(ownerUid);
}

/**
 * High-level synced transaction operations (scoped by ownerUid)
 */
export async function addTransactionSynced(
  ownerUid: string,
  data: Omit<Transaction, 'id' | 'ownerUid' | 'syncState' | 'deletedAt'>
): Promise<number> {
  const id = generateId();
  const now = new Date().toISOString();
  const transaction: Transaction = {
    ...data,
    id,
    ownerUid,
    createdAt: data.createdAt || now,
    updatedAt: data.updatedAt || now,
    deletedAt: null,
    syncState: 'pending'
  };
  await db.transactions.put(transaction);
  triggerBackgroundPush(ownerUid);
  return id;
}

export async function updateTransactionSynced(
  ownerUid: string,
  id: number,
  changes: Partial<Transaction>
): Promise<void> {
  const existing = await db.transactions.get(id);
  if (!existing || existing.ownerUid !== ownerUid) return;
  const updated: Transaction = {
    ...existing,
    ...changes,
    id,
    ownerUid,
    updatedAt: new Date().toISOString(),
    syncState: 'pending'
  };
  await db.transactions.put(updated);
  triggerBackgroundPush(ownerUid);
}

export async function deleteTransactionSynced(ownerUid: string, id: number): Promise<void> {
  const existing = await db.transactions.get(id);
  if (!existing || existing.ownerUid !== ownerUid) return;
  const now = new Date().toISOString();
  await db.transactions.put({
    ...existing,
    deletedAt: now,
    updatedAt: now,
    syncState: 'pending'
  });
  triggerBackgroundPush(ownerUid);
}

// Clear all local data for a specific user (soft-delete or local wipe)
export async function clearUserDataLocal(ownerUid: string) {
  await db.transaction('rw', db.customers, db.transactions, async () => {
    await db.customers.where('ownerUid').equals(ownerUid).delete();
    await db.transactions.where('ownerUid').equals(ownerUid).delete();
  });
}

// Restore / Import full backup JSON into the signed-in account and sync across devices
export async function restoreDatabaseFromJSON(ownerUid: string, jsonData: any) {
  if (!jsonData || !Array.isArray(jsonData.customers) || !Array.isArray(jsonData.transactions)) {
    throw new Error('Invalid backup file format.');
  }

  const now = new Date().toISOString();
  const customerIdMap = new Map<number, number>();

  await db.transaction('rw', db.customers, db.transactions, async () => {
    // Soft-delete existing active records for this user so cloud & other devices stay consistent
    const existingCustomers = await db.customers
      .where('ownerUid')
      .equals(ownerUid)
      .filter((c) => !c.deletedAt)
      .toArray();
    for (const c of existingCustomers) {
      if (c.id) {
        await db.customers.put({ ...c, deletedAt: now, updatedAt: now, syncState: 'pending' });
      }
    }

    const existingTxns = await db.transactions
      .where('ownerUid')
      .equals(ownerUid)
      .filter((t) => !t.deletedAt)
      .toArray();
    for (const t of existingTxns) {
      if (t.id) {
        await db.transactions.put({ ...t, deletedAt: now, updatedAt: now, syncState: 'pending' });
      }
    }

    // Insert restored customers (avoiding collisions with other local accounts)
    for (const rawC of jsonData.customers) {
      const origId = Number(rawC.id);
      let newId = Number.isFinite(origId) && origId > 0 ? origId : generateId();
      const collision = await db.customers.get(newId);
      if (collision && collision.ownerUid && collision.ownerUid !== ownerUid) {
        newId = generateId();
      }
      if (Number.isFinite(origId)) {
        customerIdMap.set(origId, newId);
      }

      const customer: Customer = {
        id: newId,
        ownerUid,
        name: String(rawC.name || ''),
        phone: String(rawC.phone || ''),
        email: rawC.email,
        address: rawC.address,
        notes: rawC.notes,
        createdAt: rawC.createdAt || now,
        updatedAt: now,
        deletedAt: null,
        syncState: 'pending'
      };
      await db.customers.put(customer);
    }

    // Insert restored transactions
    for (const rawT of jsonData.transactions) {
      const origTxnId = Number(rawT.id);
      let newTxnId = Number.isFinite(origTxnId) && origTxnId > 0 ? origTxnId : generateId();
      const collision = await db.transactions.get(newTxnId);
      if (collision && collision.ownerUid && collision.ownerUid !== ownerUid) {
        newTxnId = generateId();
      }

      const origCustId = Number(rawT.customerId);
      const mappedCustId = customerIdMap.get(origCustId) ?? origCustId;

      const txn: Transaction = {
        id: newTxnId,
        ownerUid,
        customerId: mappedCustId,
        type: rawT.type === 'GOT' ? 'GOT' : 'GAVE',
        amount: Number(rawT.amount) || 0,
        date: rawT.date || getLocalDateString(),
        time: rawT.time || '',
        paymentMode: rawT.paymentMode || 'Cash',
        notes: rawT.notes,
        statusNote: rawT.statusNote,
        billImage: rawT.billImage,
        createdAt: rawT.createdAt || now,
        updatedAt: now,
        deletedAt: null,
        syncState: 'pending'
      };
      await db.transactions.put(txn);
    }
  });

  await pushPendingChanges(ownerUid);
}
