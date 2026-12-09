import { User, IUser, ISkillItem } from '../models/User';
import { isValidObjectId } from '../utils/security';

export interface IScoreBreakdown {
  reciprocal: number;
  category: number;
  reputation: number;
  availability: number;
}

export type MatchCandidate = Omit<Partial<IUser>, '_id'> & { _id?: unknown };

export interface IMatchResult {
  user: MatchCandidate;
  matchPercentage: number;
  matchType: 'Best Match' | 'Nearby' | 'Same Interests';
  matchedOfferSkill: string;
  matchedWantedSkill: string;
  scoreBreakdown?: IScoreBreakdown;
}

const WEIGHTS = {
  reciprocal: 50,
  category: 25,
  reputation: 15,
  availability: 10,
} as const;

const REPUTATION_BENCHMARK = 300;
const MAX_RATING = 5;

const STOPWORDS = new Set(['and', 'or', 'the', 'for', 'with', 'to', 'in', 'of', 'on', 'at', 'from']);
const FLEXIBLE_KEYWORDS = ['flexible', 'anytime', 'full time', 'full-time', 'daily', 'every day'];
const DAY_ALIASES: Record<string, string> = {
  monday: 'mon',
  tuesday: 'tue',
  wednesday: 'wed',
  thursday: 'thu',
  friday: 'fri',
  saturday: 'sat',
  sunday: 'sun',
};

const clamp = (value: number, min: number, max: number): number => {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
};

const round2 = (value: number): number => Math.round(clamp(value, 0, 100) * 100) / 100;

const safePositiveNumber = (value: unknown): number | null => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return value;
};

const normalizeText = (value: unknown): string =>
  typeof value === 'string' ? value.trim().toLowerCase() : '';

const tokenize = (value: string): Set<string> => {
  const tokens = value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
  return new Set(tokens);
};

const getValidSkills = (skills?: ISkillItem[] | null): ISkillItem[] => {
  if (!Array.isArray(skills)) return [];
  return skills.filter((s) => s && typeof s.name === 'string' && s.name.trim().length > 0);
};

const findDirectionalSkillFit = (
  desiredSkills: ISkillItem[],
  availableSkills: ISkillItem[]
): { score: number; matchedName?: string } => {
  if (desiredSkills.length === 0 || availableSkills.length === 0) {
    return { score: 0 };
  }

  // 1. Check exact normalized skill name match
  for (const desired of desiredSkills) {
    const desiredNorm = normalizeText(desired.name);
    for (const avail of availableSkills) {
      if (normalizeText(avail.name) === desiredNorm) {
        return { score: 1, matchedName: avail.name.trim() };
      }
    }
  }

  // 2. Check partial substring or meaningful token overlap
  for (const desired of desiredSkills) {
    const desiredNorm = normalizeText(desired.name);
    const desiredTokens = tokenize(desiredNorm);

    for (const avail of availableSkills) {
      const availNorm = normalizeText(avail.name);
      if (
        (desiredNorm.length >= 3 && availNorm.includes(desiredNorm)) ||
        (availNorm.length >= 3 && desiredNorm.includes(availNorm))
      ) {
        return { score: 0.5, matchedName: avail.name.trim() };
      }

      const availTokens = tokenize(availNorm);
      for (const token of desiredTokens) {
        if (availTokens.has(token)) {
          return { score: 0.5, matchedName: avail.name.trim() };
        }
      }
    }
  }

  return { score: 0 };
};

const extractCategorySet = (user?: MatchCandidate): Set<string> => {
  const categories = new Set<string>();
  if (!user) return categories;

  const allSkills = [...getValidSkills(user.skillsOffered), ...getValidSkills(user.skillsWanted)];
  for (const skill of allSkills) {
    const cat = normalizeText(skill.category);
    if (cat) categories.add(cat);
  }
  return categories;
};

const computeCategoryRelevance = (candidate: MatchCandidate, currentUser?: MatchCandidate): number => {
  if (!currentUser) return 0;

  const myCategories = extractCategorySet(currentUser);
  const candCategories = extractCategorySet(candidate);
  if (myCategories.size === 0 || candCategories.size === 0) return 0;

  let intersection = 0;
  for (const cat of myCategories) {
    if (candCategories.has(cat)) intersection += 1;
  }

  const union = new Set([...myCategories, ...candCategories]).size;
  if (union === 0) return 0;

  return clamp(intersection / union, 0, 1);
};

const computeReputationScore = (candidate: MatchCandidate): number => {
  const rep = safePositiveNumber(candidate.reputationScore);
  const rating = safePositiveNumber(candidate.rating);

  if (rep !== null && rating !== null) {
    const repNorm = clamp(rep / REPUTATION_BENCHMARK, 0, 1);
    const ratingNorm = clamp(rating / MAX_RATING, 0, 1);
    return 0.6 * repNorm + 0.4 * ratingNorm;
  }
  if (rep !== null) {
    return clamp(rep / REPUTATION_BENCHMARK, 0, 1);
  }
  if (rating !== null) {
    return clamp(rating / MAX_RATING, 0, 1);
  }
  return 0;
};

