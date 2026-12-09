import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  hasGrowthSeriesData,
  PlatformAnalyticsCard,
  PlatformTrendPoint,
} from '../src/components/admin/PlatformAnalyticsCard';

test('hasGrowthSeriesData detects real non-zero points vs empty/zero arrays', () => {
  assert.equal(hasGrowthSeriesData(undefined), false);
  assert.equal(hasGrowthSeriesData([]), false);
  assert.equal(
    hasGrowthSeriesData([
      { isoDate: '2026-12-01', date: 'Dec 1', newUsers: 0, exchanges: 0, completedSessions: 0 },
    ]),
    false
  );
  assert.equal(
    hasGrowthSeriesData([
      { isoDate: '2026-12-01', date: 'Dec 1', newUsers: 4, exchanges: 0, completedSessions: 0 },
    ]),
    true
  );
});

test('PlatformAnalyticsCard renders 7D/30D/90D filters, forest green branding, and real totals', () => {
  const realSeries: PlatformTrendPoint[] = [
    { isoDate: '2026-12-01', date: 'Dec 1', newUsers: 5, exchanges: 3, completedSessions: 2 },
    { isoDate: '2026-12-02', date: 'Dec 2', newUsers: 8, exchanges: 6, completedSessions: 4 },
  ];

  const html = renderToStaticMarkup(
    <PlatformAnalyticsCard growthSeries={realSeries} range="7D" />
  );

  assert.match(html, /7 Days/);
  assert.match(html, /30 Days/);
  assert.match(html, /90 Days/);
  assert.match(html, /New Registrations/);
  assert.match(html, /\(13\)/); // 5 + 8 newUsers
  assert.match(html, /\(9\)/);  // 3 + 6 exchanges
  assert.match(html, /\(6\)/);  // 2 + 4 completedSessions
  assert.match(html, /#1B3D36/);
  assert.doesNotMatch(html, /215|318/);
});

test('PlatformAnalyticsCard renders loading skeleton while fetching', () => {
  const html = renderToStaticMarkup(<PlatformAnalyticsCard loading range="30D" />);
  assert.match(html, /Loading platform growth chart/);
  assert.match(html, /animate-pulse/);
});

test('PlatformAnalyticsCard renders empty state when period has zero records', () => {
  const html = renderToStaticMarkup(
    <PlatformAnalyticsCard
      range="90D"
      growthSeries={[
        { isoDate: '2026-12-01', date: 'Dec 1', newUsers: 0, exchanges: 0, completedSessions: 0 },
      ]}
    />
  );
  assert.match(html, /No registrations or activity in the last 90D/);
});

test('PlatformAnalyticsCard renders error state with retry action on failure', () => {
  const html = renderToStaticMarkup(
    <PlatformAnalyticsCard error="Network timeout" onRetry={() => {}} />
  );
  assert.match(html, /Unable to load growth chart data/);
  assert.match(html, /Network timeout/);
  assert.match(html, /Retry/);
});
