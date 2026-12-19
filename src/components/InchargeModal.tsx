import { useState } from 'react';
import { UserPlus, X, Loader2 } from 'lucide-react';
import type { Incharge } from '../types';

interface InchargeModalProps {
  open: boolean;
  editingIncharge?: Incharge | null;
  defaultName?: string;
  onSubmit: (name: string, notes: string) => Promise<void>;
  onClose: () => void;
}

export function InchargeModal({
  open,
  editingIncharge,
  defaultName = '',
  onSubmit,
  onClose,
}: InchargeModalProps) {
  const [name, setName] = useState(editingIncharge?.name || defaultName);
  const [notes, setNotes] = useState(editingIncharge?.notes || '');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSubmit(name, notes);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                {editingIncharge ? 'Edit Incharge' : 'Add Incharge / Leader'}
              </h3>
              <p className="text-xs text-slate-500">
                Unlimited leaders can add their own row
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Incharge Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Bro. Raju / Pastor Paul / Area 1"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Zone / Phone / Note (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. North Zone, Fellowship Group B"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingIncharge ? 'Save' : 'Add Incharge'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
