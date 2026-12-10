import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { UserRole } from '../models/User';

export interface MemorySkillItem {
  name: string;
  category: string;
  level: string;
  description?: string;
}

export interface MemoryUser {
  _id: string;
  name: string;
  email: string;
  password: string;
  avatar: string;
  coverImage: string;
  bio: string;
  location: string;
  timezone?: string;
  adminDigestPreferences?: {
    highPriorityTickets: boolean;
    moderationFlags: boolean;
    systemWarnings: boolean;
  };
  twoFactorEnabled?: boolean;
  twoFactorSecretEncrypted?: string;
  twoFactorSecretIv?: string;
  twoFactorSecretTag?: string;
  pendingTwoFactorSecretEncrypted?: string;
  pendingTwoFactorSecretIv?: string;
  pendingTwoFactorSecretTag?: string;
  recoveryCodeHashes?: string[];
  securityVersion?: number;
  role: UserRole;
  credits: number;
  rating: number;
  reputationScore: number;
  reviewCount: number;
  sessionsCompleted: number;
  skillsOffered: MemorySkillItem[];
  skillsWanted: MemorySkillItem[];
  availability: string;
  status: 'active' | 'inactive';
  badges: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface MemoryCreditTx {
  _id: string;
  user: string;
  amount: number;
  type: 'earned' | 'spent' | 'bonus' | 'refund';
  description: string;
  referenceId?: string;
  idempotencyKey?: string;
  createdAt: Date;
}

export interface MemoryNotification {
  _id: string;
  user: string;
  title: string;
  message: string;
  type: string;
  link?: string;
  read: boolean;
  createdAt: Date;
}

export interface MemoryCategory {
  _id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  skillCount: number;
}

export interface MemorySkill {
  _id: string;
  title: string;
  category: string;
  description: string;
  tags: string[];
  level: string;
  learnerCount: number;
  mentorCount: number;
  rating: number;
  icon: string;
}

export interface MemorySession {
  _id: string;
  mentor: string;
  learner: string;
  skill: string;
  topic: string;
  date: string;
  time: string;
  durationMinutes: number;
  mode: string;
  meetingLink: string;
  notes: string;
  status: 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
}

export interface MemoryExchange {
  _id: string;
  sender: string;
  receiver: string;
  skillOffered: string;
  skillWanted: string;
  message: string;
  status: 'pending' | 'accepted' | 'rejected' | 'completed';
  createdAt: Date;
}

const newObjectId = (): string => crypto.randomBytes(12).toString('hex');

const users: MemoryUser[] = [];
const creditTransactions: MemoryCreditTx[] = [];
const notifications: MemoryNotification[] = [];
const categories: MemoryCategory[] = [];
const skills: MemorySkill[] = [];
const sessions: MemorySession[] = [];
const exchanges: MemoryExchange[] = [];
let seeded = false;

export const sanitizeMemoryUser = (user: MemoryUser) => {
  const {
    password: _password,
    twoFactorSecretEncrypted: _secret,
    twoFactorSecretIv: _iv,
    twoFactorSecretTag: _tag,
    pendingTwoFactorSecretEncrypted: _pendingSecret,
    pendingTwoFactorSecretIv: _pendingIv,
    pendingTwoFactorSecretTag: _pendingTag,
    recoveryCodeHashes: _codes,
    ...safe
  } = user;
  return {
    ...safe,
    skillsOffered: [...user.skillsOffered],
    skillsWanted: [...user.skillsWanted],
    badges: [...user.badges],
  };
};

export const seedInMemoryStore = async (): Promise<void> => {
  if (seeded) return;

  const passwordHash = await bcrypt.hash('password123', 10);
  const now = new Date();

  const elenaId = '670000000000000000000001';
  const marcusId = '670000000000000000000002';
  const sarahId = '670000000000000000000003';
  const adminId = '670000000000000000000004';
  const testUserId = '670000000000000000000005';

  users.push(
    {
      _id: elenaId,
      name: 'Elena Rostova',
      email: 'elena@skillswap.com',
      password: passwordHash,
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
      coverImage: 'https://images.unsplash.com/photo-1557683316-973673baf926?auto=format&fit=crop&w=1200&q=80',
      bio: 'Senior Design Systems Lead with 7+ years creating enterprise SaaS designs.',
      location: 'San Francisco, CA',
      role: 'mentor',
      credits: 85,
      rating: 4.95,
      reputationScore: 240,
      reviewCount: 34,
      sessionsCompleted: 42,
      skillsOffered: [
        { name: 'Figma UI/UX & Design Systems', category: 'Design', level: 'Expert', description: 'Design tokens, auto-layout, components' },
        { name: 'Wireframing & Prototyping', category: 'Design', level: 'Expert', description: 'Rapid user testing prototypes' },
      ],
      skillsWanted: [
        { name: 'React & TypeScript', category: 'Programming', level: 'Intermediate', description: 'Want to code my own design systems' },
      ],
      availability: 'Mon, Wed, Fri 5-8 PM PST',
      status: 'active',
      badges: ['Top Mentor', 'Community Star', 'Design Guild Lead'],
      createdAt: now,
      updatedAt: now,
    },
    {
      _id: marcusId,
      name: 'Marcus Vance',
      email: 'marcus@skillswap.com',
      password: passwordHash,
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
      coverImage: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=80',
      bio: 'Full-Stack Developer specializing in Node.js, React, and MongoDB.',
      location: 'Austin, TX',
      role: 'learner',
      credits: 50,
      rating: 4.88,
      reputationScore: 190,
      reviewCount: 22,
      sessionsCompleted: 28,
      skillsOffered: [
        { name: 'React & TypeScript', category: 'Programming', level: 'Advanced', description: 'Clean architecture, custom hooks, state' },
        { name: 'Node.js & MongoDB', category: 'Programming', level: 'Advanced', description: 'REST APIs, Mongoose, Auth' },
      ],
      skillsWanted: [
        { name: 'Figma UI/UX & Design Systems', category: 'Design', level: 'Intermediate', description: 'Improve my frontend layout aesthetics' },
      ],
      availability: 'Weekends 10 AM - 4 PM CST',
      status: 'active',
      badges: ['Active Learner', 'Code Wizard'],
      createdAt: now,
      updatedAt: now,
    },
    {
      _id: sarahId,
      name: 'Sarah Chen',
      email: 'sarah@skillswap.com',
      password: passwordHash,
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&q=80',
      coverImage: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80',
      bio: 'Data Scientist & Machine Learning researcher.',
      location: 'Seattle, WA',
      role: 'learner',
      credits: 65,
      rating: 4.92,
      reputationScore: 210,
      reviewCount: 29,
      sessionsCompleted: 35,
      skillsOffered: [
        { name: 'Python & Data Analysis', category: 'Data Science', level: 'Expert', description: 'Jupyter, NumPy, Pandas, Scikit-learn' },
      ],
      skillsWanted: [
        { name: 'Premiere Pro & Motion Graphics', category: 'Video Editing', level: 'Beginner', description: 'Creating tech explainers' },
      ],
      availability: 'Tue & Thu 6-9 PM PST',
      status: 'active',
      badges: ['Top Mentor', 'Data Whisperer'],
      createdAt: now,
      updatedAt: now,
    },
    {
      _id: adminId,
      name: 'Admin Master',
      email: 'admin@skillswap.com',
      password: passwordHash,
      avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=300&q=80',
      coverImage: '',
      bio: 'SkillSwap Platform Administrator & Community Coordinator.',
      location: 'New York, NY',
      timezone: 'UTC',
      adminDigestPreferences: {
        highPriorityTickets: true,
        moderationFlags: true,
        systemWarnings: true,
      },
      twoFactorEnabled: false,
      securityVersion: 0,
      role: 'admin',
      credits: 999,
      rating: 5.0,
      reputationScore: 500,
      reviewCount: 50,
      sessionsCompleted: 80,
      skillsOffered: [{ name: 'Product Management & GTM', category: 'Business', level: 'Expert' }],
      skillsWanted: [],
      availability: 'Full Time',
      status: 'active',
      badges: ['Platform Admin', 'Founder Badge'],
      createdAt: now,
      updatedAt: now,
    },
    {
      _id: testUserId,
      name: 'Alex Rivera',
      email: 'test@skillswap.com',
      password: passwordHash,
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80',
      coverImage: '',
      bio: 'Full-stack learner & peer mentor trading TypeScript for UI/UX design.',
      location: 'Remote',
      role: 'learner_mentor',
      credits: 30,
      rating: 4.8,
      reputationScore: 100,
      reviewCount: 5,
      sessionsCompleted: 4,
      skillsOffered: [
        { name: 'React & TypeScript', category: 'Programming', level: 'Intermediate', description: 'Frontend web development' },
      ],
      skillsWanted: [
        { name: 'Figma UI/UX & Design Systems', category: 'Design', level: 'Beginner', description: 'Design fundamentals' },
      ],
      availability: 'Weekdays 6-9 PM',
      status: 'active',
      badges: ['Active Learner'],
      createdAt: now,
      updatedAt: now,
    }
  );

  categories.push(
    { _id: newObjectId(), name: 'Programming', slug: 'programming', description: 'Web, mobile, systems & cloud software development', icon: 'Code', color: 'emerald', skillCount: 24 },
    { _id: newObjectId(), name: 'Design', slug: 'design', description: 'UI/UX, graphic design, design systems & 3D art', icon: 'Palette', color: 'orange', skillCount: 18 },
    { _id: newObjectId(), name: 'Business', slug: 'business', description: 'Product management, entrepreneurship, fundraising & finance', icon: 'Briefcase', color: 'blue', skillCount: 15 },
    { _id: newObjectId(), name: 'Language', slug: 'language', description: 'Foreign language fluency, pronunciation & business communications', icon: 'Languages', color: 'purple', skillCount: 12 },
    { _id: newObjectId(), name: 'Video Editing', slug: 'video-editing', description: 'Cinematic storytelling, Premiere Pro, DaVinci & color grading', icon: 'Video', color: 'red', skillCount: 10 },
    { _id: newObjectId(), name: 'Data Science', slug: 'data-science', description: 'Machine learning, AI prompting, pandas, SQL & analytics', icon: 'Database', color: 'teal', skillCount: 14 }
  );

  skills.push(
    { _id: newObjectId(), title: 'React & TypeScript', category: 'Programming', description: 'Modern reactive web apps with strict type safety, hooks and state management', tags: ['React', 'TypeScript', 'Frontend'], level: 'Advanced', learnerCount: 340, mentorCount: 52, rating: 4.9, icon: 'Code' },
    { _id: newObjectId(), title: 'Figma UI/UX & Design Systems', category: 'Design', description: 'Master wireframing, interactive prototyping, autolayout and design tokens', tags: ['Figma', 'UI/UX', 'Design System'], level: 'All Levels', learnerCount: 420, mentorCount: 65, rating: 4.9, icon: 'Palette' },
    { _id: newObjectId(), title: 'Python & Data Analysis', category: 'Data Science', description: 'Exploratory data analysis using pandas, NumPy, and visualization libraries', tags: ['Python', 'Data', 'Pandas'], level: 'Intermediate', learnerCount: 290, mentorCount: 40, rating: 4.8, icon: 'Database' },
    { _id: newObjectId(), title: 'Conversational Spanish', category: 'Language', description: 'Natural speaking fluency, everyday idioms and business conversations', tags: ['Spanish', 'Language', 'Speaking'], level: 'Beginner', learnerCount: 180, mentorCount: 28, rating: 4.9, icon: 'Languages' },
    { _id: newObjectId(), title: 'Premiere Pro & Motion Graphics', category: 'Video Editing', description: 'Pacing, cut techniques, sound design, After Effects dynamic links', tags: ['Video', 'Premiere', 'Editing'], level: 'Intermediate', learnerCount: 210, mentorCount: 31, rating: 4.7, icon: 'Video' },
    { _id: newObjectId(), title: 'Product Management & GTM', category: 'Business', description: 'User stories, sprint planning, roadmapping, and metrics that matter', tags: ['Product', 'Strategy', 'Agile'], level: 'Advanced', learnerCount: 195, mentorCount: 34, rating: 4.8, icon: 'Briefcase' }
  );

  exchanges.push(
    {
      _id: newObjectId(),
      sender: marcusId,
      receiver: elenaId,
      skillOffered: 'React & TypeScript',
      skillWanted: 'Figma UI/UX & Design Systems',
      message: 'Hi Elena! I would love to trade React mentorship for Figma guidance.',
      status: 'accepted',
      createdAt: now,
    },
    {
      _id: newObjectId(),
      sender: sarahId,
      receiver: marcusId,
      skillOffered: 'Python & Data Analysis',
      skillWanted: 'Node.js & MongoDB',
      message: 'Hey Marcus, would love to swap Python for Node.js & MongoDB!',
      status: 'pending',
      createdAt: now,
    }
  );

  sessions.push(
    {
      _id: newObjectId(),
      mentor: elenaId,
      learner: marcusId,
      skill: 'Figma UI/UX & Design Systems',
      topic: 'Mastering Auto-Layout & Design Tokens for Developer Handoff',
      date: '2026-12-15',
      time: '18:00',
      durationMinutes: 60,
      mode: 'Google Meet',
      meetingLink: 'https://meet.google.com/ss-figma-handshake',
      notes: 'Bring current React component library wireframes.',
      status: 'upcoming',
    },
    {
      _id: newObjectId(),
      mentor: elenaId,
      learner: testUserId,
      skill: 'Figma UI/UX & Design Systems',
      topic: 'Design Tokens & Component Libraries 101',
      date: '2026-12-16',
      time: '17:00',
      durationMinutes: 60,
      mode: 'Google Meet',
      meetingLink: 'https://meet.google.com/ss-figma-intro',
      notes: 'Introductory Figma session.',
      status: 'upcoming',
    }
  );

  creditTransactions.push(
    { _id: newObjectId(), user: elenaId, amount: 30, type: 'bonus', description: 'Welcome signup credits bonus', createdAt: now },
    { _id: newObjectId(), user: elenaId, amount: 20, type: 'earned', description: 'Completed 2 mentorship sessions', createdAt: now },
    { _id: newObjectId(), user: marcusId, amount: 30, type: 'bonus', description: 'Welcome signup credits bonus', createdAt: now },
    { _id: newObjectId(), user: testUserId, amount: 30, type: 'bonus', description: 'Welcome signup credits bonus', createdAt: now }
  );

  notifications.push(
    {
      _id: newObjectId(),
      user: testUserId,
      title: 'Welcome to SkillSwap!',
      message: 'You received 30 free learning credits to book your first session.',
      type: 'system',
      link: '/credits',
      read: false,
      createdAt: now,
    },
    {
      _id: newObjectId(),
      user: adminId,
      title: 'Moderation Queue Review',
      message: '6 community moderation items are awaiting administrative review.',
      type: 'moderation',
      link: '/admin/moderation',
      read: false,
      createdAt: now,
    }
  );

  seeded = true;
  console.log('[InMemoryStore] Seeded demo accounts (including test@skillswap.com / password123).');
};

export const findMemoryUserByEmail = (email: string): MemoryUser | undefined =>
  users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());

