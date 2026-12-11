import test from 'node:test';
import assert from 'node:assert/strict';
import { formatIntegrationTimestamp, getIntegrationErrorMessage } from './AdminIntegrationsPage';

test('integration page formats persisted timestamps and safely presents API errors', () => {
  assert.equal(formatIntegrationTimestamp(null), 'Never');
  assert.match(formatIntegrationTimestamp('2026-12-10T09:00:00.000Z'), /\d{4}/);
  assert.equal(getIntegrationErrorMessage(new Error('Request failed')), 'Request failed');
  assert.equal(getIntegrationErrorMessage('unexpected'), 'An unexpected error occurred.');
});
