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
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppUser, ChurchEvent } from '../types';
import { isAdminEmail } from '../firebase';
import {
  adminDeleteUserRecord,
  adminSetUserRemoved,
  deleteEventPermanently,
} from '../services/firestoreService';
import { formatEventDate, formatFullDate, getInitials } from '../utils/format';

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
  const [tab, setTab] = useState<'users' | 'events'>('users');
  const [search, setSearch] = useState('');

  const q = search.trim().toLowerCase();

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

  const filteredEvents = events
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

  const activeUsersCount = users.filter((u) => !u.isRemoved).length;
  const removedUsersCount = users.filter((u) => u.isRemoved).length;

  const handleToggleUserRemoved = async (target: AppUser, remove: boolean) => {
    if (isAdminEmail(target.email)) return;
    if (
      remove &&
      !window.confirm(
        `Remove access for ${target.displayName} (${target.email})? They will be signed out and blocked immediately.`
      )
    ) {
      return;
    }
    try {
      await adminSetUserRemoved(target.uid, currentUser, remove);
      onToast(remove ? 'User access removed' : 'User access restored');
    } catch {
      onToast('Could not update user status', 'error');
    }
  };

  const handleDeleteUserRecord = async (target: AppUser) => {
    if (isAdminEmail(target.email)) return;
    if (
      !window.confirm(
        `Permanently delete profile record for ${target.displayName} (${target.email})?`
      )
    ) {
      return;
    }
    try {
      await adminDeleteUserRecord(target.uid);
      onToast('User record deleted');
    } catch {
      onToast('Could not delete user record', 'error');
    }
  };

  const handleDeleteEvent = async (ev: ChurchEvent) => {
    if (!window.confirm(`Permanently delete "${ev.title}"? This action cannot be undone.`)) return;
    try {
      await deleteEventPermanently(ev.id);
      onToast('Information page deleted');
    } catch {
      onToast('Could not delete event', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
              <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                Admin Console
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Visible only to {currentUser.email} • Manage all users &amp; all information pages
            </p>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Total Users</p>
          <p className="font-display text-3xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {users.length}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
          <p className="text-xs font-semibold text-emerald-700">Active Users</p>
          <p className="font-display text-3xl font-extrabold text-emerald-700 mt-1 tabular-nums">
            {activeUsersCount}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
          <p className="text-xs font-semibold text-rose-600">Removed Users</p>
          <p className="font-display text-3xl font-extrabold text-rose-600 mt-1 tabular-nums">
            {removedUsersCount}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm">
          <p className="text-xs font-semibold text-blue-700">All Info Pages</p>
          <p className="font-display text-3xl font-extrabold text-blue-800 mt-1 tabular-nums">
            {events.length}
          </p>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl bg-white border border-slate-200 p-1 shadow-sm w-fit">
          <button
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
              tab === 'users'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Users className="w-4 h-4" />
            All Users ({users.length})
          </button>
          <button
            onClick={() => setTab('events')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
              tab === 'events'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <FolderOpen className="w-4 h-4" />
            All Info Pages ({events.length})
          </button>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === 'users' ? 'Search name or email...' : 'Search title or creator...'}
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
          />
        </div>
      </div>

      {/* Users Table */}
      {tab === 'users' ? (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto custom-scroll">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-4 py-3.5">Provider</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Last Login</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500">
                      No users match your search.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const isOwner = isAdminEmail(u.email);
                    return (
                      <tr key={u.uid} className={u.isRemoved ? 'bg-rose-50/35' : 'hover:bg-slate-50/70'}>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            {u.photoURL ? (
                              <img
                                src={u.photoURL}
                                alt={u.displayName}
                                className="w-9 h-9 rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-800 text-xs font-bold flex items-center justify-center shrink-0">
                                {getInitials(u.displayName, u.email)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-slate-900 truncate">
                                  {u.displayName}
                                </p>
                                {isOwner && (
                                  <span className="rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 uppercase">
                                    Admin
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500 truncate">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex rounded-full bg-slate-100 text-slate-700 px-2.5 py-0.5 text-[11px] font-semibold capitalize">
                            {u.provider === 'google' ? 'Google' : 'Email'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          {u.isRemoved ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-700 px-2.5 py-0.5 text-[11px] font-semibold">
                              <UserX className="w-3 h-3" />
                              Removed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[11px] font-semibold">
                              <UserCheck className="w-3 h-3" />
                              Active
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                          {formatFullDate(u.lastLoginAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          {isOwner ? (
                            <span className="text-xs text-slate-400 font-medium">Protected</span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              {u.isRemoved ? (
                                <button
                                  onClick={() => handleToggleUserRemoved(u, false)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  Restore
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleToggleUserRemoved(u, true)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                                >
                                  <UserX className="w-3.5 h-3.5" />
                                  Remove
                                </button>
                              )}
                              <button
                                onClick={() => handleDeleteUserRecord(u)}
                                title="Delete profile record"
                                className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* All Events List */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredEvents.length === 0 ? (
            <div className="col-span-full rounded-3xl bg-white border border-slate-200 py-14 text-center text-slate-500">
              No information pages found.
            </div>
          ) : (
            filteredEvents.map((ev) => (
              <div
                key={ev.id}
                className="rounded-3xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md transition p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="rounded-full bg-blue-50 text-blue-800 px-2.5 py-0.5 text-[11px] font-bold">
                      {ev.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Calendar className="w-3 h-3" />
                      {formatEventDate(ev.date)}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 line-clamp-2">
                    {ev.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1.5">
                    Created by{' '}
                    <span className="font-semibold text-slate-700">
                      {ev.createdBy?.name || ev.createdBy?.email}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {ev.ageGroups?.length || 0} Group / Zion · {ev.memberUids?.length || 1} member(s)
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => onOpenEvent(ev.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white py-2 text-xs font-semibold cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open
                  </button>
                  <button
                    onClick={() => onShareEvent(ev)}
                    className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                    title="Share / QR"
                  >
                    <QrCode className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteEvent(ev)}
                    className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Delete page"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
