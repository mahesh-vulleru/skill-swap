import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import {
  scoreCandidateMatch,
  rankMatches,
  MatchCandidate,
} from '../services/matchingService';
import { optionalAuthenticate, AuthRequest } from '../middleware/authMiddleware';
import { config } from '../config/env';
import { User } from '../models/User';

const currentUser: MatchCandidate = {
  _id: 'user-current' as any,
  name: 'Elena Rostova',
  location: 'San Francisco, CA',
  reputationScore: 240,
  rating: 4.9,
  availability: 'Weekdays 6-8 PM PST',
  skillsOffered: [
    { name: 'Figma UI/UX & Design Systems', category: 'Design', level: 'Expert' },
  ],
  skillsWanted: [
    { name: 'React & TypeScript', category: 'Programming', level: 'Intermediate' },
  ],
};

test('exact two-way reciprocal match scores 100 with full breakdown and Best Match type', () => {
  const exactPartner: MatchCandidate = {
    _id: 'user-marcus' as any,
    name: 'Marcus Vance',
    location: 'Austin, TX',
    reputationScore: 300,
    rating: 5.0,
    availability: 'Mon, Wed 6-8 PM PST',
    skillsOffered: [
      { name: 'React & TypeScript', category: 'Programming', level: 'Advanced' },
    ],
    skillsWanted: [
      { name: 'Figma UI/UX & Design Systems', category: 'Design', level: 'Intermediate' },
    ],
  };

  const result = scoreCandidateMatch(exactPartner, currentUser);

  assert.equal(result.matchPercentage, 100);
  assert.equal(result.matchType, 'Best Match');
  assert.equal(result.matchedOfferSkill, 'React & TypeScript');
  assert.equal(result.matchedWantedSkill, 'Figma UI/UX & Design Systems');
  assert.deepEqual(result.scoreBreakdown, {
    reciprocal: 50,
    category: 25,
    reputation: 15,
    availability: 10,
  });
});

test('partial match scores proportionally between exact match and no match', () => {
  const oneWayPartner: MatchCandidate = {
    _id: 'user-oneway' as any,
    name: 'Alex Rivera',
    location: 'Seattle, WA',
    reputationScore: 150,
    rating: 4.0,
    availability: 'Sat, Sun 10 AM',
    skillsOffered: [
      { name: 'React & TypeScript', category: 'Programming', level: 'Advanced' },
    ],
    skillsWanted: [
      { name: 'Python & Data Analysis', category: 'Data Science', level: 'Beginner' },
    ],
  };

  const tokenOverlapPartner: MatchCandidate = {
    _id: 'user-partial' as any,
    name: 'Samira Patel',
    location: 'San Francisco, CA',
    reputationScore: 150,
    rating: 4.0,
    availability: 'Weekends',
    skillsOffered: [
      { name: 'React Hooks Workshop', category: 'Programming', level: 'Intermediate' },
    ],
    skillsWanted: [
      { name: 'Figma Prototyping', category: 'Design', level: 'Beginner' },
    ],
  };

  const oneWay = scoreCandidateMatch(oneWayPartner, currentUser);
  const tokenOverlap = scoreCandidateMatch(tokenOverlapPartner, currentUser);

  // One-way exact skill match => 25/50 reciprocal
  assert.equal(oneWay.scoreBreakdown?.reciprocal, 25);
  assert.equal(oneWay.matchType, 'Best Match');
  assert.ok(oneWay.matchPercentage > 0 && oneWay.matchPercentage < 100);

  // Two-way partial token overlap => (0.5 + 0.5) / 2 * 50 = 25 reciprocal, full category overlap = 25
  assert.equal(tokenOverlap.scoreBreakdown?.reciprocal, 25);
  assert.equal(tokenOverlap.scoreBreakdown?.category, 25);
  assert.ok(tokenOverlap.matchPercentage > oneWay.matchPercentage);
  assert.ok(tokenOverlap.matchPercentage < 100);
});

test('no match produces zero skill, category, and availability scores', () => {
  const disjointNoRep: MatchCandidate = {
    _id: 'user-disjoint-0' as any,
    name: 'Disjoint Zero',
    location: 'Berlin, Germany',
    reputationScore: 0,
    rating: 0,
    availability: 'Sat 8 AM CET',
    skillsOffered: [
      { name: 'Conversational Spanish', category: 'Language', level: 'Expert' },
    ],
    skillsWanted: [
      { name: 'Premiere Pro', category: 'Video Editing', level: 'Beginner' },
    ],
  };

  const disjointNearby: MatchCandidate = {
    ...disjointNoRep,
    _id: 'user-disjoint-nearby' as any,
    location: 'San Francisco, CA',
    reputationScore: 300,
    rating: 5,
  };

  const zeroResult = scoreCandidateMatch(disjointNoRep, currentUser);
  assert.equal(zeroResult.matchPercentage, 0);
  assert.equal(zeroResult.matchType, 'Same Interests');
  assert.deepEqual(zeroResult.scoreBreakdown, {
    reciprocal: 0,
    category: 0,
    reputation: 0,
    availability: 0,
  });

  const nearbyResult = scoreCandidateMatch(disjointNearby, currentUser);
  assert.equal(nearbyResult.matchType, 'Nearby');
  assert.equal(nearbyResult.scoreBreakdown?.reciprocal, 0);
  assert.equal(nearbyResult.scoreBreakdown?.category, 0);
  assert.equal(nearbyResult.scoreBreakdown?.availability, 0);
  assert.equal(nearbyResult.scoreBreakdown?.reputation, 15);
  assert.equal(nearbyResult.matchPercentage, 15);
});