export const findMemoryUserById = (id: string): MemoryUser | undefined =>
  users.find((u) => u._id === id);

export const createMemoryUser = (input: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  skillsOffered?: MemorySkillItem[];
  skillsWanted?: MemorySkillItem[];
  credits: number;
}): MemoryUser => {
  const now = new Date();
  const user: MemoryUser = {
    _id: newObjectId(),
    name: input.name,
    email: input.email.toLowerCase(),
    password: input.password,
    avatar: '',
    coverImage: '',
    bio: '',
    location: '',
    timezone: 'UTC',
    adminDigestPreferences: {
      highPriorityTickets: true,
      moderationFlags: true,
      systemWarnings: true,
    },
    twoFactorEnabled: false,
    securityVersion: 0,
    role: input.role,
    credits: input.credits,
    rating: 5.0,
    reputationScore: 100,
    reviewCount: 0,
    sessionsCompleted: 0,
    skillsOffered: input.skillsOffered || [],
    skillsWanted: input.skillsWanted || [],
    availability: '',
    status: 'active',
    badges: ['Active Learner'],
    createdAt: now,
    updatedAt: now,
  };
  users.push(user);

  if (input.credits > 0) {
    creditTransactions.push({
      _id: newObjectId(),
      user: user._id,
      amount: input.credits,
      type: 'bonus',
      description: 'Welcome bonus learning credits',
      createdAt: now,
    });
  }

  notifications.push({
    _id: newObjectId(),
    user: user._id,
    title: 'Welcome to SkillSwap!',
    message: `You received ${input.credits} welcome learning credits.`,
    type: 'system',
    link: '/credits',
    read: false,
    createdAt: now,
  });

  return user;
};

