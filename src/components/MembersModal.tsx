import { useMemo, useState } from 'react';
import { Loader2, Search, UserMinus, Users, X } from 'lucide-react';
import type { ChurchEvent, Incharge, SubPage } from '../types';
import type { SubPageData } from './EventWorkspace';
import { getInitials } from '../utils/format';

interface MemberEntry {
  uid: string;
  name: string;
  email: string;
  isOwner: boolean;
  isFullMember: boolean;
  subPages: Array<{ id: string; title: string }>;
}

interface MembersModalProps {
  open: boolean;
  event: ChurchEvent;
  subPages: SubPage[];
  mainIncharges: Incharge[];
  subPageDataMap: Record<string, SubPageData>;
  onRemoveFromEvent: (uid: string, subPageIds: string[]) => Promise<void>;
  onRemoveFromSubPage: (subPageId: string, uid: string) => Promise<void>;
  onClose: () => void;
}

export function MembersModal({
  open,
  event,
  subPages,
  mainIncharges,
  subPageDataMap,
  onRemoveFromEvent,
  onRemoveFromSubPage,
  onClose,
}: MembersModalProps) {
  const [search, setSearch] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const members = useMemo<MemberEntry[]>(() => {
    const infoMap = new Map<string, { name: string; email: string }>();

    const record = (stamp?: { uid?: string; name?: string; email?: string } | null) => {
      if (!stamp?.uid) return;
      const existing = infoMap.get(stamp.uid);
      if (!existing || (!existing.name && stamp.name)) {
        infoMap.set(stamp.uid, {
          name: stamp.name || existing?.name || 'Member',
          email: stamp.email || existing?.email || '',
        });
      }
    };

    record(event.createdBy);
    record(event.updatedBy);
    mainIncharges.forEach((inc) => {
      record(inc.createdBy);
      record(inc.updatedBy);
    });
    subPages.forEach((sp) => {
      record(sp.createdBy);
      record(sp.updatedBy);
      const spData = subPageDataMap[sp.id];
      spData?.incharges.forEach((inc) => {
        record(inc.createdBy);
        record(inc.updatedBy);
      });
      spData?.participants.forEach((p) => {
        record(p.createdBy);
        record(p.updatedBy);
      });
    });

    const map = new Map<string, MemberEntry>();
    const ensure = (uid: string): MemberEntry => {
      let entry = map.get(uid);
      if (!entry) {
        const info = infoMap.get(uid);
        entry = {
          uid,
          name: info?.name || `Member (${uid.slice(0, 5)})`,
          email: info?.email || '',
          isOwner: uid === event.createdBy?.uid,
          isFullMember: false,
          subPages: [],
        };
        map.set(uid, entry);
      }
      return entry;
    };

    (event.memberUids || []).forEach((uid) => {
      const e = ensure(uid);
      e.isFullMember = true;
    });
    (event.subPageOnlyMemberUids || []).forEach((uid) => {
      ensure(uid);
    });
    subPages
      .filter((sp) => !sp.isDeleted)
      .forEach((sp) => {
        (sp.memberUids || []).forEach((uid) => {
          const e = ensure(uid);
          if (!e.subPages.some((x) => x.id === sp.id)) {
            e.subPages.push({ id: sp.id, title: sp.title });
          }
        });
      });

    return [...map.values()].sort((a, b) => {
      if (a.isOwner && !b.isOwner) return -1;
      if (!a.isOwner && b.isOwner) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [event, subPages, mainIncharges, subPageDataMap]);

  if (!open) return null;

  const q = search.trim().toLowerCase();
  const filtered = members.filter((m) => {
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.subPages.some((s) => s.title.toLowerCase().includes(q))
    );
  });

  const handleRemoveAll = async (m: MemberEntry) => {
    if (m.isOwner) return;
    if (
      !window.confirm(
        `Remove "${m.name}" from "${event.title}" and all its sub pages?`
      )
    ) {
      return;
    }
    setBusyKey(`all-${m.uid}`);
    try {
      await onRemoveFromEvent(
        m.uid,
        m.subPages.map((s) => s.id)
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemoveSub = async (m: MemberEntry, spId: string, spTitle: string) => {
    if (m.isOwner) return;
    if (!window.confirm(`Remove "${m.name}" from sub page "${spTitle}"?`)) return;
    setBusyKey(`${spId}-${m.uid}`);
    try {
      await onRemoveFromSubPage(spId, m.uid);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm pt-2 px-2 pb-2 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[calc(100dvh-1rem)] sm:max-h-[88dvh] animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Joined Members ({members.length})
              </h3>
              <p className="text-[11px] text-slate-500 truncate">{event.title}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/60 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search member or sub page..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs outline-none focus:border-blue-600"
            />
          </div>
        </div>

        {/* List */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 pb-6 space-y-2 custom-scroll safe-bottom">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No joined members found.
            </div>
          ) : (
            filtered.map((m) => (
              <div
                key={m.uid}
                className="rounded-xl border border-slate-200 bg-white p-3 flex items-start justify-between gap-2.5"
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 text-xs font-bold flex items-center justify-center shrink-0">
                    {getInitials(m.name, m.email)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                        {m.name}
                      </p>
                      {m.isOwner && (
                        <span className="rounded-full bg-amber-100 text-amber-800 px-1.5 py-0 text-[9px] font-bold uppercase">
                          Creator
                        </span>
                      )}
                      {!m.isOwner && m.isFullMember && (
                        <span className="rounded-full bg-blue-50 text-blue-800 px-1.5 py-0 text-[9px] font-semibold">
                          Main Page
                        </span>
                      )}
                    </div>
                    {m.email && (
                      <p className="text-[10.5px] text-slate-500 truncate">{m.email}</p>
                    )}

                    {/* Joined Sub Pages (removable individually!) */}
                    {m.subPages.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {m.subPages.map((sp) => (
                          <span
                            key={sp.id}
                            className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200/80 text-indigo-800 pl-2 pr-1 py-0.5 text-[9.5px] font-semibold"
                          >
                            {sp.title}
                            {!m.isOwner && (
                              <button
                                type="button"
                                disabled={busyKey === `${sp.id}-${m.uid}`}
                                onClick={() => handleRemoveSub(m, sp.id, sp.title)}
                                title={`Remove from ${sp.title}`}
                                className="rounded-full p-0.5 hover:bg-rose-100 hover:text-rose-700 cursor-pointer"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {!m.isOwner && (
                  <button
                    type="button"
                    disabled={busyKey === `all-${m.uid}`}
                    onClick={() => handleRemoveAll(m)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {busyKey === `all-${m.uid}` ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <UserMinus className="w-3 h-3" />
                    )}
                    Remove
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
