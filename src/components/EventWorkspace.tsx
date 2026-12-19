import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  Check,
  Clock,
  Download,
  ExternalLink,
  Filter,
  FolderKanban,
  LayoutGrid,
  Layers,
  List,
  Lock,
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
  Users,
  UserX,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AgeGroup,
  ChurchEvent,
  ConfirmStatus,
  EventPhase,
  Incharge,
  Participant,
  ReportStatus,
  StatusFilter,
  SubPage,
  ViewMode,
} from '../types';
import {
  addIncharge,
  addParticipant,
  createSubPage,
  deleteSubPagePermanently,
  removeMemberFromEvent,
  removeMemberFromSubPage,
  setInchargeRemoved,
  setParticipantConfirmStatus,
  setParticipantRemoved,
  setParticipantReportStatus,
  softDeleteEvent,
  softDeleteSubPage,
  updateEventAgeGroups,
  updateEventMetadata,
  updateEventPhase,
  updateIncharge,
  updateParticipant,
  updateSubPageMetadata,
} from '../services/firestoreService';
import { computeGenderTotals } from '../utils/defaults';
import { exportEventSummaryCsv } from '../utils/exportCsv';
import {
  formatEventDate,
  formatEventTime,
  formatShortDateTime,
  formatTimestamp,
  getArchiveDaysLeft,
  getShortName,
} from '../utils/format';
import { AgeGroupModal } from './AgeGroupModal';
import { CellDrawerModal } from './CellDrawerModal';
import { EventFormModal } from './EventFormModal';
import { InchargeModal } from './InchargeModal';
import { MembersModal } from './MembersModal';
import { SubPageFormModal } from './SubPageFormModal';

export interface SubPageData {
  incharges: Incharge[];
  participants: Participant[];
}

interface TaggedIncharge extends Incharge {
  _key: string;
  _subPageId: string | null;
  _subPageTitle: string;
}

interface TaggedParticipant extends Participant {
  _key: string;
  _inchargeKey: string;
  _subPageId: string | null;
  _subPageTitle: string;
}

interface PhaseCounts {
  expected: number;
  confirmed: number;
  declined: number;
  attended: number;
  absent: number;
}

function computePhaseCounts(items: Participant[], activeIncKeys: Set<string>, keyFn: (p: Participant) => string): PhaseCounts {
  let expected = 0;
  let confirmed = 0;
  let declined = 0;
  let attended = 0;
  let absent = 0;
  for (const p of items) {
    if (p.isRemoved || !activeIncKeys.has(keyFn(p))) continue;
    expected++;
    if (p.confirmStatus === 'confirmed') confirmed++;
    else if (p.confirmStatus === 'declined') declined++;
    if (p.reportStatus === 'attended') attended++;
    else if (p.reportStatus === 'absent') absent++;
  }
  return { expected, confirmed, declined, attended, absent };
}