export const updateMemoryUser = (
  id: string,
  updates: Partial<MemoryUser>
): MemoryUser | undefined => {
  const user = findMemoryUserById(id);
  if (!user) return undefined;
  Object.assign(user, updates, { updatedAt: new Date() });
  return user;
};

export const listMemoryUsers = (filters?: {
  search?: string;
  category?: string;
  role?: string;
}) => {
  return users
    .filter((u) => u.status === 'active')
    .filter((u) => {
      if (filters?.role && filters.role !== 'all' && u.role !== filters.role) return false;
      if (filters?.category && filters.category !== 'All') {
        const hasCat =
          u.skillsOffered.some((s) => s.category === filters.category) ||
          u.skillsWanted.some((s) => s.category === filters.category);
        if (!hasCat) return false;
      }
      if (filters?.search) {
        const q = filters.search.toLowerCase();
        const hit =
          u.name.toLowerCase().includes(q) ||
          u.bio.toLowerCase().includes(q) ||
          u.skillsOffered.some((s) => s.name.toLowerCase().includes(q)) ||
          u.skillsWanted.some((s) => s.name.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    })
    .sort((a, b) => b.reputationScore - a.reputationScore)
    .map(sanitizeMemoryUser);
};

export const listMemoryCategories = () => [...categories];

export const listMemorySkills = (filters?: {
  category?: string;
  level?: string;
  search?: string;
}) => {
  return skills.filter((s) => {
    if (filters?.category && filters.category !== 'All' && filters.category !== 'all') {
      if (s.category !== filters.category) return false;
    }
    if (filters?.level && filters.level !== 'All' && s.level !== filters.level) {
      return false;
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      const hit =
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q));
      if (!hit) return false;
    }
    return true;
  });
};

