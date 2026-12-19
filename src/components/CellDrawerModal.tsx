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
import type { AgeGroup, ConfirmStatus, EventPhase, Incharge, Participant, ReportStatus } from '../types';
import { formatTimestamp, getShortName } from '../utils/format';

interface CellDrawerModalProps {
  open: boolean;
  incharge: Incharge | null;
  ageGroup: AgeGroup | null;
  allAgeGroups: AgeGroup[];
  participants: Participant[];
  effectivePhase: EventPhase;
  onAdd: (inchargeId: string, ageGroupId: string, name: string, note: string) => Promise<void>;
  onUpdate: (
    participantId: string,
    name: string,
    note: string,
    ageGroupId?: string
  ) => Promise<void>;
  onSetRemoved: (participantId: string, removed: boolean) => Promise<void>;
  onSetConfirm: (participantId: string, status: ConfirmStatus) => Promise<void>;
  onSetReport: (participantId: string, status: ReportStatus) => Promise<void>;
  onClose: () => void;
}

export function CellDrawerModal({
  open,
  incharge,
  ageGroup,
  allAgeGroups,
  participants,
  effectivePhase,
  onAdd,
  onUpdate,
  onSetRemoved,
  onSetConfirm,
  onSetReport,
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

  const confirmedCount = activeItems.filter((p) => p.confirmStatus === 'confirmed').length;
  const attendedCount = activeItems.filter((p) => p.reportStatus === 'attended').length;
  const absentCount = activeItems.filter((p) => p.reportStatus === 'absent').length;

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
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] animate-slide-up sm:animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0 bg-gradient-to-r from-slate-50 to-white">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: ageGroup.color }}
              />
              <span
                className="text-[11px] font-bold uppercase tracking-wide"
                style={{ color: ageGroup.color }}
              >
                {ageGroup.label}
              </span>
              <span className="rounded-full bg-slate-900 text-white text-[10px] font-bold px-1.5 py-0 tabular-nums">
                {activeItems.length}
              </span>
              <span className="rounded-full bg-blue-50 text-blue-800 text-[9.5px] font-bold px-1.5 py-0 uppercase">
                {effectivePhase}
              </span>
            </div>
            <h3 className="font-display text-base font-bold text-slate-900 truncate mt-0.5">
              {incharge.name}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Fast Add Name Form (Always at TOP) */}
        <form
          onSubmit={handleAdd}
          className="p-3.5 border-b border-slate-100 bg-blue-50/40 shrink-0 space-y-2"
        >
          <div className="flex gap-2">
            <input
              type="text"
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Add participant name (saves in Expectation)..."
              maxLength={120}
              className="flex-1 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs sm:text-sm outline-none focus:border-blue-600 focus:ring-3 focus:ring-blue-600/10"
            />
            <button
              type="submit"
              disabled={adding || !newName.trim()}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-45 text-white px-3.5 py-2 text-xs font-semibold shadow-sm cursor-pointer shrink-0"
            >
              {adding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Add
            </button>
          </div>
          <input
            type="text"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Optional note (phone, village, age...)"
            className="w-full rounded-lg border border-slate-200 bg-white/90 px-2.5 py-1 text-[11px] outline-none focus:border-blue-500"
          />
        </form>

        {/* Mini Totals Strip */}
        <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-2 text-[10.5px] shrink-0 flex-wrap">
          <div className="flex items-center gap-2.5 font-bold tabular-nums">
            <span className="text-slate-700">Exp: {activeItems.length}</span>
            <span className="text-emerald-700">Conf: {confirmedCount}</span>
            <span className="text-emerald-700">✓ {attendedCount}</span>
            <span className="text-rose-600">✕ {absentCount}</span>
          </div>
          {removedItems.length > 0 && (
            <button
              onClick={() => setShowRemoved((v) => !v)}
              className={`font-semibold px-2 py-0.5 rounded-lg transition cursor-pointer ${
                showRemoved ? 'bg-rose-100 text-rose-700' : 'text-rose-600 hover:bg-rose-50'
              }`}
            >
              {showRemoved ? 'Hide' : 'Show'} Removed ({removedItems.length})
            </button>
          )}
        </div>

        {/* Participant List */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2 custom-scroll">
          {visibleItems.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-xs font-semibold text-slate-500">No names added yet.</p>
            </div>
          ) : (
            visibleItems.map((p, idx) => {
              const isEditing = editingId === p.id;
              return (
                <div
                  key={p.id}
                  className={`rounded-xl border p-2.5 transition ${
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
                        className="w-full rounded-lg border border-blue-400 px-2.5 py-1 text-xs outline-none"
                      />
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          placeholder="Note"
                          className="flex-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] outline-none"
                        />
                        <select
                          value={editGroupId}
                          onChange={(e) => setEditGroupId(e.target.value)}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] bg-white outline-none"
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
                          className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={saveEdit}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          <Check className="w-3 h-3" /> Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {!p.isRemoved && (
                            <span className="text-[10px] font-bold text-slate-400 tabular-nums">
                              {idx + 1}.
                            </span>
                          )}
                          <p
                            className={`text-xs sm:text-sm font-bold truncate ${
                              p.isRemoved ? 'line-through text-rose-800/80' : 'text-slate-900'
                            }`}
                          >
                            {p.name}
                          </p>
                          {!p.isRemoved && p.confirmStatus === 'confirmed' && (
                            <span className="rounded bg-emerald-100 text-emerald-800 px-1.5 py-0 text-[9px] font-bold">
                              Confirmed
                            </span>
                          )}
                          {!p.isRemoved && p.confirmStatus === 'declined' && (
                            <span className="rounded bg-rose-100 text-rose-700 px-1.5 py-0 text-[9px] font-bold">
                              No
                            </span>
                          )}
                        </div>
                        {p.note && <p className="text-[11px] text-slate-500 mt-0.5">{p.note}</p>}

                        {/* Audit Stamps */}
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-1.5 py-0 text-[9px] font-medium text-slate-600">
                            <UserCheck className="w-2.5 h-2.5" />
                            {getShortName(p.createdBy?.name)} · {formatTimestamp(p.createdAt)}
                          </span>
                          {p.confirmUpdatedBy && p.confirmStatus && (
                            <span className="rounded-full bg-amber-50 border border-amber-200 px-1.5 py-0 text-[9px] font-medium text-amber-800">
                              Conf: {getShortName(p.confirmUpdatedBy.name)}
                            </span>
                          )}
                          {p.reportUpdatedBy && p.reportStatus && (
                            <span
                              className={`rounded-full border px-1.5 py-0 text-[9px] font-semibold ${
                                p.reportStatus === 'attended'
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : 'bg-rose-50 border-rose-200 text-rose-700'
                              }`}
                            >
                              {p.reportStatus === 'attended' ? '✓' : '✕'}{' '}
                              {getShortName(p.reportUpdatedBy.name)}
                            </span>
                          )}
                          {p.isRemoved && p.removedBy && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 px-1.5 py-0 text-[9px] font-semibold text-rose-800">
                              <UserX className="w-2.5 h-2.5" />
                              Removed: {getShortName(p.removedBy.name)}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Stage Status Toggles + Edit/Delete */}
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        {!p.isRemoved && effectivePhase === 'confirmation' && (
                          <div className="flex items-center gap-1" title="Confirmation status">
                            <button
                              type="button"
                              onClick={() =>
                                onSetConfirm(
                                  p.id,
                                  p.confirmStatus === 'confirmed' ? null : 'confirmed'
                                )
                              }
                              title="Confirm"
                              className={`w-7 h-7 rounded-lg flex items-center justify-center border transition cursor-pointer ${
                                p.confirmStatus === 'confirmed'
                                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                                  : 'bg-white border-emerald-300 text-emerald-600 hover:bg-emerald-50'
                              }`}
                            >
                              <Check className="w-4 h-4 stroke-[2.75]" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onSetConfirm(
                                  p.id,
                                  p.confirmStatus === 'declined' ? null : 'declined'
                                )
                              }
                              title="Not Confirmed"
                              className={`w-7 h-7 rounded-lg flex items-center justify-center border transition cursor-pointer ${
                                p.confirmStatus === 'declined'
                                  ? 'bg-rose-600 border-rose-600 text-white shadow-sm'
                                  : 'bg-white border-rose-300 text-rose-600 hover:bg-rose-50'
                              }`}
                            >
                              <X className="w-4 h-4 stroke-[2.75]" />
                            </button>
                          </div>
                        )}

                        {!p.isRemoved && effectivePhase === 'report' && (
                          <div className="flex items-center gap-1" title="Report attendance">
                            <button
                              type="button"
                              onClick={() =>
                                onSetReport(
                                  p.id,
                                  p.reportStatus === 'attended' ? null : 'attended'
                                )
                              }
                              title="Attend"
                              className={`w-7 h-7 rounded-lg flex items-center justify-center border transition cursor-pointer ${
                                p.reportStatus === 'attended'
                                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                                  : 'bg-white border-emerald-300 text-emerald-600 hover:bg-emerald-50'
                              }`}
                            >
                              <Check className="w-4 h-4 stroke-[2.75]" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onSetReport(
                                  p.id,
                                  p.reportStatus === 'absent' ? null : 'absent'
                                )
                              }
                              title="Absent"
                              className={`w-7 h-7 rounded-lg flex items-center justify-center border transition cursor-pointer ${
                                p.reportStatus === 'absent'
                                  ? 'bg-rose-600 border-rose-600 text-white shadow-sm'
                                  : 'bg-white border-rose-300 text-rose-600 hover:bg-rose-50'
                              }`}
                            >
                              <X className="w-4 h-4 stroke-[2.75]" />
                            </button>
                          </div>
                        )}

                        <div className="flex items-center gap-0.5">
                          {p.isRemoved ? (
                            <button
                              onClick={() => onSetRemoved(p.id, false)}
                              className="inline-flex items-center gap-1 rounded-lg bg-white border border-emerald-200 px-2 py-1 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" /> Restore
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={() => startEdit(p)}
                                title="Edit"
                                className="p-1 rounded-lg text-slate-400 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => onSetRemoved(p.id, true)}
                                title="Remove"
                                className="p-1 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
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
