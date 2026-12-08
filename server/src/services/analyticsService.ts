import { User } from '../models/User';
import { ExchangeRequest } from '../models/ExchangeRequest';
import { Session } from '../models/Session';
import { Skill } from '../models/Skill';
import { SkillCategory } from '../models/SkillCategory';
import { Review } from '../models/Review';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export interface MonthlyBucketDoc {
  _id: { year: number; month: number };
  count: number;
}

export interface MonthlyActivityPoint {
  month: string;
  exchanges: number;
  sessions: number;
  newUsers: number;
}

export interface CategoryDistributionItem {
  name: string;
  skills: number;
  share: number;
}

export interface PlatformSummaryStats {
  totalUsers: number;
  totalLearners: number;
  totalMentors: number;
  activeUsers: number;
  totalExchanges: number;
  completedExchanges: number;
  totalSessions: number;
  activeSessions: number;
  completedSessions: number;
  totalSkills: number;
  avgRating: number;
}

export interface PlatformAnalyticsResult {
  stats: PlatformSummaryStats;
  monthlyActivity: MonthlyActivityPoint[];
  categoryDistribution: CategoryDistributionItem[];
  topSkills: any[];
}

export interface PlatformAnalyticsStore {
  getSummaryCounts: () => Promise<PlatformSummaryStats>;
  getMonthlyAggregations: (
    windowStart: Date,
    windowEnd: Date
  ) => Promise<{
    exchangeBuckets: MonthlyBucketDoc[];
    sessionBuckets: MonthlyBucketDoc[];
    userBuckets: MonthlyBucketDoc[];
  }>;
  getCategoryData: () => Promise<{
    categories: Array<{ name: string }>;
    skillCounts: Map<string, number>;
    userCounts: Map<string, number>;
    sessionCounts: Map<string, number>;
  }>;
  getTopSkills: () => Promise<any[]>;
}

export const getMonthlyWindowBounds = (refDate: Date = new Date()) => {
  const refYear = refDate.getUTCFullYear();
  const refMonth = refDate.getUTCMonth(); // 0-indexed

  const windowStart = new Date(Date.UTC(refYear, refMonth - 5, 1, 0, 0, 0, 0));
  const windowEnd = new Date(Date.UTC(refYear, refMonth + 1, 1, 0, 0, 0, 0));

  const months: Array<{ year: number; month: number; label: string }> = [];
  for (let offset = -5; offset <= 0; offset += 1) {
    const d = new Date(Date.UTC(refYear, refMonth + offset, 1));
    months.push({
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      label: MONTH_LABELS[d.getUTCMonth()],
    });
  }

  return { windowStart, windowEnd, months };
};

export const buildMonthlyActivityBuckets = (
  refDate: Date,
  data: {
    exchangeBuckets: MonthlyBucketDoc[];
    sessionBuckets: MonthlyBucketDoc[];
    userBuckets: MonthlyBucketDoc[];
  }
): MonthlyActivityPoint[] => {
  const { months } = getMonthlyWindowBounds(refDate);

  const toMap = (buckets: MonthlyBucketDoc[]) => {
    const map = new Map<string, number>();
    for (const b of buckets) {
      if (b?._id && typeof b._id.year === 'number' && typeof b._id.month === 'number') {
        map.set(`${b._id.year}-${b._id.month}`, Number(b.count) || 0);
      }
    }
    return map;
  };

  const exMap = toMap(data.exchangeBuckets);
  const sessMap = toMap(data.sessionBuckets);
  const userMap = toMap(data.userBuckets);

  return months.map((m) => {
    const key = `${m.year}-${m.month}`;
    return {
      month: m.label,
      exchanges: exMap.get(key) ?? 0,
      sessions: sessMap.get(key) ?? 0,
      newUsers: userMap.get(key) ?? 0,
    };
  });
};

export const computeCategoryDistribution = (input: {
  categories: Array<{ name: string }>;
  skillCounts: Map<string, number>;
  userCounts: Map<string, number>;
  sessionCounts: Map<string, number>;
}): CategoryDistributionItem[] => {
  const { categories, skillCounts, userCounts, sessionCounts } = input;
  if (!categories || categories.length === 0) return [];

  const rows = categories.map((cat, idx) => {
    const skills = skillCounts.get(cat.name) ?? 0;
    const users = userCounts.get(cat.name) ?? 0;
    const sessions = sessionCounts.get(cat.name) ?? 0;
    const weight = skills + users + sessions;
    return { idx, name: cat.name, skills, weight };
  });

  const totalWeight = rows.reduce((sum, r) => sum + r.weight, 0);
  if (totalWeight <= 0) {
    return rows.map((r) => ({ name: r.name, skills: r.skills, share: 0 }));
  }

  const shares = rows.map((r) => {
    const exact = (r.weight / totalWeight) * 100;
    const floorVal = Math.floor(exact);
    return {
      idx: r.idx,
      name: r.name,
      skills: r.skills,
      floorVal,
      remainder: exact - floorVal,
    };
  });

  let remaining = 100 - shares.reduce((sum, s) => sum + s.floorVal, 0);
  const ranked = [...shares].sort((a, b) => {
    if (Math.abs(b.remainder - a.remainder) > 1e-9) {
      return b.remainder - a.remainder;
    }
    return a.name.localeCompare(b.name);
  });

  for (let i = 0; i < ranked.length && remaining > 0; i += 1) {
    ranked[i].floorVal += 1;
    remaining -= 1;
  }

  return shares.map((s) => ({
    name: s.name,
    skills: s.skills,
    share: s.floorVal,
  }));
};

