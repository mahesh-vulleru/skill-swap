import { ISkillItem } from '../types';

export const SKILL_LIMITS = {
  NAME_MIN: 2,
  NAME_MAX: 60,
} as const;

export const ALLOWED_SKILL_CATEGORIES = [
  'Programming',
  'Design',
  'Business',
  'Language',
  'Video Editing',
  'Data Science',
] as const;

export const ALLOWED_SKILL_LEVELS: readonly ISkillItem['level'][] = [
  'Beginner',
  'Intermediate',
  'Advanced',
  'Expert',
];

export interface SkillValidationResult {
  valid: boolean;
  error?: string;
  skill?: ISkillItem;
}

/** Normalize whitespace inside a skill name so "React   JS" and "React JS" match. */
export function normalizeSkillName(name: string): string {
  return String(name ?? '').trim().replace(/\s+/g, ' ');
}

/** Validate a new offered/wanted skill entry and prevent duplicate entries. */
export function validateSkillEntry(
  input: { name: string; category: string; level: string },
  existingSkills: ISkillItem[] = []
): SkillValidationResult {
  const cleanName = normalizeSkillName(input.name);

  if (!cleanName) {
    return { valid: false, error: 'Skill name is required.' };
  }
  if (cleanName.length < SKILL_LIMITS.NAME_MIN) {
    return {
      valid: false,
      error: `Skill name must be at least ${SKILL_LIMITS.NAME_MIN} characters.`,
    };
  }
  if (cleanName.length > SKILL_LIMITS.NAME_MAX) {
    return {
      valid: false,
      error: `Skill name must be ${SKILL_LIMITS.NAME_MAX} characters or fewer.`,
    };
  }

  const cleanCategory = String(input.category ?? '').trim();
  if (!ALLOWED_SKILL_CATEGORIES.includes(cleanCategory as any)) {
    return { valid: false, error: 'Please select a valid skill category.' };
  }

  const cleanLevel = String(input.level ?? '').trim() as ISkillItem['level'];
  if (!ALLOWED_SKILL_LEVELS.includes(cleanLevel)) {
    return { valid: false, error: 'Please select a valid experience level.' };
  }

  const normalizedKey = cleanName.toLowerCase();
  const isDuplicate = existingSkills.some(
    (item) => normalizeSkillName(item.name).toLowerCase() === normalizedKey
  );

  if (isDuplicate) {
    return {
      valid: false,
      error: `"${cleanName}" is already in this skill list.`,
    };
  }

  return {
    valid: true,
    skill: {
      name: cleanName,
      category: cleanCategory,
      level: cleanLevel,
    },
  };
}

/** Read the backend validation error message when available. */
export function getSkillApiError(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const anyErr = err as { response?: { data?: { message?: unknown } }; message?: unknown };
    if (typeof anyErr.response?.data?.message === 'string' && anyErr.response.data.message.trim()) {
      return anyErr.response.data.message.trim();
    }
    if (typeof anyErr.message === 'string' && anyErr.message.trim()) {
      return anyErr.message.trim();
    }
  }
  return fallback;
}