const parseAvailability = (raw?: string | null): { normalized: string; tokens: Set<string>; isFlexible: boolean } => {
  const normalized = normalizeText(raw);
  if (!normalized) {
    return { normalized: '', tokens: new Set(), isFlexible: false };
  }

  const isFlexible = FLEXIBLE_KEYWORDS.some((kw) => normalized.includes(kw));
  const rawTokens = normalized.split(/[^a-z0-9]+/).filter((t) => t.length >= 2 && !STOPWORDS.has(t));
  const tokens = new Set<string>();

  for (const token of rawTokens) {
    if (token === 'weekdays' || token === 'weekday') {
      tokens.add('mon');
      tokens.add('tue');
      tokens.add('wed');
      tokens.add('thu');
      tokens.add('fri');
    } else if (token === 'weekends' || token === 'weekend') {
      tokens.add('sat');
      tokens.add('sun');
    } else if (token === 'evenings' || token === 'evening') {
      tokens.add('evening');
      tokens.add('pm');
    } else if (token === 'mornings' || token === 'morning') {
      tokens.add('morning');
      tokens.add('am');
    } else {
      tokens.add(DAY_ALIASES[token] ?? token);
    }
  }

  return { normalized, tokens, isFlexible };
};

const computeAvailabilityAlignment = (candidate: MatchCandidate, currentUser?: MatchCandidate): number => {
  if (!currentUser) return 0;

  const myAvail = parseAvailability(currentUser.availability);
  const candAvail = parseAvailability(candidate.availability);

  if (!myAvail.normalized || !candAvail.normalized) return 0;
  if (myAvail.normalized === candAvail.normalized) return 1;
  if (myAvail.isFlexible || candAvail.isFlexible) return 0.8;
  if (myAvail.tokens.size === 0 || candAvail.tokens.size === 0) return 0;

  let overlap = 0;
  for (const token of myAvail.tokens) {
    if (candAvail.tokens.has(token)) overlap += 1;
  }

  const denominator = Math.min(myAvail.tokens.size, candAvail.tokens.size);
  return denominator > 0 ? clamp(overlap / denominator, 0, 1) : 0;
};

const locationsMatch = (locA?: string | null, locB?: string | null): boolean => {
  const normA = normalizeText(locA);
  const normB = normalizeText(locB);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const cityA = normA.split(',')[0].trim();
  const cityB = normB.split(',')[0].trim();
  return cityA.length > 0 && cityA === cityB;
};

export const scoreCandidateMatch = (
  candidate: MatchCandidate,
  currentUser?: MatchCandidate
): IMatchResult => {
  const candOffers = getValidSkills(candidate.skillsOffered);
  const candWants = getValidSkills(candidate.skillsWanted);
  const myOffers = getValidSkills(currentUser?.skillsOffered);
  const myWants = getValidSkills(currentUser?.skillsWanted);

  let reciprocalNorm = 0;
  let matchedOfferSkill = candOffers[0]?.name.trim() || 'General Mentorship';
  let matchedWantedSkill = candWants[0]?.name.trim() || 'Open to Learn';

  if (currentUser) {
    const offerFit = findDirectionalSkillFit(myWants, candOffers);
    const wantFit = findDirectionalSkillFit(myOffers, candWants);

    reciprocalNorm = clamp((offerFit.score + wantFit.score) / 2, 0, 1);
    if (offerFit.matchedName) matchedOfferSkill = offerFit.matchedName;
    if (wantFit.matchedName) matchedWantedSkill = wantFit.matchedName;
  }

  const categoryNorm = computeCategoryRelevance(candidate, currentUser);
  const reputationNorm = computeReputationScore(candidate);
  const availabilityNorm = computeAvailabilityAlignment(candidate, currentUser);

  const scoreBreakdown: IScoreBreakdown = {
    reciprocal: round2(reciprocalNorm * WEIGHTS.reciprocal),
    category: round2(categoryNorm * WEIGHTS.category),
    reputation: round2(reputationNorm * WEIGHTS.reputation),
    availability: round2(availabilityNorm * WEIGHTS.availability),
  };

  const rawTotal =
    scoreBreakdown.reciprocal +
    scoreBreakdown.category +
    scoreBreakdown.reputation +
    scoreBreakdown.availability;

  const matchPercentage = Math.round(clamp(rawTotal, 0, 100));

  let matchType: IMatchResult['matchType'] = 'Same Interests';
  if (scoreBreakdown.reciprocal >= WEIGHTS.reciprocal * 0.5) {
    matchType = 'Best Match';
  } else if (locationsMatch(currentUser?.location, candidate.location)) {
    matchType = 'Nearby';
  }

  return {
    user: candidate,
    matchPercentage,
    matchType,
    matchedOfferSkill,
    matchedWantedSkill,
    scoreBreakdown,
  };
};

export const rankMatches = (
  candidates: MatchCandidate[],
  currentUser?: MatchCandidate
): IMatchResult[] => {
  return candidates
    .map((candidate) => scoreCandidateMatch(candidate, currentUser))
    .sort((a, b) => {
      if (b.matchPercentage !== a.matchPercentage) {
        return b.matchPercentage - a.matchPercentage;
      }

      const recipDiff = (b.scoreBreakdown?.reciprocal ?? 0) - (a.scoreBreakdown?.reciprocal ?? 0);
      if (recipDiff !== 0) {
        return recipDiff;
      }

      const repA = safePositiveNumber(a.user.reputationScore) ?? 0;
      const repB = safePositiveNumber(b.user.reputationScore) ?? 0;
      if (repB !== repA) {
        return repB - repA;
      }

      const idA = String(a.user._id ?? a.user.name ?? '');
      const idB = String(b.user._id ?? b.user.name ?? '');
      return idA.localeCompare(idB);
    });
};

export const computeMatches = async (currentUserId?: string): Promise<IMatchResult[]> => {
  let currentUser: IUser | null = null;
  if (currentUserId && isValidObjectId(currentUserId)) {
    currentUser = await User.findById(currentUserId).select('-password');
  }

  const allUsers = await User.find({
    status: 'active',
    ...(currentUserId ? { _id: { $ne: currentUserId } } : {}),
  }).select('-password');

  return rankMatches(allUsers, currentUser ?? undefined);
};
