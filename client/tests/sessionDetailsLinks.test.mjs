import test from 'node:test';
import assert from 'node:assert/strict';

const buildSessionStatusUrl = (sessionId) => `/sessions/${sessionId}/status`;

const buildReviewQueryUrl = ({ sessionId, partnerId, partnerName, skill }) => {
  const params = new URLSearchParams({
    sessionId,
    partnerId: partnerId || '',
    partnerName: partnerName || '',
    skill: skill || '',
  });
  return `/reviews?${params.toString()}`;
};

const buildSessionDetailsPath = (sessionId) => `/my-sessions/${sessionId}`;

test('buildSessionStatusUrl targets PUT /sessions/:id/status', () => {
  assert.equal(buildSessionStatusUrl('675abc123'), '/sessions/675abc123/status');
});

test('buildReviewQueryUrl includes sessionId, partnerId, partnerName, and skill', () => {
  const url = buildReviewQueryUrl({
    sessionId: 'sess1',
    partnerId: 'user2',
    partnerName: 'Elena Rostova',
    skill: 'React & TypeScript',
  });
  assert.ok(url.startsWith('/reviews?'));
  const parsed = new URLSearchParams(url.split('?')[1]);
  assert.equal(parsed.get('sessionId'), 'sess1');
  assert.equal(parsed.get('partnerId'), 'user2');
  assert.equal(parsed.get('partnerName'), 'Elena Rostova');
  assert.equal(parsed.get('skill'), 'React & TypeScript');
});

test('buildSessionDetailsPath targets /my-sessions/:id', () => {
  assert.equal(buildSessionDetailsPath('sess99'), '/my-sessions/sess99');
});
