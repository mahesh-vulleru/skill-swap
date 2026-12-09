import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Calendar,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Github,
  KeyRound,
  Mail,
  MessageSquare,
  Plug,
  Plus,
  RefreshCw,
  Send,
  Settings2,
  Trash2,
  Video,
  Webhook,
  X,
  XCircle,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';

type ConnectorStatus = 'Connected' | 'Disconnected';
type WebhookEventType =
  | 'session.completed'
  | 'user.suspended'
  | 'credit.adjusted'
  | 'report.created';

interface ServiceIntegration {
  id: string;
  name: string;
  description: string;
  status: ConnectorStatus;
  lastSync: string;
  environment: 'Production' | 'Sandbox';
  endpointHint: string;
  apiKeyMasked: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface OutboundWebhook {
  id: string;
  url: string;
  description: string;
  secret: string;
  events: WebhookEventType[];
  successRate: string;
  lastTriggered: string;
  active: boolean;
}

interface WebhookDeliveryLog {
  id: string;
  webhookId: string;
  endpointUrl: string;
  event: WebhookEventType;
  statusCode: 200 | 500;
  statusText: '200 OK' | '500 Error';
  durationMs: number;
  timestamp: string;
  payload: string;
}

const ALL_WEBHOOK_EVENTS: WebhookEventType[] = [
  'session.completed',
  'user.suspended',
  'credit.adjusted',
  'report.created',
];

const INITIAL_INTEGRATIONS: ServiceIntegration[] = [
  {
    id: 'int-gcal',
    name: 'Google Calendar Sync',
    description: 'Session scheduling & reminders',
    status: 'Connected',
    lastSync: '2 min ago',
    environment: 'Production',
    endpointHint: 'oauth2://googleapis.com/calendar/v3',
    apiKeyMasked: 'gcal_live_••••••••894a',
    icon: Calendar,
  },
  {
    id: 'int-zoom',
    name: 'Zoom / Video Conferencing',
    description: 'Live 1-on-1 skill swap rooms',
    status: 'Connected',
    lastSync: '5 min ago',
    environment: 'Production',
    endpointHint: 'https://api.zoom.us/v2/meetings',
    apiKeyMasked: 'zm_sdk_••••••••3c12',
    icon: Video,
  },
  {
    id: 'int-sendgrid',
    name: 'SendGrid / Email Delivery',
    description: 'Transactional notifications & digests',
    status: 'Connected',
    lastSync: '9 min ago',
    environment: 'Production',
    endpointHint: 'https://api.sendgrid.com/v3/mail/send',
    apiKeyMasked: 'SG.live_••••••••710f',
    icon: Mail,
  },
  {
    id: 'int-stripe',
    name: 'Stripe / Payment Gateway',
    description: 'Credit top-ups & payouts',
    status: 'Connected',
    lastSync: '14 min ago',
    environment: 'Production',
    endpointHint: 'https://api.stripe.com/v1/checkout',
    apiKeyMasked: 'sk_live_••••••••44b9',
    icon: CreditCard,
  },
  {
    id: 'int-github',
    name: 'GitHub / Portfolio OAuth',
    description: 'Mentor credential verification',
    status: 'Disconnected',
    lastSync: '2 days ago',
    environment: 'Sandbox',
    endpointHint: 'https://github.com/login/oauth',
    apiKeyMasked: 'gho_test_••••••••00e2',
    icon: Github,
  },
  {
    id: 'int-slack',
    name: 'Slack Admin Alerts',
    description: 'Critical moderation & system health pings',
    status: 'Connected',
    lastSync: '1 min ago',
    environment: 'Production',
    endpointHint: 'https://hooks.slack.com/services/T04/B08',
    apiKeyMasked: 'xoxb_live_••••••••92d1',
    icon: MessageSquare,
  },
];

const INITIAL_WEBHOOKS: OutboundWebhook[] = [
  {
    id: 'wh-1',
    url: 'https://analytics.skillswap.internal/hooks/events',
    description: 'Primary telemetry warehouse ingestion',
    secret: 'whsec_94f1c8a0e7d342b19a6e8f4d',
    events: ['session.completed', 'credit.adjusted'],
    successRate: '99.4%',
    lastTriggered: '4 min ago',
    active: true,
  },
  {
    id: 'wh-2',
    url: 'https://trust.skillswap.internal/v1/moderation-sync',
    description: 'Trust & Safety automated escalation pipeline',
    secret: 'whsec_31b7d2c4f8a910e56d2c1b7a',
    events: ['user.suspended', 'report.created'],
    successRate: '97.8%',
    lastTriggered: '18 min ago',
    active: true,
  },
  {
    id: 'wh-3',
    url: 'https://billing-ops.partner-erp.io/webhooks/credits',
    description: 'Monthly finance ledger reconciliation hook',
    secret: 'whsec_77e4a9b2c1d865f30e9a4c11',
    events: ['credit.adjusted', 'session.completed'],
    successRate: '95.2%',
    lastTriggered: '1 hour ago',
    active: false,
  },
];

const INITIAL_DELIVERY_LOGS: WebhookDeliveryLog[] = [
  {
    id: 'del-501',
    webhookId: 'wh-1',
    endpointUrl: 'https://analytics.skillswap.internal/hooks/events',
    event: 'session.completed',
    statusCode: 200,
    statusText: '200 OK',
    durationMs: 124,
    timestamp: 'Dec 9, 2026 • 11:58 AM',
    payload: JSON.stringify(
      {
        id: 'evt_894201',
        event: 'session.completed',
        sessionId: 'SES-4829',
        mentorId: 'usr_1042',
        learnerId: 'usr_3891',
        creditsReleased: 45,
      },
      null,
      2
    ),
  },
  {
    id: 'del-502',
    webhookId: 'wh-2',
    endpointUrl: 'https://trust.skillswap.internal/v1/moderation-sync',
    event: 'report.created',
    statusCode: 500,
    statusText: '500 Error',
    durationMs: 1840,
    timestamp: 'Dec 9, 2026 • 11:42 AM',
    payload: JSON.stringify(
      {
        id: 'evt_894187',
        event: 'report.created',
        reportId: 'RPT-2091',
        severity: 'high',
        targetUserId: 'usr_4287',
      },
      null,
      2
    ),
  },
  {
    id: 'del-503',
    webhookId: 'wh-3',
    endpointUrl: 'https://billing-ops.partner-erp.io/webhooks/credits',
    event: 'credit.adjusted',
    statusCode: 500,
    statusText: '500 Error',
    durationMs: 2410,
    timestamp: 'Dec 9, 2026 • 11:04 AM',
    payload: JSON.stringify(
      {
        id: 'evt_894110',
        event: 'credit.adjusted',
        userId: 'usr_2910',
        delta: 25,
        reason: 'Session dispute refund',
      },
      null,
      2
    ),
  },
  {
    id: 'del-504',
    webhookId: 'wh-2',
    endpointUrl: 'https://trust.skillswap.internal/v1/moderation-sync',
    event: 'user.suspended',
    statusCode: 200,
    statusText: '200 OK',
    durationMs: 98,
    timestamp: 'Dec 9, 2026 • 10:15 AM',
    payload: JSON.stringify(
      {
        id: 'evt_894044',
        event: 'user.suspended',
        userId: 'usr_4287',
        durationDays: 3,
        moderator: 'admin@skillswap.com',
      },
      null,
      2
    ),
  },
];

function maskSecret(secret: string): string {
  if (secret.length <= 10) return '••••••••••';
  return `${secret.slice(0, 8)}••••••••${secret.slice(-4)}`;
}

export const AdminIntegrationsPage: React.FC = () => {
  const toast = useToast();

  const [integrations, setIntegrations] =
    useState<ServiceIntegration[]>(INITIAL_INTEGRATIONS);
  const [webhooks, setWebhooks] = useState<OutboundWebhook[]>(INITIAL_WEBHOOKS);
  const [deliveryLogs, setDeliveryLogs] =
    useState<WebhookDeliveryLog[]>(INITIAL_DELIVERY_LOGS);

  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, boolean>>({});
  const [selectedLogId, setSelectedLogId] = useState<string | null>(
    INITIAL_DELIVERY_LOGS[0].id
  );
  const [logsDrawerOpen, setLogsDrawerOpen] = useState<boolean>(false);

  // Add Webhook Modal State
  const [addWebhookOpen, setAddWebhookOpen] = useState<boolean>(false);
  const [newWebhookUrl, setNewWebhookUrl] = useState('');
  const [newWebhookDesc, setNewWebhookDesc] = useState('');
  const [newWebhookEvents, setNewWebhookEvents] = useState<WebhookEventType[]>([
    'session.completed',
    'report.created',
  ]);

  // Configure Service Modal State
  const [editingIntegration, setEditingIntegration] =
    useState<ServiceIntegration | null>(null);
  const [configEndpoint, setConfigEndpoint] = useState('');
  const [configEnvironment, setConfigEnvironment] =
    useState<'Production' | 'Sandbox'>('Production');
  const [configStatus, setConfigStatus] = useState<ConnectorStatus>('Connected');

  useEffect(() => {
    if (!logsDrawerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLogsDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [logsDrawerOpen]);

  const activeLog =
    deliveryLogs.find((log) => log.id === selectedLogId) ?? deliveryLogs[0] ?? null;

  const openConfigureModal = (integration: ServiceIntegration) => {
    setEditingIntegration(integration);
    setConfigEndpoint(integration.endpointHint);
    setConfigEnvironment(integration.environment);
    setConfigStatus(integration.status);
  };

  const handleSaveIntegrationConfig = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingIntegration) return;

    setIntegrations((prev) =>
      prev.map((item) =>
        item.id === editingIntegration.id
          ? {
              ...item,
              endpointHint: configEndpoint.trim() || item.endpointHint,
              environment: configEnvironment,
              status: configStatus,
              lastSync: configStatus === 'Connected' ? 'Just now' : item.lastSync,
            }
          : item
      )
    );
    toast.success(
      `${editingIntegration.name} updated (${configStatus} • ${configEnvironment}).`,
      'Connector Saved'
    );
    setEditingIntegration(null);
  };

  const handleToggleEventCheckbox = (eventName: WebhookEventType) => {
    setNewWebhookEvents((prev) =>
      prev.includes(eventName)
        ? prev.filter((item) => item !== eventName)
        : [...prev, eventName]
    );
  };

  const handleCreateWebhook = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedUrl = newWebhookUrl.trim();
    if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
      toast.warning('Please enter a valid http:// or https:// webhook endpoint URL.');
      return;
    }
    if (newWebhookEvents.length === 0) {
      toast.warning('Select at least one subscribed event type.');
      return;
    }

