import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Plus,
  Radio,
  Search,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';

type EventFormat =
  | 'Live Workshop'
  | 'Mentor AMA'
  | 'Skill Hackathon'
  | 'Cohort Bootcamp';
type EventStatus = 'Upcoming' | 'Live Now' | 'Completed' | 'Cancelled';
type StatusFilter = 'All Events' | EventStatus;

interface EventAttendee {
  id: string;
  name: string;
  email: string;
  role: 'Learner' | 'Mentor';
  checkedIn: boolean;
}

interface CommunityEvent {
  id: string;
  title: string;
  skillTag: string;
  format: EventFormat;
  hostMentor: string;
  dateTimeLabel: string;
  registeredSeats: number;
  maxSeats: number;
  creditFee: number;
  status: EventStatus;
  featured: boolean;
  meetingLink: string;
  attendees: EventAttendee[];
}

const EVENT_FORMATS: EventFormat[] = [
  'Live Workshop',
  'Mentor AMA',
  'Skill Hackathon',
  'Cohort Bootcamp',
];

const HOST_MENTORS = [
  'Elena Rostova',
  'Priya Subramanian',
  'Camille Laurent',
  'Lucas Meyer',
  'Kenji Takahashi',
  'Marcus Vance',
  'Devon Brooks',
  'Sofia Chen',
];

const STATUS_FILTERS: StatusFilter[] = [
  'All Events',
  'Upcoming',
  'Live Now',
  'Completed',
  'Cancelled',
];

const SAMPLE_ATTENDEES: EventAttendee[] = [
  {
    id: 'att-1',
    name: 'Aarav Sharma',
    email: 'aarav.sharma@skillswap.com',
    role: 'Learner',
    checkedIn: true,
  },
  {
    id: 'att-2',
    name: 'Jordan Patel',
    email: 'jordan.patel@devstudio.io',
    role: 'Learner',
    checkedIn: true,
  },
  {
    id: 'att-3',
    name: 'Mei-Ling Zhou',
    email: 'meiling.z@productcraft.co',
    role: 'Learner',
    checkedIn: false,
  },
  {
    id: 'att-4',
    name: 'Samira Haddad',
    email: 'samira@lingomail.org',
    role: 'Learner',
    checkedIn: false,
  },
  {
    id: 'att-5',
    name: 'Liam O’Connor',
    email: 'liam.oconnor@cloudops.ie',
    role: 'Mentor',
    checkedIn: true,
  },
];

