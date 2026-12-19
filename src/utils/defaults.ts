import type { AgeGroup, EventCategory } from '../types';

export const DEFAULT_AGE_GROUPS: AgeGroup[] = [
  { id: 'adult_male', label: 'Adult Male', color: '#1d4ed8', order: 0 },
  { id: 'adult_female', label: 'Adult Female', color: '#7e22ce', order: 1 },
  { id: 'youth_male', label: 'Youth Male', color: '#0369a1', order: 2 },
  { id: 'youth_female', label: 'Youth Female', color: '#be185d', order: 3 },
  { id: 'student_male', label: 'Student Male', color: '#0f766e', order: 4 },
  { id: 'student_female', label: 'Student Female', color: '#c2410c', order: 5 },
  { id: 'children', label: 'Children', color: '#b45309', order: 6 },
];

export const AGE_GROUP_PALETTE = [
  '#1d4ed8',
  '#7e22ce',
  '#0369a1',
  '#be185d',
  '#0f766e',
  '#c2410c',
  '#b45309',
  '#4338ca',
  '#15803d',
  '#dc2626',
  '#475569',
];

export const EVENT_CATEGORIES: EventCategory[] = [
  'Event',
  'Education',
  'Gathering',
  'Worship',
  'Youth',
  'Special',
  'Other',
];

export function makeSlug(label: string): string {
  const base = label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${base || 'group'}_${rand}`;
}
