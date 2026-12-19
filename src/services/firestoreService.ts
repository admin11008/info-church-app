import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { updateProfile, type User } from 'firebase/auth';
import { db, isAdminEmail } from '../firebase';
import type {
  AgeGroup,
  AppUser,
  ChurchEvent,
  ConfirmStatus,
  EventCategory,
  EventPhase,
  Incharge,
  Participant,
  ReportStatus,
  SubPage,
  UserStamp,
} from '../types';
import { DEFAULT_AGE_GROUPS } from '../utils/defaults';

export function buildUserStamp(user: User, displayNameOverride?: string): UserStamp {
  return {
    uid: user.uid,
    name:
      (displayNameOverride || user.displayName || '').trim() ||
      (user.email ? user.email.split('@')[0] : 'Member'),
    email: (user.email || '').toLowerCase(),
  };
}

function getInchargesCol(eventId: string, subPageId?: string | null) {
  return subPageId
    ? collection(db, 'events', eventId, 'subpages', subPageId, 'incharges')
    : collection(db, 'events', eventId, 'incharges');
}

function getParticipantsCol(eventId: string, subPageId?: string | null) {
  return subPageId
    ? collection(db, 'events', eventId, 'subpages', subPageId, 'participants')
    : collection(db, 'events', eventId, 'participants');
}

function getScopeDocRef(eventId: string, subPageId?: string | null) {
  return subPageId
    ? doc(db, 'events', eventId, 'subpages', subPageId)
    : doc(db, 'events', eventId);
}

export async function syncUserProfile(
  user: User,
  provider: 'google' | 'password',
  displayNameOverride?: string
): Promise<AppUser> {
  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);
  const email = (user.email || '').trim().toLowerCase();
  const isAdmin = isAdminEmail(email);
  const displayName =
    (displayNameOverride || user.displayName || '').trim() ||
    (snap.exists() ? (snap.data().displayName as string) : '') ||
    email.split('@')[0] ||
    'Member';

  if (!snap.exists()) {
    const newProfile: Record<string, unknown> = {
      uid: user.uid,
      email,
      displayName,
      photoURL: user.photoURL || null,
      provider,
      role: isAdmin ? 'admin' : 'member',
      isRemoved: false,
      removedBy: null,
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
      joinedEventIds: [],
    };
    await setDoc(userRef, newProfile);
    return {
      uid: user.uid,
      email,
      displayName,
      photoURL: user.photoURL || null,
      provider,
      role: isAdmin ? 'admin' : 'member',
      isRemoved: false,
      removedBy: null,
      joinedEventIds: [],
    };
  }

  const data = snap.data() as AppUser;
  if (data.isRemoved && !isAdmin) {
    return data;
  }

  const updates: Record<string, unknown> = {
    lastLoginAt: serverTimestamp(),
    displayName: data.displayName || displayName,
    photoURL: user.photoURL || data.photoURL || null,
  };
  if (isAdmin && data.role !== 'admin') {
    updates.role = 'admin';
  }
  await updateDoc(userRef, updates);
  return {
    ...data,
    displayName: (updates.displayName as string) || data.displayName,
    photoURL: (updates.photoURL as string | null) ?? data.photoURL,
    role: isAdmin ? 'admin' : data.role,
  };
}

export async function updateUserDisplayName(user: User, newName: string) {
  const trimmed = newName.trim();
  if (!trimmed) return;
  await updateProfile(user, { displayName: trimmed }).catch(() => {});
  await updateDoc(doc(db, 'users', user.uid), {
    displayName: trimmed,
  });
}

// Global Categories
export async function saveGlobalCategories(user: User, items: string[]) {
  const cleaned = items
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 50);
  await setDoc(doc(db, 'config', 'categories'), {
    items: cleaned,
    updatedBy: buildUserStamp(user),
    updatedAt: serverTimestamp(),
  });
}

