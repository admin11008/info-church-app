import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, isAdminEmail } from '../firebase';
import type {
  AgeGroup,
  AppUser,
  ChurchEvent,
  EventCategory,
  Incharge,
  Participant,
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

export async function createEvent(
  user: User,
  payload: {
    title: string;
    category: EventCategory;
    date: string;
    location: string;
    description: string;
  }
): Promise<string> {
  const eventsRef = collection(db, 'events');
  const docRef = doc(eventsRef);
  const stamp = buildUserStamp(user);
  const shareCode = Math.random().toString(36).slice(2, 8).toUpperCase();
  await setDoc(docRef, {
    id: docRef.id,
    title: payload.title.trim(),
    category: payload.category,
    date: payload.date,
    location: payload.location.trim(),
    description: payload.description.trim(),
    ageGroups: DEFAULT_AGE_GROUPS.map((g) => ({ ...g })),
    createdBy: stamp,
    createdAt: serverTimestamp(),
    updatedBy: stamp,
    updatedAt: serverTimestamp(),
    isArchived: false,
    shareCode,
    memberUids: [user.uid],
  });
  return docRef.id;
}

export async function updateEventMetadata(
  eventId: string,
  user: User,
  payload: Partial<Pick<ChurchEvent, 'title' | 'category' | 'date' | 'location' | 'description' | 'isArchived'>>
) {
  const ref = doc(db, 'events', eventId);
  await updateDoc(ref, {
    ...payload,
    updatedBy: buildUserStamp(user),
    updatedAt: serverTimestamp(),
  });
}

export async function updateEventAgeGroups(
  eventId: string,
  user: User,
  ageGroups: AgeGroup[]
) {
  const ref = doc(db, 'events', eventId);
  const normalized = ageGroups.map((g, idx) => ({ ...g, order: idx }));
  await updateDoc(ref, {
    ageGroups: normalized,
    updatedBy: buildUserStamp(user),
    updatedAt: serverTimestamp(),
  });
}

export async function joinEventAsMember(eventId: string, user: User) {
  const ref = doc(db, 'events', eventId);
  await updateDoc(ref, {
    memberUids: arrayUnion(user.uid),
  });
  const userRef = doc(db, 'users', user.uid);
  await updateDoc(userRef, {
    joinedEventIds: arrayUnion(eventId),
  }).catch(() => {});
}

export async function deleteEventPermanently(eventId: string) {
  await deleteDoc(doc(db, 'events', eventId));
}

export async function addIncharge(
  eventId: string,
  user: User,
  name: string,
  notes: string,
  nextOrder: number
): Promise<string> {
  const colRef = collection(db, 'events', eventId, 'incharges');
  const docRef = doc(colRef);
  const stamp = buildUserStamp(user);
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
  await updateDoc(doc(db, 'events', eventId), {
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
  notes: string
) {
  const stamp = buildUserStamp(user);
  await updateDoc(doc(db, 'events', eventId, 'incharges', inchargeId), {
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
  removed: boolean
) {
  const stamp: UserStamp = { ...buildUserStamp(user), at: Timestamp.now() };
  await updateDoc(doc(db, 'events', eventId, 'incharges', inchargeId), {
    isRemoved: removed,
    removedBy: removed ? stamp : null,
    updatedBy: buildUserStamp(user),
    updatedAt: serverTimestamp(),
  });
}

export async function addParticipant(
  eventId: string,
  user: User,
  inchargeId: string,
  ageGroupId: string,
  name: string,
  note = ''
): Promise<string> {
  const colRef = collection(db, 'events', eventId, 'participants');
  const docRef = doc(colRef);
  const stamp = buildUserStamp(user);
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
  await updateDoc(doc(db, 'events', eventId), {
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
  ageGroupId?: string
) {
  const stamp = buildUserStamp(user);
  const payload: Record<string, unknown> = {
    name: name.trim(),
    note: note.trim(),
    updatedBy: stamp,
    updatedAt: serverTimestamp(),
  };
  if (ageGroupId) payload.ageGroupId = ageGroupId;
  await updateDoc(doc(db, 'events', eventId, 'participants', participantId), payload);
}

export async function setParticipantRemoved(
  eventId: string,
  participantId: string,
  user: User,
  removed: boolean
) {
  const stamp: UserStamp = { ...buildUserStamp(user), at: Timestamp.now() };
  await updateDoc(doc(db, 'events', eventId, 'participants', participantId), {
    isRemoved: removed,
    removedBy: removed ? stamp : null,
    updatedBy: buildUserStamp(user),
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

export type { Incharge, Participant };
