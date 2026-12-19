import type { AgeGroup, GenderGroup } from '../types';

export const DEFAULT_AGE_GROUPS: AgeGroup[] = [
  { id: 'adult_male', label: 'Adult Male', color: '#1d4ed8', order: 0, gender: 'male' },
  { id: 'adult_female', label: 'Adult Female', color: '#7e22ce', order: 1, gender: 'female' },
  { id: 'youth_male', label: 'Youth Male', color: '#0369a1', order: 2, gender: 'male' },
  { id: 'youth_female', label: 'Youth Female', color: '#be185d', order: 3, gender: 'female' },
  { id: 'student_male', label: 'Student Male', color: '#0f766e', order: 4, gender: 'male' },
  { id: 'student_female', label: 'Student Female', color: '#c2410c', order: 5, gender: 'female' },
  { id: 'children', label: 'Children', color: '#b45309', order: 6, gender: 'other' },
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

export const DEFAULT_EVENT_CATEGORIES: string[] = [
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

export function inferGenderFromGroup(group?: Partial<AgeGroup> | null): GenderGroup {
  if (!group) return 'other';
  if (group.gender === 'male' || group.gender === 'female' || group.gender === 'other') {
    return group.gender;
  }
  const text = `${group.id || ''} ${group.label || ''}`.toLowerCase();
  // Check female BEFORE male because "female" contains "male"
  if (/\b(female|women|woman|girls?|ladies|sisters?|mahila)\b/.test(text)) return 'female';
  if (/\b(male|men|man|boys?|brothers?|gents|purusha)\b/.test(text)) return 'male';
  return 'other';
}

export function computeGenderTotals(
  ageGroups: AgeGroup[],
  countsByGroup: Record<string, number>
): { male: number; female: number; other: number; total: number } {
  let male = 0;
  let female = 0;
  let other = 0;
  for (const g of ageGroups) {
    const c = countsByGroup[g.id] || 0;
    const gender = inferGenderFromGroup(g);
    if (gender === 'male') male += c;
    else if (gender === 'female') female += c;
    else other += c;
  }
  return { male, female, other, total: male + female + other };
}