export const getMemorySkillById = (id: string) => skills.find((s) => s._id === id);

const summarizeParticipant = (user?: MemoryUser) =>
  user
    ? {
        _id: user._id,
        name: user.name,
        avatar: user.avatar,
        role: user.role,
        location: user.location,
        rating: user.rating,
        reputationScore: user.reputationScore,
        skillsOffered: user.skillsOffered,
        skillsWanted: user.skillsWanted,
      }
    : null;

export const listMemorySessions = (userId: string, role?: string, status?: string) => {
  return sessions
    .filter((s) => {
      if (role === 'mentor' && s.mentor !== userId) return false;
      else if (role === 'learner' && s.learner !== userId) return false;
      else if (role !== 'admin' && role !== 'mentor' && role !== 'learner') {
        if (s.mentor !== userId && s.learner !== userId) return false;
      }
      if (status && status !== 'all' && s.status !== status) return false;
      return true;
    })
    .map((s) => ({
      ...s,
      mentor: summarizeParticipant(findMemoryUserById(s.mentor)),
      learner: summarizeParticipant(findMemoryUserById(s.learner)),
    }));
};

export const listMemoryExchanges = (userId?: string) => {
  return exchanges
    .filter((e) => !userId || e.sender === userId || e.receiver === userId)
    .map((e) => ({
      ...e,
      sender: summarizeParticipant(findMemoryUserById(e.sender)),
      receiver: summarizeParticipant(findMemoryUserById(e.receiver)),
    }));
};

