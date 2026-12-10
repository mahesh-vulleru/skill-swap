import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  RefreshCw,
  Send,
  Settings2,
  Trash2,
  Webhook,
  XCircle,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

type IntegrationStatus = 'Connected' | 'Disconnected' | 'Error';
type WebhookEvent =
  | 'session.completed'
  | 'user.suspended'
  | 'credit.adjusted'
  | 'report.created';

interface Integration {
  id: string;
  key: string;
  name: string;
  description: string;
  endpoint: string;
  environment: 'Production' | 'Sandbox';
  status: IntegrationStatus;
  credentialConfigured: boolean;
  credentialMasked: string;
  lastHealthCheck: string | null;
  lastSync: string | null;
}

interface Webhook {
  id: string;
  url: string;
  description: string;
  events: WebhookEvent[];
  active: boolean;
  secretMasked: string;
  successRate: string;
  successCount: number;
  failureCount: number;
  lastTriggeredAt: string | null;
  createdAt: string;
}

interface Delivery {
  id: string;
  webhookId: string;
  endpointUrl: string;
  event: WebhookEvent;
  statusCode: number | null;
  statusText: string;
  durationMs: number;
  timestamp: string;
  payload: Record<string, unknown>;
  attemptCount: number;
  error: string;
}

const WEBHOOK_EVENTS: WebhookEvent[] = [
  'session.completed',
  'user.suspended',
  'credit.adjusted',
  'report.created',
];

export const formatIntegrationTimestamp = (value: string | null) =>
  value ? new Date(value).toLocaleString() : 'Never';

export const getIntegrationErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'An unexpected error occurred.';