// Events
export async function createEvent(
  user: User,
  payload: {
    title: string;
    category: EventCategory;
    date: string;
    time?: string | null;
    location: string;
    locationUrl?: string | null;
    description: string;
    confirmationAt?: string | null;
    reportAt?: string | null;
  },
  displayNameOverride?: string
): Promise<string> {
  const eventsRef = collection(db, 'events');
  const docRef = doc(eventsRef);
  const stamp = buildUserStamp(user, displayNameOverride);
  const shareCode = Math.random().toString(36).slice(2, 8).toUpperCase();
  await setDoc(docRef, {
    id: docRef.id,
    title: payload.title.trim(),
    category: payload.category,
    date: payload.date,
    time: payload.time?.trim() || null,
    location: payload.location.trim(),
    locationUrl: payload.locationUrl?.trim() || null,
    description: payload.description.trim(),
    ageGroups: DEFAULT_AGE_GROUPS.map((g) => ({ ...g })),
    createdBy: stamp,
    createdAt: serverTimestamp(),
    updatedBy: stamp,
    updatedAt: serverTimestamp(),
    isArchived: false,
    shareCode,
    memberUids: [user.uid],
    subPageOnlyMemberUids: [],
    eventPhase: 'expectation',
    confirmationAt: payload.confirmationAt?.trim() || null,
    reportAt: payload.reportAt?.trim() || null,
  });
  return docRef.id;
}

export async function updateEventMetadata(
  eventId: string,
  user: User,
  payload: Partial<
    Pick<
      ChurchEvent,
      | 'title'
      | 'category'
      | 'date'
      | 'time'
      | 'location'
      | 'locationUrl'
      | 'description'
      | 'isArchived'
      | 'eventPhase'
      | 'confirmationAt'
      | 'reportAt'
    >
  >,
  displayNameOverride?: string
) {
  const ref = doc(db, 'events', eventId);
  const clean: Record<string, unknown> = { ...payload };
  if ('locationUrl' in clean && !clean.locationUrl) clean.locationUrl = null;
  if ('time' in clean && !clean.time) clean.time = null;
  if ('confirmationAt' in clean && !clean.confirmationAt) clean.confirmationAt = null;
  if ('reportAt' in clean && !clean.reportAt) clean.reportAt = null;
  await updateDoc(ref, {
    ...clean,
    updatedBy: buildUserStamp(user, displayNameOverride),
    updatedAt: serverTimestamp(),
  });
}

export async function updateEventAgeGroups(
  eventId: string,
  user: User,
  ageGroups: AgeGroup[],
  subPageId?: string | null,
  displayNameOverride?: string
) {
  const ref = getScopeDocRef(eventId, subPageId);
  const normalized = ageGroups.map((g, idx) => ({ ...g, order: idx }));
  await updateDoc(ref, {
    ageGroups: normalized,
    updatedBy: buildUserStamp(user, displayNameOverride),
    updatedAt: serverTimestamp(),
  });
}

export async function joinEventAsMember(
  eventId: string,
  user: User,
  _displayNameOverride?: string
) {
  const ref = doc(db, 'events', eventId);
  await updateDoc(ref, {
    memberUids: arrayUnion(user.uid),
  });
  await updateDoc(doc(db, 'users', user.uid), {
    joinedEventIds: arrayUnion(eventId),
  }).catch(() => {});
  // Input happens inside subpages; auto-incharge is created when joining a subpage.
}

export async function joinSubPageAsMember(
  eventId: string,
  subPageId: string,
  user: User,
  parentAlreadyFullMember: boolean,
  displayNameOverride?: string
) {
  const subRef = doc(db, 'events', eventId, 'subpages', subPageId);
  await updateDoc(subRef, {
    memberUids: arrayUnion(user.uid),
  });
  if (!parentAlreadyFullMember) {
    await updateDoc(doc(db, 'events', eventId), {
      subPageOnlyMemberUids: arrayUnion(user.uid),
    }).catch(() => {});
  }
  await updateDoc(doc(db, 'users', user.uid), {
    joinedEventIds: arrayUnion(eventId),
  }).catch(() => {});
  await ensureAutoIncharge(eventId, user, displayNameOverride, subPageId);
}