export const listMemoryNotifications = (userId: string) => {
  const userNotifs = notifications
    .filter((n) => n.user === userId)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const unreadCount = userNotifs.filter((n) => !n.read).length;
  return { notifications: userNotifs, unreadCount };
};

export const markMemoryNotificationsRead = (userId: string, id: string) => {
  for (const n of notifications) {
    if (n.user === userId && (id === 'all' || n._id === id)) {
      n.read = true;
    }
  }
};

export const getMemoryCredits = (userId: string) => {
  const user = findMemoryUserById(userId);
  const txs = creditTransactions
    .filter((t) => t.user === userId)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const totalEarned = txs
    .filter((t) => t.type === 'earned' || t.type === 'bonus')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalSpent = txs
    .filter((t) => t.type === 'spent')
    .reduce((sum, t) => sum + t.amount, 0);

  return {
    balance: user?.credits ?? 0,
    reputationScore: user?.reputationScore ?? 100,
    badges: user?.badges ?? [],
    totalEarned,
    totalSpent,
    transactions: txs,
  };
};

const ledgerTransactionType = (tx: MemoryCreditTx) => {
  if (tx.referenceId?.startsWith('ADM-')) return 'Admin Adjustment';
  if (tx.type === 'earned') return 'Session Reward';
  if (tx.type === 'spent') return 'Escrow Lock';
  if (tx.type === 'refund') return 'Escrow Release';
  return 'Welcome Bonus';
};

