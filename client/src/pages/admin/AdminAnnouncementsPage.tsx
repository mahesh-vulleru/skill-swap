import React, { useMemo, useState } from 'react';
import {
  Megaphone,
  Pin,
  PinOff,
  Edit3,
  Archive,
  Plus,
  Eye,
  MousePointerClick,
  Sparkles,
  Wrench,
  Calendar,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';

type AnnouncementType =
  | 'Feature Update'
  | 'Scheduled Maintenance'
  | 'Community Event'
  | 'Policy Notice';

type TargetAudience = 'All Users' | 'Learners Only' | 'Mentors Only';
type AnnouncementStatus = 'Active' | 'Scheduled' | 'Archived';
type StatusTab = 'All' | AnnouncementStatus;

interface AnnouncementItem {
  id: string;
  title: string;
  message: string;
  type: AnnouncementType;
  audience: TargetAudience;
  channels: {
    topBanner: boolean;
    inAppNotification: boolean;
  };
  status: AnnouncementStatus;
  publishedDate: string;
  views: number;
  clicks: number;
  isPinned: boolean;
}

const INITIAL_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-101',
    title: 'Mentor Availability Calendar & Smart Conflict Guard Live',
    message:
      'Mentors can now set weekly recurring availability windows and automatic timezone conflict protection is active for all new bookings.',
    type: 'Feature Update',
    audience: 'All Users',
    channels: { topBanner: true, inAppNotification: true },
    status: 'Active',
    publishedDate: 'Dec 08, 2026',
    views: 3420,
    clicks: 418,
    isPinned: true,
  },
  {
    id: 'ann-102',
    title: 'Scheduled Database Maintenance Window — Sunday 2:00 AM UTC',
    message:
      'SkillSwap will perform a brief 15-minute index optimization. Active Google Meet links remain unaffected.',
    type: 'Scheduled Maintenance',
    audience: 'All Users',
    channels: { topBanner: true, inAppNotification: true },
    status: 'Scheduled',
    publishedDate: 'Dec 14, 2026',
    views: 0,
    clicks: 0,
    isPinned: false,
  },
  {
    id: 'ann-103',
    title: 'Winter Design & TypeScript Swapathon Kickoff',
    message:
      'Earn +15 bonus learning credits for every peer exchange completed between Dec 15 and Dec 22.',
    type: 'Community Event',
    audience: 'Learners Only',
    channels: { topBanner: false, inAppNotification: true },
    status: 'Active',
    publishedDate: 'Dec 05, 2026',
    views: 1890,
    clicks: 312,
    isPinned: false,
  },
  {
    id: 'ann-104',
    title: 'Updated Mentor Verification & Session Quality Guidelines',
    message:
      'Please review our updated response-time SLA and post-session feedback standards in the Mentor Handbook.',
    type: 'Policy Notice',
    audience: 'Mentors Only',
    channels: { topBanner: false, inAppNotification: true },
    status: 'Active',
    publishedDate: 'Nov 29, 2026',
    views: 1245,
    clicks: 204,
    isPinned: false,
  },
  {
    id: 'ann-105',
    title: 'November Community Feedback Survey Closed',
    message:
      'Thank you to the 940 learners and mentors who shared product feedback for our Q1 roadmap.',
    type: 'Community Event',
    audience: 'All Users',
    channels: { topBanner: false, inAppNotification: true },
    status: 'Archived',
    publishedDate: 'Nov 15, 2026',
    views: 4110,
    clicks: 625,
    isPinned: false,
  },
];

const TYPE_BADGE_MAP: Record<
  AnnouncementType,
  { badgeClass: string; icon: React.ReactNode }
