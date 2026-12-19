import { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  FolderOpen,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserX,
  Users,
  QrCode,
  ArchiveRestore,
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
  formatFullDate,
  getArchiveDaysLeft,
  getInitials,
  getShortName,
} from '../utils/format';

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
  const [tab, setTab] = useState<'users' | 'events' | 'archive'>('users');
  const [search, setSearch] = useState('');

  const q = search.trim().toLowerCase();

  const activeEvents = events.filter((ev) => !ev.isDeleted);
  const deletedEvents = events.filter((ev) => ev.isDeleted);
  const removedUsers = users.filter((u) => u.isRemoved);

  const filteredUsers = users
    .filter((u) => {
      if (!q) return true;
      return (
        u.displayName?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.provider?.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (a.role === 'admin' && b.role !== 'admin') return -1;
      if (b.role === 'admin' && a.role !== 'admin') return 1;
      return (b.lastLoginAt?.toMillis?.() || 0) - (a.lastLoginAt?.toMillis?.() || 0);
    });

  const filteredEvents = activeEvents
    .filter((ev) => {
      if (!q) return true;
      return (
        ev.title?.toLowerCase().includes(q) ||
        ev.category?.toLowerCase().includes(q) ||
        ev.createdBy?.name?.toLowerCase().includes(q) ||
        ev.createdBy?.email?.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));

  const filteredDeletedEvents = deletedEvents
    .filter((ev) => {
      if (!q) return true;
      return (
        ev.title?.toLowerCase().includes(q) ||
        ev.category?.toLowerCase().includes(q) ||
        ev.deletedBy?.name?.toLowerCase().includes(q) ||
        ev.createdBy?.name?.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => (b.deletedAt?.toMillis?.() || 0) - (a.deletedAt?.toMillis?.() || 0));

  const activeUsersCount = users.length - removedUsers.length;

  const handleToggleUserRemoved = async (target: AppUser, remove: boolean) => {
    if (isAdminEmail(target.email)) return;
    if (
      remove &&
      !window.confirm(
        `Remove access for ${target.displayName} (${target.email})? They will be blocked immediately, and Admin retains their record.`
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
    if (
      !window.confirm(
        `Permanently delete profile record for ${target.displayName} (${target.email})? This cannot be undone.`
      )
    ) {
      return;
    }
    try {
      await adminDeleteUserRecord(target.uid);
      onToast('User record permanently deleted');
    } catch {
      onToast('Could not delete user record', 'error');
    }
  };

  const handleSoftDeleteEvent = async (ev: ChurchEvent) => {
    if (!window.confirm(`Move "${ev.title}" to Archive? Admin keeps it permanently.`)) return;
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-amber-600" />
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                Admin Console
              </h1>
              <span className="rounded-full bg-slate-900 text-amber-300 px-2 py-0.5 text-[10px] font-bold uppercase">
                No Limits
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              All users &amp; all pages — including user-deleted items forever (even past 30 days)
            </p>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-sm">
          <p className="text-[11px] font-semibold text-slate-500">Active Users</p>
          <p className="font-display text-2xl font-extrabold text-emerald-700 mt-0.5 tabular-nums">
            {activeUsersCount}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-sm">
          <p className="text-[11px] font-semibold text-blue-700">Active Info Pages</p>
          <p className="font-display text-2xl font-extrabold text-blue-800 mt-0.5 tabular-nums">
            {activeEvents.length}
          </p>
        </div>
        <div className="rounded-2xl bg-rose-50/70 border border-rose-200 p-3.5 shadow-sm">
          <p className="text-[11px] font-semibold text-rose-700">Deleted Pages (All)</p>
          <p className="font-display text-2xl font-extrabold text-rose-700 mt-0.5 tabular-nums">
            {deletedEvents.length}
          </p>
        </div>
        <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-3.5 shadow-sm">
          <p className="text-[11px] font-semibold text-amber-800">Removed Users</p>
          <p className="font-display text-2xl font-extrabold text-amber-900 mt-0.5 tabular-nums">
            {removedUsers.length}
          </p>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="inline-flex rounded-2xl bg-white border border-slate-200 p-1 shadow-sm w-fit flex-wrap gap-0.5">
          <button
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === 'users' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Users ({users.length})
          </button>
          <button
            onClick={() => setTab('events')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === 'events' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Info Pages ({activeEvents.length})
          </button>
          <button
            onClick={() => setTab('archive')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === 'archive' ? 'bg-rose-700 text-white' : 'text-rose-700 hover:bg-rose-50'
            }`}
          >
            <ArchiveRestore className="w-3.5 h-3.5" />
            Archive / Deleted ({deletedEvents.length + removedUsers.length})
          </button>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs outline-none focus:border-blue-600"
          />
        </div>
      </div>

      {/* USERS TAB */}
      {tab === 'users' && (
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto custom-scroll">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">User</th>
                  <th className="px-3 py-3">Provider</th>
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
                            <img src={u.photoURL} alt={u.displayName} className="w-8 h-8 rounded-full object-cover" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 text-xs font-bold flex items-center justify-center">
                              {getInitials(u.displayName, u.email)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-semibold text-slate-900 truncate">{u.displayName}</p>
                              {isOwner && (
                                <span className="rounded-full bg-amber-100 text-amber-800 text-[9px] font-bold px-1.5 py-0.5 uppercase">
                                  Admin
                                </span>
                              )}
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
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-700 px-2 py-0.5 text-[10.5px] font-semibold">
                            <UserX className="w-3 h-3" /> Removed
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10.5px] font-semibold">
                            <UserCheck className="w-3 h-3" /> Active
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-[11px] text-slate-500 whitespace-nowrap">
                        {formatFullDate(u.lastLoginAt)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {isOwner ? (
                          <span className="text-xs text-slate-400">Protected</span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            {u.isRemoved ? (
                              <button
                                onClick={() => handleToggleUserRemoved(u, false)}
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" /> Restore
                              </button>
                            ) : (
                              <button
                                onClick={() => handleToggleUserRemoved(u, true)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <UserX className="w-3 h-3" /> Remove
                              </button>
                            )}
                            <button
                              onClick={() => handleDeleteUserRecord(u)}
                              title="Permanently delete user record"
                              className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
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
      )}

      {/* ACTIVE EVENTS TAB */}
      {tab === 'events' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredEvents.length === 0 ? (
            <div className="col-span-full rounded-2xl bg-white border border-slate-200 py-12 text-center text-xs text-slate-500">
              No active information pages found.
            </div>
          ) : (
            filteredEvents.map((ev) => (
              <div
                key={ev.id}
                className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="rounded-full bg-blue-50 text-blue-800 px-2 py-0.5 text-[10px] font-bold">
                      {ev.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-500">
                      <Calendar className="w-3 h-3" />
                      {formatEventDate(ev.date)}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 line-clamp-2">
                    {ev.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Created by <strong className="text-slate-700">{ev.createdBy?.name}</strong>
                  </p>
                  <p className="text-[10.5px] text-slate-400 mt-0.5">
                    {ev.ageGroups?.length || 0} Group / Zion · {ev.memberUids?.length || 1} member(s)
                  </p>
                </div>

                <div className="flex items-center gap-1.5 pt-2.5 border-t border-slate-100">
                  <button
                    onClick={() => onOpenEvent(ev.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-blue-700 hover:bg-blue-800 text-white py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open
                  </button>
                  <button
                    onClick={() => onShareEvent(ev)}
                    className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                    title="Share / QR"
                  >
                    <QrCode className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleSoftDeleteEvent(ev)}
                    className="p-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Move to Archive"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* UNLIMITED ADMIN ARCHIVE / DELETED TAB */}
      {tab === 'archive' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-slate-900 text-white px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-amber-300">Admin Unlimited Archive:</strong> Users lose access to deleted items after 30 days, but Admin retains <strong>every deleted page &amp; removed user forever</strong> with Restore or Permanent Delete.
            </span>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Deleted Information Pages ({filteredDeletedEvents.length})
            </h3>
            {filteredDeletedEvents.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 py-8 text-center text-xs text-slate-500">
                No deleted information pages.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredDeletedEvents.map((ev) => {
                  const info = getArchiveDaysLeft(ev.deletedAt);
                  return (
                    <div
                      key={ev.id}
                      className="rounded-2xl bg-rose-50/40 border border-rose-200 p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-1.5 flex-wrap">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                            info.isExpired
                              ? 'bg-slate-900 text-amber-300'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {info.isExpired
                            ? `Expired (${info.ageDays}d ago · Admin Kept)`
                            : `${info.daysLeft}d left for user`}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {ev.category}
                        </span>
                      </div>
                      <h4 className="font-display text-sm font-bold text-slate-900 line-clamp-2">
                        {ev.title}
                      </h4>
                      <p className="text-[10.5px] text-slate-600">
                        Deleted by{' '}
                        <strong>{getShortName(ev.deletedBy?.name || ev.createdBy?.name)}</strong> ·{' '}
                        {formatFullDate(ev.deletedAt)}
                      </p>
                      <div className="flex items-center gap-1.5 pt-2 border-t border-rose-200/70">
                        <button
                          onClick={() => onOpenEvent(ev.id)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          View
                        </button>
                        <button
                          onClick={() => handleRestoreEvent(ev)}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white py-1 text-[11px] font-bold cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" /> Restore
                        </button>
                        <button
                          onClick={() => handleHardDeleteEvent(ev)}
                          title="Delete Permanently"
                          className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {removedUsers.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Removed Users ({removedUsers.length})
              </h3>
              <div className="rounded-2xl bg-white border border-rose-200 divide-y divide-rose-100 overflow-hidden">
                {removedUsers.map((u) => (
                  <div
                    key={u.uid}
                    className="px-4 py-3 flex items-center justify-between gap-3 bg-rose-50/30"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{u.displayName}</p>
                      <p className="text-xs text-slate-500 truncate">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleToggleUserRemoved(u, false)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 text-xs font-bold cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Restore
                      </button>
                      <button
                        onClick={() => handleDeleteUserRecord(u)}
                        className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                        title="Permanently Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