const ledgerReferenceType = (referenceId?: string) => {
  if (referenceId?.startsWith('ADM-')) return 'Admin Action';
  if (referenceId?.startsWith('SESS-')) return 'Session';
  if (referenceId?.startsWith('EXCH-')) return 'Exchange';
  return 'Onboarding';
};

export const getMemoryCreditLedger = () => {
  const ledgerUsers = users.map((user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    balance: user.credits,
  }));
  const balances = new Map(users.map((user) => [user._id, user.credits]));
  const now = Date.now();
  const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
  const transactions = [...creditTransactions]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((tx) => {
      const user = findMemoryUserById(tx.user);
      const balanceAfter = balances.get(tx.user) ?? user?.credits ?? 0;
      balances.set(tx.user, balanceAfter - tx.amount);
      return {
        id: tx._id,
        timestamp: tx.createdAt.toLocaleString('en-US', {
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
        daysAgo: Math.max(0, Math.floor((now - tx.createdAt.getTime()) / (24 * 60 * 60 * 1000))),
        userName: user?.name || 'Unknown User',
        userRole: user?.role || 'learner',
        userEmail: user?.email || '',
        type: ledgerTransactionType(tx),
        amount: tx.amount,
        balanceAfter,
        reason: tx.description,
        linkedReferenceId: tx.referenceId || tx._id,
        linkedReferenceType: ledgerReferenceType(tx.referenceId),
        metadata: { source: tx.type },
      };
    });

  return {
    summary: {
      totalCirculation: users.reduce((sum, user) => sum + user.credits, 0),
      escrowedActive: 0,
      rewardsIssued30d: creditTransactions
        .filter((tx) => tx.type === 'earned' && tx.createdAt.getTime() >= thirtyDaysAgo)
        .reduce((sum, tx) => sum + tx.amount, 0),
      manualAdjustments30d: creditTransactions
        .filter(
          (tx) =>
            tx.referenceId?.startsWith('ADM-') && tx.createdAt.getTime() >= thirtyDaysAgo
        )
        .reduce((sum, tx) => sum + Math.abs(tx.amount), 0),
    },
    users: ledgerUsers,
    transactions,
  };
};

export const adjustMemoryCredits = (params: {
  userId: string;
  amount: number;
  direction: 'grant' | 'deduct';
  reason: string;
  referenceId: string;
  idempotencyKey: string;
}) => {
  const existing = creditTransactions.find((tx) => tx.idempotencyKey === params.idempotencyKey);
  if (existing) {
    return { transaction: existing, user: findMemoryUserById(existing.user) };
  }

  const user = findMemoryUserById(params.userId);
  if (!user) {
    const error: any = new Error('User not found.');
    error.statusCode = 404;
    throw error;
  }
  const delta = params.direction === 'grant' ? params.amount : -params.amount;
  if (delta < 0 && user.credits < params.amount) {
    const error: any = new Error('User has insufficient credits for this deduction.');
    error.statusCode = 400;
    throw error;
  }

  user.credits += delta;
  user.updatedAt = new Date();
  const transaction: MemoryCreditTx = {
    _id: newObjectId(),
    user: user._id,
    amount: delta,
    type: delta >= 0 ? 'bonus' : 'spent',
    description: params.reason,
    referenceId: params.referenceId,
    idempotencyKey: params.idempotencyKey,
    createdAt: new Date(),
  };
  creditTransactions.push(transaction);
  return { transaction, user };
};

export const getMemoryMatches = (currentUserId?: string) => {
  const currentUser = currentUserId ? findMemoryUserById(currentUserId) : undefined;
  return users
    .filter((u) => u.status === 'active' && u.role !== 'admin' && u._id !== currentUserId)
    .map((candidate) => {
      const wantedNames = new Set((currentUser?.skillsWanted || []).map((s) => s.name.toLowerCase()));
      const offeredNames = new Set((currentUser?.skillsOffered || []).map((s) => s.name.toLowerCase()));
      const matchedWanted = candidate.skillsOffered.filter((s) => wantedNames.has(s.name.toLowerCase()));
      const matchedOffered = candidate.skillsWanted.filter((s) => offeredNames.has(s.name.toLowerCase()));
      const score = Math.min(
        98,
        55 + matchedWanted.length * 20 + matchedOffered.length * 15 + Math.round(candidate.rating * 2)
      );
      return {
        user: sanitizeMemoryUser(candidate),
        compatibilityScore: score,
        matchedSkillsOfferedByThem: matchedWanted.map((s) => s.name),
        matchedSkillsWantedByThem: matchedOffered.map((s) => s.name),
        scoreBreakdown: {
          reciprocal: matchedWanted.length > 0 && matchedOffered.length > 0 ? 40 : 20,
          category: 25,
          reputation: Math.round(candidate.rating * 4),
          availability: 13,
        },
      };
    })
    .sort((a, b) => b.compatibilityScore - a.compatibilityScore);
};

export const getMemoryLearnerAnalytics = (userId: string) => {
  const user = findMemoryUserById(userId);
  const completed = sessions.filter((s) => s.learner === userId && s.status === 'completed');
  const upcoming = sessions.filter((s) => s.learner === userId && s.status === 'upcoming');
  const pending = exchanges.filter((e) => e.sender === userId && e.status === 'pending');

  return {
    activeMentors: Math.max(1, new Set(completed.map((s) => s.mentor)).size),
    totalLearningHours: completed.reduce((acc, s) => acc + s.durationMinutes, 0) / 60,
    creditsAvailable: user?.credits ?? 0,
    skillsInProgress: user?.skillsWanted.length ?? 0,
    completedSessions: completed.length,
    upcomingSessions: upcoming.length,
    pendingRequests: pending.length,
  };
};

export const getMemoryMentorAnalytics = (userId: string) => {
  const user = findMemoryUserById(userId);
  const completed = sessions.filter((s) => s.mentor === userId && s.status === 'completed');
  const upcoming = sessions.filter((s) => s.mentor === userId && s.status === 'upcoming');
  const pending = exchanges.filter((e) => e.receiver === userId && e.status === 'pending');
  const earned = creditTransactions
    .filter((t) => t.user === userId && t.type === 'earned')
    .reduce((acc, t) => acc + t.amount, 0);

  return {
    studentsMentored: new Set(completed.map((s) => s.learner)).size,
    totalTeachingHours: completed.reduce((acc, s) => acc + s.durationMinutes, 0) / 60,
    creditsEarned: earned,
    mentorRating: user?.rating ?? 4.9,
    reputationScore: user?.reputationScore ?? 100,
    completedSessions: completed.length,
    upcomingSessions: upcoming.length,
    pendingRequests: pending.length,
  };
};

export const getMemoryPlatformAnalytics = (range: '7D' | '30D' | '90D' = '30D') => {
  const days = range === '7D' ? 7 : range === '90D' ? 90 : 30;
  const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const now = new Date();
  const utcTodayStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
  );
  const windowStart = new Date(utcTodayStart.getTime() - (days - 1) * 24 * 60 * 60 * 1000);

  const countByDay = <T extends { createdAt?: Date; date?: string }>(
    items: T[],
    predicate?: (item: T) => boolean
  ) => {
    const map = new Map<string, number>();
    for (const item of items) {
      if (predicate && !predicate(item)) continue;
      const key = item.createdAt
        ? new Date(item.createdAt).toISOString().slice(0, 10)
        : item.date
          ? String(item.date).slice(0, 10)
          : '';
      if (!key) continue;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  };

  const userDayMap = countByDay(users);
  const exDayMap = countByDay(exchanges);
  const sessDayMap = countByDay(sessions, (s) => s.status === 'completed');

  const growthSeries = Array.from({ length: days }, (_, i) => {
    const d = new Date(windowStart.getTime() + i * 24 * 60 * 60 * 1000);
    const isoDate = d.toISOString().slice(0, 10);
    return {
      isoDate,
      date: `${monthLabels[d.getUTCMonth()]} ${d.getUTCDate()}`,
      newUsers: userDayMap.get(isoDate) ?? 0,
      exchanges: exDayMap.get(isoDate) ?? 0,
      completedSessions: sessDayMap.get(isoDate) ?? 0,
    };
  });

  const totalSkills = skills.length;
  const totalCatSkills = categories.reduce((sum, c) => sum + c.skillCount, 0) || 1;
  const ratedUsers = users.filter((u) => typeof u.rating === 'number' && u.rating > 0);
  const avgRating =
    ratedUsers.length > 0
      ? Number((ratedUsers.reduce((sum, u) => sum + u.rating, 0) / ratedUsers.length).toFixed(2))
      : 0;
  return {
    selectedRange: range,
    growthSeries,
    stats: {
      totalUsers: users.length,
      totalLearners: users.filter((u) => u.role === 'learner' || u.role === 'learner_mentor').length,
      totalMentors: users.filter((u) => u.role === 'mentor' || u.role === 'learner_mentor').length,
      activeUsers: users.filter((u) => u.status === 'active').length,
      totalExchanges: exchanges.length,
      completedExchanges: exchanges.filter((e) => e.status === 'completed').length,
      totalSessions: sessions.length,
      activeSessions: sessions.filter((s) => s.status === 'upcoming' || s.status === 'ongoing').length,
      completedSessions: sessions.filter((s) => s.status === 'completed').length,
      totalSkills,
      avgRating,
    },
    totalCreditsInCirculation: users.reduce((sum, u) => sum + u.credits, 0),
    monthlyActivity: [
      { month: 'Jul', exchanges: 1, sessions: 1, newUsers: 1 },
      { month: 'Aug', exchanges: 2, sessions: 1, newUsers: 1 },
      { month: 'Sep', exchanges: 1, sessions: 2, newUsers: 2 },
      { month: 'Oct', exchanges: 2, sessions: 2, newUsers: 2 },
      { month: 'Nov', exchanges: 3, sessions: 3, newUsers: 3 },
      { month: 'Dec', exchanges: exchanges.length, sessions: sessions.length, newUsers: users.length },
    ],
    categoryDistribution: categories.map((c) => ({
      name: c.name,
      skills: c.skillCount,
      share: Math.round((c.skillCount / totalCatSkills) * 100),
    })),
    topSkills: skills.slice(0, 6),
  };
};
