import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AdminKpiCards,
  buildAdminKpiItems,
  hasAnyKpiMetrics,
} from '../src/components/admin/AdminKpiCards';

test('buildAdminKpiItems maps all 6 live database KPI metrics without hardcoded defaults', () => {
  const items = buildAdminKpiItems({
    totalUsers: 142,
    totalLearners: 98,
    totalMentors: 54,
    totalSkills: 67,
    totalSessions: 215,
    avgRating: 4.82,
  });

  assert.equal(items.length, 6);
  assert.deepEqual(
    items.map((item) => [item.label, item.formattedValue]),
    [
      ['Total Users', '142'],
      ['Total Learners', '98'],
      ['Total Mentors', '54'],
      ['Total Skills', '67'],
      ['Total Sessions', '215'],
      ['Average Ratings', '4.82'],
    ]
  );
  assert.equal(items.every((item) => item.growth === undefined), true);
});

test('AdminKpiCards renders all 6 live KPI cards with forest green and white card styling', () => {
  const html = renderToStaticMarkup(
    <AdminKpiCards
      stats={{
        totalUsers: 57,
        totalLearners: 35,
        totalMentors: 20,
        totalSkills: 18,
        totalSessions: 41,
        avgRating: 4.75,
      }}
    />
  );

  assert.match(html, /Total Users/);
  assert.match(html, /Total Learners/);
  assert.match(html, /Total Mentors/);
  assert.match(html, /Total Skills/);
  assert.match(html, /Total Sessions/);
  assert.match(html, /Average Ratings/);
  assert.match(html, /57/);
  assert.match(html, /35/);
  assert.match(html, /20/);
  assert.match(html, /18/);
  assert.match(html, /41/);
  assert.match(html, /4\.75/);
  assert.match(html, /#1B3D36/);
  assert.doesNotMatch(html, /4,892|\+12\.6%/);
});

test('AdminKpiCards renders 6 loading skeletons while loading', () => {
  const html = renderToStaticMarkup(<AdminKpiCards loading />);
  assert.match(html, /Loading summary KPI cards/);
  const pulseCount = (html.match(/animate-pulse/g) || []).length;
  assert.equal(pulseCount, 6);
});

test('AdminKpiCards renders empty state when database has zero metrics', () => {
  const zeroStats = {
    totalUsers: 0,
    totalLearners: 0,
    totalMentors: 0,
    totalSkills: 0,
    totalSessions: 0,
    avgRating: 0,
  };
  assert.equal(hasAnyKpiMetrics(zeroStats), false);

  const html = renderToStaticMarkup(<AdminKpiCards stats={zeroStats} onRetry={() => {}} />);
  assert.match(html, /No platform metrics recorded yet/);
  assert.match(html, /Refresh Metrics/);
});

test('AdminKpiCards renders error state with retry action on API failure', () => {
  const html = renderToStaticMarkup(
    <AdminKpiCards error="Request failed with status 500" onRetry={() => {}} />
  );
  assert.match(html, /Unable to load live platform KPIs/);
  assert.match(html, /Request failed with status 500/);
  assert.match(html, /Retry/);
});
