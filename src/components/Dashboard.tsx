import { useState } from 'react';
import {
  Calendar,
  FolderPlus,
  Link2,
  MapPin,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  Users,
  Archive,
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
  const [joinInput, setJoinInput] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [showTrash, setShowTrash] = useState(false);

  const q = search.trim().toLowerCase();

  // Deleted events visible in Archive/Trash: 30-day limit for normal users, NO limit for Admin
  const trashEvents = events.filter((ev) => {
    if (!ev.isDeleted) return false;
    if (isAdmin) return true;
    const { isExpired } = getArchiveDaysLeft(ev.deletedAt);
    return !isExpired && ev.createdBy?.uid === currentUid;
  });

  const filtered = (showTrash ? trashEvents : events)
    .filter((ev) => {
      if (!showTrash && ev.isDeleted) return false;
      if (!showTrash && !showArchived && ev.isArchived) return false;
      if (categoryFilter !== 'ALL' && ev.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.location?.toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q) ||
        ev.createdBy?.name?.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));

  const handleJoinLink = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseShareRoute(joinInput);
    if (parsed) {
      onOpenEvent(parsed.eventId, parsed.subPageId);
      setJoinInput('');
    }
  };

  return (
    <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-4 sm:py-5 space-y-4 animate-fade-in">
      {/* Compact Hero Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0f235c] via-[#1e3a8a] to-[#2563eb] text-white p-4 sm:p-5 shadow-md shadow-blue-900/15">
        <div className="absolute -top-16 -right-12 w-48 h-48 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
              Church Events &amp; Gatherings
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight">
              Live Attendance Workspace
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

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 custom-scroll">
          <button
            onClick={() => setCategoryFilter('ALL')}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
              categoryFilter === 'ALL'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            All ({events.filter((e) => !e.isDeleted && (showArchived || !e.isArchived)).length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-blue-700 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 md:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pages..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs outline-none focus:border-blue-600"
            />
          </div>
          <button
            onClick={() => {
              setShowTrash(false);
              setShowArchived((v) => !v);
            }}
            title="Toggle archived pages"
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer shrink-0 ${
              showArchived && !showTrash
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Archived</span>
          </button>
          <button
            onClick={() => setShowTrash((v) => !v)}
            title={isAdmin ? 'Archive / Trash (No Limit for Admin)' : 'Deleted Archive (30 days)'}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer shrink-0 ${
              showTrash
                ? 'bg-rose-50 border-rose-300 text-rose-700'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-rose-50/70 hover:text-rose-700'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              Trash{trashEvents.length > 0 ? ` (${trashEvents.length})` : ''}
            </span>
          </button>
        </div>
      </div>

      {/* Compact Event Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-10 text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-3">
            <FolderPlus className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-bold text-slate-900">
            {events.length === 0 ? 'No events yet' : 'No matching events'}
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            {events.length === 0
              ? 'Create your first church event or gathering page to start counting.'
              : 'Try clearing your search or selecting another category.'}
          </p>
          {events.length === 0 && (
            <button
              onClick={onCreateEvent}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create First Event
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filtered.map((ev) => {
            const isCreator = ev.createdBy?.uid === currentUid;
            const isSubOnly =
              !isCreator &&
              !isAdmin &&
              !ev.memberUids?.includes(currentUid) &&
              ev.subPageOnlyMemberUids?.includes(currentUid);
            const archiveInfo = ev.isDeleted ? getArchiveDaysLeft(ev.deletedAt) : null;

            return (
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
                      {ev.isDeleted && archiveInfo && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ${
                            archiveInfo.isExpired
                              ? 'bg-slate-900 text-amber-300'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {archiveInfo.isExpired
                            ? 'Expired (>30d · Admin)'
                            : `Deleted · ${archiveInfo.daysLeft}d left`}
                        </span>
                      )}
                      {!ev.isDeleted && ev.isArchived && (
                        <span className="rounded-full bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[9.5px] font-bold">
                          Archived
                        </span>
                      )}
                      {!ev.isDeleted && (isCreator ? (
                        <span className="rounded-full bg-slate-100 text-slate-600 px-1.5 py-0.5 text-[9.5px] font-semibold">
                          Owner
                        </span>
                      ) : isSubOnly ? (
                        <span className="rounded-full bg-indigo-50 text-indigo-700 px-1.5 py-0.5 text-[9.5px] font-semibold">
                          Sub Page
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 text-emerald-700 px-1.5 py-0.5 text-[9.5px] font-semibold">
                          Shared
                        </span>
                      ))}
                    </div>
                    {ev.isDeleted ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onRestoreEvent(ev);
                        }}
                        title="Restore from Archive"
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
            );
          })}
        </div>
      )}
    </div>
  );
}