test('missing reputation and empty or malformed fields never produce NaN or throw', () => {
  const missingRepCandidate: MatchCandidate = {
    _id: 'user-missing-rep' as any,
    name: 'No Rep User',
    reputationScore: undefined,
    rating: Number.NaN,
    availability: '',
    location: undefined,
    skillsOffered: [
      { name: 'React & TypeScript', category: 'Programming', level: 'Intermediate' },
    ],
    skillsWanted: [
      { name: 'Figma UI/UX & Design Systems', category: 'Design', level: 'Beginner' },
    ],
  };

  const emptyCandidate: MatchCandidate = {
    _id: 'user-empty' as any,
    name: 'Empty Profile',
    reputationScore: -10,
    rating: null as any,
    skillsOffered: [],
    skillsWanted: undefined,
  };

  const repResult = scoreCandidateMatch(missingRepCandidate, currentUser);
  assert.equal(repResult.scoreBreakdown?.reputation, 0);
  assert.equal(Number.isNaN(repResult.matchPercentage), false);
  assert.equal(repResult.matchPercentage, 75); // 50 reciprocal + 25 category

  const emptyResult = scoreCandidateMatch(emptyCandidate, currentUser);
  assert.equal(emptyResult.matchPercentage, 0);
  assert.equal(emptyResult.matchedOfferSkill, 'General Mentorship');
  assert.equal(emptyResult.matchedWantedSkill, 'Open to Learn');

  // Unauthenticated caller (currentUser undefined)
  const anonResult = scoreCandidateMatch(missingRepCandidate, undefined);
  assert.equal(anonResult.matchPercentage, 0);
  assert.equal(Number.isNaN(anonResult.matchPercentage), false);
});

test('rankMatches produces stable deterministic ordering independent of input order', () => {
  const c1: MatchCandidate = {
    _id: 'id-b',
    name: 'Beta',
    reputationScore: 150,
    rating: 4.5,
    availability: 'Weekdays',
    skillsOffered: [{ name: 'React & TypeScript', category: 'Programming', level: 'Advanced' }],
    skillsWanted: [{ name: 'Figma UI/UX & Design Systems', category: 'Design', level: 'Beginner' }],
  };

  const c2: MatchCandidate = {
    _id: 'id-a',
    name: 'Alpha',
    reputationScore: 150,
    rating: 4.5,
    availability: 'Weekdays',
    skillsOffered: [{ name: 'React & TypeScript', category: 'Programming', level: 'Advanced' }],
    skillsWanted: [{ name: 'Figma UI/UX & Design Systems', category: 'Design', level: 'Beginner' }],
  };

  const c3: MatchCandidate = {
    _id: 'id-c',
    name: 'Gamma',
    reputationScore: 300,
    rating: 5.0,
    availability: 'Weekdays',
    skillsOffered: [{ name: 'Python', category: 'Data Science', level: 'Expert' }],
    skillsWanted: [{ name: 'SQL', category: 'Data Science', level: 'Beginner' }],
  };

  const order1 = rankMatches([c3, c1, c2], currentUser);
  const order2 = rankMatches([c2, c3, c1], currentUser);
  const order3 = rankMatches([c1, c2, c3], currentUser);

  const ids1 = order1.map((m) => m.user._id);
  const ids2 = order2.map((m) => m.user._id);
  const ids3 = order3.map((m) => m.user._id);

  assert.deepEqual(ids1, ['id-a', 'id-b', 'id-c']);
  assert.deepEqual(ids2, ids1);
  assert.deepEqual(ids3, ids1);
});

test('optionalAuthenticate is non-blocking for missing/invalid tokens and attaches valid active users', async () => {
  const noopRes = {
    status: () => {
      throw new Error('optionalAuthenticate must not send an error response');
    },
  } as any;

  // 1. Missing Authorization header
  let nextCalled = false;
  const reqNoHeader = { headers: {} } as AuthRequest;
  await optionalAuthenticate(reqNoHeader, noopRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.equal(reqNoHeader.user, undefined);

  // 2. Invalid JWT token
  nextCalled = false;
  const reqBadToken = { headers: { authorization: 'Bearer invalid.jwt.token' } } as AuthRequest;
  await optionalAuthenticate(reqBadToken, noopRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.equal(reqBadToken.user, undefined);

  // 3. Valid JWT token with mocked User.findById
  const fakeUser = { _id: 'user-123', email: 'elena@skillswap.com', role: 'mentor', status: 'active' };
  const originalFindById = User.findById;
  (User as any).findById = () => ({
    select: async () => fakeUser,
  });

  try {
    const token = jwt.sign({ id: 'user-123', role: 'mentor' }, config.jwtSecret, { expiresIn: '1h' });
    nextCalled = false;
    const reqValid = { headers: { authorization: `Bearer ${token}` } } as AuthRequest;
    await optionalAuthenticate(reqValid, noopRes, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
    assert.deepEqual(reqValid.user, fakeUser);
  } finally {
    User.findById = originalFindById;
  }
});
