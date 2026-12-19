import { useMemo, useState } from 'react';
import {
  Calendar,
  ExternalLink,
  Filter,
  LayoutGrid,
  List,
  QrCode,
  Search,
  Table2,
  Trash2,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ChurchEvent } from '../types';
import { isAdminEmail } from '../firebase';
import { softDeleteEvent } from '../services/firestoreService';
import { formatEventDate, formatEventTime, getShortName } from '../utils/format';

interface UserPagesViewProps {
  currentUser: User;
  events: ChurchEvent[];
  onOpenEvent: (eventId: string) => void;
  onShareEvent: (event: ChurchEvent) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function UserPagesView({
  currentUser,
  events,
  onOpenEvent,
  onShareEvent,
  onToast,
}: UserPagesViewProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [creatorFilter, setCreatorFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'updated_desc' | 'date_desc' | 'title_asc'>('updated_desc');
  const [viewMode, setViewMode] = useState<'table' | 'list' | 'grid'>('table');

  // ONLY non-deleted pages created by OTHER users (not Admin)
  const otherUsersEvents = useMemo(
    () =>
      events.filter(
        (ev) =>
          !ev.isDeleted &&
          ev.createdBy?.uid !== currentUser.uid &&
          !isAdminEmail(ev.createdBy?.email)
      ),
    [events, currentUser.uid]
  );

  const categories = useMemo(
    () => Array.from(new Set(otherUsersEvents.map((e) => e.category).filter(Boolean))).sort(),
    [otherUsersEvents]
  );

  const creators = useMemo(() => {
    const map = new Map<string, string>();
    otherUsersEvents.forEach((ev) => {
      if (ev.createdBy?.uid) {
        map.set(ev.createdBy.uid, ev.createdBy.name || ev.createdBy.email || 'User');
      }
    });
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [otherUsersEvents]);

  const q = search.trim().toLowerCase();

  const filtered = useMemo(() => {
    const list = otherUsersEvents.filter((ev) => {
      if (catFilter !== 'ALL' && ev.category !== catFilter) return false;
      if (creatorFilter !== 'ALL' && ev.createdBy?.uid !== creatorFilter) return false;
      if (!q) return true;
      return (
        ev.title?.toLowerCase().includes(q) ||
        ev.category?.toLowerCase().includes(q) ||
        ev.location?.toLowerCase().includes(q) ||
        ev.createdBy?.name?.toLowerCase().includes(q) ||
        ev.createdBy?.email?.toLowerCase().includes(q)
      );
    });
    return list.sort((a, b) => {
      if (sortBy === 'title_asc') return (a.title || '').localeCompare(b.title || '');
      if (sortBy === 'date_desc') return (b.date || '').localeCompare(a.date || '');
      return (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0);
    });
  }, [otherUsersEvents, catFilter, creatorFilter, q, sortBy]);

  const handleDelete = async (ev: ChurchEvent) => {
    if (!window.confirm(`Delete "${ev.title}"? You can restore it anytime from Admin → Deleted.`)) {
      return;
    }
    try {
      await softDeleteEvent(ev.id, currentUser, true);
      onToast('Moved to Deleted');
    } catch (err) {
      const code = (err as { code?: string })?.code;
      onToast(code ? `Could not delete (${code})` : 'Could not delete page', 'error');
    }
  };

  return (
    <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-4 sm:py-5 space-y-4 animate-fade-in">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-blue-900 text-white p-4 sm:p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h1 className="font-display text-lg sm:text-2xl font-extrabold tracking-tight leading-tight">
              Users Pages
            </h1>
            <p className="text-[11px] sm:text-xs text-blue-200 mt-0.5">
              {otherUsersEvents.length} page{otherUsersEvents.length === 1 ? '' : 's'} created by{' '}
              {creators.length} user{creators.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 flex-1">
          <div className="relative flex-1 min-w-[160px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, user, email..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pl-8 pr-2.5 py-2 text-xs outline-none focus:border-blue-600"
            />
          </div>

          <Filter className="w-3.5 h-3.5 text-slate-400 hidden sm:block ml-0.5" />

          <select
            value={creatorFilter}
            onChange={(e) => setCreatorFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 outline-none"
          >
            <option value="ALL">All Users ({creators.length})</option>
            {creators.map(([uid, name]) => (
              <option key={uid} value={uid}>
                {name}
              </option>
            ))}
          </select>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 outline-none"
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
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
            <option value="title_asc">Title A–Z</option>
          </select>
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

      {/* Content */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-12 text-center">
          <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-700">
            {otherUsersEvents.length === 0
              ? 'No pages created by other users yet'
              : 'No matching pages'}
          </p>
        </div>
      ) : viewMode === 'table' ? (
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto custom-scroll">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Title</th>
                  <th className="px-3 py-3">Created By</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Schedule</th>
                  <th className="px-3 py-3 text-center">Members</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">
                      <button
                        onClick={() => onOpenEvent(ev.id)}
                        className="hover:text-blue-700 hover:underline text-left cursor-pointer"
                      >
                        {ev.title}
                      </button>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-slate-800">{ev.createdBy?.name}</p>
                      <p className="text-[10px] text-slate-500">{ev.createdBy?.email}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-full bg-blue-50 text-blue-800 px-2 py-0.5 text-[10px] font-bold">
                        {ev.category}
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-slate-600">
                      {formatEventDate(ev.date)}
                      {ev.time ? ` · ${formatEventTime(ev.time)}` : ''}
                    </td>
                    <td className="px-3 py-3 text-center font-bold tabular-nums">
                      {ev.memberUids?.length || 1}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => onOpenEvent(ev.id)}
                          className="rounded-lg bg-blue-700 text-white px-2.5 py-1 text-[10.5px] font-semibold cursor-pointer"
                        >
                          Open
                        </button>
                        <button
                          onClick={() => onShareEvent(ev)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(ev)}
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3'
              : 'rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden'
          }
        >
          {filtered.map((ev) => (
            <div
              key={ev.id}
              onClick={() => onOpenEvent(ev.id)}
              className={
                viewMode === 'grid'
                  ? 'rounded-2xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md hover:border-blue-300 transition p-4 flex flex-col justify-between gap-3 cursor-pointer'
                  : 'px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 cursor-pointer'
              }
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                  <span className="rounded-full bg-indigo-50 text-indigo-800 px-2 py-0.5 text-[10px] font-bold">
                    {getShortName(ev.createdBy?.name)}
                  </span>
                  <span className="rounded-full bg-blue-50 text-blue-800 px-2 py-0.5 text-[10px] font-bold">
                    {ev.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-500">
                    <Calendar className="w-3 h-3" />
                    {formatEventDate(ev.date)}
                  </span>
                </div>
                <h3 className="font-display text-sm sm:text-[15px] font-bold text-slate-900 line-clamp-2 leading-snug">
                  {ev.title}
                </h3>
                <p className="text-[10.5px] text-slate-500 mt-1 truncate">
                  {ev.createdBy?.email}
                </p>
              </div>
              <div
                className="flex items-center gap-1.5 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={() => onOpenEvent(ev.id)}
                  className="inline-flex items-center gap-1 rounded-xl bg-blue-700 hover:bg-blue-800 text-white px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                >
                  <ExternalLink className="w-3 h-3" /> Open
                </button>
                <button
                  onClick={() => onShareEvent(ev)}
                  className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDelete(ev)}
                  className="p-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