const INITIAL_EVENTS: CommunityEvent[] = [
  {
    id: 'evt-101',
    title: 'React & TypeScript Architecture AMA',
    skillTag: 'TypeScript',
    format: 'Mentor AMA',
    hostMentor: 'Elena Rostova',
    dateTimeLabel: 'Dec 11, 2026 • 6:00 PM IST',
    registeredSeats: 42,
    maxSeats: 50,
    creditFee: 0,
    status: 'Upcoming',
    featured: true,
    meetingLink: 'https://meet.skillswap.com/ama-react-ts',
    attendees: SAMPLE_ATTENDEES,
  },
  {
    id: 'evt-102',
    title: 'Full-Stack GraphQL & Postgres Workshop',
    skillTag: 'Backend Engineering',
    format: 'Live Workshop',
    hostMentor: 'Priya Subramanian',
    dateTimeLabel: 'Dec 12, 2026 • 4:30 PM IST',
    registeredSeats: 74,
    maxSeats: 80,
    creditFee: 15,
    status: 'Upcoming',
    featured: false,
    meetingLink: 'https://meet.skillswap.com/graphql-workshop',
    attendees: SAMPLE_ATTENDEES.slice(0, 4),
  },
  {
    id: 'evt-103',
    title: 'Weekend Design Systems Hackathon',
    skillTag: 'Figma & UI',
    format: 'Skill Hackathon',
    hostMentor: 'Camille Laurent',
    dateTimeLabel: 'Dec 14, 2026 • 10:00 AM IST',
    registeredSeats: 96,
    maxSeats: 100,
    creditFee: 0,
    status: 'Upcoming',
    featured: false,
    meetingLink: 'https://meet.skillswap.com/design-hackathon',
    attendees: SAMPLE_ATTENDEES.slice(1, 5),
  },
  {
    id: 'evt-104',
    title: '4-Week AI Engineering Cohort Bootcamp',
    skillTag: 'Machine Learning',
    format: 'Cohort Bootcamp',
    hostMentor: 'Lucas Meyer',
    dateTimeLabel: 'Dec 16, 2026 • 7:00 PM IST',
    registeredSeats: 58,
    maxSeats: 60,
    creditFee: 30,
    status: 'Upcoming',
    featured: false,
    meetingLink: 'https://meet.skillswap.com/ai-cohort',
    attendees: SAMPLE_ATTENDEES.slice(0, 3),
  },
  {
    id: 'evt-105',
    title: 'Japanese Business Fluency Intensive',
    skillTag: 'Languages',
    format: 'Live Workshop',
    hostMentor: 'Kenji Takahashi',
    dateTimeLabel: 'Dec 18, 2026 • 5:30 PM IST',
    registeredSeats: 35,
    maxSeats: 40,
    creditFee: 10,
    status: 'Upcoming',
    featured: false,
    meetingLink: 'https://meet.skillswap.com/japanese-intensive',
    attendees: SAMPLE_ATTENDEES.slice(0, 4),
  },
  {
    id: 'evt-106',
    title: 'SaaS Unit Economics Founder AMA',
    skillTag: 'Finance & Strategy',
    format: 'Mentor AMA',
    hostMentor: 'Marcus Vance',
    dateTimeLabel: 'Dec 20, 2026 • 8:00 PM IST',
    registeredSeats: 45,
    maxSeats: 50,
    creditFee: 0,
    status: 'Upcoming',
    featured: false,
    meetingLink: 'https://meet.skillswap.com/saas-ama',
    attendees: SAMPLE_ATTENDEES,
  },
  {
    id: 'evt-107',
    title: 'Kubernetes Zero-Downtime Lab',
    skillTag: 'DevOps & SRE',
    format: 'Live Workshop',
    hostMentor: 'Devon Brooks',
    dateTimeLabel: 'Dec 9, 2026 • Live Now',
    registeredSeats: 62,
    maxSeats: 75,
    creditFee: 15,
    status: 'Live Now',
    featured: false,
    meetingLink: 'https://meet.skillswap.com/k8s-live-lab',
    attendees: SAMPLE_ATTENDEES,
  },
  {
    id: 'evt-108',
    title: 'Figma Tokens & Accessibility Clinic',
    skillTag: 'Design Systems',
    format: 'Live Workshop',
    hostMentor: 'Sofia Chen',
    dateTimeLabel: 'Dec 4, 2026 • 6:00 PM IST',
    registeredSeats: 73,
    maxSeats: 75,
    creditFee: 0,
    status: 'Completed',
    featured: false,
    meetingLink: 'https://meet.skillswap.com/figma-a11y',
    attendees: SAMPLE_ATTENDEES,
  },
  {
    id: 'evt-109',
    title: 'Artisan Sourdough Live Bake-Along',
    skillTag: 'Culinary',
    format: 'Live Workshop',
    hostMentor: 'Clara Lindqvist',
    dateTimeLabel: 'Dec 2, 2026 • 5:00 PM IST',
    registeredSeats: 0,
    maxSeats: 40,
    creditFee: 10,
    status: 'Cancelled',
    featured: false,
    meetingLink: 'https://meet.skillswap.com/sourdough-bake',
    attendees: [],
  },
];

const FORMAT_BADGE_MAP: Record<EventFormat, string> = {
  'Live Workshop': 'border-amber-200 bg-[#FEF3C7] text-[#B45309]',
  'Mentor AMA': 'border-sky-200 bg-sky-50 text-sky-700',
  'Skill Hackathon': 'border-violet-200 bg-violet-50 text-violet-700',
  'Cohort Bootcamp': 'border-teal-200 bg-teal-50 text-teal-700',
};

const STATUS_STYLE_MAP: Record<
  EventStatus,
  { badge: string; icon: React.ComponentType<{ className?: string }> }
> = {
  Upcoming: {
    badge: 'border-amber-200 bg-amber-50 text-[#B45309]',
    icon: Clock,
  },
  'Live Now': {
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    icon: Radio,
  },
  Completed: {
    badge: 'border-slate-200 bg-slate-100 text-slate-700',
    icon: CheckCircle2,
  },
  Cancelled: {
    badge: 'border-rose-200 bg-rose-50 text-rose-700',
    icon: XCircle,
  },
};

