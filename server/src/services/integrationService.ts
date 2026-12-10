import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import mongoose from 'mongoose';
import { config } from '../config/env';
import {
  IIntegrationConfiguration,
  IntegrationConfiguration,
  IntegrationEnvironment,
  IntegrationStatus,
} from '../models/IntegrationConfiguration';
import {
  IOutboundWebhook,
  OutboundWebhook,
  WEBHOOK_EVENTS,
  WebhookEvent,
} from '../models/OutboundWebhook';
import { IWebhookDelivery, WebhookDelivery } from '../models/WebhookDelivery';

export interface IntegrationDTO {
  id: string;
  key: string;
  name: string;
  description: string;
  endpoint: string;
  environment: IntegrationEnvironment;
  status: IntegrationStatus;
  credentialConfigured: boolean;
  credentialMasked: string;
  lastHealthCheck: string | null;
  lastSync: string | null;
}

export interface WebhookDTO {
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

export interface DeliveryDTO {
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

interface EncryptedValue {
  ciphertext: string;
  iv: string;
  tag: string;
}

interface IntegrationCatalogItem {
  key: string;
  name: string;
  description: string;
  endpoint: string;
}

const INTEGRATION_CATALOG: IntegrationCatalogItem[] = [
  { key: 'google-calendar', name: 'Google Calendar Sync', description: 'Session scheduling & reminders', endpoint: 'https://www.googleapis.com/calendar/v3' },
  { key: 'zoom', name: 'Zoom / Video Conferencing', description: 'Live 1-on-1 skill swap rooms', endpoint: 'https://api.zoom.us/v2' },
  { key: 'sendgrid', name: 'SendGrid / Email Delivery', description: 'Transactional notifications & digests', endpoint: 'https://api.sendgrid.com/v3/mail/send' },
  { key: 'stripe', name: 'Stripe / Payment Gateway', description: 'Credit top-ups & payouts', endpoint: 'https://api.stripe.com/v1' },
  { key: 'github', name: 'GitHub / Portfolio OAuth', description: 'Mentor credential verification', endpoint: 'https://api.github.com' },
  { key: 'slack', name: 'Slack Admin Alerts', description: 'Critical moderation & system health pings', endpoint: 'https://hooks.slack.com/services' },
];

const memoryIntegrations = new Map<string, IIntegrationConfiguration>();
const memoryWebhooks = new Map<string, IOutboundWebhook>();
const memoryDeliveries: IWebhookDelivery[] = [];

const deriveEncryptionKey = () => createHash('sha256').update(config.jwtSecret).digest();

export const encryptSecret = (plainText: string): EncryptedValue => {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', deriveEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
  };
};

export const decryptSecret = (encrypted: EncryptedValue): string => {
  const decipher = createDecipheriv(
    'aes-256-gcm',
    deriveEncryptionKey(),
    Buffer.from(encrypted.iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(encrypted.tag, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
};

export const maskSecret = (secret: string): string => {
  if (!secret) return '';
  if (secret.length <= 8) return '••••••••';
  return `${secret.slice(0, 4)}••••••••${secret.slice(-4)}`;
};

const isPrivateAddress = (address: string): boolean =>
  address === '0.0.0.0' ||
  address === '::' ||
  address === '::1' ||
  address.startsWith('10.') ||
  address.startsWith('127.') ||
  address.startsWith('169.254.') ||
  address.startsWith('192.168.') ||
  /^172\.(1[6-9]|2\d|3[0-1])\./.test(address);

export const validateWebhookUrl = async (rawUrl: string): Promise<string> => {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Webhook URL must be a valid absolute URL.');
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Webhook URL must use HTTP or HTTPS.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Webhook URL must not contain embedded credentials.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname === '0.0.0.0'
  ) {
    throw new Error('Webhook URL cannot target local or private network resources.');
  }

  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname) || hostname.includes(':')) {
    if (isPrivateAddress(hostname)) {
      throw new Error('Webhook URL cannot target private network resources.');
    }
  } else {
    const addresses = await lookup(hostname, { all: true });
    if (addresses.some(({ address }) => isPrivateAddress(address))) {
      throw new Error('Webhook URL cannot target private network resources.');
    }
  }

  return parsed.toString();
};

export const integrationPersistenceDeps = {
  isConnected: () => mongoose.connection.readyState === 1,
  findIntegrations: () => IntegrationConfiguration.find().lean(),
  findIntegrationByKey: (key: string) =>
    IntegrationConfiguration.findOne({ key }).select('+credentialCiphertext +credentialIv +credentialTag'),
  createIntegration: (entry: Partial<IIntegrationConfiguration>) =>
    IntegrationConfiguration.create(entry),
  findWebhooks: () => OutboundWebhook.find().select('+secretCiphertext +secretIv +secretTag').sort({ createdAt: -1 }).lean(),
  findWebhookById: (id: string) =>
    OutboundWebhook.findById(id).select('+secretCiphertext +secretIv +secretTag'),
  createWebhook: (entry: Partial<IOutboundWebhook>) => OutboundWebhook.create(entry),
  deleteWebhook: (id: string) => OutboundWebhook.findByIdAndDelete(id),
  findDeliveries: () => WebhookDelivery.find().sort({ createdAt: -1 }).limit(100).lean(),
  findDeliveryById: (id: string) => WebhookDelivery.findById(id),
  createDelivery: (entry: Partial<IWebhookDelivery>) => WebhookDelivery.create(entry),
};

const memoryIntegration = (item: IntegrationCatalogItem): IIntegrationConfiguration =>
  ({
    _id: new mongoose.Types.ObjectId(),
    key: item.key,
    name: item.name,
    description: item.description,
    endpoint: item.endpoint,
    environment: 'Production',
    status: 'Disconnected',
    createdAt: new Date(),
    updatedAt: new Date(),
  }) as IIntegrationConfiguration;

const ensureMemoryIntegrations = () => {
  if (memoryIntegrations.size === 0) {
    INTEGRATION_CATALOG.forEach((item) => {
      const doc = memoryIntegration(item);
      memoryIntegrations.set(item.key, doc);
    });
  }
};

const toIntegrationDTO = (doc: any): IntegrationDTO => {
  const hasCredential = Boolean(doc.credentialCiphertext && doc.credentialIv && doc.credentialTag);
  return {
    id: String(doc._id || doc.id),
    key: String(doc.key),
    name: String(doc.name),
    description: String(doc.description),
    endpoint: String(doc.endpoint),
    environment: doc.environment,
    status: doc.status,
    credentialConfigured: hasCredential,
    credentialMasked: hasCredential ? '••••••••••••' : '',
    lastHealthCheck: doc.lastHealthCheck ? new Date(doc.lastHealthCheck).toISOString() : null,
    lastSync: doc.lastSync ? new Date(doc.lastSync).toISOString() : null,
  };
};

const toWebhookDTO = (doc: any): WebhookDTO => {
  const total = Number(doc.successCount || 0) + Number(doc.failureCount || 0);
  return {
    id: String(doc._id || doc.id),
    url: String(doc.url),
    description: String(doc.description),
    events: [...doc.events],
    active: Boolean(doc.active),
    secretMasked: 'whsec_••••••••••••',
    successRate: total === 0 ? 'N/A' : `${((Number(doc.successCount || 0) / total) * 100).toFixed(1)}%`,
    successCount: Number(doc.successCount || 0),
    failureCount: Number(doc.failureCount || 0),
    lastTriggeredAt: doc.lastTriggeredAt ? new Date(doc.lastTriggeredAt).toISOString() : null,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
  };
};

const toDeliveryDTO = (doc: any): DeliveryDTO => ({
  id: String(doc._id || doc.id),
  webhookId: String(doc.webhookId),
  endpointUrl: String(doc.endpointUrl),
  event: doc.event,
  statusCode: typeof doc.statusCode === 'number' ? doc.statusCode : null,
  statusText: String(doc.statusText),
  durationMs: Number(doc.durationMs || 0),
  timestamp: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
  payload: doc.payload && typeof doc.payload === 'object' ? doc.payload : {},
  attemptCount: Number(doc.attemptCount || 1),
  error: String(doc.error || ''),
});

const getIntegrations = async (): Promise<IIntegrationConfiguration[]> => {
  if (!integrationPersistenceDeps.isConnected()) {
    ensureMemoryIntegrations();
    return [...memoryIntegrations.values()];
  }
  const existing = await integrationPersistenceDeps.findIntegrations();
  if (existing.length > 0) return existing as unknown as IIntegrationConfiguration[];
  const created = await Promise.all(
    INTEGRATION_CATALOG.map((item) => integrationPersistenceDeps.createIntegration({
      ...item,
      environment: 'Production',
      status: 'Disconnected',
    }))
  );
  return created as IIntegrationConfiguration[];
};

export const getIntegrationDashboard = async () => {
  const integrations = await getIntegrations();
  const webhooks = integrationPersistenceDeps.isConnected()
    ? await integrationPersistenceDeps.findWebhooks()
    : [...memoryWebhooks.values()];
  const deliveries = integrationPersistenceDeps.isConnected()
    ? await integrationPersistenceDeps.findDeliveries()
    : [...memoryDeliveries].sort((a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

  return {
    integrations: integrations.map(toIntegrationDTO),
    webhooks: webhooks.map(toWebhookDTO),
    deliveries: deliveries.map(toDeliveryDTO),
  };
};

export const updateIntegrationConfiguration = async (
  key: string,
  input: {
    endpoint: string;
    environment: IntegrationEnvironment;
    credential?: string;
    status?: IntegrationStatus;
  },
  actorId: string
): Promise<IntegrationDTO> => {
  const endpoint = await validateWebhookUrl(input.endpoint);
  let integration: any;
  if (integrationPersistenceDeps.isConnected()) {
    integration = await integrationPersistenceDeps.findIntegrationByKey(key);
  } else {
    ensureMemoryIntegrations();
    integration = memoryIntegrations.get(key);
  }
  if (!integration) throw new Error('Integration not found.');

  const encryptedCredential = input.credential?.trim()
    ? encryptSecret(input.credential.trim())
    : null;
  integration.endpoint = endpoint;
  integration.environment = input.environment;
  integration.status = input.status ?? integration.status;
  integration.updatedBy = new mongoose.Types.ObjectId(actorId);
  if (encryptedCredential) {
    integration.credentialCiphertext = encryptedCredential.ciphertext;
    integration.credentialIv = encryptedCredential.iv;
    integration.credentialTag = encryptedCredential.tag;
  }
  if (integrationPersistenceDeps.isConnected()) await integration.save();
  return toIntegrationDTO(integration);
};

export const checkIntegrationHealth = async (
  key: string,
  fetchImpl: typeof fetch = fetch
): Promise<IntegrationDTO> => {
  let integration: any;
  if (integrationPersistenceDeps.isConnected()) {
    integration = await integrationPersistenceDeps.findIntegrationByKey(key);
  } else {
    ensureMemoryIntegrations();
    integration = memoryIntegrations.get(key);
  }
  if (!integration) throw new Error('Integration not found.');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const credential = integration.credentialCiphertext
      ? decryptSecret({
          ciphertext: integration.credentialCiphertext,
          iv: integration.credentialIv,
          tag: integration.credentialTag,
        })
      : undefined;
    const response = await fetchImpl(integration.endpoint, {
      method: 'GET',
      headers: credential ? { Authorization: `Bearer ${credential}` } : undefined,
      signal: controller.signal,
    });
    integration.status = response.ok ? 'Connected' : 'Error';
  } catch {
    integration.status = 'Error';
  } finally {
    clearTimeout(timeout);
  }
  integration.lastHealthCheck = new Date();
  integration.lastSync = integration.status === 'Connected' ? new Date() : integration.lastSync;
  if (integrationPersistenceDeps.isConnected()) await integration.save();
  return toIntegrationDTO(integration);
};

export const createWebhook = async (
  input: { url: string; description: string; events: WebhookEvent[] },
  actorId: string
): Promise<{ webhook: WebhookDTO; secret: string }> => {
  const url = await validateWebhookUrl(input.url);
  if (!input.events.length || input.events.some((event) => !WEBHOOK_EVENTS.includes(event))) {
    throw new Error('At least one valid webhook event is required.');
  }
  const secret = `whsec_${randomBytes(24).toString('base64url')}`;
  const encrypted = encryptSecret(secret);
  const entry = {
    url,
    description: input.description.trim() || 'Custom outbound webhook endpoint',
    events: [...new Set(input.events)],
    active: true,
    secretCiphertext: encrypted.ciphertext,
    secretIv: encrypted.iv,
    secretTag: encrypted.tag,
    successCount: 0,
    failureCount: 0,
    createdBy: new mongoose.Types.ObjectId(actorId),
    updatedBy: new mongoose.Types.ObjectId(actorId),
  };
  const created = integrationPersistenceDeps.isConnected()
    ? await integrationPersistenceDeps.createWebhook(entry)
    : ({
        _id: new mongoose.Types.ObjectId(),
        ...entry,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as IOutboundWebhook);
  if (!integrationPersistenceDeps.isConnected()) memoryWebhooks.set(String(created._id), created);
  return { webhook: toWebhookDTO(created), secret };
};

export const updateWebhook = async (
  id: string,
  input: { active?: boolean; description?: string; events?: WebhookEvent[] },
  actorId: string
): Promise<WebhookDTO> => {
  const webhook = integrationPersistenceDeps.isConnected()
    ? await integrationPersistenceDeps.findWebhookById(id)
    : memoryWebhooks.get(id);
  if (!webhook) throw new Error('Webhook not found.');
  if (input.description !== undefined) webhook.description = input.description.trim();
  if (input.active !== undefined) webhook.active = input.active;
  if (input.events !== undefined) {
    if (!input.events.length || input.events.some((event) => !WEBHOOK_EVENTS.includes(event))) {
      throw new Error('At least one valid webhook event is required.');
    }
    webhook.events = [...new Set(input.events)];
  }
  webhook.updatedBy = new mongoose.Types.ObjectId(actorId);
  if (integrationPersistenceDeps.isConnected()) await webhook.save();
  return toWebhookDTO(webhook);
};

export const deleteWebhook = async (id: string): Promise<void> => {
  if (integrationPersistenceDeps.isConnected()) {
    const deleted = await integrationPersistenceDeps.deleteWebhook(id);
    if (!deleted) throw new Error('Webhook not found.');
    return;
  }
  if (!memoryWebhooks.delete(id)) throw new Error('Webhook not found.');
};

const dispatchOnce = async (
  url: string,
  secret: string,
  payload: Record<string, unknown>,
  fetchImpl: typeof fetch
) => {
  const body = JSON.stringify(payload);
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-skillswap-signature': `t=${timestamp},v1=${signature}`,
        'user-agent': 'SkillSwap-Webhooks/1.0',
      },
      body,
      signal: controller.signal,
    });
    return { statusCode: response.status, statusText: response.statusText || 'HTTP response' };
  } finally {
    clearTimeout(timeout);
  }
};

