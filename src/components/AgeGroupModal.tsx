import { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2, X, Layers, AlertTriangle } from 'lucide-react';
import type { AgeGroup } from '../types';
import { AGE_GROUP_PALETTE, makeSlug } from '../utils/defaults';

interface AgeGroupModalProps {
  open: boolean;
  ageGroups: AgeGroup[];
  countsByGroup: Record<string, number>;
  onSave: (groups: AgeGroup[]) => Promise<void>;
  onClose: () => void;
}

export function AgeGroupModal({
  open,
  ageGroups,
  countsByGroup,
  onSave,
  onClose,
}: AgeGroupModalProps) {
  const [draft, setDraft] = useState<AgeGroup[]>(() =>
    [...ageGroups].sort((a, b) => a.order - b.order)
  );
  const [newLabel, setNewLabel] = useState('');
  const [newColor, setNewColor] = useState(AGE_GROUP_PALETTE[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState('');
  const [editingColor, setEditingColor] = useState(AGE_GROUP_PALETTE[0]);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleAdd = () => {
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    setDraft((prev) => [
      ...prev,
      {
        id: makeSlug(trimmed),
        label: trimmed,
        color: newColor,
        order: prev.length,
      },
    ]);
    setNewLabel('');
    const nextIdx = (AGE_GROUP_PALETTE.indexOf(newColor) + 1) % AGE_GROUP_PALETTE.length;
    setNewColor(AGE_GROUP_PALETTE[nextIdx]);
  };

  const startEdit = (g: AgeGroup) => {
    setEditingId(g.id);
    setEditingLabel(g.label);
    setEditingColor(g.color);
  };

  const commitEdit = () => {
    if (!editingId || !editingLabel.trim()) return;
    setDraft((prev) =>
      prev.map((g) =>
        g.id === editingId ? { ...g, label: editingLabel.trim(), color: editingColor } : g
      )
    );
    setEditingId(null);
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.length) return;
    const copy = [...draft];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setDraft(copy.map((g, i) => ({ ...g, order: i })));
  };

  const remove = (id: string) => {
    if (draft.length <= 1) return;
    setDraft((prev) => prev.filter((g) => g.id !== id));
  };

  const handleSave = async () => {
    if (draft.length === 0) return;
    setSaving(true);
    try {
      await onSave(draft.map((g, i) => ({ ...g, order: i })));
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
        className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">Manage Age Groups</h3>
              <p className="text-xs text-slate-500">Add, rename, reorder, or remove categories</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 custom-scroll">
          {/* Add new group */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-700">Add New Age Group</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAdd();
                  }
                }}
                placeholder="e.g. Senior Citizens, Volunteers..."
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
              />
              <button
                type="button"
                onClick={handleAdd}
                disabled={!newLabel.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white px-4 py-2.5 text-xs font-semibold transition cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {AGE_GROUP_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewColor(c)}
                  className={`w-6 h-6 rounded-full transition cursor-pointer ${
                    newColor === c ? 'ring-2 ring-offset-2 ring-slate-800 scale-110' : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </div>

          {/* Current groups */}
          <div className="space-y-2">
            {draft.map((g, idx) => {
              const count = countsByGroup[g.id] || 0;
              const isEditing = editingId === g.id;
              return (
                <div
                  key={g.id}
                  className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3"
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: isEditing ? editingColor : g.color }}
                  />

                  {isEditing ? (
                    <div className="flex-1 flex flex-col gap-2 min-w-0">
                      <input
                        type="text"
                        value={editingLabel}
                        onChange={(e) => setEditingLabel(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitEdit();
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        className="w-full rounded-lg border border-blue-400 px-2.5 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                      <div className="flex items-center gap-1 flex-wrap">
                        {AGE_GROUP_PALETTE.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setEditingColor(c)}
                            className={`w-5 h-5 rounded-full cursor-pointer ${
                              editingColor === c ? 'ring-2 ring-offset-1 ring-slate-800' : ''
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{g.label}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {count} active participant{count === 1 ? '' : 's'}
                      </p>
                    </div>
                  )}

                  <div className="flex items-center gap-0.5 shrink-0">
                    {isEditing ? (
                      <button
                        onClick={commitEdit}
                        className="p-2 rounded-lg text-emerald-700 bg-emerald-50 hover:bg-emerald-100 cursor-pointer"
                        title="Save"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => move(idx, -1)}
                          disabled={idx === 0}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => move(idx, 1)}
                          disabled={idx === draft.length - 1}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => startEdit(g)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => remove(g.id)}
                          disabled={draft.length <= 1}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                          title={count > 0 ? `Has ${count} active entries` : 'Remove'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {draft.some((g) => (countsByGroup[g.id] || 0) > 0) &&
            ageGroups.some(
              (orig) => !draft.some((d) => d.id === orig.id) && (countsByGroup[orig.id] || 0) > 0
            ) && (
              <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  A removed age group has existing participants. Their records stay safe in the database and will reappear if you re-add the group.
                </span>
              </div>
            )}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end gap-2.5 shrink-0">
          <button
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || draft.length === 0}
            className="rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-white shadow-sm cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save Age Groups'}
          </button>
        </div>
      </div>
    </div>
  );
}
