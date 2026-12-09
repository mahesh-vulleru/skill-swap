import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateReviewMetrics } from '../src/pages/admin/AdminReviewsPage';

const review = (id: string, rating: number, status: 'Published' | 'Flagged' | 'Hidden') =>
  ({
    id,
    sessionId: `SES-${id}`,
    sessionDate: 'Dec 10, 2026',
    mentorName: 'Mentor',
    mentorVerified: true,
    learnerName: 'Learner',
    category: 'Technology',
    skillTopic: 'TypeScript',
    rating,
    snippet: 'Review',
    fullText: 'Review feedback',
    status,
    sessionDuration: '60 min',
    exchangeContext: 'Session',
    creditsExchanged: 10,
  }) as const;

test('calculateReviewMetrics uses visible reviews and counts flagged reviews', () => {
  assert.deepEqual(
    calculateReviewMetrics([
      review('1', 5, 'Published'),
      review('2', 4, 'Published'),
      review('3', 1, 'Flagged'),
      review('4', 5, 'Hidden'),
    ]),
    {
      averageRating: 3.33,
      totalReviews: 3,
      fiveStarRate: 33.3,
      flaggedReviews: 1,
    }
  );
});