    const created: OutboundWebhook = {
      id: `wh-${Date.now()}`,
      url: trimmedUrl,
      description: newWebhookDesc.trim() || 'Custom outbound webhook endpoint',
      secret: `whsec_${Math.random().toString(36).slice(2, 12)}f8a2`,
      events: newWebhookEvents,
      successRate: '100.0%',
      lastTriggered: 'Never',
      active: true,
    };

    setWebhooks((prev) => [created, ...prev]);
    setAddWebhookOpen(false);
    setNewWebhookUrl('');
    setNewWebhookDesc('');
    setNewWebhookEvents(['session.completed', 'report.created']);
    toast.success(`Registered outbound webhook for ${trimmedUrl}.`, 'Webhook Created');
  };

  const handleToggleSecret = (webhookId: string) => {
    setRevealedSecrets((prev) => ({ ...prev, [webhookId]: !prev[webhookId] }));
  };

  const handleToggleWebhookActive = (webhook: OutboundWebhook) => {
    const nextActive = !webhook.active;
    setWebhooks((prev) =>
      prev.map((item) =>
        item.id === webhook.id ? { ...item, active: nextActive } : item
      )
    );
    toast.info(
      `Webhook ${webhook.url} is now ${nextActive ? 'Active' : 'Paused'}.`,
      nextActive ? 'Webhook Enabled' : 'Webhook Paused'
    );
  };

  const handleTestPing = (webhook: OutboundWebhook) => {
    const pingEvent = webhook.events[0] ?? 'session.completed';
    const newLog: WebhookDeliveryLog = {
      id: `del-${Date.now()}`,
      webhookId: webhook.id,
      endpointUrl: webhook.url,
      event: pingEvent,
      statusCode: 200,
      statusText: '200 OK',
      durationMs: 112,
      timestamp: 'Just now',
      payload: JSON.stringify(
        {
          id: `evt_ping_${Math.floor(1000 + Math.random() * 9000)}`,
          event: pingEvent,
          testPing: true,
          dispatchedBy: 'admin@skillswap.com',
        },
        null,
        2
      ),
    };

    setWebhooks((prev) =>
      prev.map((item) =>
        item.id === webhook.id ? { ...item, lastTriggered: 'Just now' } : item
      )
    );
    setDeliveryLogs((prev) => [newLog, ...prev]);
    setSelectedLogId(newLog.id);
    toast.success(`Test ping to ${webhook.url} returned 200 OK (112ms).`, 'Ping Succeeded');
  };

  const handleDeleteWebhook = (webhook: OutboundWebhook) => {
    setWebhooks((prev) => prev.filter((item) => item.id !== webhook.id));
    toast.error(`Removed webhook endpoint ${webhook.url}.`, 'Webhook Deleted');
  };

  const handleRetryDelivery = (log: WebhookDeliveryLog) => {
    setDeliveryLogs((prev) =>
      prev.map((item) =>
        item.id === log.id
          ? {
              ...item,
              statusCode: 200,
              statusText: '200 OK',
              durationMs: 138,
              timestamp: 'Retried just now',
            }
          : item
      )
    );
    toast.success(
      `Retried ${log.event} delivery to ${log.endpointUrl} — received 200 OK.`,
      'Delivery Succeeded'
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <AdminHeader
        title="Integrations & Webhooks"
        subtitle="Manage third-party video, calendar, email, and payment connectors along with outbound event webhooks"
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Page Header & Top Action Bar */}
        <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D9822B] ring-1 ring-amber-200/70">
              <Plug className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
                Integrations &amp; Webhooks
              </h1>
              <p className="text-sm text-slate-500">
                Manage third-party video, calendar, email, and payment connectors along with outbound event webhooks
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setLogsDrawerOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#0F172A] shadow-xs transition-colors hover:border-[#D9822B] hover:text-[#D9822B]"
            >
              <Activity className="h-4 w-4 text-[#D9822B]" />
              Delivery Logs Drawer
            </button>
            <button
              type="button"
              onClick={() => setAddWebhookOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#D9822B] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-[#D9822B]/25 transition-colors hover:bg-[#c27222]"
            >
              <Plus className="h-4 w-4" />
              Add Webhook Endpoint
            </button>
          </div>
        </section>

        {/* Connected Services Grid (6 cards) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0F172A]">Connected Services</h2>
            <span className="text-xs font-medium text-slate-500">
              {integrations.filter((i) => i.status === 'Connected').length} of{' '}
              {integrations.length} connectors active
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {integrations.map((service) => {
              const Icon = service.icon;
              const isConnected = service.status === 'Connected';
              return (
                <div
                  key={service.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs transition-shadow hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D9822B] ring-1 ring-amber-200/60">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-[#0F172A]">
                          {service.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {service.description}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        isConnected
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-slate-300 bg-slate-100 text-slate-600'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isConnected ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}
                      />
                      {service.status}
                    </span>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5">
                    <div className="text-xs text-slate-500">
                      Last sync:{' '}
                      <span className="font-semibold text-[#0F172A]">
                        {service.lastSync}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openConfigureModal(service)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#D9822B] hover:bg-[#FEF3C7]/40 hover:text-[#B45309]"
                    >
                      <Settings2 className="h-3.5 w-3.5 text-[#D9822B]" />
                      Configure
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Outbound Webhooks Table */}
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs">
          <div className="flex flex-col gap-2 border-b border-[#E2E8F0] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FEF3C7] text-[#D9822B]">
                <Webhook className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  Outbound Webhooks
                </h2>
                <p className="text-xs text-slate-500">
                  Real-time signed JSON event callbacks dispatched on platform state transitions
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-slate-600">
              <Bell className="h-3.5 w-3.5 text-[#D9822B]" />
              {webhooks.length} Registered Endpoints
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Endpoint URL &amp; Signing Secret
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Subscribed Events
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Delivery Success Rate
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Last Triggered
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Active
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {webhooks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-xs text-slate-500">
                      No outbound webhook endpoints configured. Click &ldquo;+ Add Webhook Endpoint&rdquo; to register one.
                    </td>
                  </tr>
                ) : (
                  webhooks.map((hook) => {
                    const isRevealed = Boolean(revealedSecrets[hook.id]);
                    return (
                      <tr key={hook.id} className="hover:bg-slate-50/75">
                        {/* Endpoint URL + masked secret toggle */}
                        <td className="px-5 py-4">
                          <p className="font-mono text-xs font-semibold text-[#0F172A]">
                            {hook.url}
                          </p>
                          <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                            <KeyRound className="h-3 w-3 text-slate-400" />
                            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                              {isRevealed ? hook.secret : maskSecret(hook.secret)}
                            </code>
                            <button
                              type="button"
                              onClick={() => handleToggleSecret(hook.id)}
                              aria-label={
                                isRevealed ? 'Hide signing secret' : 'Reveal signing secret'
                              }
                              className="inline-flex items-center gap-1 font-semibold text-[#D9822B] hover:underline"
                            >
                              {isRevealed ? (
                                <>
                                  <EyeOff className="h-3 w-3" />
                                  Hide
                                </>
                              ) : (
                                <>
                                  <Eye className="h-3 w-3" />
                                  Reveal
                                </>
                              )}
                            </button>
                          </div>
                        </td>

                        {/* Subscribed Events */}
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap gap-1.5">
                            {hook.events.map((evt) => (
                              <span
                                key={evt}
                                className="inline-flex rounded-md border border-amber-200/80 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#B45309]"
                              >
                                {evt}
                              </span>
                            ))}
                          </div>
                        </td>

                        {/* Delivery Success Rate */}
                        <td className="whitespace-nowrap px-5 py-4">
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {hook.successRate}
                          </span>
                        </td>

                        {/* Last Triggered */}
                        <td className="whitespace-nowrap px-5 py-4 text-xs font-medium text-slate-600">
                          {hook.lastTriggered}
                        </td>

                        {/* Active Toggle Switch */}
                        <td className="whitespace-nowrap px-5 py-4">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={hook.active}
                            aria-label={`Toggle ${hook.url} active state`}
                            onClick={() => handleToggleWebhookActive(hook)}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                              hook.active ? 'bg-[#D9822B]' : 'bg-slate-200'
                            }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ${
                                hook.active ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </td>

                        {/* Actions */}
                        <td className="whitespace-nowrap px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleTestPing(hook)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9822B]/30 bg-[#FEF3C7]/60 px-3 py-1.5 text-xs font-semibold text-[#B45309] transition-colors hover:bg-[#D9822B] hover:text-white"
                            >
                              <Send className="h-3 w-3" />
                              Test Ping
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteWebhook(hook)}
                              aria-label={`Delete webhook ${hook.url}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-600 hover:text-white"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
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

        {/* Recent Webhook Delivery Logs Panel */}
        <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs overflow-hidden">
          <div className="flex flex-col gap-2 border-b border-[#E2E8F0] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Recent Webhook Delivery Logs
              </h2>
              <p className="text-xs text-slate-500">
                Inspect HTTP delivery responses, event payloads, and retry failed dispatches
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLogsDrawerOpen(true)}
              className="self-start rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#D9822B] hover:text-[#D9822B] sm:self-auto"
            >
              Open Inspector Drawer
            </button>
          </div>

          <div className="grid grid-cols-1 divide-y divide-[#E2E8F0] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* Delivery List */}
            <div className="lg:col-span-7 divide-y divide-slate-100">
              {deliveryLogs.map((log) => {
                const isSelected = activeLog?.id === log.id;
                const isSuccess = log.statusCode === 200;
                return (
                  <div
                    key={log.id}
                    onClick={() => setSelectedLogId(log.id)}
                    className={`flex cursor-pointer flex-col gap-2 px-5 py-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                      isSelected ? 'bg-[#FEF3C7]/35' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                            isSuccess
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-rose-200 bg-rose-50 text-rose-700'
                          }`}
                        >
                          {isSuccess ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <XCircle className="h-3 w-3" />
                          )}
                          {log.statusText}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0F172A]">
                          {log.event}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {log.durationMs}ms
                        </span>
                      </div>
                      <p className="truncate font-mono text-xs text-slate-600">
                        {log.endpointUrl}
                      </p>
                      <p className="text-[11px] text-slate-400">{log.timestamp}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {!isSuccess && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRetryDelivery(log);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#D9822B] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#c27222]"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Retry Delivery
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedLogId(log.id);
                          setLogsDrawerOpen(true);
                        }}
                        className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#D9822B] hover:text-[#D9822B]"
                      >
                        Payload
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Event Payload Preview */}
            <div className="bg-[#F8FAFC] p-5 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Event Payload Preview
                </h3>
                {activeLog && (
                  <span className="font-mono text-[11px] font-semibold text-[#B45309]">
                    {activeLog.event}
                  </span>
                )}
              </div>
              {activeLog ? (
                <pre className="mt-3 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-[#0F172A] p-4 font-mono text-xs leading-relaxed text-amber-100">
                  {activeLog.payload}
                </pre>
              ) : (
                <p className="mt-3 text-xs text-slate-500">
                  Select a delivery log to inspect its JSON payload.
                </p>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Add Webhook Endpoint Modal */}
      <Modal
        isOpen={addWebhookOpen}
        onClose={() => setAddWebhookOpen(false)}
        title="Add Webhook Endpoint"
      >
        <form onSubmit={handleCreateWebhook} className="space-y-4">
          <div>
            <label
              htmlFor="webhook-url"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Endpoint URL
            </label>
            <input
              id="webhook-url"
              type="url"
              required
              value={newWebhookUrl}
              onChange={(e) => setNewWebhookUrl(e.target.value)}
              placeholder="https://api.example.com/webhooks/skillswap"
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
            />
          </div>

          <div>
            <label
              htmlFor="webhook-desc"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Description
            </label>
            <input
              id="webhook-desc"
              type="text"
              value={newWebhookDesc}
              onChange={(e) => setNewWebhookDesc(e.target.value)}
              placeholder="Sync completed skill exchanges to BI pipeline"
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Subscribed Events
            </span>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ALL_WEBHOOK_EVENTS.map((evt) => {
                const checked = newWebhookEvents.includes(evt);
                return (
                  <label
                    key={evt}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                      checked
                        ? 'border-amber-300 bg-amber-50 text-[#B45309]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleEventCheckbox(evt)}
                      className="h-4 w-4 rounded border-slate-300 text-[#D9822B] focus:ring-[#D9822B]"
                    />
                    <span className="font-mono">{evt}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddWebhookOpen(false)}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#D9822B] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#c27222]"
            >
              Save Endpoint
            </button>
          </div>
        </form>
      </Modal>

      {/* Configure Service Modal */}
      <Modal
        isOpen={Boolean(editingIntegration)}
        onClose={() => setEditingIntegration(null)}
        title={
          editingIntegration
            ? `Configure ${editingIntegration.name}`
            : 'Configure Connector'
        }
      >
        {editingIntegration && (
          <form onSubmit={handleSaveIntegrationConfig} className="space-y-4">
            <div>
              <label
                htmlFor="service-endpoint"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Connector Endpoint / OAuth Target
              </label>
              <input
                id="service-endpoint"
                type="text"
                value={configEndpoint}
                onChange={(e) => setConfigEndpoint(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="service-env"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                >
                  Environment
                </label>
                <select
                  id="service-env"
                  value={configEnvironment}
                  onChange={(e) =>
                    setConfigEnvironment(e.target.value as 'Production' | 'Sandbox')
                  }
                  className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A]"
                >
                  <option value="Production">Production</option>
                  <option value="Sandbox">Sandbox</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="service-status"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                >
                  Connection Status
                </label>
                <select
                  id="service-status"
                  value={configStatus}
                  onChange={(e) =>
                    setConfigStatus(e.target.value as ConnectorStatus)
                  }
                  className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A]"
                >
                  <option value="Connected">Connected</option>
                  <option value="Disconnected">Disconnected</option>
                </select>
              </div>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs text-slate-500">
              Credential Token:{' '}
              <span className="font-mono font-semibold text-[#0F172A]">
                {editingIntegration.apiKeyMasked}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingIntegration(null)}
                className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#D9822B] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#c27222]"
              >
                Save Configuration
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Slide-Over Delivery Logs Drawer */}
      {logsDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/45 backdrop-blur-[1px]"
          onClick={() => setLogsDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delivery-logs-drawer-title"
        >
          <aside
            className="flex h-full w-full max-w-xl flex-col border-l border-[#E2E8F0] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
              <div>
                <h2
                  id="delivery-logs-drawer-title"
                  className="text-base font-bold text-[#0F172A]"
                >
                  Webhook Delivery Inspector
                </h2>
                <p className="text-xs text-slate-500">
                  Latest HTTP statuses, payload snapshots, and failed delivery retries
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLogsDrawerOpen(false)}
                aria-label="Close delivery logs drawer"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {deliveryLogs.map((log) => {
                const isSuccess = log.statusCode === 200;
                return (
                  <div
                    key={log.id}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                            isSuccess
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-rose-200 bg-rose-50 text-rose-700'
                          }`}
                        >
                          {log.statusText}
                        </span>
                        <span className="font-mono text-xs font-semibold text-[#0F172A]">
                          {log.event}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500">{log.timestamp}</span>
                    </div>

                    <p className="truncate font-mono text-xs text-slate-600">
                      {log.endpointUrl}
                    </p>

                    <pre className="overflow-x-auto rounded-lg bg-[#0F172A] p-3 font-mono text-xs text-amber-100">
                      {log.payload}
                    </pre>

                    {!isSuccess && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleRetryDelivery(log)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#D9822B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c27222]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Retry Delivery
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

export default AdminIntegrationsPage;
