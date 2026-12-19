import { useState } from 'react';
import {
  Calendar,
  FolderPlus,
  Link2,
  MapPin,
  Plus,
  QrCode,
  Search,
  Shield,
  Users,
  Archive,
} from 'lucide-react';
import type { ChurchEvent, EventCategory } from '../types';
import { EVENT_CATEGORIES } from '../utils/defaults';
import { formatEventDate, formatTimestamp, getShortName } from '../utils/format';

interface DashboardProps {
  events: ChurchEvent[];
  currentUid: string;
  isAdmin: boolean;
  onCreateEvent: () => void;
  onOpenEvent: (eventId: string) => void;
  onShareEvent: (event: ChurchEvent) => void;
  onOpenAdmin: () => void;
}

export function Dashboard({
  events,
  currentUid,
  isAdmin,
  onCreateEvent,
  onOpenEvent,
  onShareEvent,
  onOpenAdmin,
}: DashboardProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | EventCategory>('ALL');
  const [joinInput, setJoinInput] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const q = search.trim().toLowerCase();

  const filtered = events
    .filter((ev) => {
      if (!showArchived && ev.isArchived) return false;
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
    const raw = joinInput.trim();
    if (!raw) return;
    const match = raw.match(/\/event\/([^/?#]+)/);
    const id = match ? decodeURIComponent(match[1]) : raw.replace(/[^a-zA-Z0-9_-]/g, '');
    if (id) {
      onOpenEvent(id);
      setJoinInput('');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 animate-fade-in">
      {/* Hero header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0f235c] via-[#1e3a8a] to-[#2563eb] text-white p-6 sm:p-8 shadow-lg shadow-blue-900/15">
        <div className="absolute -top-20 -right-16 w-64 h-64 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-300">
              Church Events &amp; Gatherings
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
              Live Attendance Workspace
            </h1>
            <p className="text-sm text-blue-100/90 mt-1.5 max-w-xl">
              Create a counting page with a title, share the link or QR code with leaders, and watch participant counts update live.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isAdmin && (
              <button
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-2 rounded-2xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 px-4 py-3 text-sm font-semibold text-amber-100 transition cursor-pointer"
              >
                <Shield className="w-4 h-4" />
                Admin Panel
              </button>
            )}
            <button
              onClick={onCreateEvent}
              className="inline-flex items-center gap-2 rounded-2xl bg-white hover:bg-blue-50 text-blue-950 px-5 py-3 text-sm font-bold shadow-md transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create New Page
            </button>
          </div>
        </div>

        {/* Join via link or event ID */}
        <form onSubmit={handleJoinLink} className="relative mt-6 flex flex-col sm:flex-row gap-2 max-w-xl">
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 text-blue-200 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
              placeholder="Paste a shared event link or event ID to open..."
              className="w-full rounded-xl bg-white/15 border border-white/25 placeholder:text-blue-100/70 text-white pl-10 pr-4 py-2.5 text-sm outline-none focus:bg-white/20 focus:border-white/50 transition"
            />
          </div>
          <button
            type="submit"
            disabled={!joinInput.trim()}
            className="rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-bold px-5 py-2.5 text-sm transition cursor-pointer shrink-0"
          >
            Open Link
          </button>
        </form>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scroll">
          <button
            onClick={() => setCategoryFilter('ALL')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              categoryFilter === 'ALL'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            All ({events.filter((e) => showArchived || !e.isArchived).length})
          </button>
          {EVENT_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-blue-700 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pages..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
            />
          </div>
          <button
            onClick={() => setShowArchived((v) => !v)}
            title="Toggle archived pages"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer shrink-0 ${
              showArchived
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Archived</span>
          </button>
        </div>
      </div>

      {/* Event Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-dashed border-slate-300 p-12 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
            <FolderPlus className="w-7 h-7" />
          </div>
          <h3 className="font-display text-lg font-bold text-slate-900">
            {events.length === 0 ? 'No events yet' : 'No matching events'}
          </h3>
          <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
            {events.length === 0
              ? 'Create your first church event, education session, or gathering page to start counting participants.'
              : 'Try clearing your search or selecting another category.'}
          </p>
          {events.length === 0 && (
            <button
              onClick={onCreateEvent}
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-blue-700 hover:bg-blue-800 text-white px-5 py-3 text-sm font-semibold shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create First Event
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((ev) => {
            const isCreator = ev.createdBy?.uid === currentUid;
            return (
              <div
                key={ev.id}
                onClick={() => onOpenEvent(ev.id)}
                className="group rounded-3xl bg-white border border-slate-200/80 shadow-sm hover:shadow-lg hover:border-blue-300 transition p-5 flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="rounded-full bg-blue-50 text-blue-800 px-2.5 py-0.5 text-[11px] font-bold">
                        {ev.category}
                      </span>
                      {ev.isArchived && (
                        <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                          Archived
                        </span>
                      )}
                      {isCreator ? (
                        <span className="rounded-full bg-slate-100 text-slate-600 px-2 py-0.5 text-[10px] font-semibold">
                          Created by you
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[10px] font-semibold">
                          Shared
                        </span>
                      )}
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onShareEvent(ev);
                      }}
                      title="Share link / QR Code"
                      className="p-2 rounded-xl text-slate-400 hover:bg-blue-50 hover:text-blue-700 transition cursor-pointer"
                    >
                      <QrCode className="w-4 h-4" />
                    </button>
                  </div>

                  <h3 className="font-display text-lg font-bold text-slate-900 group-hover:text-blue-800 transition line-clamp-2">
                    {ev.title}
                  </h3>

                  {ev.description && (
                    <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">{ev.description}</p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {formatEventDate(ev.date)}
                    </span>
                    {ev.location && (
                      <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {ev.location}
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-blue-600" />
                    <span className="font-semibold text-slate-700">
                      {ev.ageGroups?.length || 0} age groups
                    </span>
                    <span>·</span>
                    <span>{ev.memberUids?.length || 1} member(s)</span>
                  </div>
                  <span>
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
