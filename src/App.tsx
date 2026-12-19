import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { AlertCircle, CheckCircle2, Loader2, LogOut, ShieldAlert } from 'lucide-react';
import { auth, db, isAdminEmail } from './firebase';
import type { AppUser, ChurchEvent, Incharge, Participant } from './types';
import {
  createEvent,
  joinEventAsMember,
  syncUserProfile,
} from './services/firestoreService';
import { useInstallPrompt } from './hooks/useInstallPrompt';
import { AuthScreen } from './components/AuthScreen';
import { Navbar } from './components/Navbar';
import { Dashboard } from './components/Dashboard';
import { EventWorkspace } from './components/EventWorkspace';
import { AdminPanel } from './components/AdminPanel';
import { EventFormModal } from './components/EventFormModal';
import { ShareEventModal } from './components/ShareEventModal';
import { InstallAppModal } from './components/InstallAppModal';

const PENDING_EVENT_KEY = 'info_pending_event_id';

function readEventIdFromLocation(): string | null {
  const pathMatch = window.location.pathname.match(/^\/event\/([^/?#]+)/);
  if (pathMatch) return decodeURIComponent(pathMatch[1]);
  const params = new URLSearchParams(window.location.search);
  return params.get('event');
}

function readRouteTab(): 'dashboard' | 'admin' | 'event' {
  if (window.location.pathname === '/admin') return 'admin';
  if (readEventIdFromLocation()) return 'event';
  return 'dashboard';
}

export default function App() {
  const install = useInstallPrompt();

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AppUser | null>(null);
  const [removedBlocked, setRemovedBlocked] = useState(false);

  // Navigation
  const [activeTab, setActiveTab] = useState<'dashboard' | 'admin' | 'event'>(() => readRouteTab());
  const [activeEventId, setActiveEventId] = useState<string | null>(() =>
    readEventIdFromLocation()
  );

  // Live Data
  const [events, setEvents] = useState<ChurchEvent[]>([]);
  const [adminEvents, setAdminEvents] = useState<ChurchEvent[]>([]);
  const [adminUsers, setAdminUsers] = useState<AppUser[]>([]);
  const [activeEvent, setActiveEvent] = useState<ChurchEvent | null>(null);
  const [incharges, setIncharges] = useState<Incharge[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [eventLoadError, setEventLoadError] = useState('');

  // Modals & Toast
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [shareEvent, setShareEvent] = useState<ChurchEvent | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' } | null>(null);

  const isAdmin = isAdminEmail(user?.email);

  const showToast = useCallback((msg: string, tone: 'success' | 'error' = 'success') => {
    setToast({ msg, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 2800);
  }, []);

  // Capture shared event ID if opened while logged out
  useEffect(() => {
    const id = readEventIdFromLocation();
    if (id) {
      sessionStorage.setItem(PENDING_EVENT_KEY, id);
    }
    const onPopState = () => {
      const nextId = readEventIdFromLocation();
      setActiveEventId(nextId);
      setActiveTab(readRouteTab());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateDashboard = useCallback(() => {
    window.history.pushState({}, '', '/');
    setActiveEventId(null);
    setActiveEvent(null);
    setEventLoadError('');
    setActiveTab('dashboard');
  }, []);

  const navigateAdmin = useCallback(() => {
    window.history.pushState({}, '', '/admin');
    setActiveEventId(null);
    setActiveEvent(null);
    setActiveTab('admin');
  }, []);

  const navigateEvent = useCallback((eventId: string) => {
    window.history.pushState({}, '', `/event/${encodeURIComponent(eventId)}`);
    setActiveEventId(eventId);
    setActiveTab('event');
    setEventLoadError('');
  }, []);

  // Observe Auth State
  useEffect(() => {
    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setProfile(null);
        setRemovedBlocked(false);
        setEvents([]);
        setAdminEvents([]);
        setAdminUsers([]);
        setActiveEvent(null);
        setIncharges([]);
        setParticipants([]);
        setAuthReady(true);
        return;
      }

      setUser(fbUser);
      const isGoogle = fbUser.providerData.some((p) => p.providerId === 'google.com');
      try {
        const prof = await syncUserProfile(fbUser, isGoogle ? 'google' : 'password');
        setProfile(prof);
        if (prof.isRemoved && !isAdminEmail(fbUser.email)) {
          setRemovedBlocked(true);
        } else {
          setRemovedBlocked(false);
          // Restore any pending shared event link from before login
          const pending = sessionStorage.getItem(PENDING_EVENT_KEY);
          if (pending) {
            sessionStorage.removeItem(PENDING_EVENT_KEY);
            navigateEvent(pending);
          }
        }
      } catch {
        // Fallback so UI still loads if profile sync races
      } finally {
        setAuthReady(true);
      }
    });
  }, [navigateEvent]);

  // Live listener on current user's profile (immediately blocks if admin removes them!)
  useEffect(() => {
    if (!user) return;
    return onSnapshot(doc(db, 'users', user.uid), (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as AppUser;
      setProfile(data);
      if (data.isRemoved && !isAdminEmail(user.email)) {
        setRemovedBlocked(true);
      } else {
        setRemovedBlocked(false);
      }
    });
  }, [user]);

  // Live listener for user's accessible events
  useEffect(() => {
    if (!user || removedBlocked) return;
    const qEvents = query(
      collection(db, 'events'),
      where('memberUids', 'array-contains', user.uid)
    );
    return onSnapshot(
      qEvents,
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as ChurchEvent), id: d.id }));
        setEvents(list);
      },
      () => {
        // index building fallback handled gracefully
      }
    );
  }, [user, removedBlocked]);

  // Admin-only live listeners: ALL users & ALL information pages
  useEffect(() => {
    if (!user || !isAdmin) return;
    const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
      setAdminUsers(snap.docs.map((d) => ({ ...(d.data() as AppUser), uid: d.id })));
    });
    const unsubEvents = onSnapshot(collection(db, 'events'), (snap) => {
      setAdminEvents(snap.docs.map((d) => ({ ...(d.data() as ChurchEvent), id: d.id })));
    });
    return () => {
      unsubUsers();
      unsubEvents();
    };
  }, [user, isAdmin]);

  // Live listener for currently opened event + subcollections
  useEffect(() => {
    if (!user || removedBlocked || !activeEventId) {
      setActiveEvent(null);
      setIncharges([]);
      setParticipants([]);
      return;
    }

    setEventLoadError('');

    // Auto-join user when opening a shared link/QR so it stays visible in their app!
    getDoc(doc(db, 'events', activeEventId))
      .then((snap) => {
        if (!snap.exists()) {
          setEventLoadError('This event page was not found or may have been deleted.');
          return;
        }
        const data = snap.data() as ChurchEvent;
        if (!data.memberUids?.includes(user.uid)) {
          joinEventAsMember(activeEventId, user).catch(() => {});
        }
      })
      .catch(() => {});

    const unsubEv = onSnapshot(
      doc(db, 'events', activeEventId),
      (snap) => {
        if (!snap.exists()) {
          setActiveEvent(null);
          setEventLoadError('This event page was not found or may have been deleted.');
          return;
        }
        setActiveEvent({ ...(snap.data() as ChurchEvent), id: snap.id });
      },
      () => {
        setEventLoadError('Unable to load this event. Please verify you are signed in.');
      }
    );

    const unsubInc = onSnapshot(
      collection(db, 'events', activeEventId, 'incharges'),
      (snap) => {
        setIncharges(snap.docs.map((d) => ({ ...(d.data() as Incharge), id: d.id })));
      }
    );

    const unsubPart = onSnapshot(
      collection(db, 'events', activeEventId, 'participants'),
      (snap) => {
        setParticipants(snap.docs.map((d) => ({ ...(d.data() as Participant), id: d.id })));
      }
    );

    return () => {
      unsubEv();
      unsubInc();
      unsubPart();
    };
  }, [user, removedBlocked, activeEventId]);

  const handleSignOut = async () => {
    await signOut(auth);
    window.history.pushState({}, '', '/');
    setActiveTab('dashboard');
    setActiveEventId(null);
  };

  // Loading splash
  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f6f7fb] gap-4">
        <img src="/icon-192.png" alt="Info" className="w-16 h-16 rounded-2xl shadow-lg" />
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
          Loading Info…
        </div>
      </div>
    );
  }

  // Mandatory Login gate
  if (!user) {
    return (
      <>
        <AuthScreen
          onShowInstall={install.openPopup}
          isInstalled={install.isInstalled}
          pendingEventHint={!!activeEventId}
        />
        <InstallAppModal
          open={install.showPopup}
          canNativeInstall={install.canNativeInstall}
          isIOS={install.isIOS}
          isInstalled={install.isInstalled}
          onInstall={install.triggerInstall}
          onClose={install.dismissPopup}
        />
      </>
    );
  }

  // Removed user screen
  if (removedBlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f7fb] p-6">
        <div className="max-w-md w-full rounded-3xl bg-white shadow-xl border border-rose-200 p-8 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h2 className="font-display text-xl font-extrabold text-slate-900">Access Removed</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your account (<strong>{user.email}</strong>) has been removed by the administrator. Please contact the church admin if you believe this is a mistake.
          </p>
          <button
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const displayName =
    profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Member';
  const displayedEvents = isAdmin
    ? Array.from(new Map([...events, ...adminEvents].map((e) => [e.id, e])).values())
    : events;

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f7fb]">
      <Navbar
        user={user}
        displayName={displayName}
        isAdmin={isAdmin}
        activeTab={activeTab}
        isInstalled={install.isInstalled}
        onNavigateDashboard={navigateDashboard}
        onNavigateAdmin={navigateAdmin}
        onInstall={install.triggerInstall}
        onSignOut={handleSignOut}
      />

      <main className="flex-1 pb-12">
        {activeTab === 'admin' && isAdmin ? (
          <AdminPanel
            currentUser={user}
            users={adminUsers}
            events={adminEvents}
            onOpenEvent={navigateEvent}
            onShareEvent={setShareEvent}
            onBack={navigateDashboard}
            onToast={showToast}
          />
        ) : activeTab === 'event' && activeEventId ? (
          eventLoadError ? (
            <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <AlertCircle className="w-7 h-7" />
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900">{eventLoadError}</h2>
              <button
                onClick={navigateDashboard}
                className="rounded-xl bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
              >
                Back to Events
              </button>
            </div>
          ) : !activeEvent ? (
            <div className="flex items-center justify-center py-24 gap-2 text-sm font-semibold text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-blue-700" />
              Opening live event…
            </div>
          ) : (
            <EventWorkspace
              event={activeEvent}
              incharges={incharges}
              participants={participants}
              currentUser={user}
              isAdmin={isAdmin}
              onBack={navigateDashboard}
              onShare={setShareEvent}
              onToast={showToast}
            />
          )
        ) : (
          <Dashboard
            events={displayedEvents}
            currentUid={user.uid}
            isAdmin={isAdmin}
            onCreateEvent={() => setShowCreateModal(true)}
            onOpenEvent={navigateEvent}
            onShareEvent={setShareEvent}
            onOpenAdmin={navigateAdmin}
          />
        )}
      </main>

      {/* Modals */}
      <EventFormModal
        key={showCreateModal ? 'create-open' : 'create-closed'}
        open={showCreateModal}
        onSubmit={async (payload) => {
          const newId = await createEvent(user, payload);
          showToast('Info page created!');
          navigateEvent(newId);
        }}
        onClose={() => setShowCreateModal(false)}
      />

      <ShareEventModal event={shareEvent} onClose={() => setShareEvent(null)} />

      <InstallAppModal
        open={install.showPopup}
        canNativeInstall={install.canNativeInstall}
        isIOS={install.isIOS}
        isInstalled={install.isInstalled}
        onInstall={install.triggerInstall}
        onClose={install.dismissPopup}
      />

      {/* Toast */}
      {toast && (
        <div className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-[110] animate-slide-up">
          <div
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold shadow-xl ${
              toast.tone === 'error'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-900 text-white'
            }`}
          >
            {toast.tone === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            {toast.msg}
          </div>
        </div>
      )}
    </div>
  );
}
