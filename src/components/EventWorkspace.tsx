import { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  BarChart3,
  Calendar,
  Download,
  ExternalLink,
  Filter,
  FolderKanban,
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
import type {
  AgeGroup,
  ChurchEvent,
  Incharge,
  Participant,
  StatusFilter,
  SubPage,
  ViewMode,
} from '../types';
import {
  addIncharge,
  addParticipant,
  createSubPage,
  deleteEventPermanently,
  deleteSubPagePermanently,
  setInchargeRemoved,
  setParticipantRemoved,
  updateEventAgeGroups,
  updateEventMetadata,
  updateIncharge,
  updateParticipant,
  updateSubPageMetadata,
} from '../services/firestoreService';
import { computeGenderTotals } from '../utils/defaults';
import { exportEventSummaryCsv } from '../utils/exportCsv';
import { formatEventDate, formatTimestamp, getShortName } from '../utils/format';
import { AgeGroupModal } from './AgeGroupModal';
import { CellDrawerModal } from './CellDrawerModal';
import { EventFormModal } from './EventFormModal';
import { InchargeModal } from './InchargeModal';
import { SubPageFormModal } from './SubPageFormModal';

export interface SubPageData {
  incharges: Incharge[];
  participants: Participant[];
}

interface EventWorkspaceProps {
  event: ChurchEvent;
  subPages: SubPage[];
  visibleSubPages: SubPage[];
  activeSubPageId: string | null; // null = main page overview/direct
  isSubPageOnlyUser: boolean;
  subPageDataMap: Record<string, SubPageData>;
  incharges: Incharge[];
  participants: Participant[];
  categories: string[];
  onSaveCategories: (items: string[]) => Promise<void>;
  currentUser: User;
  displayName: string;
  isAdmin: boolean;
  onSelectSubPage: (subPageId: string | null) => void;
  onBack: () => void;
  onShare: (event: ChurchEvent, subPage?: SubPage | null) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function EventWorkspace({
  event,
  subPages,
  visibleSubPages,
  activeSubPageId,
  isSubPageOnlyUser,
  subPageDataMap,
  incharges,
  participants,
  categories,
  onSaveCategories,
  currentUser,
  displayName,
  isAdmin,
  onSelectSubPage,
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
  const [showSubPageModal, setShowSubPageModal] = useState(false);
  const [editingSubPage, setEditingSubPage] = useState<SubPage | null>(null);
  const [editingIncharge, setEditingIncharge] = useState<Incharge | null>(null);
  const [activeCell, setActiveCell] = useState<{ inchargeId: string; ageGroupId: string } | null>(
    null
  );

  // Quick inline input state for table cells
  const [quickAddCell, setQuickAddCell] = useState<string | null>(null);
  const [quickAddValue, setQuickAddValue] = useState('');

  const activeSubPage = useMemo(
    () => (activeSubPageId ? subPages.find((s) => s.id === activeSubPageId) || null : null),
    [activeSubPageId, subPages]
  );

  const canManageEvent = isAdmin || event.createdBy?.uid === currentUser.uid;
  const canManageActiveSubPage =
    canManageEvent || (activeSubPage && activeSubPage.createdBy?.uid === currentUser.uid);

  const scopeGroupsSource = activeSubPage?.ageGroups?.length
    ? activeSubPage.ageGroups
    : event.ageGroups || [];

  const sortedGroups = useMemo(
    () => [...scopeGroupsSource].sort((a, b) => a.order - b.order),
    [scopeGroupsSource]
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

  const inchargeMap = useMemo(() => new Map(incharges.map((i) => [i.id, i])), [incharges]);
  const groupMap = useMemo(() => new Map(sortedGroups.map((g) => [g.id, g])), [sortedGroups]);

  // Active scope counts
  const countsByGroup = useMemo(() => {
    const counts: Record<string, number> = {};
    sortedGroups.forEach((g) => (counts[g.id] = 0));
    const activeIncIds = new Set(activeIncharges.map((i) => i.id));
    for (const p of activeParticipants) {
      if (!activeIncIds.has(p.inchargeId)) continue;
      if (counts[p.ageGroupId] !== undefined) counts[p.ageGroupId]++;
    }
    return counts;
  }, [sortedGroups, activeIncharges, activeParticipants]);

  const genderTotals = useMemo(
    () => computeGenderTotals(sortedGroups, countsByGroup),
    [sortedGroups, countsByGroup]
  );

  const countsByIncharge = useMemo(() => {
    const counts: Record<string, { total: number; male: number; female: number }> = {};
    const validGroupMap = new Map(sortedGroups.map((g) => [g.id, g]));
    for (const inc of incharges) counts[inc.id] = { total: 0, male: 0, female: 0 };
    for (const p of activeParticipants) {
      const grp = validGroupMap.get(p.ageGroupId);
      if (!grp) continue;
      if (!counts[p.inchargeId]) counts[p.inchargeId] = { total: 0, male: 0, female: 0 };
      const single = computeGenderTotals([grp], { [grp.id]: 1 });
      counts[p.inchargeId].total += 1;
      counts[p.inchargeId].male += single.male;
      counts[p.inchargeId].female += single.female;
    }
    return counts;
  }, [incharges, sortedGroups, activeParticipants]);

  const grandTotal = genderTotals.total;

  // Sub-page rollup totals (for Main Page overview & tab count badges)
  const subPageStats = useMemo(() => {
    const stats: Record<
      string,
      { male: number; female: number; other: number; total: number; incharges: number }
    > = {};
    for (const sp of subPages) {
      const data = subPageDataMap[sp.id];
      const spGroups = sp.ageGroups?.length ? sp.ageGroups : event.ageGroups || [];
      if (!data) {
        stats[sp.id] = { male: 0, female: 0, other: 0, total: 0, incharges: 0 };
        continue;
      }
      const spActiveInc = data.incharges.filter((i) => !i.isRemoved);
      const spIncIds = new Set(spActiveInc.map((i) => i.id));
      const cMap: Record<string, number> = {};
      spGroups.forEach((g) => (cMap[g.id] = 0));
      for (const p of data.participants) {
        if (p.isRemoved || !spIncIds.has(p.inchargeId)) continue;
        if (cMap[p.ageGroupId] !== undefined) cMap[p.ageGroupId]++;
      }
      const gTot = computeGenderTotals(spGroups, cMap);
      stats[sp.id] = { ...gTot, incharges: spActiveInc.length };
    }
    return stats;
  }, [subPages, subPageDataMap, event.ageGroups]);

  // Combined rollup across ALL Sub Pages (+ direct Main Page entries when on Main Page)
  const combinedRollup = useMemo(() => {
    let male = 0;
    let female = 0;
    let other = 0;
    let total = 0;
    for (const sp of visibleSubPages) {
      const s = subPageStats[sp.id];
      if (!s) continue;
      male += s.male;
      female += s.female;
      other += s.other;
      total += s.total;
    }
    if (!activeSubPageId && !isSubPageOnlyUser) {
      male += genderTotals.male;
      female += genderTotals.female;
      other += genderTotals.other;
      total += genderTotals.total;
    }
    return { male, female, other, total };
  }, [visibleSubPages, subPageStats, activeSubPageId, isSubPageOnlyUser, genderTotals]);

  const showMainRollup = !activeSubPageId && !isSubPageOnlyUser && visibleSubPages.length > 0;
  const kpiTotals = showMainRollup ? combinedRollup : genderTotals;

  const q = search.trim().toLowerCase();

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

  // Actions (all scoped to activeSubPageId)
  const handleAddIncharge = async (name: string, notes: string) => {
    try {
      if (editingIncharge) {
        await updateIncharge(
          event.id,
          editingIncharge.id,
          currentUser,
          name,
          notes,
          activeSubPageId,
          displayName
        );
        onToast('Incharge updated');
      } else {
        await addIncharge(
          event.id,
          currentUser,
          name,
          notes,
          incharges.length,
          activeSubPageId,
          displayName
        );
        onToast(`Added "${name.trim()}"`);
      }
    } catch {
      onToast('Could not save incharge', 'error');
    }
  };

  const handleToggleInchargeRemoved = async (inc: Incharge, remove: boolean) => {
    if (
      remove &&
      !window.confirm(`Remove incharge "${inc.name}" from active totals? Names stay preserved with your stamp.`)
    ) {
      return;
    }
    try {
      await setInchargeRemoved(event.id, inc.id, currentUser, remove, activeSubPageId, displayName);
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
      await addParticipant(
        event.id,
        currentUser,
        inchargeId,
        ageGroupId,
        name,
        note,
        activeSubPageId,
        displayName
      );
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
      await updateParticipant(
        event.id,
        participantId,
        currentUser,
        name,
        note,
        ageGroupId,
        activeSubPageId,
        displayName
      );
      onToast('Name updated');
    } catch {
      onToast('Could not update name', 'error');
    }
  };

  const handleSetParticipantRemoved = async (participantId: string, removed: boolean) => {
    try {
      await setParticipantRemoved(
        event.id,
        participantId,
        currentUser,
        removed,
        activeSubPageId,
        displayName
      );
      onToast(removed ? 'Removed with stamp' : 'Restored participant');
    } catch {
      onToast('Could not update participant', 'error');
    }
  };

  const handleSaveAgeGroups = async (groups: AgeGroup[]) => {
    try {
      await updateEventAgeGroups(event.id, currentUser, groups, activeSubPageId, displayName);
      onToast('Age groups updated live');
    } catch {
      onToast('Could not update age groups', 'error');
    }
  };

  const handleCreateOrEditSubPage = async (payload: {
    title: string;
    location: string;
    locationUrl: string | null;
  }) => {
    try {
      if (editingSubPage) {
        await updateSubPageMetadata(event.id, editingSubPage.id, currentUser, payload, displayName);
        onToast('Sub page updated');
      } else {
        const id = await createSubPage(
          event.id,
          currentUser,
          {
            ...payload,
            ageGroups: event.ageGroups || [],
            order: subPages.length,
          },
          displayName
        );
        onToast(`Sub page "${payload.title}" created`);
        onSelectSubPage(id);
      }
    } catch {
      onToast('Could not save sub page', 'error');
    }
  };

  const handleDeleteSubPage = async (sp: SubPage) => {
    if (!window.confirm(`Delete sub page "${sp.title}"?`)) return;
    try {
      await deleteSubPagePermanently(event.id, sp.id);
      if (activeSubPageId === sp.id) onSelectSubPage(null);
      onToast('Sub page deleted');
    } catch {
      onToast('Could not delete sub page', 'error');
    }
  };

  const handleArchiveToggle = async () => {
    try {
      await updateEventMetadata(
        event.id,
        currentUser,
        { isArchived: !event.isArchived },
        displayName
      );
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

  const scopeTitle = activeSubPage ? `${event.title} — ${activeSubPage.title}` : event.title;
  const scopeLocation = activeSubPage?.location || event.location;
  const scopeLocationUrl = activeSubPage?.locationUrl || event.locationUrl;

  return (
    <div className="max-w-[1600px] mx-auto px-2.5 sm:px-5 py-3 sm:py-4 space-y-3 animate-fade-in">
      {/* Compact Header Card */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-3 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <button
              onClick={onBack}
              className="no-print mt-0.5 p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 shrink-0 cursor-pointer"
              title="Back to Events"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="rounded-full bg-blue-50 text-blue-800 px-2 py-0.5 text-[10px] font-bold">
                  {event.category}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[10px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live
                </span>
                {activeSubPage && (
                  <span className="rounded-full bg-indigo-100 text-indigo-800 px-2 py-0.5 text-[10px] font-bold">
                    Sub Page: {activeSubPage.title}
                  </span>
                )}
                {event.isArchived && (
                  <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                    Archived
                  </span>
                )}
              </div>
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight break-words mt-0.5 leading-tight">
                {scopeTitle}
              </h1>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-slate-400" />
                  {formatEventDate(event.date)}
                </span>
                {scopeLocation && (
                  scopeLocationUrl ? (
                    <a
                      href={scopeLocationUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-medium"
                    >
                      <MapPin className="w-3 h-3" />
                      {scopeLocation}
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      {scopeLocation}
                    </span>
                  )
                )}
                <span>
                  by <strong className="text-slate-700">{event.createdBy?.name}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Compact Action Buttons */}
          <div className="no-print flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              onClick={() => onShare(event, activeSubPage)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#1e3a8a] to-[#2563eb] hover:from-[#172d75] hover:to-[#1d4ed8] text-white px-3 py-1.5 text-[11px] font-semibold shadow-sm cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              {activeSubPage ? 'Sub QR' : 'Share / QR'}
            </button>
            <button
              onClick={() => setShowAgeGroupsModal(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              Groups ({sortedGroups.length})
            </button>
            <button
              onClick={() =>
                exportEventSummaryCsv(
                  { ...event, title: scopeTitle, ageGroups: sortedGroups },
                  incharges,
                  participants
                )
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
              title="Export CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">CSV</span>
            </button>
            <button
              onClick={() => window.print()}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
              title="Print"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
            {activeSubPage && canManageActiveSubPage && (
              <>
                <button
                  onClick={() => {
                    setEditingSubPage(activeSubPage);
                    setShowSubPageModal(true);
                  }}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                  title="Edit sub page"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDeleteSubPage(activeSubPage)}
                  className="p-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 cursor-pointer"
                  title="Delete sub page"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            {!activeSubPage && canManageEvent && (
              <>
                <button
                  onClick={() => setShowEditEventModal(true)}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                  title="Edit event"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleArchiveToggle}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-amber-50 text-slate-600 hover:text-amber-700 cursor-pointer"
                  title={event.isArchived ? 'Unarchive' : 'Archive'}
                >
                  <Archive className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleDeleteEvent}
                  className="p-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 cursor-pointer"
                  title="Delete event"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Sub Pages Tab Bar */}
        <div className="no-print flex items-center gap-1.5 overflow-x-auto pb-0.5 pt-2 border-t border-slate-100 custom-scroll">
          <FolderKanban className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-0.5" />
          {!isSubPageOnlyUser && (
            <button
              onClick={() => {
                setGroupFilter('ALL');
                setInchargeFilter('ALL');
                onSelectSubPage(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                !activeSubPageId
                  ? 'bg-[#0f235c] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
              }`}
            >
              Main Page
              <span
                className={`rounded-full px-1.5 py-0 text-[10px] tabular-nums ${
                  !activeSubPageId ? 'bg-amber-400 text-slate-950' : 'bg-white text-slate-800'
                }`}
              >
                {combinedRollup.total}
              </span>
            </button>
          )}

          {visibleSubPages.map((sp) => {
            const st = subPageStats[sp.id] || { total: 0, male: 0, female: 0 };
            const selected = activeSubPageId === sp.id;
            return (
              <button
                key={sp.id}
                onClick={() => {
                  setGroupFilter('ALL');
                  setInchargeFilter('ALL');
                  onSelectSubPage(sp.id);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                  selected
                    ? 'bg-indigo-700 text-white shadow-sm'
                    : 'bg-indigo-50/70 text-indigo-900 hover:bg-indigo-100 border border-indigo-100'
                }`}
              >
                <span>{sp.title}</span>
                <span
                  className={`rounded-full px-1.5 py-0 text-[10px] font-bold tabular-nums ${
                    selected ? 'bg-white/25 text-white' : 'bg-white text-indigo-800'
                  }`}
                >
                  {st.total}
                </span>
              </button>
            );
          })}

          {!isSubPageOnlyUser && (
            <button
              onClick={() => {
                setEditingSubPage(null);
                setShowSubPageModal(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-indigo-300 bg-white hover:bg-indigo-50 text-indigo-700 px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition cursor-pointer shrink-0"
            >
              <Plus className="w-3 h-3" />
              Add Sub Page
            </button>
          )}
        </div>

        {/* Compact KPI Strip with Grand, Male, Female Totals */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          <div className="rounded-xl bg-gradient-to-br from-[#0f235c] to-[#1e3a8a] text-white px-3 py-2">
            <p className="text-[9.5px] font-semibold uppercase tracking-wide text-blue-200">
              {showMainRollup ? 'All Total' : 'Total'}
            </p>
            <p className="font-display text-xl sm:text-2xl font-extrabold tabular-nums leading-tight">
              {kpiTotals.total}
            </p>
          </div>
          <div className="rounded-xl bg-sky-50 border border-sky-200/80 px-3 py-2">
            <p className="text-[9.5px] font-bold uppercase tracking-wide text-sky-700">Male</p>
            <p className="font-display text-xl sm:text-2xl font-extrabold text-sky-900 tabular-nums leading-tight">
              {kpiTotals.male}
            </p>
          </div>
          <div className="rounded-xl bg-pink-50 border border-pink-200/80 px-3 py-2">
            <p className="text-[9.5px] font-bold uppercase tracking-wide text-pink-700">Female</p>
            <p className="font-display text-xl sm:text-2xl font-extrabold text-pink-900 tabular-nums leading-tight">
              {kpiTotals.female}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2">
            <p className="text-[9.5px] font-semibold uppercase tracking-wide text-slate-500">
              Incharges
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold text-slate-900 tabular-nums leading-tight">
              {activeIncharges.length}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2">
            <p className="text-[9.5px] font-semibold uppercase tracking-wide text-slate-500">
              Groups
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold text-indigo-700 tabular-nums leading-tight">
              {sortedGroups.length}
            </p>
          </div>
          <button
            onClick={() => setStatusFilter((v) => (v === 'removed' ? 'active' : 'removed'))}
            className={`text-left rounded-xl border px-3 py-2 transition cursor-pointer ${
              statusFilter === 'removed'
                ? 'bg-rose-50 border-rose-300'
                : 'bg-slate-50 border-slate-200/80 hover:border-rose-200'
            }`}
          >
            <p className="text-[9.5px] font-semibold uppercase tracking-wide text-rose-600">
              Removed
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold text-rose-700 tabular-nums leading-tight">
              {removedParticipantsCount}
            </p>
          </button>
        </div>
      </div>

      {/* Main Page Sub Pages Rollup Summary */}
      {showMainRollup && (
        <div className="rounded-2xl bg-white border border-indigo-200/80 shadow-sm overflow-hidden">
          <div className="px-4 py-2.5 bg-indigo-50/70 border-b border-indigo-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-indigo-700" />
              <h2 className="font-display text-xs sm:text-sm font-bold text-indigo-950">
                Sub Pages Summary ({visibleSubPages.length})
              </h2>
            </div>
            <span className="text-[11px] font-bold text-indigo-900 tabular-nums">
              Combined: {combinedRollup.total} (M: {combinedRollup.male} · F: {combinedRollup.female})
            </span>
          </div>
          <div className="overflow-x-auto custom-scroll">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-2">Sub Page</th>
                  <th className="px-3 py-2 text-center text-sky-700">Male</th>
                  <th className="px-3 py-2 text-center text-pink-700">Female</th>
                  <th className="px-3 py-2 text-center">Other</th>
                  <th className="px-3 py-2 text-center text-blue-950">Total</th>
                  <th className="px-4 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleSubPages.map((sp) => {
                  const s = subPageStats[sp.id] || { male: 0, female: 0, other: 0, total: 0 };
                  return (
                    <tr key={sp.id} className="hover:bg-blue-50/30">
                      <td className="px-4 py-2 font-bold text-slate-900">
                        <button
                          onClick={() => onSelectSubPage(sp.id)}
                          className="hover:text-blue-700 hover:underline text-left cursor-pointer"
                        >
                          {sp.title}
                        </button>
                        {sp.location && (
                          <span className="block text-[10px] font-normal text-slate-500">
                            {sp.location}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center font-bold text-sky-800 tabular-nums">
                        {s.male}
                      </td>
                      <td className="px-3 py-2 text-center font-bold text-pink-800 tabular-nums">
                        {s.female}
                      </td>
                      <td className="px-3 py-2 text-center font-semibold text-slate-600 tabular-nums">
                        {s.other}
                      </td>
                      <td className="px-3 py-2 text-center font-extrabold text-blue-950 tabular-nums">
                        {s.total}
                      </td>
                      <td className="px-4 py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onSelectSubPage(sp.id)}
                            className="rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 px-2.5 py-1 text-[10.5px] font-semibold cursor-pointer"
                          >
                            Open
                          </button>
                          <button
                            onClick={() => onShare(event, sp)}
                            title="Sub Page QR & Link"
                            className="p-1 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {genderTotals.total > 0 && (
                  <tr className="bg-slate-50/50">
                    <td className="px-4 py-2 font-semibold text-slate-600">
                      Main Page Direct Entries
                    </td>
                    <td className="px-3 py-2 text-center font-bold text-sky-800 tabular-nums">
                      {genderTotals.male}
                    </td>
                    <td className="px-3 py-2 text-center font-bold text-pink-800 tabular-nums">
                      {genderTotals.female}
                    </td>
                    <td className="px-3 py-2 text-center font-semibold text-slate-600 tabular-nums">
                      {genderTotals.other}
                    </td>
                    <td className="px-3 py-2 text-center font-extrabold text-blue-950 tabular-nums">
                      {genderTotals.total}
                    </td>
                    <td />
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr className="bg-slate-900 text-white font-bold">
                  <td className="px-4 py-2 text-[11px] uppercase tracking-wider">
                    Grand Total (All)
                  </td>
                  <td className="px-3 py-2 text-center text-sky-300 tabular-nums">
                    {combinedRollup.male}
                  </td>
                  <td className="px-3 py-2 text-center text-pink-300 tabular-nums">
                    {combinedRollup.female}
                  </td>
                  <td className="px-3 py-2 text-center text-slate-300 tabular-nums">
                    {combinedRollup.other}
                  </td>
                  <td className="px-3 py-2 text-center text-amber-300 text-sm font-extrabold tabular-nums">
                    {combinedRollup.total}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Compact Toolbar */}
      <div className="no-print rounded-2xl bg-white border border-slate-200/80 shadow-sm p-2.5 flex flex-col xl:flex-row xl:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 flex-1">
          <div className="relative flex-1 min-w-[170px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, incharge, stamp..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white pl-8 pr-2.5 py-1.5 text-xs outline-none focus:border-blue-600"
            />
          </div>

          <Filter className="w-3.5 h-3.5 text-slate-400 hidden sm:block ml-0.5" />
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700 outline-none focus:border-blue-600"
          >
            <option value="ALL">All Groups</option>
            {sortedGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label} ({countsByGroup[g.id] || 0})
              </option>
            ))}
          </select>

          <select
            value={inchargeFilter}
            onChange={(e) => setInchargeFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700 outline-none focus:border-blue-600"
          >
            <option value="ALL">All Incharges</option>
            {sortedIncharges.map((inc) => (
              <option key={inc.id} value={inc.id}>
                {inc.name} ({countsByIncharge[inc.id]?.total || 0})
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700 outline-none focus:border-blue-600"
          >
            <option value="active">Active</option>
            <option value="all">All</option>
            <option value="removed">Removed</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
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
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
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
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-[11px] font-bold shadow-sm transition cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add Incharge
          </button>
        </div>
      </div>

      {/* ===== VIEW 1: COMPACT STICKY TABLE ===== */}
      {viewMode === 'table' && (
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
          {filteredIncharges.length === 0 ? (
            <div className="py-10 px-4 text-center">
              <p className="text-sm font-bold text-slate-800">
                {incharges.length === 0
                  ? showMainRollup
                    ? 'No direct main-page incharges — select a Sub Page above or add one here.'
                    : 'Add the first Incharge leader'
                  : 'No matching incharges'}
              </p>
              {incharges.length === 0 && (
                <button
                  onClick={() => {
                    setEditingIncharge(null);
                    setShowInchargeModal(true);
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Add Incharge
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[68vh] custom-scroll print-reset">
              <table className="w-full border-separate border-spacing-0 text-left">
                <thead>
                  <tr>
                    <th className="sticky top-0 left-0 z-30 min-w-[145px] max-w-[185px] sm:min-w-[180px] bg-[#0f235c] text-white px-3 py-2.5 text-[10.5px] font-bold uppercase tracking-wider border-b border-blue-950 sticky-col-shadow">
                      Incharge Name
                    </th>
                    {visibleGroups.map((g) => (
                      <th
                        key={g.id}
                        className="sticky top-0 z-20 min-w-[150px] max-w-[195px] bg-slate-50 px-2.5 py-2 border-b border-r border-slate-200"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: g.color }}
                            />
                            <span className="text-[11px] font-bold text-slate-800 truncate">
                              {g.label}
                            </span>
                          </div>
                          <span
                            className="rounded-full px-1.5 py-0 text-[10px] font-extrabold text-white tabular-nums shrink-0"
                            style={{ backgroundColor: g.color }}
                          >
                            {countsByGroup[g.id] || 0}
                          </span>
                        </div>
                      </th>
                    ))}
                    <th className="sticky top-0 sm:right-0 z-30 min-w-[82px] bg-blue-50 text-blue-950 px-2.5 py-2 text-center text-[10.5px] font-extrabold uppercase tracking-wider border-b border-blue-200 sticky-col-right-shadow">
                      Total
                      <span className="block text-[9px] font-semibold normal-case text-blue-700/80">
                        M / F
                      </span>
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredIncharges.map((inc) => {
                    const rowStat = countsByIncharge[inc.id] || { total: 0, male: 0, female: 0 };
                    return (
                      <tr
                        key={inc.id}
                        className={`group ${inc.isRemoved ? 'bg-rose-50/40' : 'bg-white'}`}
                      >
                        {/* Sticky Left Incharge Name */}
                        <td
                          className={`sticky left-0 z-10 px-3 py-2 border-b border-r border-slate-200 align-top sticky-col-shadow ${
                            inc.isRemoved
                              ? 'bg-rose-50'
                              : 'bg-white group-hover:bg-blue-50/35'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1">
                            <div className="min-w-0">
                              <p
                                className={`text-xs font-bold leading-snug break-words ${
                                  inc.isRemoved ? 'line-through text-rose-800' : 'text-slate-900'
                                }`}
                              >
                                {inc.name}
                              </p>
                              {inc.notes && (
                                <p className="text-[10px] text-slate-500 truncate max-w-[130px]">
                                  {inc.notes}
                                </p>
                              )}
                              <div className="mt-1 flex flex-wrap gap-1">
                                <span className="text-[9px] font-medium text-slate-500 bg-slate-100 rounded px-1 py-0">
                                  {inc.autoJoined ? 'joined' : getShortName(inc.createdBy?.name)}
                                </span>
                                {inc.isRemoved && inc.removedBy && (
                                  <span className="text-[9px] font-semibold text-rose-700 bg-rose-100 rounded px-1 py-0">
                                    ✕ {getShortName(inc.removedBy.name)}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="no-print flex flex-col shrink-0 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 transition">
                              {inc.isRemoved ? (
                                <button
                                  onClick={() => handleToggleInchargeRemoved(inc, false)}
                                  className="p-0.5 rounded text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                                  title="Restore"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                </button>
                              ) : (
                                <>
                                  <button
                                    onClick={() => {
                                      setEditingIncharge(inc);
                                      setShowInchargeModal(true);
                                    }}
                                    className="p-0.5 rounded text-slate-400 hover:bg-blue-100 hover:text-blue-700 cursor-pointer"
                                    title="Edit"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => handleToggleInchargeRemoved(inc, true)}
                                    className="p-0.5 rounded text-slate-400 hover:bg-rose-100 hover:text-rose-600 cursor-pointer"
                                    title="Remove"
                                  >
                                    <Trash2 className="w-3 h-3" />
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
                          const previewItems = cellItems.slice(0, 2);
                          const extraCount = cellItems.length - previewItems.length;

                          return (
                            <td
                              key={g.id}
                              className="px-2 py-1.5 border-b border-r border-slate-100 align-top hover:bg-blue-50/15"
                            >
                              <div className="flex flex-col gap-1 min-h-[58px]">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveCell({ inchargeId: inc.id, ageGroupId: g.id })
                                  }
                                  className="flex items-center justify-between gap-1 cursor-pointer group/count"
                                >
                                  <span
                                    className={`inline-flex items-center justify-center rounded-md px-1.5 py-0 text-[11px] font-extrabold tabular-nums ${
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
                                  <span className="text-[9.5px] font-semibold text-blue-700 opacity-0 group-hover/count:opacity-100">
                                    View
                                  </span>
                                </button>

                                {previewItems.length > 0 && (
                                  <div className="flex flex-col gap-0.5">
                                    {previewItems.map((p) => (
                                      <div
                                        key={p.id}
                                        onClick={() =>
                                          setActiveCell({ inchargeId: inc.id, ageGroupId: g.id })
                                        }
                                        className={`flex items-center justify-between gap-1 rounded px-1.5 py-0.5 text-[10.5px] border cursor-pointer ${
                                          p.isRemoved
                                            ? 'bg-rose-50 border-rose-200 text-rose-800/80'
                                            : 'bg-slate-50 border-slate-200/70 text-slate-800 hover:border-blue-300'
                                        }`}
                                      >
                                        <span
                                          className={`font-medium truncate ${
                                            p.isRemoved ? 'line-through' : ''
                                          }`}
                                        >
                                          {p.name}
                                        </span>
                                        <span
                                          className={`text-[8.5px] shrink-0 ${
                                            p.isRemoved ? 'text-rose-700 font-bold' : 'text-slate-400'
                                          }`}
                                        >
                                          {p.isRemoved
                                            ? `✕${getShortName(p.removedBy?.name).split(' ')[0]}`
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
                                        className="text-[9.5px] font-bold text-blue-700 hover:underline text-left pl-0.5 cursor-pointer"
                                      >
                                        +{extraCount} more
                                      </button>
                                    )}
                                  </div>
                                )}

                                {!inc.isRemoved && (
                                  <div className="no-print mt-auto">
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
                                          placeholder="Name..."
                                          className="w-full min-w-0 rounded border border-blue-400 bg-white px-1.5 py-0.5 text-[10.5px] outline-none"
                                        />
                                        <button
                                          type="button"
                                          onMouseDown={(e) => e.preventDefault()}
                                          onClick={() => handleQuickAddSubmit(inc.id, g.id)}
                                          className="rounded bg-blue-700 text-white px-1.5 py-0.5 text-[9.5px] font-bold cursor-pointer"
                                        >
                                          +
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setQuickAddCell(cellKey);
                                          setQuickAddValue('');
                                        }}
                                        className="inline-flex items-center justify-center gap-0.5 rounded border border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/70 text-slate-500 hover:text-blue-700 px-1.5 py-0.5 text-[10px] font-semibold transition w-full cursor-pointer"
                                      >
                                        <Plus className="w-2.5 h-2.5" />
                                        Add
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                          );
                        })}

                        {/* Sticky Right Total with M/F */}
                        <td
                          className={`sm:sticky sm:right-0 z-10 px-2 py-2 border-b border-blue-100 text-center align-middle sticky-col-right-shadow ${
                            inc.isRemoved ? 'bg-rose-50/80' : 'bg-blue-50/70'
                          }`}
                        >
                          <span className="font-display text-base font-extrabold text-blue-950 tabular-nums leading-none">
                            {rowStat.total}
                          </span>
                          <span className="block text-[9px] font-semibold text-slate-600 tabular-nums mt-0.5">
                            <span className="text-sky-700">{rowStat.male}</span>/
                            <span className="text-pink-700">{rowStat.female}</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                <tfoot>
                  <tr>
                    <td className="sticky bottom-0 left-0 z-30 bg-[#0f235c] text-white px-3 py-2.5 text-[10.5px] font-extrabold uppercase tracking-wider sticky-col-shadow">
                      Total
                      <span className="block text-[9px] font-semibold normal-case text-blue-200">
                        M: {genderTotals.male} · F: {genderTotals.female}
                      </span>
                    </td>
                    {visibleGroups.map((g) => (
                      <td
                        key={g.id}
                        className="sticky bottom-0 z-20 bg-slate-100 border-t-2 border-slate-300 border-r border-slate-200 px-2.5 py-2 text-center"
                      >
                        <span
                          className="font-display text-base font-extrabold tabular-nums"
                          style={{ color: g.color }}
                        >
                          {countsByGroup[g.id] || 0}
                        </span>
                      </td>
                    ))}
                    <td className="sticky bottom-0 sm:right-0 z-30 bg-amber-400 text-slate-950 px-2.5 py-2 text-center border-t-2 border-amber-500 sticky-col-right-shadow">
                      <span className="font-display text-lg font-extrabold tabular-nums leading-none">
                        {grandTotal}
                      </span>
                      <span className="block text-[9px] font-bold text-slate-900 tabular-nums">
                        {genderTotals.male}M/{genderTotals.female}F
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ===== VIEW 2: LIST VIEW ===== */}
      {viewMode === 'list' && (
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold">{flatParticipants.length} record(s)</span>
            <span className="font-bold tabular-nums">
              <span className="text-sky-700">M: {genderTotals.male}</span> ·{' '}
              <span className="text-pink-700">F: {genderTotals.female}</span> ·{' '}
              <span className="text-blue-900">Total: {grandTotal}</span>
            </span>
          </div>
          {flatParticipants.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No participants match current filters.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {flatParticipants.map((p) => {
                const inc = inchargeMap.get(p.inchargeId);
                const grp = groupMap.get(p.ageGroupId);
                return (
                  <div
                    key={p.id}
                    className={`px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      p.isRemoved ? 'bg-rose-50/40' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-xs sm:text-sm font-bold ${
                            p.isRemoved ? 'line-through text-rose-800' : 'text-slate-900'
                          }`}
                        >
                          {p.name}
                        </span>
                        {grp && (
                          <span
                            className="rounded-full px-1.5 py-0 text-[9.5px] font-bold text-white"
                            style={{ backgroundColor: grp.color }}
                          >
                            {grp.label}
                          </span>
                        )}
                        <span className="rounded-full bg-slate-100 text-slate-700 px-1.5 py-0 text-[9.5px] font-semibold">
                          {inc?.name || 'Unknown'}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 border border-emerald-200/70 px-1.5 py-0 text-[9.5px] font-medium text-emerald-800">
                          <UserCheck className="w-2.5 h-2.5" />
                          {getShortName(p.createdBy?.name)} · {formatTimestamp(p.createdAt)}
                        </span>
                        {p.isRemoved && p.removedBy && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 border border-rose-200 px-1.5 py-0 text-[9.5px] font-semibold text-rose-800">
                            <UserX className="w-2.5 h-2.5" />
                            Removed: {getShortName(p.removedBy.name)} ·{' '}
                            {formatTimestamp(p.removedBy.at)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="no-print flex items-center gap-1 shrink-0">
                      <button
                        onClick={() =>
                          setActiveCell({ inchargeId: p.inchargeId, ageGroupId: p.ageGroupId })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Edit
                      </button>
                      {p.isRemoved ? (
                        <button
                          onClick={() => handleSetParticipantRemoved(p.id, false)}
                          className="rounded-lg border border-emerald-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-emerald-700 cursor-pointer"
                        >
                          Restore
                        </button>
                      ) : (
                        <button
                          onClick={() => handleSetParticipantRemoved(p.id, true)}
                          className="p-1 rounded-lg border border-rose-200 bg-white text-rose-600 cursor-pointer"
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

      {/* ===== VIEW 3: COMPACT GRID VIEW ===== */}
      {viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredIncharges.map((inc) => {
            const st = countsByIncharge[inc.id] || { total: 0, male: 0, female: 0 };
            return (
              <div
                key={inc.id}
                className={`rounded-2xl border shadow-sm p-3.5 flex flex-col gap-2.5 ${
                  inc.isRemoved ? 'bg-rose-50/40 border-rose-200' : 'bg-white border-slate-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3
                      className={`font-display text-sm font-bold truncate ${
                        inc.isRemoved ? 'line-through text-rose-800' : 'text-slate-900'
                      }`}
                    >
                      {inc.name}
                    </h3>
                    <p className="text-[10.5px] text-slate-500">
                      M: <strong className="text-sky-700">{st.male}</strong> · F:{' '}
                      <strong className="text-pink-700">{st.female}</strong>
                    </p>
                  </div>
                  <span className="rounded-xl bg-blue-900 text-white px-2.5 py-1 text-sm font-extrabold tabular-nums">
                    {st.total}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {visibleGroups.map((g) => {
                    const c = activeParticipants.filter(
                      (p) => p.inchargeId === inc.id && p.ageGroupId === g.id
                    ).length;
                    return (
                      <button
                        key={g.id}
                        onClick={() => setActiveCell({ inchargeId: inc.id, ageGroupId: g.id })}
                        className="flex items-center justify-between gap-1 rounded-lg border border-slate-200/80 bg-slate-50/70 hover:bg-blue-50 px-2 py-1.5 text-left cursor-pointer"
                      >
                        <span className="text-[10.5px] font-semibold text-slate-700 truncate">
                          {g.label}
                        </span>
                        <span
                          className="text-xs font-extrabold tabular-nums"
                          style={{ color: c > 0 ? g.color : '#94a3b8' }}
                        >
                          {c}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ===== VIEW 4: SUMMARY VIEW ===== */}
      {viewMode === 'summary' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900">By Age Group</h3>
              <span className="text-[11px] font-bold tabular-nums">
                <span className="text-sky-700">M:{genderTotals.male}</span> ·{' '}
                <span className="text-pink-700">F:{genderTotals.female}</span> ·{' '}
                <span className="text-slate-900">T:{grandTotal}</span>
              </span>
            </div>
            <div className="space-y-2.5">
              {sortedGroups.map((g) => {
                const count = countsByGroup[g.id] || 0;
                const pct = grandTotal > 0 ? Math.round((count / grandTotal) * 100) : 0;
                return (
                  <div key={g.id}>
                    <div className="flex items-center justify-between text-xs mb-0.5">
                      <span className="font-semibold text-slate-800">{g.label}</span>
                      <span className="font-bold text-slate-700 tabular-nums">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: g.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900">By Incharge</h3>
              <span className="text-[11px] font-bold text-slate-500">
                {activeIncharges.length} Leaders
              </span>
            </div>
            <div className="space-y-2.5">
              {[...activeIncharges]
                .sort((a, b) => (countsByIncharge[b.id]?.total || 0) - (countsByIncharge[a.id]?.total || 0))
                .map((inc) => {
                  const st = countsByIncharge[inc.id] || { total: 0, male: 0, female: 0 };
                  const pct = grandTotal > 0 ? Math.round((st.total / grandTotal) * 100) : 0;
                  return (
                    <div key={inc.id}>
                      <div className="flex items-center justify-between text-xs mb-0.5">
                        <span className="font-semibold text-slate-800 truncate pr-2">
                          {inc.name}
                        </span>
                        <span className="font-bold text-blue-900 tabular-nums shrink-0">
                          {st.total} <span className="text-[10px] text-slate-500">({st.male}M/{st.female}F)</span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#1e3a8a] to-[#3b82f6]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <AgeGroupModal
        key={`${showAgeGroupsModal}-${activeSubPageId || 'main'}`}
        open={showAgeGroupsModal}
        title={activeSubPage ? `Age Groups — ${activeSubPage.title}` : 'Manage Age Groups'}
        ageGroups={sortedGroups}
        countsByGroup={countsByGroup}
        onSave={handleSaveAgeGroups}
        onClose={() => setShowAgeGroupsModal(false)}
      />

      <EventFormModal
        key={showEditEventModal ? 'ev-open' : 'ev-closed'}
        open={showEditEventModal}
        editingEvent={event}
        categories={categories}
        onSaveCategories={onSaveCategories}
        onSubmit={async (payload) => {
          await updateEventMetadata(event.id, currentUser, payload, displayName);
          onToast('Event details updated');
        }}
        onClose={() => setShowEditEventModal(false)}
      />

      <SubPageFormModal
        key={`${showSubPageModal}-${editingSubPage?.id || 'new'}`}
        open={showSubPageModal}
        editingSubPage={editingSubPage}
        onSubmit={handleCreateOrEditSubPage}
        onClose={() => {
          setShowSubPageModal(false);
          setEditingSubPage(null);
        }}
      />

      <InchargeModal
        key={`${showInchargeModal}-${editingIncharge?.id || 'new'}`}
        open={showInchargeModal}
        editingIncharge={editingIncharge}
        defaultName={editingIncharge ? undefined : displayName}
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