interface EventWorkspaceProps {
  event: ChurchEvent;
  subPages: SubPage[];
  visibleSubPages: SubPage[];
  activeSubPageId: string | null;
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
  const [subPageFilter, setSubPageFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [showTimeInput, setShowTimeInput] = useState(false);
  const [showDeletedSubs, setShowDeletedSubs] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Tick every 15s so Confirmation & Report auto-switch timers activate live
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  // Modals
  const [showAgeGroupsModal, setShowAgeGroupsModal] = useState(false);
  const [showEditEventModal, setShowEditEventModal] = useState(false);
  const [showInchargeModal, setShowInchargeModal] = useState(false);
  const [showSubPageModal, setShowSubPageModal] = useState(false);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [editingSubPage, setEditingSubPage] = useState<SubPage | null>(null);
  const [editingIncharge, setEditingIncharge] = useState<Incharge | null>(null);
  const [activeCell, setActiveCell] = useState<{ inchargeId: string; ageGroupId: string } | null>(
    null
  );

  // Quick inline input state for subpage table cells
  const [quickAddCell, setQuickAddCell] = useState<string | null>(null);
  const [quickAddValue, setQuickAddValue] = useState('');

  const isMainView = !activeSubPageId;

  const activeSubPage = useMemo(
    () => (activeSubPageId ? subPages.find((s) => s.id === activeSubPageId) || null : null),
    [activeSubPageId, subPages]
  );

  // Permissions: ONLY Page Creator (or Admin) can edit/add/remove on Main Page & manage structure
  const isPageCreator = isAdmin || event.createdBy?.uid === currentUser.uid;
  const canManageActiveSubPage =
    isPageCreator || (activeSubPage && activeSubPage.createdBy?.uid === currentUser.uid);
  // Input (Add/Edit/Remove participants & incharges) happens ONLY inside Sub Pages!
  const canInputInCurrentView = !isMainView && !!activeSubPage;

  // Effective event phase (auto-activates Confirmation & Report when their optional timers arrive!)
  const storedPhase: EventPhase = event.eventPhase || 'expectation';
  const confirmationTimeReached =
    !!event.confirmationAt && new Date(event.confirmationAt).getTime() <= nowMs;
  const reportTimeReached =
    !!event.reportAt && new Date(event.reportAt).getTime() <= nowMs;
  const effectivePhase: EventPhase =
    storedPhase === 'report' || reportTimeReached
      ? 'report'
      : storedPhase === 'expectation' && confirmationTimeReached
        ? 'confirmation'
        : storedPhase;

  // Combined Age Groups union for Main Page; Sub Page's own age groups when inside a Sub Page
  const sortedGroups = useMemo(() => {
    if (!isMainView) {
      const src = activeSubPage?.ageGroups?.length ? activeSubPage.ageGroups : event.ageGroups || [];
      return [...src].sort((a, b) => a.order - b.order);
    }
    const map = new Map<string, AgeGroup>();
    for (const g of event.ageGroups || []) {
      map.set(g.id, g);
    }
    for (const sp of visibleSubPages) {
      for (const g of sp.ageGroups || []) {
        if (!map.has(g.id)) {
          map.set(g.id, { ...g, order: map.size });
        }
      }
    }
    return [...map.values()].sort((a, b) => a.order - b.order);
  }, [isMainView, activeSubPage, event.ageGroups, visibleSubPages]);

  const visibleGroups = useMemo(
    () => (groupFilter === 'ALL' ? sortedGroups : sortedGroups.filter((g) => g.id === groupFilter)),
    [sortedGroups, groupFilter]
  );

  // Build unified displayIncharges & displayParticipants
  // On Main Page: aggregates ALL Sub Pages (+ any legacy Main Page entries!)
  // Inside Sub Page: shows ONLY that Sub Page's data
  const displayIncharges = useMemo<TaggedIncharge[]>(() => {
    if (!isMainView) {
      return incharges
        .map((i) => ({
          ...i,
          _key: i.id,
          _subPageId: activeSubPageId,
          _subPageTitle: activeSubPage?.title || 'Sub Page',
        }))
        .sort((a, b) => {
          if (a.isRemoved !== b.isRemoved) return a.isRemoved ? 1 : -1;
          return (a.order ?? 0) - (b.order ?? 0);
        });
    }

    const combined: TaggedIncharge[] = [];
    for (const sp of visibleSubPages) {
      const spData = subPageDataMap[sp.id];
      if (!spData) continue;
      for (const inc of spData.incharges) {
        combined.push({
          ...inc,
          _key: `${sp.id}::${inc.id}`,
          _subPageId: sp.id,
          _subPageTitle: sp.title,
        });
      }
    }
    // Include any legacy direct main-page entries so nothing is hidden
    for (const inc of incharges) {
      combined.push({
        ...inc,
        _key: `main::${inc.id}`,
        _subPageId: null,
        _subPageTitle: 'Main Page',
      });
    }
    return combined.sort((a, b) => {
      if (a.isRemoved !== b.isRemoved) return a.isRemoved ? 1 : -1;
      const cmp = a._subPageTitle.localeCompare(b._subPageTitle);
      if (cmp !== 0) return cmp;
      return (a.order ?? 0) - (b.order ?? 0);
    });
  }, [isMainView, incharges, activeSubPageId, activeSubPage, visibleSubPages, subPageDataMap]);

  const displayParticipants = useMemo<TaggedParticipant[]>(() => {
    if (!isMainView) {
      return participants.map((p) => ({
        ...p,
        _key: p.id,
        _inchargeKey: p.inchargeId,
        _subPageId: activeSubPageId,
        _subPageTitle: activeSubPage?.title || 'Sub Page',
      }));
    }

    const combined: TaggedParticipant[] = [];
    for (const sp of visibleSubPages) {
      const spData = subPageDataMap[sp.id];
      if (!spData) continue;
      for (const p of spData.participants) {
        combined.push({
          ...p,
          _key: `${sp.id}::${p.id}`,
          _inchargeKey: `${sp.id}::${p.inchargeId}`,
          _subPageId: sp.id,
          _subPageTitle: sp.title,
        });
      }
    }
    for (const p of participants) {
      combined.push({
        ...p,
        _key: `main::${p.id}`,
        _inchargeKey: `main::${p.inchargeId}`,
        _subPageId: null,
        _subPageTitle: 'Main Page',
      });
    }
    return combined;
  }, [isMainView, participants, activeSubPageId, activeSubPage, visibleSubPages, subPageDataMap]);

  const activeIncharges = useMemo(
    () => displayIncharges.filter((i) => !i.isRemoved),
    [displayIncharges]
  );
  const activeIncKeys = useMemo(
    () => new Set(activeIncharges.map((i) => i._key)),
    [activeIncharges]
  );
  const activeParticipants = useMemo(
    () => displayParticipants.filter((p) => !p.isRemoved),
    [displayParticipants]
  );

  const removedParticipantsCount = displayParticipants.length - activeParticipants.length;

  const inchargeMap = useMemo(
    () => new Map(displayIncharges.map((i) => [i._key, i])),
    [displayIncharges]
  );
  const groupMap = useMemo(() => new Map(sortedGroups.map((g) => [g.id, g])), [sortedGroups]);

  // Age Group Totals (over active scope: ALL subpages on Main Page, or single Sub Page)
  const countsByGroup = useMemo(() => {
    const counts: Record<string, number> = {};
    sortedGroups.forEach((g) => (counts[g.id] = 0));
    for (const p of activeParticipants) {
      if (!activeIncKeys.has(p._inchargeKey)) continue;
      if (counts[p.ageGroupId] !== undefined) counts[p.ageGroupId]++;
    }
    return counts;
  }, [sortedGroups, activeIncKeys, activeParticipants]);

  const genderTotals = useMemo(
    () => computeGenderTotals(sortedGroups, countsByGroup),
    [sortedGroups, countsByGroup]
  );

  const phaseCounts = useMemo(
    () =>
      computePhaseCounts(
        displayParticipants,
        activeIncKeys,
        (p) => (p as TaggedParticipant)._inchargeKey
      ),
    [displayParticipants, activeIncKeys]
  );

  const grandTotal = genderTotals.total;

  // Per-row totals (keyed by TaggedIncharge._key)
  const countsByIncharge = useMemo(() => {
    const counts: Record<string, { total: number; male: number; female: number; children: number }> = {};
    for (const inc of displayIncharges) {
      counts[inc._key] = { total: 0, male: 0, female: 0, children: 0 };
    }
    for (const p of activeParticipants) {
      const grp = groupMap.get(p.ageGroupId);
      if (!grp) continue;
      if (!counts[p._inchargeKey]) {
        counts[p._inchargeKey] = { total: 0, male: 0, female: 0, children: 0 };
      }
      const single = computeGenderTotals([grp], { [grp.id]: 1 });
      counts[p._inchargeKey].total += 1;
      counts[p._inchargeKey].male += single.male;
      counts[p._inchargeKey].female += single.female;
      counts[p._inchargeKey].children += single.other;
    }
    return counts;
  }, [displayIncharges, groupMap, activeParticipants]);

  // Per-subpage rollup stats
  const subPageStats = useMemo(() => {
    const stats: Record<
      string,
      { male: number; female: number; other: number; total: number; incharges: number } & PhaseCounts
    > = {};
    for (const sp of subPages) {
      const data = subPageDataMap[sp.id];
      const spGroups = sp.ageGroups?.length ? sp.ageGroups : event.ageGroups || [];
      if (!data) {
        stats[sp.id] = {
          male: 0,
          female: 0,
          other: 0,
          total: 0,
          incharges: 0,
          expected: 0,
          confirmed: 0,
          declined: 0,
          attended: 0,
          absent: 0,
        };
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
      const pTot = computePhaseCounts(data.participants, spIncIds, (p) => p.inchargeId);
      stats[sp.id] = { ...gTot, ...pTot, incharges: spActiveInc.length };
    }
    return stats;
  }, [subPages, subPageDataMap, event.ageGroups]);

  const combinedTabTotal = useMemo(() => {
    let total = 0;
    for (const sp of visibleSubPages) total += subPageStats[sp.id]?.expected || 0;
    total += participants.filter((p) => !p.isRemoved).length;
    return isMainView ? phaseCounts.expected : total;
  }, [visibleSubPages, subPageStats, participants, isMainView, phaseCounts.expected]);

  const q = search.trim().toLowerCase();

  const matchesStatusFilter = (p: Participant) => {
    if (statusFilter === 'active') return !p.isRemoved;
    if (statusFilter === 'removed') return p.isRemoved;
    if (statusFilter === 'confirmed') return !p.isRemoved && p.confirmStatus === 'confirmed';
    if (statusFilter === 'declined') return !p.isRemoved && p.confirmStatus === 'declined';
    if (statusFilter === 'attended') return !p.isRemoved && p.reportStatus === 'attended';
    if (statusFilter === 'absent') return !p.isRemoved && p.reportStatus === 'absent';
    return true;
  };

  const getCellParticipants = (inchargeKey: string, ageGroupId: string) =>
    displayParticipants
      .filter((p) => {
        if (p._inchargeKey !== inchargeKey || p.ageGroupId !== ageGroupId) return false;
        if (!matchesStatusFilter(p)) return false;
        if (!q) return true;
        const incName = inchargeMap.get(inchargeKey)?.name?.toLowerCase() || '';
        return (
          p.name.toLowerCase().includes(q) ||
          p.note?.toLowerCase().includes(q) ||
          incName.includes(q) ||
          p._subPageTitle.toLowerCase().includes(q) ||
          p.createdBy?.name?.toLowerCase().includes(q) ||
          p.removedBy?.name?.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.isRemoved !== b.isRemoved) return a.isRemoved ? 1 : -1;
        return (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0);
      });

  const filteredIncharges = useMemo(() => {
    return displayIncharges.filter((inc) => {
      if (statusFilter === 'active' && inc.isRemoved) return false;
      if (isMainView && subPageFilter !== 'ALL') {
        const target = inc._subPageId || 'main';
        if (target !== subPageFilter) return false;
      }
      if (inchargeFilter !== 'ALL' && inc._key !== inchargeFilter) return false;
      if (!q) return true;
      if (
        inc.name.toLowerCase().includes(q) ||
        inc.notes?.toLowerCase().includes(q) ||
        inc._subPageTitle.toLowerCase().includes(q)
      ) {
        return true;
      }
      return displayParticipants.some(
        (p) =>
          p._inchargeKey === inc._key &&
          (p.name.toLowerCase().includes(q) ||
            p.createdBy?.name?.toLowerCase().includes(q) ||
            p.removedBy?.name?.toLowerCase().includes(q))
      );
    });
  }, [displayIncharges, statusFilter, isMainView, subPageFilter, inchargeFilter, q, displayParticipants]);

  const flatParticipants = useMemo(() => {
    return displayParticipants
      .filter((p) => {
        if (!matchesStatusFilter(p)) return false;
        if (isMainView && subPageFilter !== 'ALL') {
          const target = p._subPageId || 'main';
          if (target !== subPageFilter) return false;
        }
        if (groupFilter !== 'ALL' && p.ageGroupId !== groupFilter) return false;
        if (inchargeFilter !== 'ALL' && p._inchargeKey !== inchargeFilter) return false;
        if (!q) return true;
        const incName = inchargeMap.get(p._inchargeKey)?.name?.toLowerCase() || '';
        const grpName = groupMap.get(p.ageGroupId)?.label?.toLowerCase() || '';
        return (
          p.name.toLowerCase().includes(q) ||
          p.note?.toLowerCase().includes(q) ||
          incName.includes(q) ||
          grpName.includes(q) ||
          p._subPageTitle.toLowerCase().includes(q) ||
          p.createdBy?.name?.toLowerCase().includes(q) ||
          p.removedBy?.name?.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayParticipants, statusFilter, isMainView, subPageFilter, groupFilter, inchargeFilter, q, inchargeMap, groupMap]);

  // Actions
  const handleChangePhase = async (nextPhase: EventPhase) => {
    if (!isPageCreator) return;
    try {
      await updateEventPhase(event.id, currentUser, nextPhase, undefined, displayName);
      onToast(
        nextPhase === 'expectation'
          ? 'Expectation stage active'
          : nextPhase === 'confirmation'
            ? 'Confirmation is now Live!'
            : 'Report stage active (Attend ✓ / Absent ✕)'
      );
    } catch {
      onToast('Could not update stage', 'error');
    }
  };

  const handleSaveTimer = async (field: 'confirmationAt' | 'reportAt', val: string) => {
    if (!isPageCreator) return;
    try {
      await updateEventPhase(
        event.id,
        currentUser,
        storedPhase,
        { [field]: val || null },
        displayName
      );
      onToast(
        val
          ? `${field === 'confirmationAt' ? 'Confirmation' : 'Report'} auto time saved`
          : 'Auto time cleared'
      );
    } catch {
      onToast('Could not save timer', 'error');
    }
  };

  const handleSetConfirm = async (participantId: string, status: ConfirmStatus) => {
    if (!canInputInCurrentView) return;
    try {
      await setParticipantConfirmStatus(
        event.id,
        participantId,
        currentUser,
        status,
        activeSubPageId,
        displayName
      );
    } catch {
      onToast('Could not update confirmation', 'error');
    }
  };

  const handleSetReport = async (participantId: string, status: ReportStatus) => {
    if (!canInputInCurrentView) return;
    try {
      await setParticipantReportStatus(
        event.id,
        participantId,
        currentUser,
        status,
        activeSubPageId,
        displayName
      );
    } catch {
      onToast('Could not update attendance', 'error');
    }
  };

  const handleAddIncharge = async (name: string, notes: string) => {
    if (!canInputInCurrentView) return;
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
    if (!canInputInCurrentView) return;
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
    if (!canInputInCurrentView) return;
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
    onToast(`Added ${trimmed} to Expectation`);
  };

  const handleUpdateParticipant = async (
    participantId: string,
    name: string,
    note: string,
    ageGroupId?: string
  ) => {
    if (!canInputInCurrentView) return;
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
    if (!canInputInCurrentView) return;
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
    if (isMainView && !isPageCreator) return;
    if (!isMainView && !canManageActiveSubPage) return;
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
    if (!isPageCreator && !editingSubPage) return;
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
    if (!isPageCreator) return;
    if (
      !window.confirm(
        `Delete sub page "${sp.title}"? You can restore it within 30 days.`
      )
    ) {
      return;
    }
    try {
      await softDeleteSubPage(event.id, sp.id, currentUser, true, displayName);
      if (activeSubPageId === sp.id) onSelectSubPage(null);
      onToast('Sub page deleted (restorable for 30 days)');
    } catch (err) {
      console.error('Delete sub page error:', err);
      const code = (err as { code?: string })?.code;
      onToast(code ? `Could not delete sub page (${code})` : 'Could not delete sub page', 'error');
    }
  };

  const handleRestoreSubPage = async (sp: SubPage) => {
    if (!isPageCreator) return;
    try {
      await softDeleteSubPage(event.id, sp.id, currentUser, false, displayName);
      onToast(`Restored "${sp.title}"`);
    } catch {
      onToast('Could not restore sub page', 'error');
    }
  };

  const handleHardDeleteSubPage = async (sp: SubPage) => {
    if (!isAdmin) return;
    if (!window.confirm(`PERMANENTLY delete sub page "${sp.title}"? Cannot be undone!`)) return;
    try {
      await deleteSubPagePermanently(event.id, sp.id);
      if (activeSubPageId === sp.id) onSelectSubPage(null);
      onToast('Sub page permanently deleted');
    } catch {
      onToast('Could not delete sub page', 'error');
    }
  };

  const deletedSubPages = useMemo(
    () =>
      subPages.filter((sp) => {
        if (!sp.isDeleted) return false;
        if (isAdmin) return true;
        return !getArchiveDaysLeft(sp.deletedAt).isExpired;
      }),
    [subPages, isAdmin]
  );

  const handleDeleteEvent = async () => {
    if (!isPageCreator) return;
    if (
      !window.confirm(
        `Delete "${event.title}"? You can restore it within 30 days.`
      )
    ) {
      return;
    }
    try {
      await softDeleteEvent(event.id, currentUser, true, displayName);
      onToast('Deleted (restorable for 30 days)');
      onBack();
    } catch (err) {
      console.error('Delete event error:', err);
      const code = (err as { code?: string })?.code;
      onToast(code ? `Could not delete event (${code})` : 'Could not delete event', 'error');
    }
  };

  const handleExportCsv = () => {
    if (!isMainView) {
      exportEventSummaryCsv(
        { ...event, title: `${event.title} - ${activeSubPage?.title || ''}`, ageGroups: sortedGroups },
        incharges,
        participants
      );
      return;
    }
    // Combined CSV across ALL subpages
    const esc = (v: string | number) => {
      const s = String(v ?? '');
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines: string[] = [];
    lines.push([esc(`Main Page: ${event.title}`), esc(`Date: ${event.date}`)].join(','));
    lines.push('');
    lines.push(['Sub Page', 'Incharge', ...sortedGroups.map((g) => g.label), 'Total'].map(esc).join(','));
    for (const inc of activeIncharges) {
      const row = sortedGroups.map(
        (g) => activeParticipants.filter((p) => p._inchargeKey === inc._key && p.ageGroupId === g.id).length
      );
      lines.push([inc._subPageTitle, inc.name, ...row, row.reduce((a, b) => a + b, 0)].map(esc).join(','));
    }
    lines.push(
      ['TOTAL', 'ALL', ...sortedGroups.map((g) => countsByGroup[g.id] || 0), grandTotal].map(esc).join(',')
    );
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `info-${event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 35)}-all-subpages.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const drawerIncharge =
    canInputInCurrentView && activeCell ? inchargeMap.get(activeCell.inchargeId) || null : null;
  const drawerAgeGroup =
    canInputInCurrentView && activeCell ? groupMap.get(activeCell.ageGroupId) || null : null;

  const scopeTitle = activeSubPage ? `${event.title} — ${activeSubPage.title}` : event.title;
  const scopeLocation = activeSubPage?.location || event.location;
  const scopeLocationUrl = activeSubPage?.locationUrl || event.locationUrl;

  const phases: Array<{ id: EventPhase; label: string; color: string }> = [
    { id: 'expectation', label: '1. Expectation', color: 'bg-blue-700 text-white' },
    { id: 'confirmation', label: '2. Confirmation', color: 'bg-amber-500 text-slate-950' },
    { id: 'report', label: '3. Report', color: 'bg-emerald-600 text-white' },
  ];

  // Interactive check/cross for Sub Pages; read-only indicator badge on Main Page!
  const renderPhaseBadgeOrToggle = (p: TaggedParticipant, compact = true) => {
    if (p.isRemoved || effectivePhase === 'expectation') return null;

    if (!canInputInCurrentView) {
      if (effectivePhase === 'confirmation') {
        if (p.confirmStatus === 'confirmed') {
          return <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3] shrink-0" />;
        }
        if (p.confirmStatus === 'declined') {
          return <X className="w-3.5 h-3.5 text-rose-600 stroke-[3] shrink-0" />;
        }
        return null;
      }
      if (p.reportStatus === 'attended') {
        return <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3] shrink-0" />;
      }
      if (p.reportStatus === 'absent') {
        return <X className="w-3.5 h-3.5 text-rose-600 stroke-[3] shrink-0" />;
      }
      return null;
    }

    const btnSize = compact ? 'w-4.5 h-4.5' : 'w-6 h-6';
    const iconSize = compact ? 'w-3 h-3 stroke-[3]' : 'w-3.5 h-3.5 stroke-[2.75]';
    if (effectivePhase === 'confirmation') {
      return (
        <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() =>
              handleSetConfirm(p.id, p.confirmStatus === 'confirmed' ? null : 'confirmed')
            }
            title="Confirm"
            className={`${btnSize} rounded flex items-center justify-center border transition cursor-pointer ${
              p.confirmStatus === 'confirmed'
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : 'bg-white border-emerald-300 text-emerald-600 hover:bg-emerald-50'
            }`}
          >
            <Check className={iconSize} />
          </button>
          <button
            type="button"
            onClick={() =>
              handleSetConfirm(p.id, p.confirmStatus === 'declined' ? null : 'declined')
            }
            title="Not Confirmed"
            className={`${btnSize} rounded flex items-center justify-center border transition cursor-pointer ${
              p.confirmStatus === 'declined'
                ? 'bg-rose-600 border-rose-600 text-white'
                : 'bg-white border-rose-300 text-rose-600 hover:bg-rose-50'
            }`}
          >
            <X className={iconSize} />
          </button>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() =>
            handleSetReport(p.id, p.reportStatus === 'attended' ? null : 'attended')
          }
          title="Attend"
          className={`${btnSize} rounded flex items-center justify-center border transition cursor-pointer ${
            p.reportStatus === 'attended'
              ? 'bg-emerald-600 border-emerald-600 text-white'
              : 'bg-white border-emerald-300 text-emerald-600 hover:bg-emerald-50'
          }`}
        >
          <Check className={iconSize} />
        </button>
        <button
          type="button"
          onClick={() => handleSetReport(p.id, p.reportStatus === 'absent' ? null : 'absent')}
          title="Absent"
          className={`${btnSize} rounded flex items-center justify-center border transition cursor-pointer ${
            p.reportStatus === 'absent'
              ? 'bg-rose-600 border-rose-600 text-white'
              : 'bg-white border-rose-300 text-rose-600 hover:bg-rose-50'
          }`}
        >
          <X className={iconSize} />
        </button>
      </div>
    );
  };

  return (
    <div className="max-w-[1600px] mx-auto px-2.5 sm:px-5 py-3 sm:py-4 space-y-2.5 animate-fade-in">
      {/* Compact Header Card */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-3 sm:p-4 space-y-2.5">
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
                {activeSubPage ? (
                  <span className="rounded-full bg-indigo-100 text-indigo-800 px-2 py-0.5 text-[10px] font-bold">
                    Sub: {activeSubPage.title}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 text-slate-600 px-2 py-0.5 text-[10px] font-semibold">
                    <Lock className="w-2.5 h-2.5" />
                    Overview (All Sub Pages)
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
                  {event.time ? ` · ${formatEventTime(event.time)}` : ''}
                </span>
                {scopeLocation &&
                  (scopeLocationUrl ? (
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
                  ))}
                <span>
                  by <strong className="text-slate-700">{event.createdBy?.name}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons — creator-only edit/add/remove permissions */}
          <div className="no-print flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              onClick={() => onShare(event, activeSubPage)}
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#1e3a8a] to-[#2563eb] hover:from-[#172d75] hover:to-[#1d4ed8] text-white px-2.5 py-1.5 text-[11px] font-semibold shadow-sm cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              {activeSubPage ? 'Sub QR' : 'Share / QR'}
            </button>
            {isPageCreator && (
              <button
                onClick={() => setShowMembersModal(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 text-slate-800 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                title="Manage & remove joined members"
              >
                <Users className="w-3.5 h-3.5 text-blue-700" />
                <span className="hidden sm:inline">Members</span> (
                {
                  new Set([
                    ...(event.memberUids || []),
                    ...(event.subPageOnlyMemberUids || []),
                    ...subPages.filter((s) => !s.isDeleted).flatMap((s) => s.memberUids || []),
                  ]).size
                }
                )
              </button>
            )}
            {((isMainView && isPageCreator) || (!isMainView && canManageActiveSubPage)) && (
              <button
                onClick={() => setShowAgeGroupsModal(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-indigo-600" />
                Group / Zion ({sortedGroups.length})
              </button>
            )}
            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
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
            {activeSubPage && isPageCreator && (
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
            {isMainView && isPageCreator && (
              <>
                <button
                  onClick={() => setShowEditEventModal(true)}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                  title="Edit event"
                >
                  <Pencil className="w-3.5 h-3.5" />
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

        {/* 3-Stage Status Control Bar (Page Creator controls stage!) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-0.5">
              Stage:
            </span>
            {isPageCreator ? (
              <div className="inline-flex rounded-xl bg-slate-100 p-0.5 gap-0.5">
                {phases.map((ph) => {
                  const isActive = effectivePhase === ph.id;
                  return (
                    <button
                      key={ph.id}
                      type="button"
                      onClick={() => handleChangePhase(ph.id)}
                      className={`rounded-lg px-2.5 py-1 text-[10.5px] font-bold transition cursor-pointer ${
                        isActive ? `${ph.color} shadow-sm` : 'text-slate-600 hover:bg-white/70'
                      }`}
                    >
                      {ph.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                  effectivePhase === 'expectation'
                    ? 'bg-blue-100 text-blue-800'
                    : effectivePhase === 'confirmation'
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {effectivePhase === 'expectation'
                  ? '1. Expectation'
                  : effectivePhase === 'confirmation'
                    ? '2. Confirmation Live'
                    : '3. Report Mode (✓ / ✕)'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
            {event.confirmationAt && !showTimeInput && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 pl-2 pr-1 py-0.5 font-medium">
                <Clock className="w-3 h-3" />
                Conf: {formatShortDateTime(event.confirmationAt)}
                {isPageCreator && (
                  <button
                    type="button"
                    onClick={() => handleSaveTimer('confirmationAt', '')}
                    title="Clear Confirmation timer"
                    className="rounded-full p-0.5 text-amber-700 hover:bg-amber-200/80 hover:text-rose-700 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            )}
            {event.reportAt && !showTimeInput && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 pl-2 pr-1 py-0.5 font-medium">
                <Clock className="w-3 h-3" />
                Report: {formatShortDateTime(event.reportAt)}
                {isPageCreator && (
                  <button
                    type="button"
                    onClick={() => handleSaveTimer('reportAt', '')}
                    title="Clear Report timer"
                    className="rounded-full p-0.5 text-emerald-700 hover:bg-emerald-200/80 hover:text-rose-700 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            )}
            {isPageCreator &&
              (showTimeInput ? (
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-amber-800">
                    <span>Conf:</span>
                    <input
                      type="date"
                      value={event.confirmationAt?.split('T')[0] || ''}
                      onChange={(e) => {
                        const d = e.target.value;
                        const t = event.confirmationAt?.split('T')[1]?.slice(0, 5) || '00:00';
                        handleSaveTimer('confirmationAt', d ? `${d}T${t}` : '');
                      }}
                      className="rounded-md border border-amber-300 bg-white px-1.5 py-0.5 text-[10px] outline-none cursor-pointer"
                    />
                    <input
                      type="time"
                      value={event.confirmationAt?.split('T')[1]?.slice(0, 5) || ''}
                      onChange={(e) => {
                        const d = event.confirmationAt?.split('T')[0] || event.date || '';
                        const t = e.target.value;
                        if (d && t) handleSaveTimer('confirmationAt', `${d}T${t}`);
                      }}
                      className="rounded-md border border-amber-300 bg-white px-1.5 py-0.5 text-[10px] outline-none cursor-pointer"
                    />
                    {event.confirmationAt && (
                      <button
                        type="button"
                        onClick={() => handleSaveTimer('confirmationAt', '')}
                        className="rounded px-1.5 py-0.5 text-[9.5px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-800">
                    <span>Report:</span>
                    <input
                      type="date"
                      value={event.reportAt?.split('T')[0] || ''}
                      onChange={(e) => {
                        const d = e.target.value;
                        const t = event.reportAt?.split('T')[1]?.slice(0, 5) || '00:00';
                        handleSaveTimer('reportAt', d ? `${d}T${t}` : '');
                      }}
                      className="rounded-md border border-emerald-300 bg-white px-1.5 py-0.5 text-[10px] outline-none cursor-pointer"
                    />
                    <input
                      type="time"
                      value={event.reportAt?.split('T')[1]?.slice(0, 5) || ''}
                      onChange={(e) => {
                        const d = event.reportAt?.split('T')[0] || event.date || '';
                        const t = e.target.value;
                        if (d && t) handleSaveTimer('reportAt', `${d}T${t}`);
                      }}
                      className="rounded-md border border-emerald-300 bg-white px-1.5 py-0.5 text-[10px] outline-none cursor-pointer"
                    />
                    {event.reportAt && (
                      <button
                        type="button"
                        onClick={() => handleSaveTimer('reportAt', '')}
                        className="rounded px-1.5 py-0.5 text-[9.5px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTimeInput(false)}
                    className="rounded-md bg-slate-900 text-white px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowTimeInput(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-amber-50 text-slate-600 hover:text-amber-800 px-2 py-1 text-[10.5px] font-semibold cursor-pointer"
                >
                  <Clock className="w-3 h-3" />
                  {event.confirmationAt || event.reportAt ? 'Edit Timers' : 'Set Auto Timers'}
                </button>
              ))}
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
                setSubPageFilter('ALL');
                onSelectSubPage(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                isMainView
                  ? 'bg-[#0f235c] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
              }`}
            >
              Main Page
              <span
                className={`rounded-full px-1.5 py-0 text-[10px] tabular-nums ${
                  isMainView ? 'bg-amber-400 text-slate-950' : 'bg-white text-slate-800'
                }`}
              >
                {combinedTabTotal}
              </span>
            </button>
          )}

          {visibleSubPages.map((sp) => {
            const st = subPageStats[sp.id];
            const selected = activeSubPageId === sp.id;
            return (
              <div key={sp.id} className="inline-flex items-center shrink-0">
                <button
                  onClick={() => {
                    setGroupFilter('ALL');
                    setInchargeFilter('ALL');
                    onSelectSubPage(sp.id);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-l-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                    selected
                      ? 'bg-indigo-700 text-white shadow-sm'
                      : 'bg-indigo-50/70 text-indigo-900 hover:bg-indigo-100 border border-indigo-100 border-r-0'
                  }`}
                >
                  <span>{sp.title}</span>
                  <span
                    className={`rounded-full px-1.5 py-0 text-[10px] font-bold tabular-nums ${
                      selected ? 'bg-white/25 text-white' : 'bg-white text-indigo-800'
                    }`}
                  >
                    {st?.expected || 0}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onShare(event, sp)}
                  title={`Share ${sp.title} Link & QR`}
                  className={`rounded-r-lg px-1.5 py-1 transition cursor-pointer border-l ${
                    selected
                      ? 'bg-indigo-800 border-indigo-600 text-indigo-100 hover:bg-indigo-900'
                      : 'bg-indigo-50/70 border border-indigo-100 text-indigo-700 hover:bg-indigo-100'
                  }`}
                >
                  <QrCode className="w-3 h-3" />
                </button>
              </div>
            );
          })}

          {isPageCreator && (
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
          {isPageCreator && deletedSubPages.length > 0 && (
            <button
              onClick={() => setShowDeletedSubs((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition cursor-pointer shrink-0 ${
                showDeletedSubs
                  ? 'bg-rose-600 border-rose-600 text-white'
                  : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
              }`}
            >
              <Trash2 className="w-3 h-3" />
              Deleted ({deletedSubPages.length})
            </button>
          )}
        </div>

        {/* Deleted Sub Pages Archive Drawer */}
        {isPageCreator && showDeletedSubs && deletedSubPages.length > 0 && (
          <div className="no-print rounded-xl bg-rose-50/70 border border-rose-200 p-2.5 flex flex-wrap items-center gap-2">
            <span className="text-[10.5px] font-bold text-rose-800 mr-1">
              {isAdmin ? 'Deleted Sub Pages (No Limit):' : 'Deleted Sub Pages (30d):'}
            </span>
            {deletedSubPages.map((sp) => {
              const info = getArchiveDaysLeft(sp.deletedAt);
              return (
                <div
                  key={sp.id}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-rose-200 px-2.5 py-1 text-[11px]"
                >
                  <span className="font-bold text-slate-800 line-through">{sp.title}</span>
                  <span className="text-[9.5px] text-rose-700 font-semibold">
                    {info.isExpired ? '>30d' : `${info.daysLeft}d`}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRestoreSubPage(sp)}
                    className="inline-flex items-center gap-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white px-1.5 py-0.5 text-[10px] font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-2.5 h-2.5" /> Restore
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleHardDeleteSubPage(sp)}
                      title="Delete Permanently"
                      className="p-0.5 rounded bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Compact KPI Strip: Expected · Confirmed · Attend ✓ · Absent ✕ · Male · Female · Children · Removed */}
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 sm:gap-2">
          <div className="rounded-xl bg-gradient-to-br from-[#0f235c] to-[#1e3a8a] text-white px-2.5 py-2">
            <p className="text-[8.5px] sm:text-[9px] font-semibold uppercase tracking-wide text-blue-200 truncate">
              Expected
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold tabular-nums leading-tight">
              {phaseCounts.expected}
            </p>
          </div>
          <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-2.5 py-2">
            <p className="text-[8.5px] sm:text-[9px] font-bold uppercase tracking-wide text-amber-800 truncate">
              Confirmed
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold text-amber-900 tabular-nums leading-tight">
              {phaseCounts.confirmed}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 px-2.5 py-2">
            <p className="text-[8.5px] sm:text-[9px] font-bold uppercase tracking-wide text-emerald-700 truncate">
              Attend ✓
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold text-emerald-800 tabular-nums leading-tight">
              {phaseCounts.attended}
            </p>
          </div>
          <div className="rounded-xl bg-rose-50 border border-rose-200/80 px-2.5 py-2">
            <p className="text-[8.5px] sm:text-[9px] font-bold uppercase tracking-wide text-rose-700 truncate">
              Absent ✕
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold text-rose-700 tabular-nums leading-tight">
              {phaseCounts.absent}
            </p>
          </div>
          <div className="rounded-xl bg-sky-50 border border-sky-200/80 px-2.5 py-2">
            <p className="text-[8.5px] sm:text-[9px] font-bold uppercase tracking-wide text-sky-700 truncate">
              Male
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold text-sky-900 tabular-nums leading-tight">
              {genderTotals.male}
            </p>
          </div>
          <div className="rounded-xl bg-pink-50 border border-pink-200/80 px-2.5 py-2">
            <p className="text-[8.5px] sm:text-[9px] font-bold uppercase tracking-wide text-pink-700 truncate">
              Female
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold text-pink-900 tabular-nums leading-tight">
              {genderTotals.female}
            </p>
          </div>
          <div className="rounded-xl bg-orange-50 border border-orange-200/80 px-2.5 py-2">
            <p className="text-[8.5px] sm:text-[9px] font-bold uppercase tracking-wide text-orange-700 truncate">
              Children
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold text-orange-900 tabular-nums leading-tight">
              {genderTotals.other}
            </p>
          </div>
          <button
            onClick={() => setStatusFilter((v) => (v === 'removed' ? 'active' : 'removed'))}
            className={`text-left rounded-xl border px-2.5 py-2 transition cursor-pointer ${
              statusFilter === 'removed'
                ? 'bg-rose-100 border-rose-300'
                : 'bg-slate-50 border-slate-200/80 hover:border-rose-200'
            }`}
          >
            <p className="text-[8.5px] sm:text-[9px] font-semibold uppercase tracking-wide text-slate-500 truncate">
              Removed
            </p>
            <p className="font-display text-lg sm:text-xl font-extrabold text-slate-700 tabular-nums leading-tight">
              {removedParticipantsCount}
            </p>
          </button>
        </div>
      </div>

      {/* Main Page Read-Only Notice + Sub Pages Summary Table */}
      {isMainView && (
        <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200/80 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-950">
          <div className="flex items-center gap-2 font-medium">
            <Lock className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
            <span>
              Main Page shows <strong>all Sub Pages combined</strong> (view only). Open a{' '}
              <strong>Sub Page</strong> above to add or edit participants.
            </span>
          </div>
          {isPageCreator && visibleSubPages.length === 0 && (
            <button
              onClick={() => {
                setEditingSubPage(null);
                setShowSubPageModal(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white px-3 py-1 text-[11px] font-bold cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              Create First Sub Page
            </button>
          )}
        </div>
      )}

      {/* Compact Toolbar */}
      <div className="no-print rounded-2xl bg-white border border-slate-200/80 shadow-sm p-2.5 flex flex-col xl:flex-row xl:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 flex-1">
          <div className="relative flex-1 min-w-[165px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isMainView ? 'Search subpage, incharge, name...' : 'Search name, incharge, stamp...'}
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white pl-8 pr-2.5 py-1.5 text-xs outline-none focus:border-blue-600"
            />
          </div>

          <Filter className="w-3.5 h-3.5 text-slate-400 hidden sm:block ml-0.5" />

          {isMainView && visibleSubPages.length > 0 && (
            <select
              value={subPageFilter}
              onChange={(e) => setSubPageFilter(e.target.value)}
              className="rounded-lg border border-indigo-200 bg-indigo-50/60 px-2 py-1.5 text-[11px] font-semibold text-indigo-900 outline-none"
            >
              <option value="ALL">All Sub Pages</option>
              {visibleSubPages.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.title} ({subPageStats[sp.id]?.expected || 0})
                </option>
              ))}
            </select>
          )}

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700 outline-none"
          >
            <option value="ALL">All Group / Zion</option>
            {sortedGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label} ({countsByGroup[g.id] || 0})
              </option>
            ))}
          </select>

          <select
            value={inchargeFilter}
            onChange={(e) => setInchargeFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700 outline-none"
          >
            <option value="ALL">All Incharges</option>
            {displayIncharges.map((inc) => (
              <option key={inc._key} value={inc._key}>
                {isMainView ? `${inc._subPageTitle} › ${inc.name}` : inc.name} (
                {countsByIncharge[inc._key]?.total || 0})
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-700 outline-none"
          >
            <option value="active">Expected (Active)</option>
            <option value="confirmed">Confirmed ✓</option>
            <option value="declined">Not Confirmed ✕</option>
            <option value="attended">Attended ✓</option>
            <option value="absent">Absent ✕</option>
            <option value="removed">Removed</option>
            <option value="all">All</option>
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

          {canInputInCurrentView && (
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
          )}
        </div>
      </div>

      {/* ===== VIEW 1: STICKY TABLE (Subpage column BEFORE Incharge on Main Page!) ===== */}
      {viewMode === 'table' && (
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
          {filteredIncharges.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-2">
              <p className="text-sm font-bold text-slate-800">
                {isMainView
                  ? 'No entries across Sub Pages yet.'
                  : incharges.length === 0
                    ? 'Add the first Incharge leader in this Sub Page'
                    : 'No matching incharges'}
              </p>
              {canInputInCurrentView && incharges.length === 0 && (
                <button
                  onClick={() => {
                    setEditingIncharge(null);
                    setShowInchargeModal(true);
                  }}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold cursor-pointer"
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
                    {isMainView && (
                      <th className="sticky top-0 left-0 z-30 min-w-[115px] w-[125px] bg-indigo-950 text-white px-2.5 py-2.5 text-[10.5px] font-bold uppercase tracking-wider border-b border-r border-indigo-900">
                        Subpage
                      </th>
                    )}
                    <th
                      className={`sticky top-0 ${
                        isMainView ? 'left-[125px]' : 'left-0'
                      } z-30 min-w-[140px] max-w-[180px] sm:min-w-[165px] bg-[#0f235c] text-white px-3 py-2.5 text-[10.5px] font-bold uppercase tracking-wider border-b border-blue-950 sticky-col-shadow`}
                    >
                      Incharge Name
                    </th>
                    {visibleGroups.map((g) => (
                      <th
                        key={g.id}
                        className="sticky top-0 z-20 min-w-[160px] max-w-[205px] bg-slate-50 px-2.5 py-2 border-b border-r border-slate-200"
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
                        M / F / C
                      </span>
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredIncharges.map((inc) => {
                    const rowStat = countsByIncharge[inc._key] || {
                      total: 0,
                      male: 0,
                      female: 0,
                      children: 0,
                    };
                    return (
                      <tr
                        key={inc._key}
                        className={`group ${inc.isRemoved ? 'bg-rose-50/40' : 'bg-white'}`}
                      >
                        {/* Subpage Sticky Column (Main Page only, BEFORE Incharge!) */}
                        {isMainView && (
                          <td className="sticky left-0 z-10 min-w-[115px] w-[125px] bg-indigo-50/90 px-2.5 py-2 border-b border-r border-indigo-100 align-top">
                            {inc._subPageId ? (
                              <button
                                onClick={() => onSelectSubPage(inc._subPageId)}
                                className="text-left text-[11px] font-bold text-indigo-900 hover:text-blue-700 hover:underline leading-snug break-words cursor-pointer"
                                title={`Open ${inc._subPageTitle}`}
                              >
                                {inc._subPageTitle}
                              </button>
                            ) : (
                              <span className="text-[10.5px] font-semibold text-slate-500">
                                {inc._subPageTitle}
                              </span>
                            )}
                          </td>
                        )}

                        {/* Sticky Incharge Name */}
                        <td
                          className={`sticky ${
                            isMainView ? 'left-[125px]' : 'left-0'
                          } z-10 px-3 py-2 border-b border-r border-slate-200 align-top sticky-col-shadow ${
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
                                <p className="text-[10px] text-slate-500 truncate max-w-[125px]">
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
                            {canInputInCurrentView && (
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
                            )}
                          </div>
                        </td>

                        {/* Age Group Cells */}
                        {visibleGroups.map((g) => {
                          const cellItems = getCellParticipants(inc._key, g.id);
                          const activeCellCount = activeParticipants.filter(
                            (p) => p._inchargeKey === inc._key && p.ageGroupId === g.id
                          ).length;
                          const cellKey = `${inc._key}__${g.id}`;
                          const isQuickAdding = canInputInCurrentView && quickAddCell === cellKey;
                          const previewItems = cellItems.slice(0, 4);
                          const extraCount = cellItems.length - previewItems.length;

                          return (
                            <td
                              key={g.id}
                              className="px-2 py-1.5 border-b border-r border-slate-100 align-top hover:bg-blue-50/15"
                            >
                              <div className="flex flex-col gap-1 min-h-[54px]">
                                {/* TOP ROW: Count + (+ Add New on Sub Pages ONLY) */}
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (canInputInCurrentView) {
                                        setActiveCell({ inchargeId: inc.id, ageGroupId: g.id });
                                      } else if (inc._subPageId) {
                                        onSelectSubPage(inc._subPageId);
                                      }
                                    }}
                                    title={canInputInCurrentView ? 'View all names' : 'Open Sub Page'}
                                    className={`inline-flex items-center justify-center rounded-md px-1.5 py-0.5 text-[10.5px] font-extrabold tabular-nums shrink-0 cursor-pointer ${
                                      activeCellCount > 0
                                        ? 'text-white'
                                        : 'bg-slate-100 text-slate-500'
                                    }`}
                                    style={
                                      activeCellCount > 0 ? { backgroundColor: g.color } : undefined
                                    }
                                  >
                                    {activeCellCount}
                                  </button>

                                  {canInputInCurrentView && !inc.isRemoved && (
                                    <div className="no-print flex-1 min-w-0">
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
                                            className="rounded bg-blue-700 text-white px-1.5 py-0.5 text-[9.5px] font-bold cursor-pointer shrink-0"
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
                                          className="inline-flex items-center justify-center gap-0.5 rounded-md border border-dashed border-blue-300 bg-blue-50/50 hover:bg-blue-100/70 text-blue-700 px-1.5 py-0.5 text-[10px] font-bold transition w-full cursor-pointer"
                                        >
                                          <Plus className="w-2.5 h-2.5" />
                                          Add New
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>

                                {/* NAMES BELOW */}
                                {previewItems.length > 0 && (
                                  <div className="flex flex-col gap-0.5">
                                    {previewItems.map((p) => (
                                      <div
                                        key={p._key}
                                        onClick={() => {
                                          if (canInputInCurrentView) {
                                            setActiveCell({ inchargeId: inc.id, ageGroupId: g.id });
                                          } else if (inc._subPageId) {
                                            onSelectSubPage(inc._subPageId);
                                          }
                                        }}
                                        className={`flex items-center justify-between gap-1 rounded px-1.5 py-0.5 text-[10.5px] border cursor-pointer ${
                                          p.isRemoved
                                            ? 'bg-rose-50 border-rose-200 text-rose-800/80'
                                            : p.reportStatus === 'attended'
                                              ? 'bg-emerald-50/70 border-emerald-200 text-slate-900'
                                              : p.reportStatus === 'absent'
                                                ? 'bg-rose-50/60 border-rose-200 text-slate-700'
                                                : 'bg-slate-50 border-slate-200/70 text-slate-800 hover:border-blue-300'
                                        }`}
                                      >
                                        <span
                                          className={`font-medium truncate min-w-0 ${
                                            p.isRemoved ? 'line-through' : ''
                                          }`}
                                        >
                                          {p.name}
                                        </span>
                                        <div className="flex items-center gap-1 shrink-0">
                                          {effectivePhase === 'expectation' ? (
                                            <span
                                              className={`text-[8.5px] ${
                                                p.isRemoved
                                                  ? 'text-rose-700 font-bold'
                                                  : 'text-slate-400'
                                              }`}
                                            >
                                              {p.isRemoved
                                                ? `✕${getShortName(p.removedBy?.name).split(' ')[0]}`
                                                : getShortName(p.createdBy?.name).split(' ')[0]}
                                            </span>
                                          ) : (
                                            renderPhaseBadgeOrToggle(p, true)
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                    {extraCount > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (canInputInCurrentView) {
                                            setActiveCell({ inchargeId: inc.id, ageGroupId: g.id });
                                          } else if (inc._subPageId) {
                                            onSelectSubPage(inc._subPageId);
                                          }
                                        }}
                                        className="text-[9.5px] font-bold text-blue-700 hover:underline text-left pl-0.5 cursor-pointer"
                                      >
                                        +{extraCount} more
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                          );
                        })}

                        {/* Sticky Right Total with M/F/C */}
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
                            <span className="text-pink-700">{rowStat.female}</span>/
                            <span className="text-orange-700">{rowStat.children}</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                <tfoot>
                  <tr>
                    {isMainView && (
                      <td className="sticky bottom-0 left-0 z-30 bg-indigo-950 text-indigo-200 px-2.5 py-2 text-[9.5px] font-bold uppercase tracking-wider">
                        All Sub
                      </td>
                    )}
                    <td
                      className={`sticky bottom-0 ${
                        isMainView ? 'left-[125px]' : 'left-0'
                      } z-30 bg-[#0f235c] text-white px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider sticky-col-shadow`}
                    >
                      Total
                      <span className="block text-[8.5px] font-semibold normal-case text-blue-200">
                        M:{genderTotals.male} F:{genderTotals.female} C:{genderTotals.other}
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
                    <td className="sticky bottom-0 sm:right-0 z-30 bg-amber-400 text-slate-950 px-2 py-2 text-center border-t-2 border-amber-500 sticky-col-right-shadow">
                      <span className="font-display text-base font-extrabold tabular-nums leading-none">
                        {grandTotal}
                      </span>
                      <span className="block text-[8.5px] font-bold text-slate-900 tabular-nums">
                        ✓{phaseCounts.attended}/✕{phaseCounts.absent}
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ===== VIEW 2: LIST VIEW (with Subpage Badge on Main Page) ===== */}
      {viewMode === 'list' && (
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between text-xs text-slate-600 flex-wrap gap-2">
            <span className="font-semibold">{flatParticipants.length} record(s)</span>
            <span className="font-bold tabular-nums text-[11px]">
              Exp: {phaseCounts.expected} · Conf: {phaseCounts.confirmed} ·{' '}
              <span className="text-emerald-700">✓ {phaseCounts.attended}</span> ·{' '}
              <span className="text-rose-600">✕ {phaseCounts.absent}</span>
            </span>
          </div>
          {flatParticipants.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No participants match current filters.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {flatParticipants.map((p) => {
                const inc = inchargeMap.get(p._inchargeKey);
                const grp = groupMap.get(p.ageGroupId);
                return (
                  <div
                    key={p._key}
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
                        {isMainView && (
                          <button
                            onClick={() => p._subPageId && onSelectSubPage(p._subPageId)}
                            className="rounded-full bg-indigo-100 text-indigo-800 px-2 py-0 text-[9.5px] font-bold hover:bg-indigo-200 cursor-pointer"
                          >
                            {p._subPageTitle}
                          </button>
                        )}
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
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-1.5 py-0 text-[9.5px] font-medium text-slate-600">
                          <UserCheck className="w-2.5 h-2.5" />
                          {getShortName(p.createdBy?.name)} · {formatTimestamp(p.createdAt)}
                        </span>
                        {p.confirmStatus && !p.isRemoved && (
                          <span
                            className={`rounded-full px-1.5 py-0 text-[9.5px] font-semibold ${
                              p.confirmStatus === 'confirmed'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {p.confirmStatus === 'confirmed' ? 'Confirmed ✓' : 'Not Confirmed ✕'}
                          </span>
                        )}
                        {p.reportStatus && !p.isRemoved && (
                          <span
                            className={`rounded-full px-1.5 py-0 text-[9.5px] font-semibold ${
                              p.reportStatus === 'attended'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {p.reportStatus === 'attended' ? 'Attend ✓' : 'Absent ✕'}
                          </span>
                        )}
                        {p.isRemoved && p.removedBy && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 px-1.5 py-0 text-[9.5px] font-semibold text-rose-800">
                            <UserX className="w-2.5 h-2.5" />
                            Removed: {getShortName(p.removedBy.name)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="no-print flex items-center gap-1.5 shrink-0">
                      {renderPhaseBadgeOrToggle(p, false)}
                      {canInputInCurrentView ? (
                        <>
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
                        </>
                      ) : (
                        p._subPageId && (
                          <button
                            onClick={() => onSelectSubPage(p._subPageId)}
                            className="rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 px-2.5 py-1 text-[10.5px] font-semibold cursor-pointer"
                          >
                            Open
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===== VIEW 3: GRID VIEW (with Subpage Badge on every card) ===== */}
      {viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredIncharges.length === 0 ? (
            <div className="col-span-full rounded-2xl bg-white border border-slate-200 py-10 text-center text-xs text-slate-500">
              No incharge cards found.
            </div>
          ) : (
            filteredIncharges.map((inc) => {
              const st = countsByIncharge[inc._key] || { total: 0, male: 0, female: 0, children: 0 };
              return (
                <div
                  key={inc._key}
                  className={`rounded-2xl border shadow-sm p-3.5 flex flex-col gap-2.5 ${
                    inc.isRemoved ? 'bg-rose-50/40 border-rose-200' : 'bg-white border-slate-200/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      {isMainView && (
                        <button
                          onClick={() => inc._subPageId && onSelectSubPage(inc._subPageId)}
                          className="mb-1 inline-flex rounded-full bg-indigo-100 text-indigo-800 px-2 py-0 text-[9.5px] font-bold hover:bg-indigo-200 cursor-pointer"
                        >
                          {inc._subPageTitle}
                        </button>
                      )}
                      <h3
                        className={`font-display text-sm font-bold truncate ${
                          inc.isRemoved ? 'line-through text-rose-800' : 'text-slate-900'
                        }`}
                      >
                        {inc.name}
                      </h3>
                      <p className="text-[10.5px] text-slate-500">
                        M: <strong className="text-sky-700">{st.male}</strong> · F:{' '}
                        <strong className="text-pink-700">{st.female}</strong> · C:{' '}
                        <strong className="text-orange-700">{st.children}</strong>
                      </p>
                    </div>
                    <span className="rounded-xl bg-blue-900 text-white px-2.5 py-1 text-sm font-extrabold tabular-nums">
                      {st.total}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {visibleGroups.map((g) => {
                      const c = activeParticipants.filter(
                        (p) => p._inchargeKey === inc._key && p.ageGroupId === g.id
                      ).length;
                      return (
                        <button
                          key={g.id}
                          onClick={() => {
                            if (canInputInCurrentView) {
                              setActiveCell({ inchargeId: inc.id, ageGroupId: g.id });
                            } else if (inc._subPageId) {
                              onSelectSubPage(inc._subPageId);
                            }
                          }}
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
            })
          )}
        </div>
      )}

      {/* ===== VIEW 4: SUMMARY VIEW (Age Group + Stage + Sub Pages Rollup!) ===== */}
      {viewMode === 'summary' && (
        <div className="space-y-4">
          {isMainView && visibleSubPages.length > 0 && (
            <div className="rounded-2xl bg-white border border-indigo-200/80 shadow-sm overflow-hidden">
              <div className="px-4 py-2.5 bg-indigo-50/70 border-b border-indigo-100 flex items-center justify-between flex-wrap gap-2">
                <h3 className="font-display text-xs sm:text-sm font-bold text-indigo-950">
                  All Sub Pages Summary ({visibleSubPages.length})
                </h3>
                <span className="text-[11px] font-bold text-indigo-900 tabular-nums">
                  Total: {phaseCounts.expected} (M:{genderTotals.male} F:{genderTotals.female} C:
                  {genderTotals.other})
                </span>
              </div>
              <div className="overflow-x-auto custom-scroll">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="px-3.5 py-2">Sub Page</th>
                      <th className="px-2.5 py-2 text-center text-blue-900">Expected</th>
                      <th className="px-2.5 py-2 text-center text-amber-700">Confirmed</th>
                      <th className="px-2.5 py-2 text-center text-emerald-700">Attend ✓</th>
                      <th className="px-2.5 py-2 text-center text-rose-600">Absent ✕</th>
                      <th className="px-2.5 py-2 text-center text-sky-700">Male</th>
                      <th className="px-2.5 py-2 text-center text-pink-700">Female</th>
                      <th className="px-2.5 py-2 text-center text-orange-700">Children</th>
                      <th className="px-3.5 py-2 text-right">Open</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleSubPages.map((sp) => {
                      const s = subPageStats[sp.id] || {
                        expected: 0,
                        confirmed: 0,
                        attended: 0,
                        absent: 0,
                        male: 0,
                        female: 0,
                        other: 0,
                      };
                      return (
                        <tr key={sp.id} className="hover:bg-blue-50/30">
                          <td className="px-3.5 py-2 font-bold text-slate-900">{sp.title}</td>
                          <td className="px-2.5 py-2 text-center font-extrabold text-blue-950 tabular-nums">
                            {s.expected}
                          </td>
                          <td className="px-2.5 py-2 text-center font-bold text-amber-800 tabular-nums">
                            {s.confirmed}
                          </td>
                          <td className="px-2.5 py-2 text-center font-bold text-emerald-700 tabular-nums">
                            {s.attended}
                          </td>
                          <td className="px-2.5 py-2 text-center font-bold text-rose-600 tabular-nums">
                            {s.absent}
                          </td>
                          <td className="px-2.5 py-2 text-center font-semibold text-sky-800 tabular-nums">
                            {s.male}
                          </td>
                          <td className="px-2.5 py-2 text-center font-semibold text-pink-800 tabular-nums">
                            {s.female}
                          </td>
                          <td className="px-2.5 py-2 text-center font-semibold text-orange-800 tabular-nums">
                            {s.other}
                          </td>
                          <td className="px-3.5 py-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => onSelectSubPage(sp.id)}
                                className="rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 px-2 py-0.5 text-[10.5px] font-semibold cursor-pointer"
                              >
                                Open
                              </button>
                              <button
                                onClick={() => onShare(event, sp)}
                                title={`Share ${sp.title} Link & QR`}
                                className="p-1 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                              >
                                <QrCode className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-slate-900">By Group / Zion</h3>
                <span className="text-[11px] font-bold tabular-nums">
                  <span className="text-sky-700">M:{genderTotals.male}</span> ·{' '}
                  <span className="text-pink-700">F:{genderTotals.female}</span> ·{' '}
                  <span className="text-orange-700">C:{genderTotals.other}</span> ·{' '}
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
                <h3 className="font-display text-sm font-bold text-slate-900">Stage Summary</h3>
                <span className="text-[11px] font-bold text-slate-500 uppercase">
                  {effectivePhase}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-center">
                <div className="rounded-xl bg-blue-50 border border-blue-200 p-3">
                  <p className="text-[10px] font-bold uppercase text-blue-700">1. Expected</p>
                  <p className="font-display text-2xl font-extrabold text-blue-950 tabular-nums">
                    {phaseCounts.expected}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
                  <p className="text-[10px] font-bold uppercase text-amber-800">2. Confirmed</p>
                  <p className="font-display text-2xl font-extrabold text-amber-900 tabular-nums">
                    {phaseCounts.confirmed}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                  <p className="text-[10px] font-bold uppercase text-emerald-700">3. Attend ✓</p>
                  <p className="font-display text-2xl font-extrabold text-emerald-800 tabular-nums">
                    {phaseCounts.attended}
                  </p>
                </div>
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3">
                  <p className="text-[10px] font-bold uppercase text-rose-700">3. Absent ✕</p>
                  <p className="font-display text-2xl font-extrabold text-rose-700 tabular-nums">
                    {phaseCounts.absent}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <AgeGroupModal
        key={`${showAgeGroupsModal}-${activeSubPageId || 'main'}`}
        open={showAgeGroupsModal}
        title={activeSubPage ? `Group / Zion — ${activeSubPage.title}` : 'Default Group / Zion'}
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

      {isPageCreator && (
        <MembersModal
          open={showMembersModal}
          event={event}
          subPages={subPages}
          mainIncharges={incharges}
          subPageDataMap={subPageDataMap}
          onRemoveFromEvent={async (uid, spIds) => {
            try {
              await removeMemberFromEvent(event.id, uid, spIds);
              onToast('Member removed from event');
            } catch (err) {
              console.error('Remove member error:', err);
              const code = (err as { code?: string })?.code;
              onToast(code ? `Could not remove member (${code})` : 'Could not remove member', 'error');
            }
          }}
          onRemoveFromSubPage={async (spId, uid) => {
            try {
              await removeMemberFromSubPage(event.id, spId, uid);
              onToast('Member removed from sub page');
            } catch (err) {
              console.error('Remove sub member error:', err);
              const code = (err as { code?: string })?.code;
              onToast(code ? `Could not remove member (${code})` : 'Could not remove member', 'error');
            }
          }}
          onClose={() => setShowMembersModal(false)}
        />
      )}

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

      {canInputInCurrentView && (
        <>
          <InchargeModal
            key={`${showInchargeModal}-${editingIncharge?.id || 'new'}`}
            open={showInchargeModal}
            editingIncharge={editingIncharge}
            defaultName=""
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
            effectivePhase={effectivePhase}
            onAdd={handleAddParticipant}
            onUpdate={handleUpdateParticipant}
            onSetRemoved={handleSetParticipantRemoved}
            onSetConfirm={handleSetConfirm}
            onSetReport={handleSetReport}
            onClose={() => setActiveCell(null)}
          />
        </>
      )}
    </div>
  );
}
