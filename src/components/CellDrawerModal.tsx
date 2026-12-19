import { useState } from 'react';
import {
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
  UserCheck,
  UserX,
  Loader2,
} from 'lucide-react';
import type { AgeGroup, Incharge, Participant } from '../types';
import { formatTimestamp, getShortName } from '../utils/format';

interface CellDrawerModalProps {
  open: boolean;
  incharge: Incharge | null;
  ageGroup: AgeGroup | null;
  allAgeGroups: AgeGroup[];
  participants: Participant[];
  onAdd: (inchargeId: string, ageGroupId: string, name: string, note: string) => Promise<void>;
  onUpdate: (
    participantId: string,
    name: string,
    note: string,
    ageGroupId?: string
  ) => Promise<void>;
  onSetRemoved: (participantId: string, removed: boolean) => Promise<void>;
  onClose: () => void;
}

export function CellDrawerModal({
  open,
  incharge,
  ageGroup,
  allAgeGroups,
  participants,
  onAdd,
  onUpdate,
  onSetRemoved,
  onClose,
}: CellDrawerModalProps) {
  const [newName, setNewName] = useState('');
  const [newNote, setNewNote] = useState('');
  const [adding, setAdding] = useState(false);
  const [showRemoved, setShowRemoved] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editGroupId, setEditGroupId] = useState('');

  if (!open || !incharge || !ageGroup) return null;

  const cellItems = participants
    .filter((p) => p.inchargeId === incharge.id && p.ageGroupId === ageGroup.id)
    .sort((a, b) => {
      if (a.isRemoved !== b.isRemoved) return a.isRemoved ? 1 : -1;
      const at = a.createdAt?.toMillis?.() || 0;
      const bt = b.createdAt?.toMillis?.() || 0;
      return bt - at;
    });

  const activeItems = cellItems.filter((p) => !p.isRemoved);
  const removedItems = cellItems.filter((p) => p.isRemoved);
  const visibleItems = showRemoved ? cellItems : activeItems;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    setAdding(true);
    try {
      await onAdd(incharge.id, ageGroup.id, trimmed, newNote.trim());
      setNewName('');
      setNewNote('');
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (p: Participant) => {
    setEditingId(p.id);
    setEditName(p.name);
    setEditNote(p.note || '');
    setEditGroupId(p.ageGroupId);
  };

  const saveEdit = async () => {
    if (!editingId || !editName.trim()) return;
    await onUpdate(editingId, editName.trim(), editNote.trim(), editGroupId);
    setEditingId(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] animate-slide-up sm:animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0 bg-gradient-to-r from-slate-50 to-white">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: ageGroup.color }}
              />
              <span
                className="text-xs font-bold uppercase tracking-wide"
                style={{ color: ageGroup.color }}
              >
                {ageGroup.label}
              </span>
              <span className="rounded-full bg-slate-900 text-white text-[11px] font-bold px-2 py-0.5 tabular-nums">
                {activeItems.length}
              </span>
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900 truncate mt-0.5">
              {incharge.name}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Fast Add Name Form */}
        <form onSubmit={handleAdd} className="p-4 sm:p-5 border-b border-slate-100 bg-blue-50/40 shrink-0 space-y-2.5">
          <div className="flex gap-2">
            <input
              type="text"
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Type participant name & press Enter..."
              maxLength={120}
              className="flex-1 rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
            />
            <button
              type="submit"
              disabled={adding || !newName.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-45 text-white px-4 py-2.5 text-sm font-semibold shadow-sm cursor-pointer shrink-0"
            >
              {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Save
            </button>
          </div>
          <input
            type="text"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Optional note (phone, village, age, etc.)"
            className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-1.5 text-xs outline-none focus:border-blue-500"
          />
          <p className="text-[11px] text-slate-500">
            Each saved name automatically adds +1 to the count and stamps your name.
          </p>
        </form>

        {/* Filter Bar */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-xs shrink-0">
          <span className="font-semibold text-slate-600">
            {activeItems.length} Active Name{activeItems.length === 1 ? '' : 's'}
          </span>
          {removedItems.length > 0 && (
            <button
              onClick={() => setShowRemoved((v) => !v)}
              className={`font-semibold px-2.5 py-1 rounded-lg transition cursor-pointer ${
                showRemoved
                  ? 'bg-rose-100 text-rose-700'
                  : 'text-rose-600 hover:bg-rose-50'
              }`}
            >
              {showRemoved ? 'Hide' : 'Show'} Removed ({removedItems.length})
            </button>
          )}
        </div>

        {/* Participant List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5 custom-scroll">
          {visibleItems.length === 0 ? (
            <div className="text-center py-10">
              <p className="text-sm font-medium text-slate-500">No names added here yet.</p>
              <p className="text-xs text-slate-400 mt-1">Type a name above and press Save to count.</p>
            </div>
          ) : (
            visibleItems.map((p, idx) => {
              const isEditing = editingId === p.id;
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl border p-3.5 transition ${
                    p.isRemoved
                      ? 'bg-rose-50/50 border-rose-200/80'
                      : 'bg-white border-slate-200 hover:border-blue-200'
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        autoFocus
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEdit();
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="w-full rounded-lg border border-blue-400 px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          placeholder="Optional note"
                          className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none"
                        />
                        <select
                          value={editGroupId}
                          onChange={(e) => setEditGroupId(e.target.value)}
                          className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white outline-none"
                        >
                          {allAgeGroups.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={saveEdit}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {!p.isRemoved && (
                            <span className="text-[11px] font-bold text-slate-400 tabular-nums w-5 shrink-0">
                              {idx + 1}.
                            </span>
                          )}
                          <p
                            className={`text-sm font-semibold truncate ${
                              p.isRemoved ? 'line-through text-rose-800/80' : 'text-slate-900'
                            }`}
                          >
                            {p.name}
                          </p>
                        </div>
                        {p.note && (
                          <p className="text-xs text-slate-500 mt-0.5 pl-7">{p.note}</p>
                        )}
                        {/* Audit Stamps */}
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-0.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                            <UserCheck className="w-3 h-3" />
                            Added by {getShortName(p.createdBy?.name, p.createdBy?.email)} ·{' '}
                            {formatTimestamp(p.createdAt)}
                          </span>
                          {p.updatedBy && !p.isRemoved && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200/70 px-2 py-0.5 text-[10px] font-medium text-blue-800">
                              <Pencil className="w-2.5 h-2.5" />
                              Edited by {getShortName(p.updatedBy?.name, p.updatedBy?.email)}
                            </span>
                          )}
                          {p.isRemoved && p.removedBy && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-200 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                              <UserX className="w-3 h-3" />
                              Removed by {getShortName(p.removedBy?.name, p.removedBy?.email)} ·{' '}
                              {formatTimestamp(p.removedBy?.at)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {p.isRemoved ? (
                          <button
                            onClick={() => onSetRemoved(p.id, false)}
                            title="Restore participant"
                            className="inline-flex items-center gap-1 rounded-lg bg-white border border-emerald-200 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Restore
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => startEdit(p)}
                              title="Edit name"
                              className="p-1.5 rounded-lg text-slate-400 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => onSetRemoved(p.id, true)}
                              title="Remove participant"
                              className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