export const AdminEventsPage: React.FC = () => {
  const toast = useToast();

  const [events, setEvents] = useState<CommunityEvent[]>(INITIAL_EVENTS);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All Events');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  // Create Event Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<EventFormat>('Live Workshop');
  const [newHostMentor, setNewHostMentor] = useState(HOST_MENTORS[0]);
  const [newDateTime, setNewDateTime] = useState('2026-12-22T18:00');
  const [newMaxSeats, setNewMaxSeats] = useState('50');
  const [newCreditFee, setNewCreditFee] = useState('0');
  const [newMeetingLink, setNewMeetingLink] = useState(
    'https://meet.skillswap.com/workshop-room'
  );

  const selectedEvent = useMemo(
    () => events.find((evt) => evt.id === selectedEventId) ?? null,
    [events, selectedEventId]
  );

  useEffect(() => {
    if (!selectedEventId) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedEventId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedEventId]);

  const metrics = useMemo(() => {
    const upcomingCount = events.filter((e) => e.status === 'Upcoming').length;
    const totalRegistered = events.reduce((acc, e) => acc + e.registeredSeats, 0);
    const featuredEvent =
      events.find((e) => e.featured) ??
      events.find((e) => e.status === 'Upcoming') ??
      events[0];
    return {
      upcomingCount,
      totalRegistered,
      featuredTitle: featuredEvent?.title ?? 'No Featured Event',
    };
  }, [events]);

  const filteredEvents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return events.filter((evt) => {
      if (statusFilter !== 'All Events' && evt.status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      return (
        evt.title.toLowerCase().includes(query) ||
        evt.hostMentor.toLowerCase().includes(query) ||
        evt.skillTag.toLowerCase().includes(query) ||
        evt.format.toLowerCase().includes(query)
      );
    });
  }, [events, statusFilter, searchQuery]);

  const handleCreateEvent = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newTitle.trim()) {
      toast.warning('Please enter an Event Title.');
      return;
    }

    const parsedSeats = Math.max(5, Number(newMaxSeats) || 50);
    const parsedFee = Math.max(0, Number(newCreditFee) || 0);

    const formattedDate = newDateTime
      ? new Date(newDateTime).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : 'Dec 22, 2026';

    const created: CommunityEvent = {
      id: `evt-${Date.now()}`,
      title: newTitle.trim(),
      skillTag: newCategory === 'Mentor AMA' ? 'Career & Architecture' : 'Skill Exchange',
      format: newCategory,
      hostMentor: newHostMentor,
      dateTimeLabel: `${formattedDate} • 6:00 PM IST`,
      registeredSeats: 0,
      maxSeats: parsedSeats,
      creditFee: parsedFee,
      status: 'Upcoming',
      featured: false,
      meetingLink: newMeetingLink.trim() || 'https://meet.skillswap.com/live',
      attendees: SAMPLE_ATTENDEES.slice(0, 2),
    };

    setEvents((prev) => [created, ...prev]);
    setCreateModalOpen(false);
    setNewTitle('');
    toast.success(`Scheduled "${created.title}" hosted by ${created.hostMentor}.`, 'Event Created');
  };

  const handleToggleFeature = (evt: CommunityEvent) => {
    const nextFeatured = !evt.featured;
    setEvents((prev) =>
      prev.map((item) => {
        if (item.id === evt.id) return { ...item, featured: nextFeatured };
        return nextFeatured ? { ...item, featured: false } : item;
      })
    );
    toast.info(
      nextFeatured
        ? `"${evt.title}" is now the Featured Event Spotlight.`
        : `Removed "${evt.title}" from featured spotlight.`
    );
  };

  const handleCancelEvent = (evt: CommunityEvent) => {
    if (evt.status === 'Cancelled') return;
    setEvents((prev) =>
      prev.map((item) =>
        item.id === evt.id
          ? { ...item, status: 'Cancelled', featured: false }
          : item
      )
    );
    toast.warning(
      `Cancelled "${evt.title}". Registered learners will receive credit refunds automatically.`,
      'Event Cancelled'
    );
  };

  const handleToggleAttendeeCheckIn = (attendeeId: string) => {
    if (!selectedEvent) return;
    setEvents((prev) =>
      prev.map((evt) =>
        evt.id === selectedEvent.id
          ? {
              ...evt,
              attendees: evt.attendees.map((att) =>
                att.id === attendeeId ? { ...att, checkedIn: !att.checkedIn } : att
              ),
            }
          : evt
      )
    );
  };

  const handleSendReminderBlast = () => {
    if (!selectedEvent) return;
    toast.success(
      `Sent reminder blast to ${selectedEvent.registeredSeats} registered learner(s) for "${selectedEvent.title}".`,
      'Reminder Blast Sent'
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <AdminHeader
        title="Community Events & Workshops"
        subtitle="Organize live group workshops, skill hackathons, mentor AMAs, and cohort bootcamps"
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Page Header & Top Action Bar */}
        <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D9822B] ring-1 ring-amber-200/70">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
                Community Events &amp; Workshops
              </h1>
              <p className="text-sm text-slate-500">
                Organize live group workshops, skill hackathons, mentor AMAs, and cohort bootcamps
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-[#D9822B] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-[#D9822B]/25 transition-colors hover:bg-[#c27222] sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            Create Event
          </button>
        </section>

        {/* Summary Metric Strip (4 compact cards) */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex items-center gap-3.5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D9822B]">
              <CalendarPlus className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-bold text-[#0F172A]">
                {metrics.upcomingCount}
              </p>
              <p className="text-xs font-medium text-slate-500">Upcoming Events</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D9822B]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-bold text-[#0F172A]">
                {metrics.totalRegistered}
              </p>
              <p className="text-xs font-medium text-slate-500">
                Total Registered Learners
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xl font-bold text-[#0F172A]">84%</p>
              <p className="text-xs font-medium text-slate-500">
                Avg Attendance Rate
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-xl border border-amber-200 bg-[#FFFFFF] p-4 shadow-xs">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D9822B]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#0F172A]">
                {metrics.featuredTitle}
              </p>
              <p className="text-xs font-medium text-[#B45309]">
                Featured Event Spotlight
              </p>
            </div>
          </div>
        </section>

        {/* Filter & View Controls */}
        <section className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_FILTERS.map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#D9822B] text-white shadow-xs'
                      : 'border border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                  }`}
                >
                  {status}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by event title, host mentor, or skill tag..."
              aria-label="Search community events"
              className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#D9822B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
            />
          </div>
        </section>

        {/* Events Management Table */}
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Event Title &amp; Skill Tag
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Format
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Host Mentor
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Date &amp; Time
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Seat Capacity
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Credit Fee
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredEvents.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-xs text-slate-500">
                      No community events match your selected status or search query.
                    </td>
                  </tr>
                ) : (
                  filteredEvents.map((evt) => {
                    const statusStyle = STATUS_STYLE_MAP[evt.status];
                    const StatusIcon = statusStyle.icon;
                    const occupancyPct = Math.min(
                      100,
                      Math.round((evt.registeredSeats / Math.max(1, evt.maxSeats)) * 100)
                    );

                    return (
                      <tr key={evt.id} className="hover:bg-slate-50/80">
                        {/* Event Title & Skill Tag */}
                        <td className="px-5 py-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              {evt.featured && (
                                <Star className="h-3.5 w-3.5 shrink-0 fill-[#D9822B] text-[#D9822B]" />
                              )}
                              <span className="font-semibold text-[#0F172A]">
                                {evt.title}
                              </span>
                            </div>
                            <span className="inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              {evt.skillTag}
                            </span>
                          </div>
                        </td>

                        {/* Format Badge */}
                        <td className="whitespace-nowrap px-5 py-4">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${FORMAT_BADGE_MAP[evt.format]}`}
                          >
                            {evt.format}
                          </span>
                        </td>

                        {/* Host Mentor */}
                        <td className="whitespace-nowrap px-5 py-4 text-xs font-semibold text-[#0F172A]">
                          {evt.hostMentor}
                        </td>

                        {/* Date & Time */}
                        <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-600">
                          {evt.dateTimeLabel}
                        </td>

                        {/* Seat Capacity Progress Bar */}
                        <td className="px-5 py-4">
                          <div className="w-32 space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                              <span>
                                {evt.registeredSeats} / {evt.maxSeats} seats
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-[#D9822B]"
                                style={{ width: `${occupancyPct}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Credit Fee */}
                        <td className="whitespace-nowrap px-5 py-4">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-xs font-semibold ${
                              evt.creditFee === 0
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-[#B45309]'
                            }`}
                          >
                            {evt.creditFee === 0 ? 'Free' : `${evt.creditFee} Credits`}
                          </span>
                        </td>

                        {/* Status */}
                        <td className="whitespace-nowrap px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyle.badge}`}
                          >
                            <StatusIcon className="h-3.5 w-3.5" />
                            {evt.status}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="whitespace-nowrap px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedEventId(evt.id)}
                              className="rounded-lg border border-[#D9822B]/30 bg-[#FEF3C7]/60 px-2.5 py-1.5 text-xs font-semibold text-[#B45309] transition-colors hover:bg-[#D9822B] hover:text-white"
                            >
                              Manage Attendees
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleFeature(evt)}
                              className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#D9822B] hover:text-[#D9822B]"
                            >
                              {evt.featured ? 'Unfeature' : 'Feature'}
                            </button>
                            {evt.status !== 'Cancelled' &&
                              evt.status !== 'Completed' && (
                                <button
                                  type="button"
                                  onClick={() => handleCancelEvent(evt)}
                                  className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-600 hover:text-white"
                                >
                                  Cancel Event
                                </button>
                              )}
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
      </main>

      {/* Slide-Over Attendee Drawer */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/45 backdrop-blur-[1px]"
          onClick={() => setSelectedEventId(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="attendees-drawer-title"
        >
          <aside
            className="flex h-full w-full max-w-lg flex-col border-l border-[#E2E8F0] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-5">
              <div className="min-w-0">
                <h2
                  id="attendees-drawer-title"
                  className="truncate text-base font-bold text-[#0F172A]"
                >
                  {selectedEvent.title}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedEvent.registeredSeats} / {selectedEvent.maxSeats} seats filled • Hosted by{' '}
                  {selectedEvent.hostMentor}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEventId(null)}
                aria-label="Close attendee management drawer"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs">
                <span className="font-medium text-slate-600">
                  Meeting Room Link
                </span>
                <a
                  href={selectedEvent.meetingLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#D9822B] hover:underline"
                >
                  Open Room
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Registered Learners &amp; Check-In
                </h3>
                <span className="text-xs text-slate-400">
                  Showing {selectedEvent.attendees.length} sample attendees
                </span>
              </div>

              {selectedEvent.attendees.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center text-xs text-slate-500">
                  No registered learners for this event.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-[#E2E8F0] bg-white">
                  {selectedEvent.attendees.map((attendee) => (
                    <div
                      key={attendee.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0F172A]">
                          {attendee.name}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {attendee.email} • {attendee.role}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleAttendeeCheckIn(attendee.id)}
                        className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                          attendee.checkedIn
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:border-[#D9822B]'
                        }`}
                      >
                        {attendee.checkedIn && <Check className="h-3 w-3" />}
                        {attendee.checkedIn ? 'Checked In' : 'Check In'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
              <button
                type="button"
                onClick={() => setSelectedEventId(null)}
                className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleSendReminderBlast}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D9822B] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#c27222]"
              >
                <BellRing className="h-3.5 w-3.5" />
                Send Reminder Blast
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Create Event Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Create Community Event"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateEvent} className="space-y-4">
          <div>
            <label
              htmlFor="event-title-input"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Event Title
            </label>
            <input
              id="event-title-input"
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Next.js App Router Live Clinic"
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="event-category-select"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Category
              </label>
              <select
                id="event-category-select"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as EventFormat)}
                className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                {EVENT_FORMATS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="event-mentor-select"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Host Mentor
              </label>
              <select
                id="event-mentor-select"
                value={newHostMentor}
                onChange={(e) => setNewHostMentor(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                {HOST_MENTORS.map((mentor) => (
                  <option key={mentor} value={mentor}>
                    {mentor}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="event-datetime"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Date &amp; Time
              </label>
              <input
                id="event-datetime"
                type="datetime-local"
                value={newDateTime}
                onChange={(e) => setNewDateTime(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 text-xs text-[#0F172A]"
              />
            </div>
            <div>
              <label
                htmlFor="event-max-seats"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Max Seats
              </label>
              <input
                id="event-max-seats"
                type="number"
                min={5}
                value={newMaxSeats}
                onChange={(e) => setNewMaxSeats(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
              />
            </div>
            <div>
              <label
                htmlFor="event-credit-fee"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Credit Entry Fee
              </label>
              <input
                id="event-credit-fee"
                type="number"
                min={0}
                value={newCreditFee}
                onChange={(e) => setNewCreditFee(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="event-meeting-link"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Meeting Link
            </label>
            <input
              id="event-meeting-link"
              type="url"
              value={newMeetingLink}
              onChange={(e) => setNewMeetingLink(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateModalOpen(false)}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#D9822B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#c27222]"
            >
              Publish Event
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AdminEventsPage;
