import type { Timestamp } from 'firebase/firestore';

export type GenderGroup = 'male' | 'female' | 'other';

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
  gender?: GenderGroup;
}

export type EventCategory = string;

export type EventPhase = 'expectation' | 'confirmation' | 'report';
export type ConfirmStatus = 'confirmed' | 'declined' | null;
export type ReportStatus = 'attended' | 'absent' | null;

export interface ChurchEvent {
  id: string;
  title: string;
  category: EventCategory;
  date: string;
  time?: string | null;
  location: string;
  locationUrl?: string | null;
  description: string;
  ageGroups: AgeGroup[];
  createdBy: UserStamp;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  updatedBy?: UserStamp | null;
  isArchived: boolean;
  isDeleted?: boolean;
  deletedAt?: Timestamp | null;
  deletedBy?: UserStamp | null;
  shareCode: string;
  memberUids: string[];
  subPageOnlyMemberUids?: string[];
  eventPhase?: EventPhase;
  confirmationAt?: string | null;
  reportAt?: string | null;
}

export interface SubPage {
  id: string;
  eventId: string;
  title: string;
  location: string;
  locationUrl?: string | null;
  ageGroups: AgeGroup[];
  createdBy: UserStamp;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  updatedBy?: UserStamp | null;
  isArchived: boolean;
  isDeleted?: boolean;
  deletedAt?: Timestamp | null;
  deletedBy?: UserStamp | null;
  shareCode: string;
  memberUids: string[];
  order: number;
  eventPhase?: EventPhase;
  confirmationAt?: string | null;
  reportAt?: string | null;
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
  autoJoined?: boolean;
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
  confirmStatus?: ConfirmStatus;
  confirmUpdatedBy?: UserStamp | null;
  reportStatus?: ReportStatus;
  reportUpdatedBy?: UserStamp | null;
}

export type ViewMode = 'table' | 'list' | 'grid' | 'summary';
export type StatusFilter =
  | 'active'
  | 'removed'
  | 'all'
  | 'confirmed'
  | 'declined'
  | 'attended'
  | 'absent';