const defaultStore: PlatformAnalyticsStore = {
  getSummaryCounts: async () => {
    const [
      totalUsers,
      totalLearners,
      totalMentors,
      activeUsers,
      totalExchanges,
      completedExchanges,
      totalSessions,
      activeSessions,
      completedSessions,
      totalSkills,
      reviewAgg,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: { $in: ['learner', 'learner_mentor'] } }),
      User.countDocuments({ role: { $in: ['mentor', 'learner_mentor'] } }),
      User.countDocuments({ status: 'active' }),
      ExchangeRequest.countDocuments(),
      ExchangeRequest.countDocuments({ status: 'completed' }),
      Session.countDocuments(),
      Session.countDocuments({ status: { $in: ['upcoming', 'ongoing'] } }),
      Session.countDocuments({ status: 'completed' }),
      Skill.countDocuments(),
      Review.aggregate([{ $group: { _id: null, avg: { $avg: '$rating' } } }]),
    ]);

    const rawAvg = reviewAgg?.[0]?.avg;
    const avgRating = typeof rawAvg === 'number' && Number.isFinite(rawAvg) ? Number(rawAvg.toFixed(2)) : 0;

    return {
      totalUsers,
      totalLearners,
      totalMentors,
      activeUsers,
      totalExchanges,
      completedExchanges,
      totalSessions,
      activeSessions,
      completedSessions,
      totalSkills,
      avgRating,
    };
  },

  getMonthlyAggregations: async (windowStart: Date, windowEnd: Date) => {
    const buildPipeline = (additionalMatch: Record<string, unknown> = {}) => [
      { $match: { createdAt: { $gte: windowStart, $lt: windowEnd }, ...additionalMatch } },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          count: { $sum: 1 },
        },
      },
    ];

    const [exchangeBuckets, sessionBuckets, userBuckets] = await Promise.all([
      ExchangeRequest.aggregate(buildPipeline()),
      Session.aggregate(buildPipeline({ status: 'completed' })),
      User.aggregate(buildPipeline()),
    ]);

    return { exchangeBuckets, sessionBuckets, userBuckets };
  },

  getCategoryData: async () => {
    const [categories, skillAgg, userAgg, sessionAgg, allSkills] = await Promise.all([
      SkillCategory.find().select('name').lean(),
      Skill.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
      User.aggregate([
        { $unwind: '$skillsOffered' },
        { $group: { _id: '$skillsOffered.category', count: { $sum: 1 } } },
      ]),
      Session.aggregate([{ $group: { _id: '$skill', count: { $sum: 1 } } }]),
      Skill.find().select('title category').lean(),
    ]);

    const skillCounts = new Map<string, number>();
    for (const row of skillAgg || []) {
      if (row?._id) skillCounts.set(String(row._id), Number(row.count) || 0);
    }

    const userCounts = new Map<string, number>();
    for (const row of userAgg || []) {
      if (row?._id) userCounts.set(String(row._id), Number(row.count) || 0);
    }

    const titleToCategory = new Map<string, string>();
    for (const sk of allSkills || []) {
      if (sk?.title && sk?.category) {
        titleToCategory.set(String(sk.title), String(sk.category));
      }
    }

    const sessionCounts = new Map<string, number>();
    for (const row of sessionAgg || []) {
      if (row?._id) {
        const catName = titleToCategory.get(String(row._id));
        if (catName) {
          sessionCounts.set(catName, (sessionCounts.get(catName) ?? 0) + (Number(row.count) || 0));
        }
      }
    }

    return {
      categories: (categories || []).map((c: any) => ({ name: String(c.name) })),
      skillCounts,
      userCounts,
      sessionCounts,
    };
  },

  getTopSkills: async () => {
    return Skill.find().sort({ learnerCount: -1 }).limit(6).lean();
  },
};

export const fetchPlatformAnalytics = async (
  refDate: Date = new Date(),
  store: PlatformAnalyticsStore = defaultStore
): Promise<PlatformAnalyticsResult> => {
  const { windowStart, windowEnd } = getMonthlyWindowBounds(refDate);

  const [stats, monthlyData, categoryData, topSkills] = await Promise.all([
    store.getSummaryCounts(),
    store.getMonthlyAggregations(windowStart, windowEnd),
    store.getCategoryData(),
    store.getTopSkills(),
  ]);

  const monthlyActivity = buildMonthlyActivityBuckets(refDate, monthlyData);
  const categoryDistribution = computeCategoryDistribution(categoryData);

  return {
    stats,
    monthlyActivity,
    categoryDistribution,
    topSkills,
  };
};