// Automatically add a joining user as an Incharge row (once per scope)
export async function ensureAutoIncharge(
  eventId: string,
  user: User,
  displayNameOverride?: string,
  subPageId?: string | null
) {
  try {
    const colRef = getInchargesCol(eventId, subPageId);
    const q = query(colRef, where('createdBy.uid', '==', user.uid));
    const existing = await getDocs(q);
    if (!existing.empty) return;
    const allSnap = await getDocs(colRef);
    const stamp = buildUserStamp(user, displayNameOverride);
    const docRef = doc(colRef);
    await setDoc(docRef, {
      id: docRef.id,
      name: stamp.name,
      notes: '',
      order: allSnap.size,
      createdBy: stamp,
      createdAt: serverTimestamp(),
      updatedBy: stamp,
      updatedAt: serverTimestamp(),
      isRemoved: false,
      removedBy: null,
      autoJoined: true,
    });
  } catch {
    // Non-fatal if offline or raced
  }
}

export async function softDeleteEvent(
  eventId: string,
  user: User,
  deleted: boolean,
  displayNameOverride?: string
) {
  const stamp = buildUserStamp(user, displayNameOverride);
  await updateDoc(doc(db, 'events', eventId), {
    isDeleted: deleted,
    deletedAt: deleted ? serverTimestamp() : null,
    deletedBy: deleted ? stamp : null,
    updatedBy: stamp,
    updatedAt: serverTimestamp(),
  });
}

export async function removeMemberFromEvent(
  eventId: string,
  targetUid: string,
  subPageIds: string[]
) {
  await updateDoc(doc(db, 'events', eventId), {
    memberUids: arrayRemove(targetUid),
    subPageOnlyMemberUids: arrayRemove(targetUid),
  });
  await Promise.all(
    subPageIds.map((spId) =>
      updateDoc(doc(db, 'events', eventId, 'subpages', spId), {
        memberUids: arrayRemove(targetUid),
      }).catch(() => {})
    )
  );
}

export async function removeMemberFromSubPage(
  eventId: string,
  subPageId: string,
  targetUid: string
) {
  await updateDoc(doc(db, 'events', eventId, 'subpages', subPageId), {
    memberUids: arrayRemove(targetUid),
  });
}

export async function deleteEventPermanently(eventId: string) {
  await deleteDoc(doc(db, 'events', eventId));
}

// SubPages
export async function createSubPage(
  eventId: string,
  user: User,
  payload: {
    title: string;
    location: string;
    locationUrl?: string | null;
    ageGroups: AgeGroup[];
    order: number;
  },
  displayNameOverride?: string
): Promise<string> {
  const colRef = collection(db, 'events', eventId, 'subpages');
  const docRef = doc(colRef);
  const stamp = buildUserStamp(user, displayNameOverride);
  const shareCode = Math.random().toString(36).slice(2, 8).toUpperCase();
  const baseGroups =
    payload.ageGroups && payload.ageGroups.length > 0
      ? payload.ageGroups.map((g, i) => ({ ...g, order: i }))
      : DEFAULT_AGE_GROUPS.map((g) => ({ ...g }));

  await setDoc(docRef, {
    id: docRef.id,
    eventId,
    title: payload.title.trim(),
    location: payload.location.trim(),
    locationUrl: payload.locationUrl?.trim() || null,
    ageGroups: baseGroups,
    createdBy: stamp,
    createdAt: serverTimestamp(),
    updatedBy: stamp,
    updatedAt: serverTimestamp(),
    isArchived: false,
    shareCode,
    memberUids: [user.uid],
    order: payload.order,
  });
  return docRef.id;
}

