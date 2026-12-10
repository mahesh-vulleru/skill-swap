import { Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import { extractRequestIp, recordAuditEvent } from '../services/auditService';
import {
  checkIntegrationHealth,
  createWebhook,
  deleteWebhook,
  dispatchWebhook,
  getIntegrationDashboard,
  retryWebhookDelivery,
  updateIntegrationConfiguration,
  updateWebhook,
} from '../services/integrationService';
import { WEBHOOK_EVENTS, WebhookEvent } from '../models/OutboundWebhook';

const requireAdmin = (req: AuthRequest, res: Response): boolean => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return false;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({
      success: false,
      message: `Access denied. This action requires the admin role. Current role: '${req.user.role}'.`,
      code: 'FORBIDDEN_ROLE',
    });
    return false;
  }
  return true;
};

const audit = (
  req: AuthRequest,
  action: string,
  targetType: string,
  targetId: string,
  targetLabel: string,
  details: Record<string, unknown> = {}
) => {
  if (!req.user) return;
  void recordAuditEvent({
    action,
    category: 'settings',
    actorId: req.user._id,
    actorName: req.user.name,
    actorRole: req.user.role,
    targetType,
    targetId,
    targetLabel,
    details,
    ipAddress: extractRequestIp(req),
  });
};

export const getIntegrationsAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res)) return;
  try {
    const dashboard = await getIntegrationDashboard();
    res.status(200).json({ success: true, ...dashboard });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Unable to load integrations.' });
  }
};

export const updateIntegrationAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res) || !req.user) return;
  try {
    const { endpoint, environment, credential, status } = req.body;
    if (typeof endpoint !== 'string' || !endpoint.trim()) {
      res.status(400).json({ success: false, message: 'endpoint is required.' });
      return;
    }
    if (!['Production', 'Sandbox'].includes(environment)) {
      res.status(400).json({ success: false, message: 'environment must be Production or Sandbox.' });
      return;
    }
    if (credential !== undefined && (typeof credential !== 'string' || credential.length > 4096)) {
      res.status(400).json({ success: false, message: 'credential must be a string up to 4096 characters.' });
      return;
    }
    if (status !== undefined && !['Connected', 'Disconnected', 'Error'].includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid integration status.' });
      return;
    }

    const integration = await updateIntegrationConfiguration(
      String(req.params.key),
      { endpoint, environment, credential, status },
      req.user._id.toString()
    );
    audit(req, 'INTEGRATION_UPDATED', 'integration', integration.key, integration.name, {
      environment,
      credentialUpdated: Boolean(credential),
      status: integration.status,
    });
    res.status(200).json({ success: true, integration });
  } catch (error: any) {
    const status = error.message === 'Integration not found.' ? 404 : 400;
    res.status(status).json({ success: false, message: error.message || 'Unable to update integration.' });
  }
};

export const checkIntegrationHealthAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res)) return;
  try {
    const integration = await checkIntegrationHealth(String(req.params.key));
    audit(req, 'INTEGRATION_HEALTH_CHECKED', 'integration', integration.key, integration.name, {
      status: integration.status,
    });
    res.status(200).json({ success: true, integration });
  } catch (error: any) {
    res.status(error.message === 'Integration not found.' ? 404 : 500).json({
      success: false,
      message: error.message || 'Unable to check integration health.',
    });
  }
};

export const createWebhookAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res) || !req.user) return;
  try {
    const { url, description, events } = req.body;
    if (typeof url !== 'string' || typeof description !== 'string') {
      res.status(400).json({ success: false, message: 'url and description are required.' });
      return;
    }
    if (!Array.isArray(events) || events.some((event) => !WEBHOOK_EVENTS.includes(event))) {
      res.status(400).json({ success: false, message: 'events must contain supported webhook event names.' });
      return;
    }
    const result = await createWebhook({ url, description, events: events as WebhookEvent[] }, req.user._id.toString());
    audit(req, 'WEBHOOK_CREATED', 'webhook', result.webhook.id, result.webhook.url, {
      events: result.webhook.events,
    });
    res.status(201).json({ success: true, webhook: result.webhook, signingSecret: result.secret });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || 'Unable to create webhook.' });
  }
};

export const updateWebhookAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res) || !req.user) return;
  try {
    const { active, description, events } = req.body;
    if (
      (active !== undefined && typeof active !== 'boolean') ||
      (description !== undefined && typeof description !== 'string') ||
      (events !== undefined &&
        (!Array.isArray(events) || events.some((event) => !WEBHOOK_EVENTS.includes(event))))
    ) {
      res.status(400).json({ success: false, message: 'Invalid webhook update.' });
      return;
    }
    const webhook = await updateWebhook(
      String(req.params.id),
      { active, description, events: events as WebhookEvent[] | undefined },
      req.user._id.toString()
    );
    audit(req, 'WEBHOOK_UPDATED', 'webhook', webhook.id, webhook.url, {
      active: webhook.active,
      events: webhook.events,
    });
    res.status(200).json({ success: true, webhook });
  } catch (error: any) {
    res.status(error.message === 'Webhook not found.' ? 404 : 400).json({
      success: false,
      message: error.message || 'Unable to update webhook.',
    });
  }
};

export const deleteWebhookAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res)) return;
  try {
    await deleteWebhook(String(req.params.id));
    audit(req, 'WEBHOOK_DELETED', 'webhook', String(req.params.id), String(req.params.id));
    res.status(200).json({ success: true });
  } catch (error: any) {
    res.status(error.message === 'Webhook not found.' ? 404 : 400).json({
      success: false,
      message: error.message || 'Unable to delete webhook.',
    });
  }
};

export const testWebhookAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res)) return;
  try {
    const webhook = (await getIntegrationDashboard()).webhooks.find(
      (item) => item.id === String(req.params.id)
    );
    if (!webhook) {
      res.status(404).json({ success: false, message: 'Webhook not found.' });
      return;
    }
    const event = webhook.events[0];
    const delivery = await dispatchWebhook(String(req.params.id), event, {
      id: `evt_test_${Date.now()}`,
      event,
      testPing: true,
      dispatchedAt: new Date().toISOString(),
    });
    audit(req, 'WEBHOOK_TESTED', 'webhook', webhook.id, webhook.url, {
      event,
      statusCode: delivery.statusCode,
    });
    res.status(200).json({ success: true, delivery });
  } catch (error: any) {
    res.status(error.message === 'Webhook not found.' ? 404 : 400).json({
      success: false,
      message: error.message || 'Unable to test webhook.',
    });
  }
};

export const retryWebhookDeliveryAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!requireAdmin(req, res)) return;
  try {
    const delivery = await retryWebhookDelivery(String(req.params.id));
    audit(req, 'WEBHOOK_DELIVERY_RETRIED', 'webhook_delivery', delivery.id, delivery.endpointUrl, {
      statusCode: delivery.statusCode,
      attempts: delivery.attemptCount,
    });
    res.status(200).json({ success: true, delivery });
  } catch (error: any) {
    res.status(error.message === 'Delivery not found.' ? 404 : 400).json({
      success: false,
      message: error.message || 'Unable to retry delivery.',
    });
  }
};