export const AdminIntegrationsPage: React.FC = () => {
  const toast = useToast();
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Integration | null>(null);
  const [endpoint, setEndpoint] = useState('');
  const [environment, setEnvironment] = useState<'Production' | 'Sandbox'>('Production');
  const [credential, setCredential] = useState('');
  const [showCredential, setShowCredential] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [description, setDescription] = useState('');
  const [events, setEvents] = useState<WebhookEvent[]>(['session.completed']);
  const [createdSecret, setCreatedSecret] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/admin/integrations');
      setIntegrations(response.data.integrations || []);
      setWebhooks(response.data.webhooks || []);
      setDeliveries(response.data.deliveries || []);
    } catch (loadError) {
      setError(getIntegrationErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const connectedCount = useMemo(
    () => integrations.filter((item) => item.status === 'Connected').length,
    [integrations]
  );

  const openEditor = (integration: Integration) => {
    setEditing(integration);
    setEndpoint(integration.endpoint);
    setEnvironment(integration.environment);
    setCredential('');
    setShowCredential(false);
  };

  const saveIntegration = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setBusyId(editing.key);
    try {
      const response = await api.put(`/admin/integrations/${editing.key}`, {
        endpoint,
        environment,
        credential: credential || undefined,
      });
      setIntegrations((current) =>
        current.map((item) => (item.key === editing.key ? response.data.integration : item))
      );
      setEditing(null);
      toast.success('Integration configuration saved.', 'Configuration Updated');
    } catch (saveError) {
      toast.error(getIntegrationErrorMessage(saveError));
    } finally {
      setBusyId(null);
    }
  };

  const checkHealth = async (integration: Integration) => {
    setBusyId(integration.key);
    try {
      const response = await api.post(`/admin/integrations/${integration.key}/health`);
      setIntegrations((current) =>
        current.map((item) => (item.key === integration.key ? response.data.integration : item))
      );
      toast.info(
        response.data.integration.status === 'Connected'
          ? 'The integration endpoint responded successfully.'
          : 'The integration endpoint did not respond successfully.',
        'Health Check Complete'
      );
    } catch (healthError) {
      toast.error(getIntegrationErrorMessage(healthError));
    } finally {
      setBusyId(null);
    }
  };

  const createWebhook = async (event: React.FormEvent) => {
    event.preventDefault();
    if (events.length === 0) {
      toast.warning('Select at least one subscribed event.');
      return;
    }
    setBusyId('create-webhook');
    try {
      const response = await api.post('/admin/integrations/webhooks', {
        url: webhookUrl,
        description,
        events,
      });
      setWebhooks((current) => [response.data.webhook, ...current]);
      setCreatedSecret(response.data.signingSecret);
      setWebhookUrl('');
      setDescription('');
      setEvents(['session.completed']);
      toast.success('Webhook persisted. Copy the signing secret before closing this dialog.', 'Webhook Created');
    } catch (createError) {
      toast.error(getIntegrationErrorMessage(createError));
    } finally {
      setBusyId(null);
    }
  };

  const toggleWebhook = async (webhook: Webhook) => {
    setBusyId(webhook.id);
    try {
      const response = await api.patch(`/admin/integrations/webhooks/${webhook.id}`, {
        active: !webhook.active,
      });
      setWebhooks((current) =>
        current.map((item) => (item.id === webhook.id ? response.data.webhook : item))
      );
    } catch (toggleError) {
      toast.error(getIntegrationErrorMessage(toggleError));
    } finally {
      setBusyId(null);
    }
  };

  const removeWebhook = async (webhook: Webhook) => {
    if (!window.confirm(`Delete webhook ${webhook.url}?`)) return;
    setBusyId(webhook.id);
    try {
      await api.delete(`/admin/integrations/webhooks/${webhook.id}`);
      setWebhooks((current) => current.filter((item) => item.id !== webhook.id));
      setDeliveries((current) => current.filter((item) => item.webhookId !== webhook.id));
      toast.success('Webhook deleted.', 'Webhook Removed');
    } catch (deleteError) {
      toast.error(getIntegrationErrorMessage(deleteError));
    } finally {
      setBusyId(null);
    }
  };

  const testWebhook = async (webhook: Webhook) => {
    setBusyId(webhook.id);
    try {
      const response = await api.post(`/admin/integrations/webhooks/${webhook.id}/test`);
      setDeliveries((current) => [response.data.delivery, ...current]);
      await load();
      toast.info(`Test delivery completed with status ${response.data.delivery.statusCode ?? 'network error'}.`);
    } catch (testError) {
      toast.error(getIntegrationErrorMessage(testError));
    } finally {
      setBusyId(null);
    }
  };

  const retryDelivery = async (delivery: Delivery) => {
    setBusyId(delivery.id);
    try {
      const response = await api.post(`/admin/integrations/deliveries/${delivery.id}/retry`);
      setDeliveries((current) => [response.data.delivery, ...current]);
      await load();
      toast.info(`Retry completed with status ${response.data.delivery.statusCode ?? 'network error'}.`);
    } catch (retryError) {
      toast.error(getIntegrationErrorMessage(retryError));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <AdminHeader title="Integrations & Webhooks" />
        <main className="mx-auto max-w-[1440px] p-6">
          <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
            Loading integrations…
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <AdminHeader
        title="Integrations & Webhooks"
        subtitle="Manage persisted connectors, signed outbound webhooks, and delivery history"
      />
      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {error && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {error}
            <button type="button" onClick={() => void load()} className="ml-3 font-semibold underline">
              Retry
            </button>
          </div>
        )}

        <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold">Integrations &amp; Webhooks</h1>
            <p className="text-sm text-slate-500">
              {connectedCount} of {integrations.length} connectors connected
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCreatedSecret('');
              setAddOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D9822B] px-4 py-2.5 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" /> Add Webhook
          </button>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {integrations.map((integration) => (
            <article key={integration.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold">{integration.name}</h2>
                  <p className="mt-1 text-xs text-slate-500">{integration.description}</p>
                </div>
                <span
                  className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
                    integration.status === 'Connected'
                      ? 'bg-emerald-50 text-emerald-700'
                      : integration.status === 'Error'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {integration.status}
                </span>
              </div>
              <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <p className="truncate">{integration.endpoint}</p>
                <p className="mt-1">Last health check: {formatIntegrationTimestamp(integration.lastHealthCheck)}</p>
              </div>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  disabled={busyId === integration.key}
                  onClick={() => openEditor(integration)}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold"
                >
                  <Settings2 className="h-3.5 w-3.5" /> Configure
                </button>
                <button
                  type="button"
                  disabled={busyId === integration.key}
                  onClick={() => void checkHealth(integration)}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold"
                >
                  <Activity className="h-3.5 w-3.5" /> Check Health
                </button>
              </div>
            </article>
          ))}
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b px-5 py-4">
            <Webhook className="h-5 w-5 text-[#D9822B]" />
            <h2 className="font-bold">Outbound Webhooks</h2>
          </div>
          {webhooks.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No webhook endpoints configured.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Endpoint</th>
                    <th className="px-5 py-3">Events</th>
                    <th className="px-5 py-3">Success</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {webhooks.map((webhook) => (
                    <tr key={webhook.id}>
                      <td className="px-5 py-4">
                        <p className="max-w-xs truncate font-mono text-xs">{webhook.url}</p>
                        <p className="mt-1 text-xs text-slate-500">{webhook.description}</p>
                        <p className="mt-1 font-mono text-[11px] text-slate-400">{webhook.secretMasked}</p>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex max-w-xs flex-wrap gap-1">
                          {webhook.events.map((event) => (
                            <span key={event} className="rounded bg-amber-50 px-2 py-1 font-mono text-[11px]">
                              {event}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-xs">{webhook.successRate}</td>
                      <td className="px-5 py-4">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={webhook.active}
                          disabled={busyId === webhook.id}
                          onClick={() => void toggleWebhook(webhook)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            webhook.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {webhook.active ? 'Active' : 'Paused'}
                        </button>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            disabled={busyId === webhook.id}
                            onClick={() => void testWebhook(webhook)}
                            className="rounded-lg border px-3 py-2 text-xs font-semibold"
                          >
                            <Send className="mr-1 inline h-3 w-3" /> Test
                          </button>
                          <button
                            type="button"
                            disabled={busyId === webhook.id}
                            aria-label={`Delete webhook ${webhook.url}`}
                            onClick={() => void removeWebhook(webhook)}
                            className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b px-5 py-4">
            <h2 className="font-bold">Delivery History</h2>
            <p className="text-xs text-slate-500">Signed payloads and retry attempts are persisted server-side.</p>
          </div>
          {deliveries.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No deliveries yet.</p>
          ) : (
            <div className="divide-y">
              {deliveries.map((delivery) => {
                const success = delivery.statusCode !== null && delivery.statusCode >= 200 && delivery.statusCode < 300;
                return (
                  <article key={delivery.id} className="grid gap-3 p-5 lg:grid-cols-[1fr_2fr_auto]">
                    <div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${
                          success ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {success ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                        {delivery.statusCode ?? 'Network error'}
                      </span>
                      <p className="mt-2 font-mono text-xs">{delivery.event}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {delivery.durationMs}ms · {delivery.attemptCount} attempt(s)
                      </p>
                    </div>
                    <pre className="max-h-32 overflow-auto rounded-lg bg-slate-950 p-3 text-xs text-amber-100">
                      {JSON.stringify(delivery.payload, null, 2)}
                    </pre>
                    {!success && (
                      <button
                        type="button"
                        disabled={busyId === delivery.id}
                        onClick={() => void retryDelivery(delivery)}
                        className="self-start rounded-lg bg-[#D9822B] px-3 py-2 text-xs font-semibold text-white"
                      >
                        <RefreshCw className="mr-1 inline h-3 w-3" /> Retry
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <Modal isOpen={Boolean(editing)} onClose={() => setEditing(null)} title={editing ? `Configure ${editing.name}` : ''}>
        {editing && (
          <form onSubmit={saveIntegration} className="space-y-4">
            <label className="block text-xs font-semibold text-slate-600">
              Endpoint
              <input
                required
                type="url"
                value={endpoint}
                onChange={(event) => setEndpoint(event.target.value)}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              Environment
              <select
                value={environment}
                onChange={(event) => setEnvironment(event.target.value as 'Production' | 'Sandbox')}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              >
                <option>Production</option>
                <option>Sandbox</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              Credential {editing.credentialConfigured ? '(leave blank to keep existing)' : ''}
              <div className="mt-1 flex">
                <input
                  type={showCredential ? 'text' : 'password'}
                  value={credential}
                  onChange={(event) => setCredential(event.target.value)}
                  autoComplete="off"
                  className="min-w-0 flex-1 rounded-l-lg border px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  aria-label={showCredential ? 'Hide credential' : 'Show credential'}
                  onClick={() => setShowCredential((value) => !value)}
                  className="rounded-r-lg border border-l-0 px-3"
                >
                  {showCredential ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>
            <button
              type="submit"
              disabled={busyId === editing.key}
              className="w-full rounded-lg bg-[#D9822B] px-4 py-2 text-sm font-semibold text-white"
            >
              Save Configuration
            </button>
          </form>
        )}
      </Modal>

      <Modal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        title={createdSecret ? 'Save Your Signing Secret' : 'Add Webhook Endpoint'}
      >
        {createdSecret ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              This secret is shown once. Store it securely; it cannot be retrieved again.
            </p>
            <div className="flex items-center gap-2 rounded-lg bg-slate-950 p-3">
              <code className="min-w-0 flex-1 break-all text-xs text-amber-100">{createdSecret}</code>
              <KeyRound className="h-4 w-4 text-amber-300" />
            </div>
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="w-full rounded-lg bg-[#D9822B] px-4 py-2 text-sm font-semibold text-white"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={createWebhook} className="space-y-4">
            <label className="block text-xs font-semibold text-slate-600">
              Endpoint URL
              <input
                required
                type="url"
                value={webhookUrl}
                onChange={(event) => setWebhookUrl(event.target.value)}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              Description
              <input
                required
                maxLength={200}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              />
            </label>
            <fieldset>
              <legend className="text-xs font-semibold text-slate-600">Subscribed Events</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {WEBHOOK_EVENTS.map((event) => (
                  <label key={event} className="flex items-center gap-2 rounded-lg border p-2 text-xs">
                    <input
                      type="checkbox"
                      checked={events.includes(event)}
                      onChange={() =>
                        setEvents((current) =>
                          current.includes(event)
                            ? current.filter((item) => item !== event)
                            : [...current, event]
                        )
                      }
                    />
                    <span className="font-mono">{event}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <button
              type="submit"
              disabled={busyId === 'create-webhook'}
              className="w-full rounded-lg bg-[#D9822B] px-4 py-2 text-sm font-semibold text-white"
            >
              Create Endpoint
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default AdminIntegrationsPage;
