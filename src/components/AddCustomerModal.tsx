import React, { useState, useEffect } from 'react';
import { addCustomerSynced, updateCustomerSynced, deleteCustomerSynced, type Customer } from '../db';

interface AddCustomerModalProps {
  isOpen: boolean;
  ownerUid: string;
  onClose: () => void;
  onSuccess: (newCustomerId: number) => void;
  onDelete?: (deletedCustomerId: number) => void;
  initialData?: Customer | null;
}

export const AddCustomerModal: React.FC<AddCustomerModalProps> = ({
  isOpen,
  ownerUid,
  onClose,
  onSuccess,
  onDelete,
  initialData
}) => {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName(initialData?.name || '');
      setAddress(initialData?.address || '');
      setNotes(initialData?.notes || '');
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    try {
      const now = new Date().toISOString();
      if (initialData?.id) {
        await updateCustomerSynced(ownerUid, initialData.id, {
          name: name.trim(),
          phone: initialData.phone || '',
          address: address.trim(),
          notes: notes.trim(),
          updatedAt: now
        });
        onSuccess(initialData.id);
      } else {
        const id = await addCustomerSynced(ownerUid, {
          name: name.trim(),
          phone: '',
          address: address.trim(),
          notes: notes.trim(),
          createdAt: now,
          updatedAt: now
        });
        onSuccess(id);
      }
      onClose();
    } catch (err) {
      console.error('Failed to save customer', err);
      alert('Failed to save customer profile. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteProfile = async () => {
    if (!initialData?.id) return;
    const ok = window.confirm(
      `Remove "${initialData.name}" and all of their transactions?\n\nThis will delete the full profile across all your synced devices.`
    );
    if (!ok) return;

    setIsDeleting(true);
    try {
      await deleteCustomerSynced(ownerUid, initialData.id);
      onDelete?.(initialData.id);
      onClose();
    } catch (err) {
      console.error('Failed to delete customer profile', err);
      alert('Failed to delete customer profile. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-md rounded-2xl p-5 border border-[#27272a] bg-[#111318] text-zinc-100 shadow-2xl relative">
        <div className="flex items-center justify-between pb-3 border-b border-[#27272a] mb-4">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-zinc-900 border border-[#27272a] flex items-center justify-center text-emerald-400">
              <span className="material-symbols-outlined text-[18px]">person_add</span>
            </span>
            <h2 className="text-sm font-bold text-white">
              {initialData ? 'Edit Party Profile' : 'Add New Customer Profile'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-zinc-900 border border-[#27272a] flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-zinc-300 mb-1">
              Customer / Party Name <span className="text-red-400">*</span>
            </label>
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-3 text-[17px] text-zinc-500 pointer-events-none">
                person
              </span>
              <input
                required
                type="text"
                placeholder="e.g. Dharmesh Patel"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full py-2 pl-9 pr-3 rounded-xl bg-black/60 border border-[#27272a] text-zinc-100 placeholder-zinc-500 text-xs focus:outline-none focus:border-zinc-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-zinc-300 mb-1">
              Shop Location / Address (Optional)
            </label>
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-3 text-[17px] text-zinc-500 pointer-events-none">
                location_on
              </span>
              <input
                type="text"
                placeholder="e.g. Shop 14, Commercial Market"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full py-2 pl-9 pr-3 rounded-xl bg-black/60 border border-[#27272a] text-zinc-100 placeholder-zinc-500 text-xs focus:outline-none focus:border-zinc-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-zinc-300 mb-1">
              Business Note / Reference (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Kirana supplies client, settles monthly"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full py-2 px-3 rounded-xl bg-black/60 border border-[#27272a] text-zinc-100 placeholder-zinc-500 text-xs focus:outline-none focus:border-zinc-500 resize-none"
            />
          </div>

          <div className="pt-2 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting || isDeleting}
              className="w-1/3 py-2.5 rounded-xl bg-zinc-900 border border-[#27272a] text-zinc-300 text-xs font-semibold hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isDeleting || !name.trim()}
              className="w-2/3 py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-black font-bold text-xs transition-all shadow-lg flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">check</span>
              <span>{initialData ? 'Save Changes' : 'Create Profile'}</span>
            </button>
          </div>

          {initialData?.id && (
            <div className="pt-2 border-t border-[#27272a]">
              <button
                type="button"
                onClick={handleDeleteProfile}
                disabled={isSubmitting || isDeleting}
                className="w-full py-2.5 rounded-xl bg-red-950/40 hover:bg-red-900/40 border border-red-800/60 text-red-400 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">delete_forever</span>
                <span>{isDeleting ? 'Removing Profile...' : 'Remove Full Profile & All Entries'}</span>
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
