import { useState, useRef, useEffect } from 'react';
import { Download, Home, LogOut, Pencil, Shield, Users, ChevronDown } from 'lucide-react';
import type { User } from 'firebase/auth';
import { getInitials } from '../utils/format';

interface NavbarProps {
  user: User;
  displayName: string;
  isAdmin: boolean;
  activeTab: 'dashboard' | 'users' | 'admin' | 'event';
  isInstalled: boolean;
  onNavigateDashboard: () => void;
  onNavigateUsers: () => void;
  onNavigateAdmin: () => void;
  onRename: () => void;
  onInstall: () => void;
  onSignOut: () => void;
}

export function Navbar({
  user,
  displayName,
  isAdmin,
  activeTab,
  isInstalled,
  onNavigateDashboard,
  onNavigateUsers,
  onNavigateAdmin,
  onRename,
  onInstall,
  onSignOut,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-5 h-13 flex items-center justify-between gap-2">
        {/* Brand */}
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          <button
            onClick={onNavigateDashboard}
            className="flex items-center gap-2 group cursor-pointer shrink-0"
          >
            <img
              src="/icon-192.png"
              alt="Info"
              className="w-8 h-8 rounded-lg shadow-sm group-hover:scale-105 transition"
            />
            <span className="font-display text-base font-extrabold text-slate-900 tracking-tight">
              Info
            </span>
          </button>

          <nav className="flex items-center gap-0.5">
            <button
              onClick={onNavigateDashboard}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'dashboard' || activeTab === 'event'
                  ? 'bg-blue-50 text-blue-800'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>Events</span>
            </button>

            {isAdmin && (
              <>
                <button
                  onClick={onNavigateUsers}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    activeTab === 'users'
                      ? 'bg-indigo-50 text-indigo-800 border border-indigo-200/80'
                      : 'text-slate-600 hover:bg-indigo-50/70 hover:text-indigo-800'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Users</span>
                </button>
                <button
                  onClick={onNavigateAdmin}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    activeTab === 'admin'
                      ? 'bg-amber-50 text-amber-800 border border-amber-200/80'
                      : 'text-slate-600 hover:bg-amber-50/70 hover:text-amber-800'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Admin</span>
                </button>
              </>
            )}
          </nav>
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden md:flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live
          </div>

          {!isInstalled && (
            <button
              onClick={onInstall}
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#1e3a8a] to-[#2563eb] hover:from-[#172d75] hover:to-[#1d4ed8] text-white px-2.5 py-1.5 text-[11px] font-semibold shadow-sm transition cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span className="hidden sm:inline">Install App</span>
              <span className="sm:hidden">Install</span>
            </button>
          )}

          {/* User menu */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded-full pl-0.5 pr-2 py-0.5 hover:bg-slate-100 border border-slate-200/80 transition cursor-pointer"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={displayName}
                  className="w-6.5 h-6.5 rounded-full object-cover"
                />
              ) : (
                <div className="w-6.5 h-6.5 rounded-full bg-blue-800 text-white text-[10px] font-bold flex items-center justify-center">
                  {getInitials(displayName, user.email)}
                </div>
              )}
              <span className="hidden sm:inline text-xs font-semibold text-slate-800 max-w-[115px] truncate">
                {displayName}
              </span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-1.5 w-60 rounded-2xl bg-white shadow-xl border border-slate-200/90 py-1.5 z-50 animate-scale-in">
                <div className="px-3.5 py-2 border-b border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-slate-900 truncate">{displayName}</p>
                    {isAdmin && (
                      <span className="rounded-full bg-amber-100 text-amber-800 text-[9px] font-bold px-1.5 py-0.5 uppercase">
                        Admin
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">{user.email}</p>
                </div>

                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onRename();
                  }}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-800 transition cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Rename Profile
                </button>

                {!isInstalled && (
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onInstall();
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50 transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Install Info App
                  </button>
                )}

                {isAdmin && (
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigateAdmin();
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-amber-800 hover:bg-amber-50 transition cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Admin Panel
                  </button>
                )}

                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
