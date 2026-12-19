import { useState } from 'react';
import { Check, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';

interface CategoryManagerModalProps {
  open: boolean;
  categories: string[];
  onSave: (items: string[]) => Promise<void>;
  onClose: () => void;
}

export function CategoryManagerModal({
  open,
  categories,
  onSave,
  onClose,
}: CategoryManagerModalProps) {
  const [draft, setDraft] = useState<string[]>([...categories]);
  const [newName, setNewName] = useState('');
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [editVal, setEditVal] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleAdd = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    if (draft.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setNewName('');
      return;
    }
    setDraft((prev) => [...prev, trimmed]);
    setNewName('');
  };

  const commitEdit = () => {
    if (editIdx === null || !editVal.trim()) return;
    setDraft((prev) => prev.map((item, i) => (i === editIdx ? editVal.trim() : item)));
    setEditIdx(null);
  };

  const handleSave = async () => {
    if (draft.length === 0) return;
    setSaving(true);
    try {
      await onSave(draft);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh] animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
              <Tag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">Manage Categories</h3>
              <p className="text-[11px] text-slate-500">Add, edit, or remove event categories</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto custom-scroll">
          <div className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAdd();
                }
              }}
              placeholder="New category (e.g. Bible Study)..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-xs sm:text-sm outline-none focus:border-blue-600"
            />
            <button
              type="button"
              onClick={handleAdd}
              disabled={!newName.trim()}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>

          <div className="space-y-1.5">
            {draft.map((cat, idx) => (
              <div
                key={`${cat}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
              >
                {editIdx === idx ? (
                  <>
                    <input
                      type="text"
                      autoFocus
                      value={editVal}
                      onChange={(e) => setEditVal(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitEdit();
                        if (e.key === 'Escape') setEditIdx(null);
                      }}
                      className="flex-1 rounded-lg border border-blue-400 px-2 py-1 text-xs outline-none"
                    />
                    <button
                      onClick={commitEdit}
                      className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-xs sm:text-sm font-medium text-slate-800 truncate">
                      {cat}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={() => {
                          setEditIdx(idx);
                          setEditVal(cat);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (draft.length <= 1) return;
                          setDraft((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        disabled={draft.length <= 1}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/70 flex justify-end gap-2 shrink-0">
          <button
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || draft.length === 0}
            className="rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save Categories'}
          </button>
        </div>
      </div>
    </div>
  );
}
