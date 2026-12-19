import { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  BarChart3,
  Calendar,
  Download,
  Filter,
  LayoutGrid,
  Layers,
  List,
  MapPin,
  Pencil,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  Table2,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AgeGroup, ChurchEvent, Incharge, Participant, StatusFilter, ViewMode } from '../types';
import {
  addIncharge,
  addParticipant,
  deleteEventPermanently,
  setInchargeRemoved,
  setParticipantRemoved,
  updateEventAgeGroups,
  updateEventMetadata,
  updateIncharge,
  updateParticipant,
} from '../services/firestoreService';
import { exportEventSummaryCsv } from '../utils/exportCsv';
import { formatEventDate, formatTimestamp, getShortName } from '../utils/format';
import { AgeGroupModal } from './AgeGroupModal';
import { CellDrawerModal } from './CellDrawerModal';
import { EventFormModal } from './EventFormModal';
import { InchargeModal } from './InchargeModal';

interface EventWorkspaceProps {
  event: ChurchEvent;
  incharges: Incharge[];
  participants: Participant[];
  currentUser: User;
  isAdmin: boolean;
  onBack: () => void;
  onShare: (event: ChurchEvent) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function EventWorkspace({
  event,
  incharges,
  participants,
  currentUser,
  isAdmin,
  onBack,
  onShare,
  onToast,
}: EventWorkspaceProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [inchargeFilter, setInchargeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');

  // Modals
  const [showAgeGroupsModal, setShowAgeGroupsModal] = useState(false);
  const [showEditEventModal, setShowEditEventModal] = useState(false);
  const [showInchargeModal, setShowInchargeModal] = useState(false);
  const [editingIncharge, setEditingIncharge] = useState<Incharge | null>(null);
  const [activeCell, setActiveCell] = useState<{ inchargeId: string; ageGroupId: string } | null>(
    null
  );

  // Quick inline input state for table cells
  const [quickAddCell, setQuickAddCell] = useState<string | null>(null);
  const [quickAddValue, setQuickAddValue] = useState('');

  const canManageEvent = isAdmin || event.createdBy?.uid === currentUser.uid;

  const sortedGroups = useMemo(
    () => [...(event.ageGroups || [])].sort((a, b) => a.order - b.order),
    [event.ageGroups]
  );

  const visibleGroups = useMemo(
    () => (groupFilter === 'ALL' ? sortedGroups : sortedGroups.filter((g) => g.id === groupFilter)),
    [sortedGroups, groupFilter]
  );

  const sortedIncharges = useMemo(
    () =>
      [...incharges].sort((a, b) => {
        if (a.isRemoved !== b.isRemoved) return a.isRemoved ? 1 : -1;
        return (a.order ?? 0) - (b.order ?? 0);
      }),
    [incharges]
  );

  const activeIncharges = useMemo(
    () => sortedIncharges.filter((i) => !i.isRemoved),
    [sortedIncharges]
  );

  const activeParticipants = useMemo(
    () => participants.filter((p) => !p.isRemoved),
    [participants]
  );

  const removedParticipantsCount = participants.length - activeParticipants.length;

  // Lookup maps
  const inchargeMap = useMemo(() => new Map(incharges.map((i) => [i.id, i])), [incharges]);
  const groupMap = useMemo(() => new Map(sortedGroups.map((g) => [g.id, g])), [sortedGroups]);

  // Totals (always computed from ACTIVE participants & ACTIVE incharges so removed never inflates count)
  const countsByGroup = useMemo(() => {
    const counts: Record<string, number> = {};
    sortedGroups.forEach((g) => (counts[g.id] = 0));
    const activeIncIds = new Set(activeIncharges.map((i) => i.id));
    for (const p of activeParticipants) {
      if (!activeIncIds.has(p.inchargeId)) continue;
      if (counts[p.ageGroupId] !== undefined) {
        counts[p.ageGroupId]++;
      }
    }
    return counts;
  }, [sortedGroups, activeIncharges, activeParticipants]);

  const countsByIncharge = useMemo(() => {
    const counts: Record<string, number> = {};
    const validGroupIds = new Set(sortedGroups.map((g) => g.id));
    for (const inc of incharges) counts[inc.id] = 0;
    for (const p of activeParticipants) {
      if (!validGroupIds.has(p.ageGroupId)) continue;
      counts[p.inchargeId] = (counts[p.inchargeId] || 0) + 1;
    }
    return counts;
  }, [incharges, sortedGroups, activeParticipants]);

  const grandTotal = useMemo(
    () => Object.values(countsByGroup).reduce((sum, n) => sum + n, 0),
    [countsByGroup]
  );

  const q = search.trim().toLowerCase();

  // Cell participants matching search & status filter
  const getCellParticipants = (inchargeId: string, ageGroupId: string) =>
    participants
      .filter((p) => {
        if (p.inchargeId !== inchargeId || p.ageGroupId !== ageGroupId) return false;
        if (statusFilter === 'active' && p.isRemoved) return false;
        if (statusFilter === 'removed' && !p.isRemoved) return false;
        if (!q) return true;
        const incName = inchargeMap.get(inchargeId)?.name?.toLowerCase() || '';
        return (
          p.name.toLowerCase().includes(q) ||
          p.note?.toLowerCase().includes(q) ||
          incName.includes(q) ||
          p.createdBy?.name?.toLowerCase().includes(q) ||
          p.removedBy?.name?.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.isRemoved !== b.isRemoved) return a.isRemoved ? 1 : -1;
        return (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0);
      });

  const filteredIncharges = useMemo(() => {
    return sortedIncharges.filter((inc) => {
      if (statusFilter === 'active' && inc.isRemoved) return false;
      if (inchargeFilter !== 'ALL' && inc.id !== inchargeFilter) return false;
      if (!q) return true;
      if (inc.name.toLowerCase().includes(q) || inc.notes?.toLowerCase().includes(q)) return true;
      return participants.some(
        (p) =>
          p.inchargeId === inc.id &&
          (p.name.toLowerCase().includes(q) ||
            p.createdBy?.name?.toLowerCase().includes(q) ||
            p.removedBy?.name?.toLowerCase().includes(q))
      );
    });
  }, [sortedIncharges, statusFilter, inchargeFilter, q, participants]);

  const flatParticipants = useMemo(() => {
    return participants
      .filter((p) => {
        if (statusFilter === 'active' && p.isRemoved) return false;
        if (statusFilter === 'removed' && !p.isRemoved) return false;
        if (groupFilter !== 'ALL' && p.ageGroupId !== groupFilter) return false;
        if (inchargeFilter !== 'ALL' && p.inchargeId !== inchargeFilter) return false;
        if (!q) return true;
        const incName = inchargeMap.get(p.inchargeId)?.name?.toLowerCase() || '';
        const grpName = groupMap.get(p.ageGroupId)?.label?.toLowerCase() || '';
        return (
          p.name.toLowerCase().includes(q) ||
          p.note?.toLowerCase().includes(q) ||
          incName.includes(q) ||
          grpName.includes(q) ||
          p.createdBy?.name?.toLowerCase().includes(q) ||
          p.removedBy?.name?.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
  }, [participants, statusFilter, groupFilter, inchargeFilter, q, inchargeMap, groupMap]);

  // Actions
  const handleAddIncharge = async (name: string, notes: string) => {
    try {
      if (editingIncharge) {
        await updateIncharge(event.id, editingIncharge.id, currentUser, name, notes);
        onToast('Incharge updated');
      } else {
        await addIncharge(event.id, currentUser, name, notes, incharges.length);
        onToast(`Added "${name.trim()}"`);
      }
    } catch {
      onToast('Could not save incharge', 'error');
    }
  };

  const handleToggleInchargeRemoved = async (inc: Incharge, remove: boolean) => {
    if (
      remove &&
      !window.confirm(`Remove incharge "${inc.name}" from active totals? Their names remain preserved with your stamp.`)
    ) {
      return;
    }
    try {
      await setInchargeRemoved(event.id, inc.id, currentUser, remove);
      onToast(remove ? 'Incharge removed' : 'Incharge restored');
    } catch {
      onToast('Could not update incharge', 'error');
    }
  };

  const handleAddParticipant = async (
    inchargeId: string,
    ageGroupId: string,
    name: string,
    note = ''
  ) => {
    try {
      await addParticipant(event.id, currentUser, inchargeId, ageGroupId, name, note);
    } catch {
      onToast('Could not add participant', 'error');
    }
  };

  const handleQuickAddSubmit = async (inchargeId: string, ageGroupId: string) => {
    const trimmed = quickAddValue.trim();
    if (!trimmed) {
      setQuickAddCell(null);
      return;
    }
    setQuickAddValue('');
    await handleAddParticipant(inchargeId, ageGroupId, trimmed);
    onToast(`Added ${trimmed}`);
  };

  const handleUpdateParticipant = async (
    participantId: string,
    name: string,
    note: string,
    ageGroupId?: string
  ) => {
    try {
      await updateParticipant(event.id, participantId, currentUser, name, note, ageGroupId);
      onToast('Name updated');
    } catch {
      onToast('Could not update name', 'error');
    }
  };

  const handleSetParticipantRemoved = async (participantId: string, removed: boolean) => {
    try {
      await setParticipantRemoved(event.id, participantId, currentUser, removed);
      onToast(removed ? 'Removed with stamp' : 'Restored participant');
    } catch {
      onToast('Could not update participant', 'error');
    }
  };

  const handleSaveAgeGroups = async (groups: AgeGroup[]) => {
    try {
      await updateEventAgeGroups(event.id, currentUser, groups);
      onToast('Age groups updated live');
    } catch {
      onToast('Could not update age groups', 'error');
    }
  };

  const handleArchiveToggle = async () => {
    try {
      await updateEventMetadata(event.id, currentUser, { isArchived: !event.isArchived });
      onToast(event.isArchived ? 'Event restored' : 'Event archived');
    } catch {
      onToast('Could not update event', 'error');
    }
  };

  const handleDeleteEvent = async () => {
    if (!window.confirm(`Permanently delete "${event.title}"?`)) return;
    try {
      await deleteEventPermanently(event.id);
      onToast('Event deleted');
      onBack();
    } catch {
      onToast('Could not delete event', 'error');
    }
  };

  const drawerIncharge = activeCell ? inchargeMap.get(activeCell.inchargeId) || null : null;
  const drawerAgeGroup = activeCell ? groupMap.get(activeCell.ageGroupId) || null : null;

  return (
    <div className="max-w-[1600px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-5 animate-fade-in">
      {/* Top Event Header */}
      <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <button
              onClick={onBack}
              className="no-print mt-0.5 p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 shrink-0 cursor-pointer"
              title="Back to Events"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="rounded-full bg-blue-50 text-blue-800 px-2.5 py-0.5 text-[11px] font-bold">
                  {event.category}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[11px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Sync
                </span>
                {event.isArchived && (
                  <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[11px] font-bold">
                    Archived
                  </span>
                )}
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight break-words">
                {event.title}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  {formatEventDate(event.date)}
                </span>
                {event.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {event.location}
                  </span>
                )}
                <span>
                  Created by <strong className="text-slate-700">{event.createdBy?.name}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => onShare(event)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1e3a8a] to-[#2563eb] hover:from-[#172d75] hover:to-[#1d4ed8] text-white px-3.5 py-2.5 text-xs font-semibold shadow-sm cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              Share / QR
            </button>
            <button
              onClick={() => setShowAgeGroupsModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 px-3.5 py-2.5 text-xs font-semibold cursor-pointer"
            >
              <Layers className="w-4 h-4 text-indigo-600" />
              Age Groups ({sortedGroups.length})
            </button>
            <button
              onClick={() => exportEventSummaryCsv(event, incharges, participants)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-3 py-2.5 text-xs font-semibold cursor-pointer"
              title="Export CSV"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">CSV</span>
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 p-2.5 text-xs font-semibold cursor-pointer"
              title="Print report"
            >
              <Printer className="w-4 h-4" />
            </button>
            {canManageEvent && (
              <>
                <button
                  onClick={() => setShowEditEventModal(true)}
                  className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                  title="Edit event details"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={handleArchiveToggle}
                  className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-amber-50 text-slate-600 hover:text-amber-700 cursor-pointer"
                  title={event.isArchived ? 'Unarchive' : 'Archive'}
                >
                  <Archive className="w-4 h-4" />
                </button>
                <button
                  onClick={handleDeleteEvent}
                  className="p-2.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 cursor-pointer"
                  title="Delete event"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-gradient-to-br from-[#0f235c] to-[#1e3a8a] text-white px-4 py-3.5 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-200">
              Grand Total
            </p>
            <p className="font-display text-3xl font-extrabold tabular-nums mt-0.5 leading-none">
              {grandTotal}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 px-4 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Incharges
            </p>
            <p className="font-display text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5 leading-none">
              {activeIncharges.length}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 px-4 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Age Groups
            </p>
            <p className="font-display text-2xl font-extrabold text-indigo-700 tabular-nums mt-0.5 leading-none">
              {sortedGroups.length}
            </p>
          </div>
          <button
            onClick={() => setStatusFilter((v) => (v === 'removed' ? 'active' : 'removed'))}
            className={`text-left rounded-2xl border px-4 py-3.5 transition cursor-pointer ${
              statusFilter === 'removed'
                ? 'bg-rose-50 border-rose-300'
                : 'bg-slate-50 border-slate-200/80 hover:border-rose-200'
            }`}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-600">
              Removed Entries
            </p>
            <p className="font-display text-2xl font-extrabold text-rose-700 tabular-nums mt-0.5 leading-none">
              {removedParticipantsCount}
            </p>
          </button>
        </div>
      </div>

      {/* Controls & View Switcher */}
      <div className="no-print rounded-2xl bg-white border border-slate-200/80 shadow-sm p-3 sm:p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Search & Filters */}
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, incharge, or stamp..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pl-9 pr-3 py-2 text-xs sm:text-sm outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
            />
          </div>

          <div className="flex items-center gap-1.5 text-slate-500">
            <Filter className="w-3.5 h-3.5 hidden sm:block" />
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600"
            >
              <option value="ALL">All Age Groups</option>
              {sortedGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label} ({countsByGroup[g.id] || 0})
                </option>
              ))}
            </select>
          </div>

          <select
            value={inchargeFilter}
            onChange={(e) => setInchargeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600"
          >
            <option value="ALL">All Incharges</option>
            {sortedIncharges.map((inc) => (
              <option key={inc.id} value={inc.id}>
                {inc.name} ({countsByIncharge[inc.id] || 0})
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600"
          >
            <option value="active">Active Only</option>
            <option value="all">Active + Removed</option>
            <option value="removed">Removed Only</option>
          </select>
        </div>

        {/* View switcher + Add Incharge */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: 'table', label: 'Table', icon: Table2 },
                { id: 'list', label: 'List', icon: List },
                { id: 'grid', label: 'Grid', icon: LayoutGrid },
                { id: 'summary', label: 'Summary', icon: BarChart3 },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setViewMode(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    viewMode === item.id
                      ? 'bg-white text-blue-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            onClick={() => {
              setEditingIncharge(null);
              setShowInchargeModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-bold shadow-sm transition cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Add Incharge
          </button>
        </div>
      </div>

      {/* ===== VIEW 1: TABLE (STICKY LEFT INCHARGE, SCROLLABLE AGE GROUPS) ===== */}
      {viewMode === 'table' && (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
          {filteredIncharges.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3">
                <UserPlus className="w-7 h-7" />
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                {incharges.length === 0 ? 'Add the first Incharge leader' : 'No matching incharges'}
              </h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                Each leader adds their name as a row, then adds participant names inside each age group column.
              </p>
              {incharges.length === 0 && (
                <button
                  onClick={() => {
                    setEditingIncharge(null);
                    setShowInchargeModal(true);
                  }}
                  className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 text-sm font-bold cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  Add My Name as Incharge
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[68vh] custom-scroll print-reset">
              <table className="w-full border-separate border-spacing-0 text-left">
                <thead>
                  <tr>
                    {/* Sticky Top-Left Incharge Header */}
                    <th className="sticky top-0 left-0 z-30 min-w-[165px] max-w-[200px] sm:min-w-[210px] bg-[#0f235c] text-white px-4 py-3.5 text-xs font-bold uppercase tracking-wider border-b border-blue-950 sticky-col-shadow">
                      Incharge Name
                    </th>

                    {/* Scrollable Age Group Headers */}
                    {visibleGroups.map((g) => (
                      <th
                        key={g.id}
                        className="sticky top-0 z-20 min-w-[185px] max-w-[230px] bg-slate-50 px-3.5 py-3 border-b border-r border-slate-200 align-bottom"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: g.color }}
                            />
                            <span className="text-xs font-bold text-slate-800 truncate">
                              {g.label}
                            </span>
                          </div>
                          <span
                            className="rounded-full px-2 py-0.5 text-[11px] font-extrabold text-white tabular-nums shrink-0"
                            style={{ backgroundColor: g.color }}
                          >
                            {countsByGroup[g.id] || 0}
                          </span>
                        </div>
                      </th>
                    ))}

                    {/* Sticky Right Row Total Header */}
                    <th className="sticky top-0 sm:right-0 z-30 min-w-[92px] bg-blue-50 text-blue-950 px-3.5 py-3.5 text-center text-xs font-extrabold uppercase tracking-wider border-b border-blue-200 sticky-col-right-shadow">
                      Total
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredIncharges.map((inc) => {
                    const incTotal = countsByIncharge[inc.id] || 0;
                    return (
                      <tr
                        key={inc.id}
                        className={`group ${inc.isRemoved ? 'bg-rose-50/40' : 'bg-white'}`}
                      >
                        {/* Sticky Left Incharge Name Cell */}
                        <td
                          className={`sticky left-0 z-10 px-3.5 py-3 border-b border-r border-slate-200 align-top sticky-col-shadow ${
                            inc.isRemoved
                              ? 'bg-rose-50'
                              : 'bg-white group-hover:bg-blue-50/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <div className="min-w-0">
                              <p
                                className={`text-sm font-bold leading-snug break-words ${
                                  inc.isRemoved ? 'line-through text-rose-800' : 'text-slate-900'
                                }`}
                              >
                                {inc.name}
                              </p>
                              {inc.notes && (
                                <p className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[155px]">
                                  {inc.notes}
                                </p>
                              )}
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                <span className="inline-flex items-center gap-0.5 text-[9.5px] font-medium text-slate-500 bg-slate-100 rounded px-1.5 py-0.5">
                                  by {getShortName(inc.createdBy?.name)}
                                </span>
                                {inc.isRemoved && inc.removedBy && (
                                  <span className="inline-flex items-center gap-0.5 text-[9.5px] font-semibold text-rose-700 bg-rose-100 rounded px-1.5 py-0.5">
                                    removed by {getShortName(inc.removedBy.name)}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="no-print flex flex-col gap-0.5 shrink-0 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 transition">
                              {inc.isRemoved ? (
                                <button
                                  onClick={() => handleToggleInchargeRemoved(inc, false)}
                                  className="p-1 rounded-md text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                                  title="Restore incharge"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <>
                                  <button
                                    onClick={() => {
                                      setEditingIncharge(inc);
                                      setShowInchargeModal(true);
                                    }}
                                    className="p-1 rounded-md text-slate-400 hover:bg-blue-100 hover:text-blue-700 cursor-pointer"
                                    title="Edit incharge"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleToggleInchargeRemoved(inc, true)}
                                    className="p-1 rounded-md text-slate-400 hover:bg-rose-100 hover:text-rose-600 cursor-pointer"
                                    title="Remove incharge"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Scrollable Age Group Cells */}
                        {visibleGroups.map((g) => {
                          const cellItems = getCellParticipants(inc.id, g.id);
                          const activeCellCount = activeParticipants.filter(
                            (p) => p.inchargeId === inc.id && p.ageGroupId === g.id
                          ).length;
                          const cellKey = `${inc.id}__${g.id}`;
                          const isQuickAdding = quickAddCell === cellKey;
                          const previewItems = cellItems.slice(0, 3);
                          const extraCount = cellItems.length - previewItems.length;

                          return (
                            <td
                              key={g.id}
                              className="px-2.5 py-2.5 border-b border-r border-slate-100 align-top hover:bg-blue-50/20 transition"
                            >
                              <div className="flex flex-col gap-1.5 min-h-[76px]">
                                {/* Top count & expand */}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveCell({ inchargeId: inc.id, ageGroupId: g.id })
                                  }
                                  className="flex items-center justify-between gap-1 text-left cursor-pointer group/count"
                                >
                                  <span
                                    className={`inline-flex items-center justify-center rounded-lg px-2 py-0.5 text-xs font-extrabold tabular-nums ${
                                      activeCellCount > 0
                                        ? 'text-white'
                                        : 'bg-slate-100 text-slate-500'
                                    }`}
                                    style={
                                      activeCellCount > 0 ? { backgroundColor: g.color } : undefined
                                    }
                                  >
                                    {activeCellCount}
                                  </span>
                                  <span className="text-[10px] font-semibold text-blue-700 opacity-0 group-hover/count:opacity-100 transition">
                                    Manage
                                  </span>
                                </button>

                                {/* Participant Name Chips */}
                                {previewItems.length > 0 && (
                                  <div className="flex flex-col gap-1">
                                    {previewItems.map((p) => (
                                      <div
                                        key={p.id}
                                        onClick={() =>
                                          setActiveCell({ inchargeId: inc.id, ageGroupId: g.id })
                                        }
                                        className={`flex items-center justify-between gap-1 rounded-lg px-2 py-1 text-[11px] border cursor-pointer ${
                                          p.isRemoved
                                            ? 'bg-rose-50 border-rose-200 text-rose-800/80'
                                            : 'bg-slate-50 border-slate-200/70 text-slate-800 hover:border-blue-300'
                                        }`}
                                      >
                                        <span
                                          className={`font-medium truncate ${
                                            p.isRemoved ? 'line-through' : ''
                                          }`}
                                          title={`${p.name} — Added by ${p.createdBy?.name}${
                                            p.isRemoved && p.removedBy
                                              ? ` | Removed by ${p.removedBy.name}`
                                              : ''
                                          }`}
                                        >
                                          {p.name}
                                        </span>
                                        <span
                                          className={`text-[9px] shrink-0 px-1 rounded ${
                                            p.isRemoved
                                              ? 'bg-rose-200/80 text-rose-800 font-semibold'
                                              : 'text-slate-400'
                                          }`}
                                        >
                                          {p.isRemoved
                                            ? `✕ ${getShortName(p.removedBy?.name).split(' ')[0]}`
                                            : getShortName(p.createdBy?.name).split(' ')[0]}
                                        </span>
                                      </div>
                                    ))}
                                    {extraCount > 0 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setActiveCell({ inchargeId: inc.id, ageGroupId: g.id })
                                        }
                                        className="text-[10px] font-bold text-blue-700 hover:underline text-left pl-1 cursor-pointer"
                                      >
                                        +{extraCount} more name{extraCount === 1 ? '' : 's'}
                                      </button>
                                    )}
                                  </div>
                                )}

                                {/* Quick inline Add New Name */}
                                {!inc.isRemoved && (
                                  <div className="no-print mt-auto pt-0.5">
                                    {isQuickAdding ? (
                                      <div className="flex gap-1">
                                        <input
                                          type="text"
                                          autoFocus
                                          value={quickAddValue}
                                          onChange={(e) => setQuickAddValue(e.target.value)}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              e.preventDefault();
                                              handleQuickAddSubmit(inc.id, g.id);
                                            } else if (e.key === 'Escape') {
                                              setQuickAddCell(null);
                                              setQuickAddValue('');
                                            }
                                          }}
                                          onBlur={() => {
                                            if (!quickAddValue.trim()) setQuickAddCell(null);
                                          }}
                                          placeholder="Type name..."
                                          className="w-full min-w-0 rounded-lg border border-blue-400 bg-white px-2 py-1 text-[11px] outline-none focus:ring-2 focus:ring-blue-500/20"
                                        />
                                        <button
                                          type="button"
                                          onMouseDown={(e) => e.preventDefault()}
                                          onClick={() => handleQuickAddSubmit(inc.id, g.id)}
                                          className="rounded-lg bg-blue-700 text-white px-2 py-1 text-[10px] font-bold cursor-pointer shrink-0"
                                        >
                                          Add
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setQuickAddCell(cellKey);
                                          setQuickAddValue('');
                                        }}
                                        className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/70 text-slate-500 hover:text-blue-700 px-2 py-1 text-[10.5px] font-semibold transition w-full justify-center cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                        Add New
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                          );
                        })}

                        {/* Sticky Right Incharge Row Total */}
                        <td
                          className={`sm:sticky sm:right-0 z-10 px-3 py-3 border-b border-blue-100 text-center align-middle sticky-col-right-shadow ${
                            inc.isRemoved ? 'bg-rose-50/80' : 'bg-blue-50/70'
                          }`}
                        >
                          <span className="font-display text-lg font-extrabold text-blue-950 tabular-nums">
                            {incTotal}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                {/* Sticky Bottom Totals Row */}
                <tfoot>
                  <tr>
                    <td className="sticky bottom-0 left-0 z-30 bg-[#0f235c] text-white px-4 py-3.5 text-xs font-extrabold uppercase tracking-wider sticky-col-shadow">
                      Age Group Total
                    </td>
                    {visibleGroups.map((g) => (
                      <td
                        key={g.id}
                        className="sticky bottom-0 z-20 bg-slate-100 border-t-2 border-slate-300 border-r border-slate-200 px-3.5 py-3 text-center"
                      >
                        <span
                          className="font-display text-lg font-extrabold tabular-nums"
                          style={{ color: g.color }}
                        >
                          {countsByGroup[g.id] || 0}
                        </span>
                      </td>
                    ))}
                    <td className="sticky bottom-0 sm:right-0 z-30 bg-amber-400 text-slate-950 px-3.5 py-3 text-center border-t-2 border-amber-500 sticky-col-right-shadow">
                      <span className="font-display text-xl font-extrabold tabular-nums">
                        {grandTotal}
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ===== VIEW 2: LIST VIEW (FULL AUDIT STAMPS) ===== */}
      {viewMode === 'list' && (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold">
              Showing {flatParticipants.length} participant record
              {flatParticipants.length === 1 ? '' : 's'}
            </span>
            <span className="font-bold text-blue-800 tabular-nums">Active Total: {grandTotal}</span>
          </div>
          {flatParticipants.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-500">
              No participants match the current filters.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {flatParticipants.map((p) => {
                const inc = inchargeMap.get(p.inchargeId);
                const grp = groupMap.get(p.ageGroupId);
                return (
                  <div
                    key={p.id}
                    className={`px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      p.isRemoved ? 'bg-rose-50/40' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-sm font-bold ${
                            p.isRemoved ? 'line-through text-rose-800' : 'text-slate-900'
                          }`}
                        >
                          {p.name}
                        </span>
                        {grp && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                            style={{ backgroundColor: grp.color }}
                          >
                            {grp.label}
                          </span>
                        )}
                        <span className="rounded-full bg-slate-100 text-slate-700 px-2 py-0.5 text-[10px] font-semibold">
                          Incharge: {inc?.name || 'Unknown'}
                        </span>
                      </div>
                      {p.note && <p className="text-xs text-slate-500 mt-0.5">{p.note}</p>}
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                          <UserCheck className="w-3 h-3" />
                          Added by {getShortName(p.createdBy?.name)} · {formatTimestamp(p.createdAt)}
                        </span>
                        {p.updatedBy && !p.isRemoved && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200/70 px-2 py-0.5 text-[10px] font-medium text-blue-800">
                            Edited by {getShortName(p.updatedBy.name)}
                          </span>
                        )}
                        {p.isRemoved && p.removedBy && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-200 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                            <UserX className="w-3 h-3" />
                            Removed by {getShortName(p.removedBy.name)} ·{' '}
                            {formatTimestamp(p.removedBy.at)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="no-print flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() =>
                          setActiveCell({ inchargeId: p.inchargeId, ageGroupId: p.ageGroupId })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Edit
                      </button>
                      {p.isRemoved ? (
                        <button
                          onClick={() => handleSetParticipantRemoved(p.id, false)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Restore
                        </button>
                      ) : (
                        <button
                          onClick={() => handleSetParticipantRemoved(p.id, true)}
                          className="p-1.5 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Remove"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===== VIEW 3: GRID VIEW (CARDS PER INCHARGE) ===== */}
      {viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredIncharges.length === 0 ? (
            <div className="col-span-full rounded-3xl bg-white border border-slate-200 py-14 text-center text-sm text-slate-500">
              No incharges yet. Click <strong>Add Incharge</strong> to begin.
            </div>
          ) : (
            filteredIncharges.map((inc) => {
              const incTotal = countsByIncharge[inc.id] || 0;
              return (
                <div
                  key={inc.id}
                  className={`rounded-3xl border shadow-sm p-5 flex flex-col gap-4 ${
                    inc.isRemoved
                      ? 'bg-rose-50/40 border-rose-200'
                      : 'bg-white border-slate-200/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3
                        className={`font-display text-lg font-bold truncate ${
                          inc.isRemoved ? 'line-through text-rose-800' : 'text-slate-900'
                        }`}
                      >
                        {inc.name}
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {inc.notes ? `${inc.notes} · ` : ''}Added by {getShortName(inc.createdBy?.name)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-blue-900 text-white px-3.5 py-1.5 text-center shrink-0">
                      <p className="text-[9px] uppercase font-bold text-blue-200 leading-none">
                        Total
                      </p>
                      <p className="font-display text-xl font-extrabold tabular-nums leading-tight">
                        {incTotal}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {visibleGroups.map((g) => {
                      const c = activeParticipants.filter(
                        (p) => p.inchargeId === inc.id && p.ageGroupId === g.id
                      ).length;
                      return (
                        <button
                          key={g.id}
                          onClick={() => setActiveCell({ inchargeId: inc.id, ageGroupId: g.id })}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-blue-50/70 hover:border-blue-300 px-3 py-2.5 text-left transition cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: g.color }}
                            />
                            <span className="text-[11px] font-semibold text-slate-700 truncate">
                              {g.label}
                            </span>
                          </div>
                          <span
                            className="text-sm font-extrabold tabular-nums shrink-0"
                            style={{ color: c > 0 ? g.color : '#94a3b8' }}
                          >
                            {c}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="no-print flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    {inc.isRemoved ? (
                      <button
                        onClick={() => handleToggleInchargeRemoved(inc, false)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Restore
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => {
                            setEditingIncharge(inc);
                            setShowInchargeModal(true);
                          }}
                          className="text-xs font-semibold text-slate-600 hover:text-blue-700 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleToggleInchargeRemoved(inc, true)}
                          className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ===== VIEW 4: SUMMARY / ANALYTICS ===== */}
      {viewMode === 'summary' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Age Group Breakdown */}
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">By Age Group</h3>
              <span className="text-xs font-bold text-slate-500 tabular-nums">
                Total: {grandTotal}
              </span>
            </div>
            <div className="space-y-3.5">
              {sortedGroups.map((g) => {
                const count = countsByGroup[g.id] || 0;
                const pct = grandTotal > 0 ? Math.round((count / grandTotal) * 100) : 0;
                return (
                  <div key={g.id}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-800">{g.label}</span>
                      <span className="font-bold text-slate-700 tabular-nums">
                        {count} <span className="text-slate-400 font-medium">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: g.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Incharge Breakdown */}
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">By Incharge Leader</h3>
              <span className="text-xs font-bold text-slate-500 tabular-nums">
                {activeIncharges.length} Leaders
              </span>
            </div>
            {activeIncharges.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No active incharges yet.</p>
            ) : (
              <div className="space-y-3.5">
                {[...activeIncharges]
                  .sort((a, b) => (countsByIncharge[b.id] || 0) - (countsByIncharge[a.id] || 0))
                  .map((inc) => {
                    const count = countsByIncharge[inc.id] || 0;
                    const pct = grandTotal > 0 ? Math.round((count / grandTotal) * 100) : 0;
                    return (
                      <div key={inc.id}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-800 truncate pr-2">
                            {inc.name}
                          </span>
                          <span className="font-bold text-blue-900 tabular-nums shrink-0">
                            {count} <span className="text-slate-400 font-medium">({pct}%)</span>
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#1e3a8a] to-[#3b82f6] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      <AgeGroupModal
        key={showAgeGroupsModal ? 'ag-open' : 'ag-closed'}
        open={showAgeGroupsModal}
        ageGroups={sortedGroups}
        countsByGroup={countsByGroup}
        onSave={handleSaveAgeGroups}
        onClose={() => setShowAgeGroupsModal(false)}
      />

      <EventFormModal
        key={showEditEventModal ? 'ev-open' : 'ev-closed'}
        open={showEditEventModal}
        editingEvent={event}
        onSubmit={async (payload) => {
          await updateEventMetadata(event.id, currentUser, payload);
          onToast('Event details updated');
        }}
        onClose={() => setShowEditEventModal(false)}
      />

      <InchargeModal
        key={`${showInchargeModal}-${editingIncharge?.id || 'new'}`}
        open={showInchargeModal}
        editingIncharge={editingIncharge}
        defaultName={editingIncharge ? undefined : currentUser.displayName || ''}
        onSubmit={handleAddIncharge}
        onClose={() => {
          setShowInchargeModal(false);
          setEditingIncharge(null);
        }}
      />

      <CellDrawerModal
        open={!!activeCell}
        incharge={drawerIncharge}
        ageGroup={drawerAgeGroup}
        allAgeGroups={sortedGroups}
        participants={participants}
        onAdd={handleAddParticipant}
        onUpdate={handleUpdateParticipant}
        onSetRemoved={handleSetParticipantRemoved}
        onClose={() => setActiveCell(null)}
      />
    </div>
  );
}
