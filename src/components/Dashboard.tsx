import { useMemo, useState } from 'react';
import {
  Calendar,
  ExternalLink,
  Filter,
  FolderPlus,
  LayoutGrid,
  Link2,
  List,
  MapPin,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Shield,
  Table2,
  Trash2,
  Users,
} from 'lucide-react';
import type { ChurchEvent } from '../types';
import {
  formatEventDate,
  formatEventTime,
  formatTimestamp,
  getArchiveDaysLeft,
  getShortName,
  parseShareRoute,
} from '../utils/format';

interface DashboardProps {
  events: ChurchEvent[];
  categories: string[];
  currentUid: string;
  isAdmin: boolean;
  onCreateEvent: () => void;
  onOpenEvent: (eventId: string, subPageId?: string | null) => void;
  onShareEvent: (event: ChurchEvent) => void;
  onRestoreEvent: (event: ChurchEvent) => void;
  onOpenAdmin: () => void;
}

export function Dashboard({
  events,
  categories,
  currentUid,
  isAdmin,
  onCreateEvent,
  onOpenEvent,
  onShareEvent,
  onRestoreEvent,
  onOpenAdmin,
}: DashboardProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'updated_desc' | 'date_desc' | 'date_asc' | 'title_asc'>('updated_desc');
  const [viewMode, setViewMode] = useState<'table' | 'list' | 'grid'>('table');
  const [joinInput, setJoinInput] = useState('');
  const [showTrash, setShowTrash] = useState(false);

  const q = search.trim().toLowerCase();

  // Deleted events: 30-day limit for normal users, NO limit for Admin
  const trashEvents = useMemo(
    () =>
      events.filter((ev) => {
        if (!ev.isDeleted) return false;
        if (isAdmin) return true;
        const { isExpired } = getArchiveDaysLeft(ev.deletedAt);
        return !isExpired && ev.createdBy?.uid === currentUid;
      }),
    [events, isAdmin, currentUid]
  );

  const availableCategories = useMemo(() => {
    const set = new Set<string>(categories);
    events.forEach((e) => {
      if (!e.isDeleted && e.category) set.add(e.category);
    });
    return [...set];
  }, [categories, events]);

  const filtered = useMemo(() => {
    const base = showTrash ? trashEvents : events;
    return base
      .filter((ev) => {
        if (!showTrash && ev.isDeleted) return false;
        if (categoryFilter !== 'ALL' && ev.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          ev.title.toLowerCase().includes(q) ||
          ev.location?.toLowerCase().includes(q) ||
          ev.category.toLowerCase().includes(q) ||
          ev.createdBy?.name?.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'title_asc') return (a.title || '').localeCompare(b.title || '');
        if (sortBy === 'date_desc') return (b.date || '').localeCompare(a.date || '');
        if (sortBy === 'date_asc') return (a.date || '').localeCompare(b.date || '');
        return (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0);
      });
  }, [showTrash, trashEvents, events, categoryFilter, q, sortBy]);

  const handleJoinLink = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseShareRoute(joinInput);
    if (parsed) {
      onOpenEvent(parsed.eventId, parsed.subPageId);
      setJoinInput('');
    }
  };

  const getRoleBadge = (ev: ChurchEvent) => {
    if (ev.isDeleted) {
      const info = getArchiveDaysLeft(ev.deletedAt);
      return (
        <span
          className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ${
            info.isExpired ? 'bg-slate-900 text-amber-300' : 'bg-rose-100 text-rose-800'
          }`}
        >
          {info.isExpired ? 'Expired (>30d)' : `${info.daysLeft}d left`}
        </span>
      );
    }
    if (ev.createdBy?.uid === currentUid) {
      return (
        <span className="rounded-full bg-slate-100 text-slate-600 px-1.5 py-0.5 text-[9.5px] font-semibold">
          Owner
        </span>
      );
    }
    const isSubOnly =
      !isAdmin &&
      !ev.memberUids?.includes(currentUid) &&
      ev.subPageOnlyMemberUids?.includes(currentUid);
    if (isSubOnly) {
      return (
        <span className="rounded-full bg-indigo-50 text-indigo-700 px-1.5 py-0.5 text-[9.5px] font-semibold">
          Sub Page
        </span>
      );
    }
    return (
      <span className="rounded-full bg-emerald-50 text-emerald-700 px-1.5 py-0.5 text-[9.5px] font-semibold">
        Shared
      </span>
    );
  };

  return (
    <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-4 sm:py-5 space-y-3.5 animate-fade-in">
      {/* Compact Hero Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0f235c] via-[#1e3a8a] to-[#2563eb] text-white p-4 sm:p-5 shadow-md shadow-blue-900/15">
        <div className="absolute -top-16 -right-12 w-48 h-48 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
              {showTrash ? 'Deleted Pages (30 Days)' : 'Events & Gatherings'}
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight">
              {showTrash ? 'Deleted' : 'Info'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleJoinLink} className="flex items-center gap-1.5 flex-1 sm:flex-initial">
              <div className="relative flex-1 sm:w-64">
                <Link2 className="w-3.5 h-3.5 text-blue-200 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value)}
                  placeholder="Paste link or event ID..."
                  className="w-full rounded-xl bg-white/15 border border-white/25 placeholder:text-blue-100/70 text-white pl-8 pr-3 py-1.5 text-xs outline-none focus:bg-white/20 focus:border-white/50"
                />
              </div>
              <button
                type="submit"
                disabled={!joinInput.trim()}
                className="rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-bold px-3 py-1.5 text-xs cursor-pointer shrink-0"
              >
                Open
              </button>
            </form>

            {isAdmin && (
              <button
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 px-3 py-1.5 text-xs font-semibold text-amber-100 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                Admin
              </button>
            )}
            <button
              onClick={onCreateEvent}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-blue-50 text-blue-950 px-3.5 py-1.5 text-xs font-bold shadow-sm cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Page
            </button>
          </div>
        </div>
      </div>

      {/* Unified Toolbar (Same as Users Tab — Default Table!) */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 flex-1">
          <div className="relative flex-1 min-w-[160px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, location, creator..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pl-8 pr-2.5 py-2 text-xs outline-none focus:border-blue-600"
            />
          </div>

          <Filter className="w-3.5 h-3.5 text-slate-400 hidden sm:block ml-0.5" />

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 outline-none"
          >
            <option value="ALL">
              All Categories ({(showTrash ? trashEvents : events.filter((e) => !e.isDeleted)).length})
            </option>
            {availableCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 outline-none"
          >
            <option value="updated_desc">Recently Updated</option>
            <option value="date_desc">Newest Date</option>
            <option value="date_asc">Oldest Date</option>
            <option value="title_asc">Title A–Z</option>
          </select>

          <button
            onClick={() => setShowTrash((v) => !v)}
            title={isAdmin ? 'Deleted (No Limit for Admin)' : 'Deleted (Restore within 30 days)'}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-[11px] font-semibold transition cursor-pointer shrink-0 ${
              showTrash
                ? 'bg-rose-600 border-rose-600 text-white'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-700'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Deleted{trashEvents.length > 0 ? ` (${trashEvents.length})` : ''}</span>
          </button>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-0.5 self-start lg:self-auto shrink-0">
          {(
            [
              { id: 'table', label: 'Table', icon: Table2 },
              { id: 'list', label: 'List', icon: List },
              { id: 'grid', label: 'Grid', icon: LayoutGrid },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setViewMode(item.id)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                  viewMode === item.id ? 'bg-white text-blue-800 shadow-sm' : 'text-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-10 text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-3">
            <FolderPlus className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-bold text-slate-900">
            {showTrash
              ? 'No deleted pages'
              : events.filter((e) => !e.isDeleted).length === 0
                ? 'No pages yet'
                : 'No matching pages'}
          </h3>
          {!showTrash && events.filter((e) => !e.isDeleted).length === 0 && (
            <button
              onClick={onCreateEvent}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create First Page
            </button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        /* ===== TABLE VIEW (DEFAULT) ===== */
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto custom-scroll">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Title</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Schedule</th>
                  <th className="px-3 py-3">Location</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-center">Group / Zion</th>
                  <th className="px-3 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((ev) => (
                  <tr
                    key={ev.id}
                    onClick={() => onOpenEvent(ev.id)}
                    className={`cursor-pointer ${
                      ev.isDeleted ? 'bg-rose-50/40 hover:bg-rose-50/70' : 'hover:bg-blue-50/30'
                    }`}
                  >
                    <td className="px-4 py-3 font-bold text-slate-900">
                      <span className="hover:text-blue-700 hover:underline">{ev.title}</span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-full bg-blue-50 text-blue-800 px-2 py-0.5 text-[10px] font-bold whitespace-nowrap">
                        {ev.category}
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-slate-600">
                      {formatEventDate(ev.date)}
                      {ev.time ? ` · ${formatEventTime(ev.time)}` : ''}
                    </td>
                    <td className="px-3 py-3 text-slate-600 max-w-[160px] truncate">
                      {ev.location || '—'}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">{getRoleBadge(ev)}</td>
                    <td className="px-3 py-3 text-center font-bold tabular-nums text-slate-700">
                      {ev.ageGroups?.length || 0}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-[11px] text-slate-500">
                      {getShortName(ev.updatedBy?.name || ev.createdBy?.name)} ·{' '}
                      {formatTimestamp(ev.updatedAt)}
                    </td>
                    <td
                      className="px-4 py-3 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {ev.isDeleted ? (
                        <button
                          onClick={() => onRestoreEvent(ev)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-[10.5px] font-bold cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Restore
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onOpenEvent(ev.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-700 hover:bg-blue-800 text-white px-2.5 py-1 text-[10.5px] font-semibold cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Open
                          </button>
                          <button
                            onClick={() => onShareEvent(ev)}
                            title="Share link / QR Code"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : viewMode === 'list' ? (
        /* ===== LIST VIEW ===== */
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm divide-y divide-slate-100 overflow-hidden">
          {filtered.map((ev) => (
            <div
              key={ev.id}
              onClick={() => onOpenEvent(ev.id)}
              className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer ${
                ev.isDeleted ? 'bg-rose-50/40' : 'hover:bg-slate-50/70'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap mb-1">
                  <span className="rounded-full bg-blue-50 text-blue-800 px-2 py-0.5 text-[10px] font-bold">
                    {ev.category}
                  </span>
                  {getRoleBadge(ev)}
                  <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-500">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    {formatEventDate(ev.date)}
                    {ev.time ? ` · ${formatEventTime(ev.time)}` : ''}
                  </span>
                </div>
                <h3 className="font-display text-sm font-bold text-slate-900 truncate">{ev.title}</h3>
                <p className="text-[10.5px] text-slate-500 mt-0.5">
                  {ev.location ? `${ev.location} · ` : ''}
                  {ev.ageGroups?.length || 0} Group / Zion ·{' '}
                  {getShortName(ev.updatedBy?.name || ev.createdBy?.name)} ·{' '}
                  {formatTimestamp(ev.updatedAt)}
                </p>
              </div>
              <div
                className="flex items-center gap-1.5 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                {ev.isDeleted ? (
                  <button
                    onClick={() => onRestoreEvent(ev)}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restore
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => onOpenEvent(ev.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-blue-700 text-white px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
                    >
                      <ExternalLink className="w-3 h-3" /> Open
                    </button>
                    <button
                      onClick={() => onShareEvent(ev)}
                      className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      <QrCode className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* ===== GRID VIEW ===== */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filtered.map((ev) => (
            <div
              key={ev.id}
              onClick={() => onOpenEvent(ev.id)}
              className={`group rounded-2xl border shadow-sm hover:shadow-md transition p-4 flex flex-col justify-between gap-3 cursor-pointer ${
                ev.isDeleted
                  ? 'bg-rose-50/40 border-rose-200 hover:border-rose-300'
                  : 'bg-white border-slate-200/80 hover:border-blue-300'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1.5 mb-2">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="rounded-full bg-blue-50 text-blue-800 px-2 py-0.5 text-[10px] font-bold">
                      {ev.category}
                    </span>
                    {getRoleBadge(ev)}
                  </div>
                  {ev.isDeleted ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRestoreEvent(ev);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-1 text-[10px] font-bold cursor-pointer shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Restore
                    </button>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onShareEvent(ev);
                      }}
                      title="Share link / QR Code"
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-blue-50 hover:text-blue-700 transition cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <h3 className="font-display text-sm sm:text-[15px] font-bold text-slate-900 group-hover:text-blue-800 transition line-clamp-2 leading-snug">
                  {ev.title}
                </h3>

                <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    {formatEventDate(ev.date)}
                    {ev.time ? ` · ${formatEventTime(ev.time)}` : ''}
                  </span>
                  {ev.location && (
                    <span className="inline-flex items-center gap-1 truncate max-w-[145px]">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      {ev.location}
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10.5px] text-slate-500">
                <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                  <Users className="w-3 h-3 text-blue-600" />
                  {ev.ageGroups?.length || 0} Group / Zion
                </span>
                <span className="truncate max-w-[140px]">
                  {getShortName(ev.updatedBy?.name || ev.createdBy?.name)} ·{' '}
                  {formatTimestamp(ev.updatedAt)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
