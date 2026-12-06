import Dexie, { type Table } from 'dexie';

export type SyncState = 'synced' | 'pending';

export interface Customer {
  id?: number;
  ownerUid?: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  syncState?: SyncState;
}

export type TransactionType = 'GAVE' | 'GOT';

export interface Transaction {
  id?: number;
  ownerUid?: string;
  customerId: number;
  type: TransactionType;
  amount: number;
  date: string; // YYYY-MM-DD (local date)
  time: string; // e.g. "04:15 PM"
  paymentMode: 'Cash' | 'UPI' | 'Bank Transfer' | 'Cheque' | 'Other';
  notes?: string;
  statusNote?: string;
  billImage?: string;
  createdAt: string;
  updatedAt?: string;
  deletedAt?: string | null;
  syncState?: SyncState;
}

export class KhataDatabase extends Dexie {
  customers!: Table<Customer, number>;
  transactions!: Table<Transaction, number>;

  constructor() {
    super('KhataEnterpriseDB_Real');
    this.version(1).stores({
      customers: '++id, name, phone, createdAt',
      transactions: '++id, customerId, type, date, createdAt'
    });
    this.version(2).stores({
      customers: 'id, name, phone, createdAt',
      transactions: 'id, customerId, type, date, createdAt'
    });
    this.version(3).stores({
      customers: 'id, ownerUid, name, phone, createdAt, syncState, deletedAt',
      transactions: 'id, ownerUid, customerId, type, date, createdAt, syncState, deletedAt'
    });
  }
}

export const db = new KhataDatabase();

let lastGeneratedId = 0;

/**
 * Generates a collision-resistant, monotonic safe integer ID across rapid calls and devices.
 */
export function generateId(): number {
  const candidate = Date.now() * 1000 + Math.floor(Math.random() * 1000);
  lastGeneratedId = candidate > lastGeneratedId ? candidate : lastGeneratedId + 1;
  return lastGeneratedId;
}

/**
 * Returns YYYY-MM-DD in the device's local timezone (avoids UTC midnight date shifts).
 */
export function getLocalDateString(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function getActiveCustomers(ownerUid: string): Promise<Customer[]> {
  if (!ownerUid) return [];
  return db.customers
    .where('ownerUid')
    .equals(ownerUid)
    .filter((c) => !c.deletedAt)
    .toArray();
}

export async function getActiveTransactions(ownerUid: string): Promise<Transaction[]> {
  if (!ownerUid) return [];
  return db.transactions
    .where('ownerUid')
    .equals(ownerUid)
    .filter((t) => !t.deletedAt)
    .toArray();
}

export async function getPendingSyncCount(ownerUid: string): Promise<number> {
  if (!ownerUid) return 0;
  const [cCount, tCount] = await Promise.all([
    db.customers.where('ownerUid').equals(ownerUid).filter((c) => c.syncState === 'pending').count(),
    db.transactions.where('ownerUid').equals(ownerUid).filter((t) => t.syncState === 'pending').count()
  ]);
  return cCount + tCount;
}