export const dispatchWebhook = async (
  id: string,
  event: WebhookEvent,
  payload: Record<string, unknown>,
  fetchImpl: typeof fetch = fetch
): Promise<DeliveryDTO> => {
  const webhook = integrationPersistenceDeps.isConnected()
    ? await integrationPersistenceDeps.findWebhookById(id)
    : memoryWebhooks.get(id);
  if (!webhook) throw new Error('Webhook not found.');
  if (!webhook.active) throw new Error('Webhook is paused.');
  if (!webhook.events.includes(event)) throw new Error('Webhook is not subscribed to this event.');

  const secret = decryptSecret({
    ciphertext: webhook.secretCiphertext,
    iv: webhook.secretIv,
    tag: webhook.secretTag,
  });
  const startedAt = Date.now();
  let attemptCount = 0;
  let result: { statusCode: number; statusText: string } | null = null;
  let error = '';

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    attemptCount = attempt;
    try {
      result = await dispatchOnce(webhook.url, secret, payload, fetchImpl);
      if (result.statusCode >= 200 && result.statusCode < 300) break;
      error = `HTTP ${result.statusCode} ${result.statusText}`;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Webhook request failed.';
    }
    if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** (attempt - 1)));
  }

  const success = Boolean(result && result.statusCode >= 200 && result.statusCode < 300);
  const deliveryEntry = {
    webhookId: webhook._id,
    endpointUrl: webhook.url,
    event,
    statusCode: result?.statusCode,
    statusText: result?.statusText || 'Network Error',
    durationMs: Date.now() - startedAt,
    payload,
    attemptCount,
    error: success ? undefined : error,
  };
  const delivery = integrationPersistenceDeps.isConnected()
    ? await integrationPersistenceDeps.createDelivery(deliveryEntry)
    : ({
        _id: new mongoose.Types.ObjectId(),
        ...deliveryEntry,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as IWebhookDelivery);
  if (!integrationPersistenceDeps.isConnected()) memoryDeliveries.push(delivery);

  webhook.lastTriggeredAt = new Date();
  if (success) webhook.successCount += 1;
  else webhook.failureCount += 1;
  if (integrationPersistenceDeps.isConnected()) await webhook.save();

  return toDeliveryDTO(delivery);
};

export const retryWebhookDelivery = async (
  deliveryId: string,
  fetchImpl: typeof fetch = fetch
): Promise<DeliveryDTO> => {
  const delivery = integrationPersistenceDeps.isConnected()
    ? await integrationPersistenceDeps.findDeliveryById(deliveryId)
    : memoryDeliveries.find((item) => String(item._id) === deliveryId);
  if (!delivery) throw new Error('Delivery not found.');
  return dispatchWebhook(String(delivery.webhookId), delivery.event, delivery.payload, fetchImpl);
};
