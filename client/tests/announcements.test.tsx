import test from 'node:test';
import assert from 'node:assert/strict';
import { countAnnouncementStatuses } from '../src/pages/admin/AdminAnnouncementsPage';
import { IAnnouncement } from '../src/types';

const announcement = (
  id: string,
  status: IAnnouncement['status']
): IAnnouncement => ({
  id,
  title: `Announcement ${id}`,
  message: 'A valid announcement message.',
  type: 'Feature Update',
  audience: 'All Users',
  channels: { topBanner: true, inAppNotification: true },
  status,
  publishedDate: 'Dec 10, 2026',
  views: 0,
  clicks: 0,
  isPinned: false,
});

test('countAnnouncementStatuses aggregates all announcement states', () => {
  assert.deepEqual(
    countAnnouncementStatuses([
      announcement('1', 'Active'),
      announcement('2', 'Scheduled'),
      announcement('3', 'Archived'),
      announcement('4', 'Active'),
    ]),
    { All: 4, Active: 2, Scheduled: 1, Archived: 1 }
  );
});
