import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  ArchiveRestore,
  Calendar,
  ExternalLink,
  Filter,
  FolderOpen,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  Shield,
  Table2,
  Trash2,
  UserCheck,
  UserX,
  Users,
  QrCode,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppUser, ChurchEvent } from '../types';
import { isAdminEmail } from '../firebase';
import {
  adminDeleteUserRecord,
  adminSetUserRemoved,
  deleteEventPermanently,
  softDeleteEvent,
} from '../services/firestoreService';
import {
  formatEventDate,
  formatEventTime,
  formatFullDate,
  getArchiveDaysLeft,
  getInitials,
  getShortName,
} from '../utils/format';

type AdminTab = 'users' | 'events' | 'archive';
type AdminView = 'table' | 'grid' | 'list';

interface AdminPanelProps {
  currentUser: User;
  users: AppUser[];
  events: ChurchEvent[];
  onOpenEvent: (eventId: string) => void;
  onShareEvent: (event: ChurchEvent) => void;
  onBack: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function AdminPanel({
  currentUser,
  users,
  events,
  onOpenEvent,
  onShareEvent,
  onBack,
  onToast,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('users');
  const [viewMode, setViewMode] = useState<AdminView>('table');
  const [search, setSearch] = useState('');

  // Tab-specific Filters
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'removed'>('all');
  const [userProviderFilter, setUserProviderFilter] = useState<'all' | 'google' | 'password'>('all');
  const [eventCatFilter, setEventCatFilter] = useState<string>('ALL');
  const [eventArchFilter, setEventArchFilter] = useState<'all' | 'active' | 'archived'>('all');
  const [archiveTypeFilter, setArchiveTypeFilter] = useState<'all' | 'pages' | 'users'>('all');
  const [archiveExpiryFilter, setArchiveExpiryFilter] = useState<'all' | 'within30' | 'expired'>('all');

  // Sort
  const [userSort, setUserSort] = useState<'login_desc' | 'joined_desc' | 'name_asc' | 'name_desc'>('login_desc');
  const [eventSort, setEventSort] = useState<'updated_desc' | 'date_desc' | 'date_asc' | 'title_asc' | 'title_desc'>('updated_desc');
  const [archiveSort, setArchiveSort] = useState<'deleted_desc' | 'deleted_asc' | 'name_asc'>('deleted_desc');

  const q = search.trim().toLowerCase();

  const activeEvents = useMemo(() => events.filter((ev) => !ev.isDeleted), [events]);
  const deletedEvents = useMemo(() => events.filter((ev) => ev.isDeleted), [events]);
  const removedUsers = useMemo(() => users.filter((u) => u.isRemoved), [users]);
  const eventCategories = useMemo(
    () => Array.from(new Set(activeEvents.map((e) => e.category).filter(Boolean))).sort(),
    [activeEvents]
  );

  const filteredUsers = useMemo(() => {
    const list = users.filter((u) => {
      if (userStatusFilter === 'active' && u.isRemoved) return false;
      if (userStatusFilter === 'removed' && !u.isRemoved) return false;
      if (userProviderFilter !== 'all' && u.provider !== userProviderFilter) return false;
      if (!q) return true;
      return (
        u.displayName?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.provider?.toLowerCase().includes(q)
      );
    });
    return list.sort((a, b) => {
      if (userSort === 'name_asc') return (a.displayName || '').localeCompare(b.displayName || '');
      if (userSort === 'name_desc') return (b.displayName || '').localeCompare(a.displayName || '');
      if (userSort === 'joined_desc') {
        return (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0);
      }
      if (a.role === 'admin' && b.role !== 'admin') return -1;
      if (b.role === 'admin' && a.role !== 'admin') return 1;
      return (b.lastLoginAt?.toMillis?.() || 0) - (a.lastLoginAt?.toMillis?.() || 0);
    });
  }, [users, userStatusFilter, userProviderFilter, q, userSort]);

  const filteredEvents = useMemo(() => {
    const list = activeEvents.filter((ev) => {
      if (eventCatFilter !== 'ALL' && ev.category !== eventCatFilter) return false;
      if (eventArchFilter === 'active' && ev.isArchived) return false;
      if (eventArchFilter === 'archived' && !ev.isArchived) return false;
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
      if (eventSort === 'title_asc') return (a.title || '').localeCompare(b.title || '');
      if (eventSort === 'title_desc') return (b.title || '').localeCompare(a.title || '');
      if (eventSort === 'date_desc') return (b.date || '').localeCompare(a.date || '');
      if (eventSort === 'date_asc') return (a.date || '').localeCompare(b.date || '');
      return (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0);
    });
  }, [activeEvents, eventCatFilter, eventArchFilter, q, eventSort]);

  const filteredDeletedEvents = useMemo(() => {
    if (archiveTypeFilter === 'users') return [];
    const list = deletedEvents.filter((ev) => {
      const info = getArchiveDaysLeft(ev.deletedAt);
      if (archiveExpiryFilter === 'within30' && info.isExpired) return false;
      if (archiveExpiryFilter === 'expired' && !info.isExpired) return false;
      if (!q) return true;
      return (
        ev.title?.toLowerCase().includes(q) ||
        ev.category?.toLowerCase().includes(q) ||
        ev.deletedBy?.name?.toLowerCase().includes(q) ||
        ev.createdBy?.name?.toLowerCase().includes(q)
      );
    });
    return list.sort((a, b) => {
      if (archiveSort === 'name_asc') return (a.title || '').localeCompare(b.title || '');
      if (archiveSort === 'deleted_asc') {
        return (a.deletedAt?.toMillis?.() || 0) - (b.deletedAt?.toMillis?.() || 0);
      }
      return (b.deletedAt?.toMillis?.() || 0) - (a.deletedAt?.toMillis?.() || 0);
    });
  }, [deletedEvents, archiveTypeFilter, archiveExpiryFilter, q, archiveSort]);

  const filteredRemovedUsers = useMemo(() => {
    if (archiveTypeFilter === 'pages') return [];
    return removedUsers
      .filter((u) => {
        if (!q) return true;
        return u.displayName?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        if (archiveSort === 'name_asc') return (a.displayName || '').localeCompare(b.displayName || '');
        if (archiveSort === 'deleted_asc') {
          return (a.removedBy?.at?.toMillis?.() || 0) - (b.removedBy?.at?.toMillis?.() || 0);
        }
        return (b.removedBy?.at?.toMillis?.() || 0) - (a.removedBy?.at?.toMillis?.() || 0);
      });
  }, [removedUsers, archiveTypeFilter, q, archiveSort]);

  const activeUsersCount = users.length - removedUsers.length;

  const handleToggleUserRemoved = async (target: AppUser, remove: boolean) => {
    if (isAdminEmail(target.email)) return;
    if (
      remove &&
      !window.confirm(
        `Remove access for ${target.displayName} (${target.email})? Admin retains their record.`
      )
    ) {
      return;
    }
    try {
      await adminSetUserRemoved(target.uid, currentUser, remove);
      onToast(remove ? 'User moved to Archive' : 'User access restored');
    } catch {
      onToast('Could not update user status', 'error');
    }
  };

  const handleDeleteUserRecord = async (target: AppUser) => {
    if (isAdminEmail(target.email)) return;
    if (!window.confirm(`Permanently delete profile record for ${target.displayName}?`)) return;
    try {
      await adminDeleteUserRecord(target.uid);
      onToast('User record permanently deleted');
    } catch {
      onToast('Could not delete user record', 'error');
    }
  };

  const handleSoftDeleteEvent = async (ev: ChurchEvent) => {
    if (!window.confirm(`Move "${ev.title}" to Archive? Admin keeps it forever.`)) return;
    try {
      await softDeleteEvent(ev.id, currentUser, true);
      onToast('Moved to Archive');
    } catch {
      onToast('Could not archive event', 'error');
    }
  };

  const handleRestoreEvent = async (ev: ChurchEvent) => {
    try {
      await softDeleteEvent(ev.id, currentUser, false);
      onToast(`Restored "${ev.title}"`);
    } catch {
      onToast('Could not restore event', 'error');
    }
  };

  const handleHardDeleteEvent = async (ev: ChurchEvent) => {
    if (!window.confirm(`PERMANENTLY delete "${ev.title}"? This CANNOT be undone!`)) return;
    try {
      await deleteEventPermanently(ev.id);
      onToast('Event permanently deleted');
    } catch {
      onToast('Could not permanently delete event', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBack}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 text-slate-600 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Shield className="w-4 h-4 text-amber-600 shrink-0" />
              <h1 className="font-display text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight truncate">
                Admin Console
              </h1>
              <span className="rounded-full bg-slate-900 text-amber-300 px-2 py-0.5 text-[9.5px] font-bold uppercase">
                No Limits
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              Manage all users, info pages &amp; unlimited deleted archive
            </p>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-3 shadow-sm">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Active Users</p>
          <p className="font-display text-2xl font-extrabold text-emerald-700 tabular-nums">{activeUsersCount}</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-3 shadow-sm">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-blue-700">Active Pages</p>
          <p className="font-display text-2xl font-extrabold text-blue-800 tabular-nums">{activeEvents.length}</p>
        </div>
        <div className="rounded-2xl bg-rose-50/70 border border-rose-200 p-3 shadow-sm">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-rose-700">Deleted Pages</p>
          <p className="font-display text-2xl font-extrabold text-rose-700 tabular-nums">{deletedEvents.length}</p>
        </div>
        <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-3 shadow-sm">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-800">Removed Users</p>
          <p className="font-display text-2xl font-extrabold text-amber-900 tabular-nums">{removedUsers.length}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 custom-scroll">
        <div className="inline-flex rounded-2xl bg-white border border-slate-200 p-1 shadow-sm gap-0.5">
          <button
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              tab === 'users' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Users ({users.length})
          </button>
          <button
            onClick={() => setTab('events')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              tab === 'events' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Info Pages ({activeEvents.length})
          </button>
          <button
            onClick={() => setTab('archive')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              tab === 'archive' ? 'bg-rose-700 text-white' : 'text-rose-700 hover:bg-rose-50'
            }`}
          >
            <ArchiveRestore className="w-3.5 h-3.5" />
            Archive ({deletedEvents.length + removedUsers.length})
          </button>
        </div>
      </div>

      {/* Toolbar: Search + Filter + Sort + Views */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 flex-1">
          <div className="relative flex-1 min-w-[160px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'users' ? 'Search user or email...' : 'Search title, creator...'}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pl-8 pr-2.5 py-2 text-xs outline-none focus:border-blue-600"
            />
          </div>

          <Filter className="w-3.5 h-3.5 text-slate-400 hidden sm:block ml-0.5" />

          {tab === 'users' && (
            <>
              <select
                value={userStatusFilter}
                onChange={(e) => setUserStatusFilter(e.target.value as 'all' | 'active' | 'removed')}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 outline-none"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="removed">Removed</option>
              </select>
              <select
                value={userProviderFilter}
                onChange={(e) => setUserProviderFilter(e.target.value as 'all' | 'google' | 'password')}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 outline-none"
              >
                <option value="all">All Login</option>
                <option value="google">Google</option>
                <option value="password">Email</option>
              </select>
              <div className="inline-flex items-center gap-1">
                <ArrowUpDown className="w-3 h-3 text-slate-400 hidden sm:block" />
                <select
                  value={userSort}
                  onChange={(e) => setUserSort(e.target.value as typeof userSort)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 outline-none"
                >
                  <option value="login_desc">Recent Login</option>
                  <option value="joined_desc">Newest Joined</option>
                  <option value="name_asc">Name A–Z</option>
                  <option value="name_desc">Name Z–A</option>
                </select>
              </div>
            </>
          )}

          {tab === 'events' && (
            <>
              <select
                value={eventCatFilter}
                onChange={(e) => setEventCatFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 outline-none"
              >
                <option value="ALL">All Categories</option>
                {eventCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={eventArchFilter}
                onChange={(e) => setEventArchFilter(e.target.value as 'all' | 'active' | 'archived')}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 outline-none"
              >
                <option value="all">All Pages</option>
                <option value="active">Active Only</option>
                <option value="archived">Archived</option>
              </select>
              <select
                value={eventSort}
                onChange={(e) => setEventSort(e.target.value as typeof eventSort)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 outline-none"
              >
                <option value="updated_desc">Recently Updated</option>
                <option value="date_desc">Newest Date</option>
                <option value="date_asc">Oldest Date</option>
                <option value="title_asc">Title A–Z</option>
                <option value="title_desc">Title Z–A</option>
              </select>
            </>
          )}

          {tab === 'archive' && (
            <>
              <select
                value={archiveTypeFilter}
                onChange={(e) => setArchiveTypeFilter(e.target.value as 'all' | 'pages' | 'users')}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 outline-none"
              >
                <option value="all">Pages + Users</option>
                <option value="pages">Deleted Pages</option>
                <option value="users">Removed Users</option>
              </select>
              <select
                value={archiveExpiryFilter}
                onChange={(e) => setArchiveExpiryFilter(e.target.value as 'all' | 'within30' | 'expired')}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 outline-none"
              >
                <option value="all">All Time</option>
                <option value="within30">Within 30 Days</option>
                <option value="expired">Expired (&gt;30d)</option>
              </select>
              <select
                value={archiveSort}
                onChange={(e) => setArchiveSort(e.target.value as typeof archiveSort)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 outline-none"
              >
                <option value="deleted_desc">Recently Deleted</option>
                <option value="deleted_asc">Oldest Deleted</option>
                <option value="name_asc">Name / Title A–Z</option>
              </select>
            </>
          )}
        </div>

        {/* View Switcher: Table | List | Grid */}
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

      {/* ================= USERS ================= */}
      {tab === 'users' && (
        filteredUsers.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 py-12 text-center text-xs text-slate-500">
            No users match your filters.
          </div>
        ) : viewMode === 'table' ? (
          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="overflow-x-auto custom-scroll">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">User</th>
                    <th className="px-3 py-3">Login</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Last Login</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {filteredUsers.map((u) => {
                    const isOwner = isAdminEmail(u.email);
                    return (
                      <tr key={u.uid} className={u.isRemoved ? 'bg-rose-50/35' : 'hover:bg-slate-50/70'}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            {u.photoURL ? (
                              <img src={u.photoURL} alt={u.displayName} className="w-8 h-8 rounded-full object-cover shrink-0" />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 text-xs font-bold flex items-center justify-center shrink-0">
                                {getInitials(u.displayName, u.email)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="font-semibold text-slate-900 truncate">{u.displayName}</p>
                                {isOwner && <span className="rounded-full bg-amber-100 text-amber-800 text-[9px] font-bold px-1.5 py-0.5 uppercase">Admin</span>}
                              </div>
                              <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span className="rounded-full bg-slate-100 text-slate-700 px-2 py-0.5 text-[10.5px] font-semibold">
                            {u.provider === 'google' ? 'Google' : 'Email'}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          {u.isRemoved ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-700 px-2 py-0.5 text-[10.5px] font-semibold"><UserX className="w-3 h-3" /> Removed</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10.5px] font-semibold"><UserCheck className="w-3 h-3" /> Active</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-[11px] text-slate-500 whitespace-nowrap">{formatFullDate(u.lastLoginAt)}</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {isOwner ? <span className="text-xs text-slate-400">Protected</span> : (
                            <div className="inline-flex items-center gap-1.5">
                              {u.isRemoved ? (
                                <button onClick={() => handleToggleUserRemoved(u, false)} className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"><RotateCcw className="w-3 h-3" /> Restore</button>
                              ) : (
                                <button onClick={() => handleToggleUserRemoved(u, true)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"><UserX className="w-3 h-3" /> Remove</button>
                              )}
                              <button onClick={() => handleDeleteUserRecord(u)} className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer" title="Delete permanently"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className={viewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3' : 'rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden'}>
            {filteredUsers.map((u) => {
              const isOwner = isAdminEmail(u.email);
              return (
                <div
                  key={u.uid}
                  className={viewMode === 'grid'
                    ? `rounded-2xl border p-4 space-y-3 shadow-sm ${u.isRemoved ? 'bg-rose-50/40 border-rose-200' : 'bg-white border-slate-200/80'}`
                    : `px-4 py-3 flex items-center justify-between gap-3 ${u.isRemoved ? 'bg-rose-50/40' : ''}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {u.photoURL ? (
                      <img src={u.photoURL} alt={u.displayName} className="w-9 h-9 rounded-full object-cover shrink-0" />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-800 text-xs font-bold flex items-center justify-center shrink-0">
                        {getInitials(u.displayName, u.email)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{u.displayName}</p>
                      <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {u.provider === 'google' ? 'Google' : 'Email'} · {formatFullDate(u.lastLoginAt)}
                      </p>
                    </div>
                  </div>
                  {!isOwner && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {u.isRemoved ? (
                        <button onClick={() => handleToggleUserRemoved(u, false)} className="rounded-lg bg-emerald-600 text-white px-2.5 py-1.5 text-[11px] font-bold cursor-pointer">Restore</button>
                      ) : (
                        <button onClick={() => handleToggleUserRemoved(u, true)} className="rounded-lg border border-rose-200 text-rose-600 bg-white px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer">Remove</button>
                      )}
                      <button onClick={() => handleDeleteUserRecord(u)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {/* ================= INFO PAGES ================= */}
      {tab === 'events' && (
        filteredEvents.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 py-12 text-center text-xs text-slate-500">
            No info pages match your filters.
          </div>
        ) : viewMode === 'table' ? (
          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="overflow-x-auto custom-scroll">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Title</th>
                    <th className="px-3 py-3">Category</th>
                    <th className="px-3 py-3">Schedule</th>
                    <th className="px-3 py-3">Creator</th>
                    <th className="px-3 py-3 text-center">Members</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-bold text-slate-900">
                        <button onClick={() => onOpenEvent(ev.id)} className="hover:text-blue-700 hover:underline text-left cursor-pointer">
                          {ev.title}
                        </button>
                      </td>
                      <td className="px-3 py-3"><span className="rounded-full bg-blue-50 text-blue-800 px-2 py-0.5 text-[10px] font-bold">{ev.category}</span></td>
                      <td className="px-3 py-3 whitespace-nowrap text-slate-600">{formatEventDate(ev.date)}{ev.time ? ` · ${formatEventTime(ev.time)}` : ''}</td>
                      <td className="px-3 py-3 text-slate-600">{getShortName(ev.createdBy?.name)}</td>
                      <td className="px-3 py-3 text-center font-bold tabular-nums">{ev.memberUids?.length || 1}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button onClick={() => onOpenEvent(ev.id)} className="rounded-lg bg-blue-700 text-white px-2.5 py-1 text-[10.5px] font-semibold cursor-pointer">Open</button>
                          <button onClick={() => onShareEvent(ev)} className="p-1.5 rounded-lg border border-slate-200 text-slate-600 cursor-pointer"><QrCode className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleSoftDeleteEvent(ev)} className="p-1.5 rounded-lg border border-rose-200 text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className={viewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3' : 'rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden'}>
            {filteredEvents.map((ev) => (
              <div
                key={ev.id}
                className={viewMode === 'grid'
                  ? 'rounded-2xl bg-white border border-slate-200/80 shadow-sm p-4 flex flex-col justify-between gap-3'
                  : 'px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70'}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                    <span className="rounded-full bg-blue-50 text-blue-800 px-2 py-0.5 text-[10px] font-bold">{ev.category}</span>
                    {ev.isArchived && <span className="rounded-full bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[9.5px] font-bold">Archived</span>}
                    <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-500">
                      <Calendar className="w-3 h-3" />{formatEventDate(ev.date)}
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-bold text-slate-900 truncate">{ev.title}</h3>
                  <p className="text-[11px] text-slate-500">by {ev.createdBy?.name} · {ev.memberUids?.length || 1} member(s)</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button onClick={() => onOpenEvent(ev.id)} className="inline-flex items-center gap-1 rounded-xl bg-blue-700 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer">
                    <ExternalLink className="w-3.5 h-3.5" /> Open
                  </button>
                  <button onClick={() => onShareEvent(ev)} className="p-1.5 rounded-xl border border-slate-200 text-slate-600 cursor-pointer"><QrCode className="w-4 h-4" /></button>
                  <button onClick={() => handleSoftDeleteEvent(ev)} className="p-1.5 rounded-xl border border-rose-200 text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* ================= ARCHIVE / DELETED (NO LIMIT) ================= */}
      {tab === 'archive' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-slate-900 text-white px-4 py-2.5 text-[11px]">
            <strong className="text-amber-300">Admin Unlimited Archive:</strong> Users see deleted items for 30 days. Admin retains <strong>everything forever</strong> with Restore &amp; Permanent Delete.
          </div>

          {filteredDeletedEvents.length === 0 && filteredRemovedUsers.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 py-12 text-center text-xs text-slate-500">
              No archived/deleted items match your filters.
            </div>
          ) : (
            <div className={viewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3' : 'rounded-2xl bg-white border border-rose-200 divide-y divide-rose-100 overflow-hidden'}>
              {filteredDeletedEvents.map((ev) => {
                const info = getArchiveDaysLeft(ev.deletedAt);
                return (
                  <div
                    key={ev.id}
                    className={viewMode === 'grid'
                      ? 'rounded-2xl bg-rose-50/40 border border-rose-200 p-4 space-y-2.5'
                      : 'px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-rose-50/30'}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1">
                        <span className="rounded-full bg-indigo-100 text-indigo-800 px-1.5 py-0 text-[9.5px] font-bold">Page</span>
                        <span className={`rounded-full px-2 py-0 text-[9.5px] font-bold ${info.isExpired ? 'bg-slate-900 text-amber-300' : 'bg-rose-100 text-rose-800'}`}>
                          {info.isExpired ? `Expired (${info.ageDays}d · Kept)` : `${info.daysLeft}d left`}
                        </span>
                      </div>
                      <h4 className="font-display text-sm font-bold text-slate-900 truncate">{ev.title}</h4>
                      <p className="text-[10.5px] text-slate-600">
                        Deleted by <strong>{getShortName(ev.deletedBy?.name || ev.createdBy?.name)}</strong> · {formatFullDate(ev.deletedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button onClick={() => onOpenEvent(ev.id)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">View</button>
                      <button onClick={() => handleRestoreEvent(ev)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 text-[11px] font-bold cursor-pointer"><RotateCcw className="w-3 h-3" /> Restore</button>
                      <button onClick={() => handleHardDeleteEvent(ev)} className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                );
              })}

              {filteredRemovedUsers.map((u) => (
                <div
                  key={u.uid}
                  className={viewMode === 'grid'
                    ? 'rounded-2xl bg-amber-50/40 border border-amber-200 p-4 space-y-2.5'
                    : 'px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-amber-50/30'}
                >
                  <div className="min-w-0">
                    <span className="rounded-full bg-amber-200 text-amber-900 px-1.5 py-0 text-[9.5px] font-bold mb-1 inline-block">User</span>
                    <p className="text-sm font-bold text-slate-900 truncate">{u.displayName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button onClick={() => handleToggleUserRemoved(u, false)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 text-white px-2.5 py-1.5 text-[11px] font-bold cursor-pointer"><RotateCcw className="w-3 h-3" /> Restore</button>
                    <button onClick={() => handleDeleteUserRecord(u)} className="p-1.5 rounded-lg bg-rose-600 text-white cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
