import { useCallback, useEffect, useMemo, useState } from 'react';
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
import type { AppUser, ChurchEvent, Incharge, Participant, SubPage } from './types';
import { DEFAULT_EVENT_CATEGORIES } from './utils/defaults';
import {
  createEvent,
  joinEventAsMember,
  joinSubPageAsMember,
  saveGlobalCategories,
  softDeleteEvent,
  syncUserProfile,
  updateUserDisplayName,
} from './services/firestoreService';
import { useInstallPrompt } from './hooks/useInstallPrompt';
import { AuthScreen } from './components/AuthScreen';
import { Navbar } from './components/Navbar';
import { Dashboard } from './components/Dashboard';
import { EventWorkspace, type SubPageData } from './components/EventWorkspace';
import { AdminPanel } from './components/AdminPanel';
import { UserPagesView } from './components/UserPagesView';
import { EventFormModal } from './components/EventFormModal';
import { ShareEventModal } from './components/ShareEventModal';
import { InstallAppModal } from './components/InstallAppModal';
import { RenameModal } from './components/RenameModal';
import { MobileBottomNav } from './components/MobileBottomNav';

const PENDING_ROUTE_KEY = 'info_pending_route';

function readRouteFromLocation(): {
  tab: 'dashboard' | 'users' | 'admin' | 'event';
  eventId: string | null;
  subPageId: string | null;
} {
  const path = window.location.pathname;
  if (path === '/admin') return { tab: 'admin', eventId: null, subPageId: null };
  if (path === '/users') return { tab: 'users', eventId: null, subPageId: null };
  const subMatch = path.match(/^\/event\/([^/?#]+)\/sub\/([^/?#]+)/);
  if (subMatch) {
    return {
      tab: 'event',
      eventId: decodeURIComponent(subMatch[1]),
      subPageId: decodeURIComponent(subMatch[2]),
    };
  }
  const evMatch = path.match(/^\/event\/([^/?#]+)/);
  if (evMatch) {
    return {
      tab: 'event',
      eventId: decodeURIComponent(evMatch[1]),
      subPageId: null,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const qEvent = params.get('event');
  if (qEvent) {
    return { tab: 'event', eventId: qEvent, subPageId: params.get('sub') };
  }
  return { tab: 'dashboard', eventId: null, subPageId: null };
}

export default function App() {
  const install = useInstallPrompt();

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AppUser | null>(null);
  const [removedBlocked, setRemovedBlocked] = useState(false);

  // Navigation
  const initialRoute = useMemo(() => readRouteFromLocation(), []);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'users' | 'admin' | 'event'>(initialRoute.tab);
  const [activeEventId, setActiveEventId] = useState<string | null>(initialRoute.eventId);
  const [activeSubPageId, setActiveSubPageId] = useState<string | null>(initialRoute.subPageId);

  // Live Data
  const [categories, setCategories] = useState<string[]>(DEFAULT_EVENT_CATEGORIES);
  const [memberEvents, setMemberEvents] = useState<ChurchEvent[]>([]);
  const [subOnlyEvents, setSubOnlyEvents] = useState<ChurchEvent[]>([]);
  const [adminEvents, setAdminEvents] = useState<ChurchEvent[]>([]);
  const [adminUsers, setAdminUsers] = useState<AppUser[]>([]);

  const [activeEvent, setActiveEvent] = useState<ChurchEvent | null>(null);
  const [subPages, setSubPages] = useState<SubPage[]>([]);
  const [mainIncharges, setMainIncharges] = useState<Incharge[]>([]);
  const [mainParticipants, setMainParticipants] = useState<Participant[]>([]);
  const [subPageDataMap, setSubPageDataMap] = useState<Record<string, SubPageData>>({});
  const [eventLoadError, setEventLoadError] = useState('');

  // Modals & Toast
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [shareTarget, setShareTarget] = useState<{ event: ChurchEvent; subPage?: SubPage | null } | null>(
    null
  );
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' } | null>(null);

  const isAdmin = isAdminEmail(user?.email);
  const displayName =
    profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Member';

  const showToast = useCallback((msg: string, tone: 'success' | 'error' = 'success') => {
    setToast({ msg, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 2800);
  }, []);

  // Save deep-link route if logged out + handle browser Back/Forward
  useEffect(() => {
    const r = readRouteFromLocation();
    if (r.eventId) {
      sessionStorage.setItem(PENDING_ROUTE_KEY, JSON.stringify({ eventId: r.eventId, subPageId: r.subPageId }));
    }
    const onPopState = () => {
      const next = readRouteFromLocation();
      setActiveTab(next.tab);
      setActiveEventId(next.eventId);
      setActiveSubPageId(next.subPageId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateDashboard = useCallback(() => {
    window.history.pushState({}, '', '/');
    setActiveEventId(null);
    setActiveSubPageId(null);
    setActiveEvent(null);
    setSubPages([]);
    setEventLoadError('');
    setActiveTab('dashboard');
  }, []);

  const navigateUsers = useCallback(() => {
    window.history.pushState({}, '', '/users');
    setActiveEventId(null);
    setActiveSubPageId(null);
    setActiveEvent(null);
    setActiveTab('users');
  }, []);

  const navigateAdmin = useCallback(() => {
    window.history.pushState({}, '', '/admin');
    setActiveEventId(null);
    setActiveSubPageId(null);
    setActiveEvent(null);
    setActiveTab('admin');
  }, []);

  const navigateEvent = useCallback((eventId: string, subPageId?: string | null) => {
    const url = subPageId
      ? `/event/${encodeURIComponent(eventId)}/sub/${encodeURIComponent(subPageId)}`
      : `/event/${encodeURIComponent(eventId)}`;
    window.history.pushState({}, '', url);
    setActiveEventId(eventId);
    setActiveSubPageId(subPageId || null);
    setActiveTab('event');
    setEventLoadError('');
  }, []);

  const selectSubPage = useCallback(
    (subPageId: string | null) => {
      if (!activeEventId) return;
      navigateEvent(activeEventId, subPageId);
    },
    [activeEventId, navigateEvent]
  );

  // Observe Auth State
  useEffect(() => {
    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setProfile(null);
        setRemovedBlocked(false);
        setMemberEvents([]);
        setSubOnlyEvents([]);
        setAdminEvents([]);
        setAdminUsers([]);
        setActiveEvent(null);
        setSubPages([]);
        setMainIncharges([]);
        setMainParticipants([]);
        setSubPageDataMap({});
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
          const pendingRaw = sessionStorage.getItem(PENDING_ROUTE_KEY);
          if (pendingRaw) {
            sessionStorage.removeItem(PENDING_ROUTE_KEY);
            try {
              const p = JSON.parse(pendingRaw) as { eventId: string; subPageId?: string | null };
              if (p.eventId) navigateEvent(p.eventId, p.subPageId || null);
            } catch {
              // ignore malformed
            }
          }
        }
      } catch {
        // graceful fallback
      } finally {
        setAuthReady(true);
      }
    });
  }, [navigateEvent]);

  // Live listener on current user profile (instant block if removed by admin)
  useEffect(() => {
    if (!user) return;
    return onSnapshot(doc(db, 'users', user.uid), (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as AppUser;
      setProfile(data);
      setRemovedBlocked(data.isRemoved && !isAdminEmail(user.email));
    });
  }, [user]);

  // Live listener for global customizable categories
  useEffect(() => {
    if (!user || removedBlocked) return;
    return onSnapshot(
      doc(db, 'config', 'categories'),
      (snap) => {
        if (snap.exists()) {
          const items = snap.data()?.items;
          if (Array.isArray(items) && items.length > 0) {
            setCategories(items.filter((x): x is string => typeof x === 'string' && x.trim().length > 0));
          }
        }
      },
      () => {}
    );
  }, [user, removedBlocked]);

  // Live listeners for user's accessible events (full members + sub-page-only members)
  useEffect(() => {
    if (!user || removedBlocked) return;
    const unsubFull = onSnapshot(
      query(collection(db, 'events'), where('memberUids', 'array-contains', user.uid)),
      (snap) => {
        setMemberEvents(snap.docs.map((d) => ({ ...(d.data() as ChurchEvent), id: d.id })));
      },
      () => {}
    );
    const unsubSubOnly = onSnapshot(
      query(
        collection(db, 'events'),
        where('subPageOnlyMemberUids', 'array-contains', user.uid)
      ),
      (snap) => {
        setSubOnlyEvents(snap.docs.map((d) => ({ ...(d.data() as ChurchEvent), id: d.id })));
      },
      () => {}
    );
    return () => {
      unsubFull();
      unsubSubOnly();
    };
  }, [user, removedBlocked]);

  // Admin-only listeners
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

  // Live listener for active Event + SubPages + auto-join as Incharge!
  useEffect(() => {
    if (!user || removedBlocked || !activeEventId) {
      setActiveEvent(null);
      setSubPages([]);
      setMainIncharges([]);
      setMainParticipants([]);
      setSubPageDataMap({});
      return;
    }

    setEventLoadError('');

    // Auto-join Main Page or Sub Page & auto-create Incharge row
    getDoc(doc(db, 'events', activeEventId))
      .then((snap) => {
        if (!snap.exists()) {
          setEventLoadError('This event page was not found or may have been deleted.');
          return;
        }
        const evData = snap.data() as ChurchEvent;
        const alreadyFullMember =
          evData.createdBy?.uid === user.uid ||
          evData.memberUids?.includes(user.uid) ||
          isAdminEmail(user.email);

        const isViewingAsAdmin =
          isAdminEmail(user.email) &&
          evData.createdBy?.uid !== user.uid &&
          !isAdminEmail(evData.createdBy?.email);

        if (!isViewingAsAdmin) {
          if (activeSubPageId) {
            joinSubPageAsMember(
              activeEventId,
              activeSubPageId,
              user,
              alreadyFullMember,
              displayName
            ).catch(() => {});
          } else {
            joinEventAsMember(activeEventId, user, displayName).catch(() => {});
          }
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

    const unsubSubPages = onSnapshot(
      collection(db, 'events', activeEventId, 'subpages'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as SubPage), id: d.id }))
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setSubPages(list);
      }
    );

    const unsubMainInc = onSnapshot(
      collection(db, 'events', activeEventId, 'incharges'),
      (snap) => {
        setMainIncharges(snap.docs.map((d) => ({ ...(d.data() as Incharge), id: d.id })));
      }
    );

    const unsubMainPart = onSnapshot(
      collection(db, 'events', activeEventId, 'participants'),
      (snap) => {
        setMainParticipants(snap.docs.map((d) => ({ ...(d.data() as Participant), id: d.id })));
      }
    );

    return () => {
      unsubEv();
      unsubSubPages();
      unsubMainInc();
      unsubMainPart();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, removedBlocked, activeEventId, activeSubPageId]);

  // Determine whether user is sub-page-only on the active event
  const isSubPageOnlyUser = useMemo(() => {
    if (!activeEvent || !user) return false;
    if (isAdmin) return false;
    if (activeEvent.createdBy?.uid === user.uid) return false;
    if (activeEvent.memberUids?.includes(user.uid)) return false;
    return true;
  }, [activeEvent, user, isAdmin]);

  const visibleSubPages = useMemo(() => {
    if (!user) return [];
    const nonDeleted = subPages.filter((sp) => !sp.isDeleted);
    if (!isSubPageOnlyUser) return nonDeleted;
    return nonDeleted.filter(
      (sp) =>
        sp.id === activeSubPageId ||
        sp.createdBy?.uid === user.uid ||
        sp.memberUids?.includes(user.uid)
    );
  }, [subPages, isSubPageOnlyUser, user, activeSubPageId]);

  // Auto-open the user's sub-page when a sub-page-only member opens the Main Page card from Dashboard
  useEffect(() => {
    if (isSubPageOnlyUser && !activeSubPageId && visibleSubPages.length > 0 && activeEventId) {
      navigateEvent(activeEventId, visibleSubPages[0].id);
    }
  }, [isSubPageOnlyUser, activeSubPageId, visibleSubPages, activeEventId, navigateEvent]);

  // Live listeners for ALL visible Sub Pages' incharges & participants (for instant Main Page Rollup!)
  const visibleSubIdsKey = visibleSubPages.map((s) => s.id).join(',');
  useEffect(() => {
    if (!user || removedBlocked || !activeEventId || visibleSubPages.length === 0) {
      setSubPageDataMap({});
      return;
    }

    const unsubs: Array<() => void> = [];
    for (const sp of visibleSubPages) {
      const unsubI = onSnapshot(
        collection(db, 'events', activeEventId, 'subpages', sp.id, 'incharges'),
        (snap) => {
          const list = snap.docs.map((d) => ({ ...(d.data() as Incharge), id: d.id }));
          setSubPageDataMap((prev) => ({
            ...prev,
            [sp.id]: {
              incharges: list,
              participants: prev[sp.id]?.participants || [],
            },
          }));
        }
      );
      const unsubP = onSnapshot(
        collection(db, 'events', activeEventId, 'subpages', sp.id, 'participants'),
        (snap) => {
          const list = snap.docs.map((d) => ({ ...(d.data() as Participant), id: d.id }));
          setSubPageDataMap((prev) => ({
            ...prev,
            [sp.id]: {
              incharges: prev[sp.id]?.incharges || [],
              participants: list,
            },
          }));
        }
      );
      unsubs.push(unsubI, unsubP);
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, removedBlocked, activeEventId, visibleSubIdsKey]);

  const handleSignOut = async () => {
    await signOut(auth);
    window.history.pushState({}, '', '/');
    setActiveTab('dashboard');
    setActiveEventId(null);
    setActiveSubPageId(null);
  };

  const handleSaveCategories = async (items: string[]) => {
    if (!user) return;
    try {
      await saveGlobalCategories(user, items);
      showToast('Categories updated');
    } catch {
      showToast('Could not save categories', 'error');
    }
  };

  const handleRenameUser = async (newName: string) => {
    if (!user) return;
    try {
      await updateUserDisplayName(user, newName);
      setProfile((prev) => (prev ? { ...prev, displayName: newName } : prev));
      showToast('Name updated');
    } catch {
      showToast('Could not update name', 'error');
    }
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

  // Removed user blocker
  if (removedBlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f7fb] p-6">
        <div className="max-w-md w-full rounded-3xl bg-white shadow-xl border border-rose-200 p-8 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h2 className="font-display text-xl font-extrabold text-slate-900">Access Removed</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your account (<strong>{user.email}</strong>) has been removed by the administrator.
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

  const displayedEvents = Array.from(
    new Map([...memberEvents, ...subOnlyEvents].map((e) => [e.id, e])).values()
  ).filter(
    (ev) => !isAdmin || ev.createdBy?.uid === user.uid || isAdminEmail(ev.createdBy?.email)
  );

  const scopeIncharges = activeSubPageId
    ? subPageDataMap[activeSubPageId]?.incharges || []
    : mainIncharges;
  const scopeParticipants = activeSubPageId
    ? subPageDataMap[activeSubPageId]?.participants || []
    : mainParticipants;

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f7fb]">
      <Navbar
        user={user}
        displayName={displayName}
        isAdmin={isAdmin}
        activeTab={activeTab}
        isInstalled={install.isInstalled}
        onNavigateDashboard={navigateDashboard}
        onNavigateUsers={navigateUsers}
        onNavigateAdmin={navigateAdmin}
        onRename={() => setShowRenameModal(true)}
        onInstall={install.triggerInstall}
        onSignOut={handleSignOut}
      />

      <main className="flex-1 pb-app-nav">
        {activeTab === 'users' && isAdmin ? (
          <UserPagesView
            currentUser={user}
            events={adminEvents}
            onOpenEvent={(id) => navigateEvent(id)}
            onShareEvent={(ev) => setShareTarget({ event: ev })}
            onToast={showToast}
          />
        ) : activeTab === 'admin' && isAdmin ? (
          <AdminPanel
            currentUser={user}
            users={adminUsers}
            events={adminEvents}
            onOpenEvent={(id) => navigateEvent(id)}
            onShareEvent={(ev) => setShareTarget({ event: ev })}
            onBack={navigateDashboard}
            onToast={showToast}
          />
        ) : activeTab === 'event' && activeEventId ? (
          eventLoadError ? (
            <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <AlertCircle className="w-7 h-7" />
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900">{eventLoadError}</h2>
              <button
                onClick={navigateDashboard}
                className="rounded-xl bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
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
              subPages={subPages}
              visibleSubPages={visibleSubPages}
              activeSubPageId={activeSubPageId}
              isSubPageOnlyUser={isSubPageOnlyUser}
              subPageDataMap={subPageDataMap}
              incharges={scopeIncharges}
              participants={scopeParticipants}
              categories={categories}
              onSaveCategories={handleSaveCategories}
              currentUser={user}
              displayName={displayName}
              isAdmin={isAdmin}
              onSelectSubPage={selectSubPage}
              onBack={navigateDashboard}
              onShare={(ev, sp) => setShareTarget({ event: ev, subPage: sp || null })}
              onToast={showToast}
            />
          )
        ) : (
          <Dashboard
            events={displayedEvents}
            categories={categories}
            currentUid={user.uid}
            isAdmin={isAdmin}
            onCreateEvent={() => setShowCreateModal(true)}
            onOpenEvent={navigateEvent}
            onShareEvent={(ev) => setShareTarget({ event: ev })}
            onRestoreEvent={async (ev) => {
              await softDeleteEvent(ev.id, user, false, displayName);
              showToast(`Restored "${ev.title}"`);
            }}
            onOpenAdmin={navigateAdmin}
          />
        )}
      </main>

      {/* Modals */}
      <EventFormModal
        key={showCreateModal ? 'create-open' : 'create-closed'}
        open={showCreateModal}
        categories={categories}
        onSaveCategories={handleSaveCategories}
        onSubmit={async (payload) => {
          const newId = await createEvent(user, payload, displayName);
          showToast('Info page created!');
          navigateEvent(newId);
        }}
        onClose={() => setShowCreateModal(false)}
      />

      <RenameModal
        key={showRenameModal ? 'rename-open' : 'rename-closed'}
        open={showRenameModal}
        currentName={displayName}
        onSave={handleRenameUser}
        onClose={() => setShowRenameModal(false)}
      />

      <ShareEventModal
        event={shareTarget?.event || null}
        subPage={shareTarget?.subPage || null}
        allSubPages={
          shareTarget?.event?.id === activeEventId ? visibleSubPages : []
        }
        onClose={() => setShareTarget(null)}
      />

      <InstallAppModal
        open={install.showPopup}
        canNativeInstall={install.canNativeInstall}
        isIOS={install.isIOS}
        isInstalled={install.isInstalled}
        onInstall={install.triggerInstall}
        onClose={install.dismissPopup}
      />

      <MobileBottomNav
        activeTab={activeTab}
        isAdmin={isAdmin}
        isInstalled={install.isInstalled}
        onHome={navigateDashboard}
        onCreate={() => setShowCreateModal(true)}
        onUsers={navigateUsers}
        onAdmin={navigateAdmin}
        onRename={() => setShowRenameModal(true)}
        onInstall={install.triggerInstall}
      />

      {toast && (
        <div className="no-print fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-[110] animate-slide-up">
          <div
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-xl ${
              toast.tone === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white'
            }`}
          >
            {toast.tone === 'error' ? (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            )}
            {toast.msg}
          </div>
        </div>
      )}
    </div>
  );
}
