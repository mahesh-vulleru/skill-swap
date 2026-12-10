import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAuditCsv,
  filterPaletteItems,
  getNextPaletteIndex,
  PaletteItem,
} from './AdminCommandPalette';

const items: PaletteItem[] = [
  {
    id: 'users',
    group: 'Admin Pages',
    title: 'User Management',
    subtitle: 'Manage accounts',
    keywords: 'roles credits',
    icon: () => null,
  },
  {
    id: 'tickets',
    group: 'Users & Tickets',
    title: '#SUP-42',
    subtitle: 'Escrow issue',
    keywords: 'support credit',
    icon: () => null,
  },
];

test('filterPaletteItems searches title, subtitle, keywords, and group', () => {
  assert.deepEqual(filterPaletteItems(items, 'credits').map((item) => item.id), ['users']);
  assert.deepEqual(filterPaletteItems(items, 'tickets').map((item) => item.id), ['tickets']);
  assert.equal(filterPaletteItems(items, '').length, 2);
});

test('buildAuditCsv escapes fields and includes persisted audit data', () => {
  const csv = buildAuditCsv([
    {
      createdAt: '2026-12-10T09:00:00Z',
      actorName: 'Admin "One"',
      action: 'USER_UPDATED',
      targetLabel: 'User, Example',
      status: 'SUCCESS',
    },
  ]);
  assert.match(csv, /"Admin ""One"""/);
  assert.match(csv, /"User, Example"/);
  assert.match(csv, /USER_UPDATED/);
});

test('keyboard navigation wraps in both directions', () => {
  assert.equal(getNextPaletteIndex(0, -1, 3), 2);
  assert.equal(getNextPaletteIndex(2, 1, 3), 0);
  assert.equal(getNextPaletteIndex(0, 1, 0), 0);
});