> = {
  'Feature Update': {
    badgeClass: 'bg-blue-50 text-blue-700 border border-blue-200/80',
    icon: <Sparkles className="w-3 h-3" />,
  },
  'Scheduled Maintenance': {
    badgeClass: 'bg-[#FEF3C7] text-[#D9822B] border border-[#D9822B]/25',
    icon: <Wrench className="w-3 h-3" />,
  },
  'Community Event': {
    badgeClass: 'bg-[#DCFCE7] text-[#16A34A] border border-[#16A34A]/20',
    icon: <Calendar className="w-3 h-3" />,
  },
  'Policy Notice': {
    badgeClass: 'bg-slate-100 text-slate-700 border border-[#E2E8F0]',
    icon: <ShieldCheck className="w-3 h-3" />,
  },
};

const STATUS_BADGE_MAP: Record<AnnouncementStatus, string> = {
  Active: 'bg-[#DCFCE7] text-[#16A34A]',
  Scheduled: 'bg-[#FEF3C7] text-[#D9822B]',
  Archived: 'bg-slate-100 text-slate-500',
};

const FILTER_TABS: StatusTab[] = ['All', 'Active', 'Scheduled', 'Archived'];

export const AdminAnnouncementsPage: React.FC = () => {
  const toast = useToast();

  const [announcements, setAnnouncements] =
    useState<AnnouncementItem[]>(INITIAL_ANNOUNCEMENTS);
  const [activeTab, setActiveTab] = useState<StatusTab>('All');

  // Create / Edit Modal state
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<AnnouncementItem | null>(null);
  const [formTitle, setFormTitle] = useState<string>('');
  const [formMessage, setFormMessage] = useState<string>('');
  const [formType, setFormType] = useState<AnnouncementType>('Feature Update');
  const [formAudience, setFormAudience] = useState<TargetAudience>('All Users');
  const [channelTopBanner, setChannelTopBanner] = useState<boolean>(true);
  const [channelInApp, setChannelInApp] = useState<boolean>(true);
  const [publishMode, setPublishMode] = useState<'now' | 'schedule'>('now');
  const [scheduledDate, setScheduledDate] = useState<string>('2026-12-15');
  const [formError, setFormError] = useState<string | null>(null);

  const pinnedBanner = useMemo(
    () => announcements.find((a) => a.isPinned && a.status !== 'Archived') || null,
    [announcements]
  );

  const filteredAnnouncements = useMemo(() => {
    if (activeTab === 'All') return announcements;
    return announcements.filter((a) => a.status === activeTab);
  }, [announcements, activeTab]);

  const tabCounts = useMemo(
    () => ({
      All: announcements.length,
      Active: announcements.filter((a) => a.status === 'Active').length,
      Scheduled: announcements.filter((a) => a.status === 'Scheduled').length,
      Archived: announcements.filter((a) => a.status === 'Archived').length,
    }),
    [announcements]
  );

  const openCreateModal = () => {
    setEditingItem(null);
    setFormTitle('');
    setFormMessage('');
    setFormType('Feature Update');
    setFormAudience('All Users');
    setChannelTopBanner(true);
    setChannelInApp(true);
    setPublishMode('now');
    setScheduledDate('2026-12-15');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: AnnouncementItem) => {
    setEditingItem(item);
    setFormTitle(item.title);
    setFormMessage(item.message);
    setFormType(item.type);
    setFormAudience(item.audience);
    setChannelTopBanner(item.channels.topBanner);
    setChannelInApp(item.channels.inAppNotification);
    setPublishMode(item.status === 'Scheduled' ? 'schedule' : 'now');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (formTitle.trim().length < 3) {
      setFormError('Title must be at least 3 characters.');
      return;
    }
    if (formMessage.trim().length < 8) {
      setFormError('Message must be at least 8 characters.');
      return;
    }
    if (!channelTopBanner && !channelInApp) {
      setFormError('Select at least one display channel.');
      return;
    }

    const nextStatus: AnnouncementStatus =
      publishMode === 'schedule' ? 'Scheduled' : 'Active';
    const displayDate =
      publishMode === 'schedule'
        ? new Date(scheduledDate).toLocaleDateString('en-US', {
            month: 'short',
            day: '2-digit',
            year: 'numeric',
          })
        : 'Dec 09, 2026';

    if (editingItem) {
      setAnnouncements((prev) =>
        prev.map((a) =>
          a.id === editingItem.id
            ? {
                ...a,
                title: formTitle.trim(),
                message: formMessage.trim(),
                type: formType,
                audience: formAudience,
                channels: {
                  topBanner: channelTopBanner,
                  inAppNotification: channelInApp,
                },
                status: a.status === 'Archived' ? 'Archived' : nextStatus,
                publishedDate:
                  publishMode === 'schedule' ? displayDate : a.publishedDate,
              }
            : a
        )
      );
      toast.success(`Updated "${formTitle.trim()}".`, 'Announcement Updated');
    } else {
      const shouldPin = channelTopBanner && publishMode === 'now';
      const newEntry: AnnouncementItem = {
        id: `ann-${Math.floor(110 + Math.random() * 800)}`,
        title: formTitle.trim(),
        message: formMessage.trim(),
        type: formType,
        audience: formAudience,
        channels: {
          topBanner: channelTopBanner,
          inAppNotification: channelInApp,
        },
        status: nextStatus,
        publishedDate: displayDate,
        views: 0,
        clicks: 0,
        isPinned: shouldPin,
      };

      setAnnouncements((prev) => [
        newEntry,
        ...prev.map((item) =>
          shouldPin ? { ...item, isPinned: false } : item
        ),
      ]);
      toast.success(
        publishMode === 'schedule'
          ? `Scheduled "${newEntry.title}" for ${displayDate}.`
          : `Published "${newEntry.title}".`,
        publishMode === 'schedule' ? 'Broadcast Scheduled' : 'Announcement Published'
      );
    }

    setModalOpen(false);
  };

  const handleTogglePin = (target: AnnouncementItem) => {
    const nextPinned = !target.isPinned;
    setAnnouncements((prev) =>
      prev.map((item) => {
        if (item.id === target.id) {
          return {
            ...item,
            isPinned: nextPinned,
            status: nextPinned && item.status === 'Archived' ? 'Active' : item.status,
          };
        }
        return nextPinned ? { ...item, isPinned: false } : item;
      })
    );

    toast.info(
      nextPinned
        ? `"${target.title}" is now pinned as the active top banner.`
        : `"${target.title}" was unpinned from the top banner.`,
      nextPinned ? 'Banner Pinned' : 'Banner Unpinned'
    );
  };

  const handleArchiveToggle = (target: AnnouncementItem) => {
    const isArchived = target.status === 'Archived';
    const nextStatus: AnnouncementStatus = isArchived ? 'Active' : 'Archived';

    setAnnouncements((prev) =>
      prev.map((item) =>
        item.id === target.id
          ? {
              ...item,
              status: nextStatus,
              isPinned: nextStatus === 'Archived' ? false : item.isPinned,
            }
          : item
      )
    );

    toast.info(
      isArchived
        ? `"${target.title}" restored to Active.`
        : `"${target.title}" moved to Archive.`,
      isArchived ? 'Announcement Restored' : 'Announcement Archived'
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <AdminHeader
        title="Announcements & Broadcasts"
        subtitle="Publish maintenance banners, feature updates, and targeted announcements to learners and mentors"
      />

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* Page Header & Top Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight font-['Plus_Jakarta_Sans']">
              Announcements &amp; Broadcasts
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Publish maintenance banners, feature updates, and targeted announcements to learners and mentors
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D9822B] hover:bg-[#B8691D] text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>+ New Announcement</span>
          </button>
        </div>

        {/* Active Top Banner Preview Card */}
        <section
          aria-label="Active Top Banner Preview"
          className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#D9822B] flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0F172A] font-['Plus_Jakarta_Sans']">
                  Active Top Banner Preview
                </h3>
                <p className="text-xs text-slate-500">
                  Live preview of the banner currently pinned for end users
                </p>
              </div>
            </div>

            {pinnedBanner && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(pinnedBanner)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] hover:bg-slate-50 text-xs font-semibold text-[#0F172A] transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Banner
                </button>
                <button
                  type="button"
                  onClick={() => handleTogglePin(pinnedBanner)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FEF3C7] hover:bg-amber-200/70 text-[#D9822B] text-xs font-semibold transition-colors"
                >
                  <PinOff className="w-3.5 h-3.5" />
                  Unpin Banner
                </button>
              </div>
            )}
          </div>

          {pinnedBanner ? (
            <div className="rounded-xl bg-[#0F172A] text-white px-4 py-3.5 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D9822B] text-white text-[11px] font-bold shrink-0">
                  <Pin className="w-3 h-3" />
                  {pinnedBanner.type}
                </span>
                <div className="min-w-0">
                  <span className="text-xs sm:text-sm font-bold text-white">
                    {pinnedBanner.title}:
                  </span>{' '}
                  <span className="text-xs text-slate-300">
                    {pinnedBanner.message}
                  </span>
                </div>
              </div>

              <span className="px-2.5 py-1 rounded-full bg-slate-800 text-slate-200 text-[11px] font-semibold whitespace-nowrap self-start md:self-center shrink-0">
                Audience: {pinnedBanner.audience}
              </span>
            </div>
          ) : (
            <div className="rounded-xl bg-[#F8FAFC] border border-dashed border-[#E2E8F0] px-4 py-5 text-center text-xs text-slate-500">
              No announcement is currently pinned to the top app banner. Click{' '}
              <strong className="text-[#0F172A]">Pin</strong> on any row below to
              feature it live.
            </div>
          )}
        </section>

        {/* Announcements History & Management Table */}
        <section
          aria-label="Announcements history and management"
          className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden"
        >
          {/* Filter Tabs */}
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Filter announcements by status"
              className="flex flex-wrap items-center gap-1.5"
            >
              {FILTER_TABS.map((tab) => {
                const active = activeTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                      active
                        ? 'bg-[#D9822B] text-white shadow-2xs font-bold'
                        : 'bg-[#F8FAFC] text-slate-600 border border-[#E2E8F0] hover:text-[#0F172A]'
                    }`}
                  >
                    <span>{tab}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        active
                          ? 'bg-white/25 text-white'
                          : 'bg-slate-200/70 text-slate-600'
                      }`}
                    >
                      {tabCounts[tab]}
                    </span>
                  </button>
                );
              })}
            </div>

            <span className="text-xs text-slate-500">
              Showing <strong className="text-[#0F172A]">{filteredAnnouncements.length}</strong>{' '}
              broadcast{filteredAnnouncements.length === 1 ? '' : 's'}
            </span>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th scope="col" className="py-3.5 px-5">
                    Title &amp; Preview
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Type
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Target Audience
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Views / Clicks
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Status
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Published Date
                  </th>
                  <th scope="col" className="py-3.5 px-5 text-right">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {filteredAnnouncements.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No announcements found in this tab.
                    </td>
                  </tr>
                ) : (
                  filteredAnnouncements.map((item) => {
                    const typeMeta = TYPE_BADGE_MAP[item.type];
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-[#F8FAFC]/80 transition-colors"
                      >
                        <td className="py-3.5 px-5 max-w-sm">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#0F172A] truncate">
                              {item.title}
                            </span>
                            {item.isPinned && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#D9822B] text-[10px] font-bold shrink-0">
                                <Pin className="w-2.5 h-2.5" />
                                Pinned
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                            {item.message}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${typeMeta.badgeClass}`}
                          >
                            {typeMeta.icon}
                            {item.type}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-semibold text-[#0F172A]">
                            {item.audience}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-3 text-slate-600 tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Eye className="w-3.5 h-3.5 text-slate-400" />
                              {item.views.toLocaleString('en-US')}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MousePointerClick className="w-3.5 h-3.5 text-[#D9822B]" />
                              {item.clicks.toLocaleString('en-US')}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              STATUS_BADGE_MAP[item.status]
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                          {item.publishedDate}
                        </td>

                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleTogglePin(item)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                                item.isPinned
                                  ? 'bg-[#FEF3C7] text-[#D9822B] border-[#D9822B]/30'
                                  : 'bg-white text-slate-600 border-[#E2E8F0] hover:bg-slate-50'
                              }`}
                            >
                              {item.isPinned ? (
                                <>
                                  <PinOff className="w-3 h-3" />
                                  Unpin
                                </>
                              ) : (
                                <>
                                  <Pin className="w-3 h-3" />
                                  Pin
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold transition-colors"
                            >
                              <Edit3 className="w-3 h-3" />
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => handleArchiveToggle(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-slate-600 text-[11px] font-semibold transition-colors"
                            >
                              {item.status === 'Archived' ? (
                                <>
                                  <RotateCcw className="w-3 h-3" />
                                  Restore
                                </>
                              ) : (
                                <>
                                  <Archive className="w-3 h-3" />
                                  Archive
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* New / Edit Announcement Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'Edit Announcement' : 'New Announcement'}
        maxWidth="lg"
      >
        <form onSubmit={handleSaveAnnouncement} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="announcement-title"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Title
            </label>
            <input
              id="announcement-title"
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g., Scheduled Maintenance Window"
              className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#D9822B] focus:ring-2 focus:ring-[#D9822B]/20"
            />
          </div>

          <div>
            <label
              htmlFor="announcement-message"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Message
            </label>
            <textarea
              id="announcement-message"
              rows={3}
              required
              value={formMessage}
              onChange={(e) => setFormMessage(e.target.value)}
              placeholder="Write the announcement details visible to users..."
              className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#D9822B] focus:ring-2 focus:ring-[#D9822B]/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="announcement-type"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Announcement Type
              </label>
              <select
                id="announcement-type"
                value={formType}
                onChange={(e) => setFormType(e.target.value as AnnouncementType)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] bg-white focus:outline-none focus:border-[#D9822B]"
              >
                <option value="Feature Update">Feature Update</option>
                <option value="Scheduled Maintenance">Scheduled Maintenance</option>
                <option value="Community Event">Community Event</option>
                <option value="Policy Notice">Policy Notice</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="announcement-audience"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Target Audience
              </label>
              <select
                id="announcement-audience"
                value={formAudience}
                onChange={(e) => setFormAudience(e.target.value as TargetAudience)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] bg-white focus:outline-none focus:border-[#D9822B]"
              >
                <option value="All Users">All Users</option>
                <option value="Learners Only">Learners Only</option>
                <option value="Mentors Only">Mentors Only</option>
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
              Display Channels
            </span>
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={channelTopBanner}
                  onChange={(e) => setChannelTopBanner(e.target.checked)}
                  className="rounded border-[#E2E8F0] text-[#D9822B] focus:ring-[#D9822B]"
                />
                Top App Banner
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={channelInApp}
                  onChange={(e) => setChannelInApp(e.target.checked)}
                  className="rounded border-[#E2E8F0] text-[#D9822B] focus:ring-[#D9822B]"
                />
                In-App Notification
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Publishing
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPublishMode('now')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                    publishMode === 'now'
                      ? 'bg-[#FEF3C7] text-[#D9822B] border-[#D9822B]/30'
                      : 'bg-white text-slate-600 border-[#E2E8F0]'
                  }`}
                >
                  Publish Now
                </button>
                <button
                  type="button"
                  onClick={() => setPublishMode('schedule')}
                  className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                    publishMode === 'schedule'
                      ? 'bg-[#FEF3C7] text-[#D9822B] border-[#D9822B]/30'
                      : 'bg-white text-slate-600 border-[#E2E8F0]'
                  }`}
                >
                  Schedule
                </button>
              </div>
            </div>

            {publishMode === 'schedule' && (
              <div>
                <label
                  htmlFor="announcement-schedule-date"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  Scheduled Date
                </label>
                <input
                  id="announcement-schedule-date"
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#D9822B]"
                />
              </div>
            )}
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#D9822B] hover:bg-[#B8691D] text-white text-xs font-semibold"
            >
              {editingItem
                ? 'Save Changes'
                : publishMode === 'schedule'
                ? 'Schedule Broadcast'
                : 'Publish Announcement'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
