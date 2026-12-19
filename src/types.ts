import type { Timestamp } from 'firebase/firestore';

export interface UserStamp {
  uid: string;
  name: string;
  email: string;
  at?: Timestamp | null;
}

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  provider: 'google' | 'password';
  role: 'admin' | 'member';
  isRemoved: boolean;
  removedBy: UserStamp | null;
  createdAt?: Timestamp | null;
  lastLoginAt?: Timestamp | null;
  joinedEventIds?: string[];
}

export interface AgeGroup {
  id: string;
  label: string;
  color: string;
  order: number;
}

export type EventCategory =
  | 'Event'
  | 'Education'
  | 'Gathering'
  | 'Worship'
  | 'Youth'
  | 'Special'
  | 'Other';

export interface ChurchEvent {
  id: string;
  title: string;
  category: EventCategory;
  date: string;
  location: string;
  description: string;
  ageGroups: AgeGroup[];
  createdBy: UserStamp;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  updatedBy?: UserStamp | null;
  isArchived: boolean;
  shareCode: string;
  memberUids: string[];
}

export interface Incharge {
  id: string;
  name: string;
  notes: string;
  order: number;
  createdBy: UserStamp;
  createdAt?: Timestamp | null;
  updatedBy?: UserStamp | null;
  updatedAt?: Timestamp | null;
  isRemoved: boolean;
  removedBy?: UserStamp | null;
}

export interface Participant {
  id: string;
  inchargeId: string;
  ageGroupId: string;
  name: string;
  note: string;
  createdBy: UserStamp;
  createdAt?: Timestamp | null;
  updatedBy?: UserStamp | null;
  updatedAt?: Timestamp | null;
  isRemoved: boolean;
  removedBy?: UserStamp | null;
}

export type ViewMode = 'table' | 'list' | 'grid' | 'summary';
export type StatusFilter = 'active' | 'removed' | 'all';
