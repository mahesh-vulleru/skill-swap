import test from 'node:test';
import assert from 'node:assert/strict';
import { filterSupportTickets } from '../src/pages/admin/AdminSupportPage';

const ticket = {
  id: '#SUP-100',
  dbId: 'ticket-1',
  subject: 'Credit dispute',
  userName: 'Ada Learner',
  userEmail: 'ada@test.com',
  userRole: 'Learner' as const,
  category: 'Credit Dispute' as const,
  priority: 'High' as const,
  status: 'Open' as const,
  assignedTo: null,
  lastUpdated: 'now',
  linkedRef: {
    referenceId: 'EXCH-1',
    type: 'Exchange' as const,
    skill: 'TypeScript',
    date: 'Dec 10',
    creditsInvolved: 20,
  },
  messages: [],
};

test('filterSupportTickets applies search, status, and category filters', () => {
  assert.deepEqual(
    filterSupportTickets([ticket], 'ada', 'Open', 'Credit Dispute').map((item) => item.id),
    ['#SUP-100']
  );
  assert.deepEqual(
    filterSupportTickets([ticket], 'missing', 'All', 'All Categories'),
    []
  );
  assert.deepEqual(
    filterSupportTickets([ticket], '', 'Resolved', 'All Categories'),
    []
  );
});
