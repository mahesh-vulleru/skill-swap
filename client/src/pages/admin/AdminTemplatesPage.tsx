import React, { useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Check,
  Code2,
  Eye,
  Mail,
  MessageSquare,
  Plus,
  Save,
  Search,
  Send,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';

type TemplateChannel = 'Email' | 'In-App Push' | 'SMS / WhatsApp';
type ChannelFilter = 'All Channels' | TemplateChannel;

interface NotificationTemplate {
  id: string;
  name: string;
  triggerEvent: string;
  channel: TemplateChannel;
  subject: string;
  body: string;
  lastUpdated: string;
  active: boolean;
}

const CHANNEL_FILTERS: ChannelFilter[] = [
  'All Channels',
  'Email',
  'In-App Push',
  'SMS / WhatsApp',
];

const DYNAMIC_VARIABLES = [
  '{{user_name}}',
  '{{mentor_name}}',
  '{{skill_title}}',
  '{{session_time}}',
  '{{credit_amount}}',
] as const;

const SAMPLE_VARIABLE_VALUES: Record<string, string> = {
  '{{user_name}}': 'Aarav Sharma',
  '{{mentor_name}}': 'Elena Rostova',
  '{{skill_title}}': 'TypeScript System Design',
  '{{session_time}}': 'Dec 10, 2026 • 4:00 PM IST',
  '{{credit_amount}}': '45 Credits',
};

const INITIAL_TEMPLATES: NotificationTemplate[] = [
  {
    id: 'tpl-welcome',
    name: 'Welcome & Onboarding',
    triggerEvent: 'user.registered',
    channel: 'Email',
    subject: 'Welcome to SkillSwap, {{user_name}} — Your {{credit_amount}} Bonus is Ready!',
    body: 'Hi {{user_name}},\n\nWelcome to SkillSwap! Your account has been credited with {{credit_amount}} to book your very first skill exchange session.\n\nExplore top mentors in {{skill_title}} and schedule a live session whenever you are ready.\n\nWarm regards,\nThe SkillSwap Team',
    lastUpdated: 'Dec 7, 2026',
    active: true,
  },
  {
    id: 'tpl-booked',
    name: 'Session Booked Confirmation',
    triggerEvent: 'session.booked',
    channel: 'Email',
    subject: 'Confirmed: {{skill_title}} with {{mentor_name}} at {{session_time}}',
    body: 'Hello {{user_name}},\n\nYour upcoming session for {{skill_title}} with {{mentor_name}} is confirmed for {{session_time}}.\n\n{{credit_amount}} has been safely held in escrow and will be released upon session completion.',
    lastUpdated: 'Dec 6, 2026',
    active: true,
  },
  {
    id: 'tpl-reminder',
    name: '24-Hour Session Reminder',
    triggerEvent: 'session.reminder_24h',
    channel: 'SMS / WhatsApp',
    subject: 'Upcoming Session Tomorrow: {{skill_title}}',
    body: 'Reminder for {{user_name}}: Your SkillSwap session "{{skill_title}}" with {{mentor_name}} starts at {{session_time}}. Join from your My Sessions dashboard 5 minutes early.',
    lastUpdated: 'Dec 5, 2026',
    active: true,
  },
  {
    id: 'tpl-escrow',
    name: 'Escrow Credits Released',
    triggerEvent: 'credit.escrow_released',
    channel: 'Email',
    subject: '{{credit_amount}} Released for {{skill_title}} Session',
    body: 'Great news {{mentor_name}},\n\n{{user_name}} completed the {{skill_title}} session scheduled for {{session_time}}.\n\n{{credit_amount}} has been released from escrow directly into your available wallet balance.',
    lastUpdated: 'Dec 4, 2026',
    active: true,
  },
  {
    id: 'tpl-mentor-verified',
    name: 'Mentor Verification Approved',
    triggerEvent: 'mentor.verified',
    channel: 'In-App Push',
    subject: 'Verified Mentor Badge Granted!',
    body: 'Congratulations {{mentor_name}}! Your credentials for {{skill_title}} passed review. Your Verified Mentor badge is now visible across SkillSwap search.',
    lastUpdated: 'Dec 3, 2026',
    active: true,
  },
  {
    id: 'tpl-suspension',
    name: 'Account Suspension Notice',
    triggerEvent: 'user.suspended',
    channel: 'Email',
    subject: 'Important Notice Regarding Your SkillSwap Account ({{user_name}})',
    body: 'Hello {{user_name}},\n\nFollowing a Trust & Safety review, temporary restrictions have been placed on your account. Any pending escrow credits ({{credit_amount}}) remain protected during review.\n\nPlease reply via Support Desk to appeal.',
    lastUpdated: 'Nov 30, 2026',
    active: false,
  },
];

const CHANNEL_STYLE_MAP: Record<
  TemplateChannel,
  { badge: string; icon: React.ComponentType<{ className?: string }> }
> = {
  Email: {
    badge: 'border-amber-200 bg-[#FEF3C7] text-[#B45309]',
    icon: Mail,
  },
  'In-App Push': {
    badge: 'border-sky-200 bg-sky-50 text-sky-700',
    icon: BellRing,
  },
  'SMS / WhatsApp': {
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    icon: Smartphone,
  },
};

function renderWithSampleData(text: string): string {
  let output = text;
  for (const [token, sample] of Object.entries(SAMPLE_VARIABLE_VALUES)) {
    output = output.split(token).join(sample);
  }
  return output;
}

export const AdminTemplatesPage: React.FC = () => {
  const toast = useToast();
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [templates, setTemplates] =
    useState<NotificationTemplate[]>(INITIAL_TEMPLATES);
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('All Channels');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(INITIAL_TEMPLATES[0].id);
  const [editorTab, setEditorTab] = useState<'edit' | 'preview'>('edit');

  // Editor drafts synced with selected template
  const selectedTemplate = useMemo(
    () => templates.find((item) => item.id === selectedId) ?? templates[0] ?? null,
    [templates, selectedId]
  );

  const [draftSubject, setDraftSubject] = useState(INITIAL_TEMPLATES[0].subject);
  const [draftBody, setDraftBody] = useState(INITIAL_TEMPLATES[0].body);

  // Create New Template Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTrigger, setNewTrigger] = useState('');
  const [newChannel, setNewChannel] = useState<TemplateChannel>('Email');

  const filteredTemplates = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (channelFilter !== 'All Channels' && tpl.channel !== channelFilter) {
        return false;
      }
      if (!query) return true;
      return (
        tpl.name.toLowerCase().includes(query) ||
        tpl.triggerEvent.toLowerCase().includes(query) ||
        tpl.subject.toLowerCase().includes(query)
      );
    });
  }, [templates, channelFilter, searchQuery]);

  const handleSelectTemplate = (tpl: NotificationTemplate) => {
    setSelectedId(tpl.id);
    setDraftSubject(tpl.subject);
    setDraftBody(tpl.body);
  };

  const handleToggleActive = (tpl: NotificationTemplate) => {
    const nextActive = !tpl.active;
    setTemplates((prev) =>
      prev.map((item) =>
        item.id === tpl.id ? { ...item, active: nextActive } : item
      )
    );
    toast.info(
      `"${tpl.name}" template is now ${nextActive ? 'Active' : 'Paused'}.`,
      nextActive ? 'Template Enabled' : 'Template Paused'
    );
  };

  const handleInsertVariable = (variableToken: string) => {
    const textarea = bodyTextareaRef.current;
    if (!textarea) {
      setDraftBody((prev) => `${prev}${prev.endsWith(' ') ? '' : ' '}${variableToken}`);
      setEditorTab('edit');
      return;
    }

    const start = textarea.selectionStart ?? draftBody.length;
    const end = textarea.selectionEnd ?? draftBody.length;
    const updated =
      draftBody.slice(0, start) + variableToken + draftBody.slice(end);
    setDraftBody(updated);
    setEditorTab('edit');

    window.setTimeout(() => {
      textarea.focus();
      const cursorPos = start + variableToken.length;
      textarea.setSelectionRange(cursorPos, cursorPos);
    }, 10);
  };

  const handleSaveTemplate = () => {
    if (!selectedTemplate) return;
    if (!draftSubject.trim() || !draftBody.trim()) {
      toast.warning('Both Subject Line and Message Body are required.');
      return;
    }

    setTemplates((prev) =>
      prev.map((item) =>
        item.id === selectedTemplate.id
          ? {
              ...item,
              subject: draftSubject.trim(),
              body: draftBody,
              lastUpdated: 'Just now',
            }
          : item
      )
    );
    toast.success(
      `Saved updates to "${selectedTemplate.name}" (${selectedTemplate.channel}).`,
      'Template Saved'
    );
  };

  const handleSendTestEmail = () => {
    if (!selectedTemplate) return;
    toast.success(
      `Dispatched test ${selectedTemplate.channel} using "${selectedTemplate.name}" to admin@skillswap.com.`,
      'Test Sent'
    );
  };

  const handleCreateTemplate = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newName.trim() || !newTrigger.trim()) {
      toast.warning('Please enter both Template Name and Trigger Event.');
      return;
    }
    const created: NotificationTemplate = {
      id: `tpl-${Date.now()}`,
      name: newName.trim(),
      triggerEvent: newTrigger.trim(),
      channel: newChannel,
      subject: `${newName.trim()} — {{skill_title}}`,
      body: `Hi {{user_name}},\n\nUpdate regarding {{skill_title}} scheduled at {{session_time}} ({{credit_amount}}).\n\nThanks,\nSkillSwap`,
      lastUpdated: 'Just now',
      active: true,
    };

    setTemplates((prev) => [created, ...prev]);
    handleSelectTemplate(created);
    setCreateModalOpen(false);
    setNewName('');
    setNewTrigger('');
    setNewChannel('Email');
    toast.success(`Created template "${created.name}".`, 'Template Created');
  };

  const renderedSubject = renderWithSampleData(draftSubject);
  const renderedBody = renderWithSampleData(draftBody);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <AdminHeader
        title="Notification Templates"
        subtitle="Customize automated email digests, session reminders, credit receipts, and in-app alert templates"
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Page Header & Top Action Bar */}
        <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D9822B] ring-1 ring-amber-200/70">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
                Notification Templates
              </h1>
              <p className="text-sm text-slate-500">
                Customize automated email digests, session reminders, credit receipts, and in-app alert templates
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-[#D9822B] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-[#D9822B]/25 transition-colors hover:bg-[#c27222] sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            New Template
          </button>
        </section>

        {/* Channel & Category Filter Bar */}
        <section className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {CHANNEL_FILTERS.map((channel) => {
              const isActive = channelFilter === channel;
              return (
                <button
                  key={channel}
                  type="button"
                  onClick={() => setChannelFilter(channel)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#D9822B] text-white shadow-xs'
                      : 'border border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                  }`}
                >
                  {channel}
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
              placeholder="Search templates by name or trigger event..."
              aria-label="Search notification templates"
              className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#D9822B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
            />
          </div>
        </section>

        {/* Split-View Template List & Live Variable Editor */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Pane: System Templates List */}
          <div className="lg:col-span-5 overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
              <h2 className="text-sm font-bold text-[#0F172A]">
                System Templates ({filteredTemplates.length})
              </h2>
              <span className="text-[11px] font-medium text-slate-500">
                Click a template to edit
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredTemplates.length === 0 ? (
                <div className="px-6 py-12 text-center text-xs text-slate-500">
                  No notification templates match your current filter.
                </div>
              ) : (
                filteredTemplates.map((tpl) => {
                  const isSelected = selectedTemplate?.id === tpl.id;
                  const channelMeta = CHANNEL_STYLE_MAP[tpl.channel];
                  const ChannelIcon = channelMeta.icon;

                  return (
                    <div
                      key={tpl.id}
                      onClick={() => handleSelectTemplate(tpl)}
                      className={`flex cursor-pointer items-start justify-between gap-3 border-l-4 px-5 py-4 transition-colors ${
                        isSelected
                          ? 'border-[#D9822B] bg-[#FEF3C7]/35'
                          : 'border-transparent hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#0F172A]">
                            {tpl.name}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${channelMeta.badge}`}
                          >
                            <ChannelIcon className="h-3 w-3" />
                            {tpl.channel}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                            {tpl.triggerEvent}
                          </code>
                          <span>• Updated {tpl.lastUpdated}</span>
                        </div>
                      </div>

                      {/* Active Toggle Switch */}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={tpl.active}
                        aria-label={`Toggle ${tpl.name} template`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleActive(tpl);
                        }}
                        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                          tpl.active ? 'bg-[#D9822B]' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition ${
                            tpl.active ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Pane: Interactive Template & Live Variable Editor */}
          <div className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs overflow-hidden">
            {selectedTemplate ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-[#0F172A]">
                        {selectedTemplate.name}
                      </h2>
                      <span className="rounded bg-slate-200/70 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        {selectedTemplate.triggerEvent}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Channel: <strong className="text-[#0F172A]">{selectedTemplate.channel}</strong> • Last updated {selectedTemplate.lastUpdated}
                    </p>
                  </div>

                  {/* Edit vs Live Preview Tabs */}
                  <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-1">
                    <button
                      type="button"
                      onClick={() => setEditorTab('edit')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                        editorTab === 'edit'
                          ? 'bg-[#D9822B] text-white'
                          : 'text-slate-600 hover:text-[#0F172A]'
                      }`}
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      Edit Template
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorTab('preview')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                        editorTab === 'preview'
                          ? 'bg-[#D9822B] text-white'
                          : 'text-slate-600 hover:text-[#0F172A]'
                      }`}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Live Preview
                    </button>
                  </div>
                </div>

                <div className="flex-1 p-6 space-y-5">
                  {/* Dynamic Variable Chips */}
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                      <Sparkles className="h-3.5 w-3.5 text-[#D9822B]" />
                      <span>Click to insert dynamic variable:</span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {DYNAMIC_VARIABLES.map((token) => (
                        <button
                          key={token}
                          type="button"
                          onClick={() => handleInsertVariable(token)}
                          className="rounded-lg border border-amber-200 bg-[#FEF3C7]/70 px-2.5 py-1 font-mono text-xs font-semibold text-[#B45309] transition-colors hover:bg-[#D9822B] hover:text-white"
                        >
                          {token}
                        </button>
                      ))}
                    </div>
                  </div>

                  {editorTab === 'edit' ? (
                    <div className="space-y-4">
                      <div>
                        <label
                          htmlFor="template-subject"
                          className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                        >
                          Subject Line
                        </label>
                        <input
                          id="template-subject"
                          type="text"
                          value={draftSubject}
                          onChange={(e) => setDraftSubject(e.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-medium text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="template-body"
                          className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                        >
                          Message Body
                        </label>
                        <textarea
                          ref={bodyTextareaRef}
                          id="template-body"
                          rows={9}
                          value={draftBody}
                          onChange={(e) => setDraftBody(e.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 font-mono text-xs leading-relaxed text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-4">
                      <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            Rendered Sample Preview
                          </span>
                          <h3 className="mt-0.5 text-sm font-bold text-[#0F172A]">
                            {renderedSubject}
                          </h3>
                        </div>
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Sample Data Populated
                        </span>
                      </div>
                      <div className="whitespace-pre-line rounded-xl border border-[#E2E8F0] bg-white p-4 text-sm leading-relaxed text-slate-700">
                        {renderedBody}
                      </div>
                    </div>
                  )}
                </div>

                {/* Editor Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
                  <button
                    type="button"
                    onClick={handleSendTestEmail}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#D9822B] hover:text-[#D9822B]"
                  >
                    <Send className="h-3.5 w-3.5 text-[#D9822B]" />
                    Send Test Email
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveTemplate}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#D9822B] px-5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#c27222]"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Template
                  </button>
                </div>
              </>
            ) : (
              <div className="p-10 text-center text-sm text-slate-500">
                Select a template on the left to inspect or customize it.
              </div>
            )}
          </div>
        </section>
      </main>

      {/* New Template Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Create Notification Template"
      >
        <form onSubmit={handleCreateTemplate} className="space-y-4">
          <div>
            <label
              htmlFor="new-tpl-name"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Template Name
            </label>
            <input
              id="new-tpl-name"
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Weekly Digest Summary"
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="new-tpl-trigger"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Trigger Event
            </label>
            <input
              id="new-tpl-trigger"
              type="text"
              required
              value={newTrigger}
              onChange={(e) => setNewTrigger(e.target.value)}
              placeholder="e.g., digest.weekly_sent"
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="new-tpl-channel"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Delivery Channel
            </label>
            <select
              id="new-tpl-channel"
              value={newChannel}
              onChange={(e) => setNewChannel(e.target.value as TemplateChannel)}
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-medium text-[#0F172A]"
            >
              <option value="Email">Email</option>
              <option value="In-App Push">In-App Push</option>
              <option value="SMS / WhatsApp">SMS / WhatsApp</option>
            </select>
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D9822B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#c27222]"
            >
              <Check className="h-3.5 w-3.5" />
              Create Template
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AdminTemplatesPage;
