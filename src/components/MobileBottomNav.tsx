import { Download, Home, Pencil, PlusCircle, Shield, Users } from 'lucide-react';

interface MobileBottomNavProps {
  activeTab: 'dashboard' | 'users' | 'admin' | 'event';
  isAdmin: boolean;
  isInstalled: boolean;
  onHome: () => void;
  onCreate: () => void;
  onUsers: () => void;
  onAdmin: () => void;
  onRename: () => void;
  onInstall: () => void;
}

export function MobileBottomNav({
  activeTab,
  isAdmin,
  isInstalled,
  onHome,
  onCreate,
  onUsers,
  onAdmin,
  onRename,
  onInstall,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile Navigation"
      className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-lg border-t border-slate-200/90 shadow-[0_-4px_20px_-6px_rgba(15,23,42,0.12)] safe-bottom"
    >
      <div className="flex items-center justify-around px-1 pt-1.5 pb-1.5">
        <button
          onClick={onHome}
          className={`flex-1 flex flex-col items-center gap-0.5 py-1 rounded-xl active:scale-95 transition cursor-pointer ${
            activeTab === 'dashboard' || activeTab === 'event'
              ? 'text-blue-800'
              : 'text-slate-500'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-bold">Events</span>
        </button>

        <button
          onClick={onCreate}
          className="flex-1 flex flex-col items-center gap-0.5 py-1 rounded-xl text-blue-700 active:scale-95 transition cursor-pointer"
        >
          <PlusCircle className="w-5 h-5" />
          <span className="text-[10px] font-bold">New</span>
        </button>

        {isAdmin && (
          <>
            <button
              onClick={onUsers}
              className={`flex-1 flex flex-col items-center gap-0.5 py-1 rounded-xl active:scale-95 transition cursor-pointer ${
                activeTab === 'users' ? 'text-indigo-700' : 'text-slate-500'
              }`}
            >
              <Users className="w-5 h-5" />
              <span className="text-[10px] font-bold">Users</span>
            </button>
            <button
              onClick={onAdmin}
              className={`flex-1 flex flex-col items-center gap-0.5 py-1 rounded-xl active:scale-95 transition cursor-pointer ${
                activeTab === 'admin' ? 'text-amber-700' : 'text-slate-500'
              }`}
            >
              <Shield className="w-5 h-5" />
              <span className="text-[10px] font-bold">Admin</span>
            </button>
          </>
        )}

        <button
          onClick={onRename}
          className="flex-1 flex flex-col items-center gap-0.5 py-1 rounded-xl text-slate-500 active:text-blue-700 active:scale-95 transition cursor-pointer"
        >
          <Pencil className="w-4.5 h-4.5" />
          <span className="text-[10px] font-semibold">Name</span>
        </button>

        {!isInstalled && (
          <button
            onClick={onInstall}
            className="flex-1 flex flex-col items-center gap-0.5 py-1 rounded-xl text-emerald-700 active:scale-95 transition cursor-pointer"
          >
            <Download className="w-4.5 h-4.5" />
            <span className="text-[10px] font-bold">App</span>
          </button>
        )}
      </div>
    </nav>
  );
}