export async function updateSubPageMetadata(
  eventId: string,
  subPageId: string,
  user: User,
  payload: Partial<Pick<SubPage, 'title' | 'location' | 'locationUrl' | 'isArchived'>>,
  displayNameOverride?: string
) {
  const clean: Record<string, unknown> = { ...payload };
  if ('locationUrl' in clean && !clean.locationUrl) clean.locationUrl = null;
  await updateDoc(doc(db, 'events', eventId, 'subpages', subPageId), {
    ...clean,
    updatedBy: buildUserStamp(user, displayNameOverride),
    updatedAt: serverTimestamp(),
  });
}

export async function softDeleteSubPage(
  eventId: string,
  subPageId: string,
  user: User,
  deleted: boolean,
  displayNameOverride?: string
) {
  const stamp = buildUserStamp(user, displayNameOverride);
  await updateDoc(doc(db, 'events', eventId, 'subpages', subPageId), {
    isDeleted: deleted,
    deletedAt: deleted ? serverTimestamp() : null,
    deletedBy: deleted ? stamp : null,
    updatedBy: stamp,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteSubPagePermanently(eventId: string, subPageId: string) {
  await deleteDoc(doc(db, 'events', eventId, 'subpages', subPageId));
}

// Incharges (Main OR SubPage scope)
export async function addIncharge(
  eventId: string,
  user: User,
  name: string,
  notes: string,
  nextOrder: number,
  subPageId?: string | null,
  displayNameOverride?: string
): Promise<string> {
  const colRef = getInchargesCol(eventId, subPageId);
  const docRef = doc(colRef);
  const stamp = buildUserStamp(user, displayNameOverride);
  await setDoc(docRef, {
    id: docRef.id,
    name: name.trim(),
    notes: notes.trim(),
    order: nextOrder,
    createdBy: stamp,
    createdAt: serverTimestamp(),
    updatedBy: stamp,
    updatedAt: serverTimestamp(),
    isRemoved: false,
    removedBy: null,
  });
  await updateDoc(getScopeDocRef(eventId, subPageId), {
    updatedBy: stamp,
    updatedAt: serverTimestamp(),
    memberUids: arrayUnion(user.uid),
  }).catch(() => {});
  return docRef.id;
}

export async function updateIncharge(
  eventId: string,
  inchargeId: string,
  user: User,
  name: string,
  notes: string,
  subPageId?: string | null,
  displayNameOverride?: string
) {
  const stamp = buildUserStamp(user, displayNameOverride);
  await updateDoc(doc(getInchargesCol(eventId, subPageId), inchargeId), {
    name: name.trim(),
    notes: notes.trim(),
    updatedBy: stamp,
    updatedAt: serverTimestamp(),
  });
}

export async function setInchargeRemoved(
  eventId: string,
  inchargeId: string,
  user: User,
  removed: boolean,
  subPageId?: string | null,
  displayNameOverride?: string
) {
  const stamp: UserStamp = { ...buildUserStamp(user, displayNameOverride), at: Timestamp.now() };
  await updateDoc(doc(getInchargesCol(eventId, subPageId), inchargeId), {
    isRemoved: removed,
    removedBy: removed ? stamp : null,
    updatedBy: buildUserStamp(user, displayNameOverride),
    updatedAt: serverTimestamp(),
  });
}

// Participants (Main OR SubPage scope)
export async function addParticipant(
  eventId: string,
  user: User,
  inchargeId: string,
  ageGroupId: string,
  name: string,
  note = '',
  subPageId?: string | null,
  displayNameOverride?: string
): Promise<string> {
  const colRef = getParticipantsCol(eventId, subPageId);
  const docRef = doc(colRef);
  const stamp = buildUserStamp(user, displayNameOverride);
  await setDoc(docRef, {
    id: docRef.id,
    inchargeId,
    ageGroupId,
    name: name.trim(),
    note: note.trim(),
    createdBy: stamp,
    createdAt: serverTimestamp(),
    updatedBy: stamp,
    updatedAt: serverTimestamp(),
    isRemoved: false,
    removedBy: null,
  });
  await updateDoc(getScopeDocRef(eventId, subPageId), {
    updatedBy: stamp,
    updatedAt: serverTimestamp(),
    memberUids: arrayUnion(user.uid),
  }).catch(() => {});
  return docRef.id;
}

export async function updateParticipant(
  eventId: string,
  participantId: string,
  user: User,
  name: string,
  note = '',
  ageGroupId?: string,
  subPageId?: string | null,
  displayNameOverride?: string
) {
  const stamp = buildUserStamp(user, displayNameOverride);
  const payload: Record<string, unknown> = {
    name: name.trim(),
    note: note.trim(),
    updatedBy: stamp,
    updatedAt: serverTimestamp(),
  };
  if (ageGroupId) payload.ageGroupId = ageGroupId;
  await updateDoc(doc(getParticipantsCol(eventId, subPageId), participantId), payload);
}

export async function updateEventPhase(
  eventId: string,
  user: User,
  eventPhase: EventPhase,
  timers?: { confirmationAt?: string | null; reportAt?: string | null },
  displayNameOverride?: string
) {
  const payload: Record<string, unknown> = {
    eventPhase,
    updatedBy: buildUserStamp(user, displayNameOverride),
    updatedAt: serverTimestamp(),
  };
  if (timers && 'confirmationAt' in timers) {
    payload.confirmationAt = timers.confirmationAt || null;
  }
  if (timers && 'reportAt' in timers) {
    payload.reportAt = timers.reportAt || null;
  }
  await updateDoc(doc(db, 'events', eventId), payload);
}

export async function setParticipantConfirmStatus(
  eventId: string,
  participantId: string,
  user: User,
  confirmStatus: ConfirmStatus,
  subPageId?: string | null,
  displayNameOverride?: string
) {
  const stamp = buildUserStamp(user, displayNameOverride);
  await updateDoc(doc(getParticipantsCol(eventId, subPageId), participantId), {
    confirmStatus,
    confirmUpdatedBy: confirmStatus ? stamp : null,
    updatedBy: stamp,
    updatedAt: serverTimestamp(),
  });
}

export async function setParticipantReportStatus(
  eventId: string,
  participantId: string,
  user: User,
  reportStatus: ReportStatus,
  subPageId?: string | null,
  displayNameOverride?: string
) {
  const stamp = buildUserStamp(user, displayNameOverride);
  await updateDoc(doc(getParticipantsCol(eventId, subPageId), participantId), {
    reportStatus,
    reportUpdatedBy: reportStatus ? stamp : null,
    updatedBy: stamp,
    updatedAt: serverTimestamp(),
  });
}

export async function setParticipantRemoved(
  eventId: string,
  participantId: string,
  user: User,
  removed: boolean,
  subPageId?: string | null,
  displayNameOverride?: string
) {
  const stamp: UserStamp = { ...buildUserStamp(user, displayNameOverride), at: Timestamp.now() };
  await updateDoc(doc(getParticipantsCol(eventId, subPageId), participantId), {
    isRemoved: removed,
    removedBy: removed ? stamp : null,
    updatedBy: buildUserStamp(user, displayNameOverride),
    updatedAt: serverTimestamp(),
  });
}

export async function adminSetUserRemoved(
  targetUid: string,
  adminUser: User,
  removed: boolean
) {
  const stamp: UserStamp = { ...buildUserStamp(adminUser), at: Timestamp.now() };
  await updateDoc(doc(db, 'users', targetUid), {
    isRemoved: removed,
    removedBy: removed ? stamp : null,
  });
}

export async function adminDeleteUserRecord(targetUid: string) {
  await deleteDoc(doc(db, 'users', targetUid));
}

export type { Incharge, Participant, SubPage };
