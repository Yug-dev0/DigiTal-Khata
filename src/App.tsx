import { useState, useEffect } from 'react';
import { type User } from 'firebase/auth';
import { LoginPage } from './components/LoginPage';
import { Dashboard } from './components/Dashboard';
import { CustomerProfileView } from './components/CustomerProfileView';
import { AddCustomerModal } from './components/AddCustomerModal';
import { TransactionModal } from './components/TransactionModal';
import {
  getActiveCustomers,
  seedInitialDataIfNeeded,
  type Customer,
  type Transaction,
  type TransactionType
} from './db';
import {
  logoutMerchant,
  startRealtimeCloudSync,
  subscribeAuthState,
  type CloudSyncStatus
} from './db/firebase';
import { useLiveQuery } from 'dexie-react-hooks';

export function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('syncing');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);

  // Modals state
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [customerToEdit, setCustomerToEdit] = useState<Customer | null>(null);

  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
  const [transactionModalType, setTransactionModalType] = useState<TransactionType>('GAVE');
  const [transactionModalCustomerId, setTransactionModalCustomerId] = useState<number | null>(null);
  const [transactionToEdit, setTransactionToEdit] = useState<Transaction | null>(null);

  useEffect(() => {
    seedInitialDataIfNeeded();
    const unsubscribe = subscribeAuthState((user) => {
      setAuthUser(user);
      setAuthLoading(false);
      if (!user) {
        setSelectedCustomerId(null);
        setSyncError(null);
      }
    });
    return unsubscribe;
  }, []);

  const ownerUid = authUser?.uid || null;
  const accountLabel = authUser?.email?.endsWith('@khata.digitalkhata.app')
    ? authUser.email.replace(/@khata\.digitalkhata\.app$/, '')
    : authUser?.email || '';
  const merchantName = authUser?.displayName || accountLabel || 'Digital Khata';

  // Multi-device real-time cloud synchronization scoped to authenticated UID
  useEffect(() => {
    if (!ownerUid) return;
    const cleanup = startRealtimeCloudSync(ownerUid, {
      onStatusChange: (status) => setSyncStatus(status),
      onError: (err) => setSyncError(err)
    });
    return cleanup;
  }, [ownerUid]);

  const customers =
    useLiveQuery(
      () => (ownerUid ? getActiveCustomers(ownerUid) : Promise.resolve([])),
      [ownerUid]
    ) || [];

  const handleLogout = async () => {
    try {
      localStorage.removeItem('khata_merchant_id');
      await logoutMerchant();
      setSelectedCustomerId(null);
      setSyncError(null);
    } catch (e) {
      console.error('Logout error:', e);
    }
  };

  const handleOpenTransactionModal = (type: TransactionType, customerId?: number | null) => {
    setTransactionToEdit(null);
    setTransactionModalType(type);
    setTransactionModalCustomerId(customerId ?? selectedCustomerId ?? null);
    setIsTransactionModalOpen(true);
  };

  const handleEditTransaction = (txn: Transaction) => {
    setTransactionToEdit(txn);
    setTransactionModalType(txn.type);
    setTransactionModalCustomerId(txn.customerId);
    setIsTransactionModalOpen(true);
  };

  const handleOpenAddCustomer = () => {
    setCustomerToEdit(null);
    setIsCustomerModalOpen(true);
  };

  const handleEditCustomer = (customer: Customer) => {
    setCustomerToEdit(customer);
    setIsCustomerModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#000000] text-white flex justify-center selection:bg-emerald-500/30 selection:text-white">
      {/* Centered Mobile Application Shell */}
      <div className="app-container w-full max-w-[460px] min-h-screen bg-black relative flex flex-col overflow-x-hidden shadow-2xl">
        {authLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-zinc-400">
            <span className="inline-block w-7 h-7 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin"></span>
            <p className="text-xs font-medium tracking-wide">Loading Digital Khata...</p>
          </div>
        ) : !ownerUid ? (
          <LoginPage />
        ) : selectedCustomerId !== null ? (
          <CustomerProfileView
            customerId={selectedCustomerId}
            ownerUid={ownerUid}
            merchantName={merchantName}
            onBack={() => setSelectedCustomerId(null)}
            onOpenTransactionModal={handleOpenTransactionModal}
            onEditCustomer={handleEditCustomer}
            onEditTransaction={handleEditTransaction}
          />
        ) : (
          <Dashboard
            ownerUid={ownerUid}
            merchantName={merchantName}
            accountLabel={accountLabel}
            syncStatus={syncStatus}
            syncError={syncError}
            onLogout={handleLogout}
            onSelectCustomer={(id) => setSelectedCustomerId(id)}
            onOpenAddCustomer={handleOpenAddCustomer}
            onOpenTransactionModal={handleOpenTransactionModal}
            onEditTransaction={handleEditTransaction}
          />
        )}

        {/* Add / Edit Customer Modal */}
        {ownerUid && (
          <AddCustomerModal
            isOpen={isCustomerModalOpen}
            ownerUid={ownerUid}
            initialData={customerToEdit}
            onClose={() => {
              setIsCustomerModalOpen(false);
              setCustomerToEdit(null);
            }}
            onSuccess={(id) => {
              if (!selectedCustomerId && !customerToEdit) {
                setSelectedCustomerId(id);
              }
            }}
            onDelete={(deletedId) => {
              if (selectedCustomerId === deletedId) {
                setSelectedCustomerId(null);
              }
            }}
          />
        )}

        {/* Record / Edit Transaction Modal (Gave / Got) */}
        {ownerUid && (
          <TransactionModal
            isOpen={isTransactionModalOpen}
            ownerUid={ownerUid}
            defaultType={transactionModalType}
            defaultCustomerId={transactionModalCustomerId}
            initialData={transactionToEdit}
            customers={customers}
            onOpenAddCustomer={() => {
              setIsTransactionModalOpen(false);
              setIsCustomerModalOpen(true);
            }}
            onClose={() => {
              setIsTransactionModalOpen(false);
              setTransactionToEdit(null);
            }}
            onSuccess={() => {}}
          />
        )}
      </div>
    </div>
  );
}

export default App;
