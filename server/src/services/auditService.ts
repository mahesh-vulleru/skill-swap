import mongoose from 'mongoose';
import { Request } from 'express';
import { AuditCategory, AuditLog, IAuditLog } from '../models/AuditLog';

export interface CreateAuditLogInput {
  action: string;
  category: AuditCategory;
  actorId?: string | mongoose.Types.ObjectId | null;
  actorName?: string;
  actorRole?: string;
  targetType: string;
  targetId?: string;
  targetLabel: string;
  status?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
}

export interface AuditLogDTO {
  id: string;
  action: string;
  category: AuditCategory;
  actor: {
    id: string;
    name: string;
    email?: string;
    role: string;
  } | null;
  actorName: string;
  actorRole: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  status: string;
  details: Record<string, unknown>;
  ipAddress: string;
  createdAt: string;
}

export interface AuditLogQueryOptions {
  page?: number;
  limit?: number;
  category?: string;
  action?: string;
  search?: string;
}

export interface AuditLogListResult {
  logs: AuditLogDTO[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const defaultCreateAuditLog = (payload: Partial<IAuditLog>) => AuditLog.create(payload);

/**
 * Overridable persistence hook so unit tests can intercept writes without a live MongoDB instance.
 */
export const auditPersistenceDeps = {
  create: defaultCreateAuditLog,
};

export const extractRequestIp = (req?: Pick<Request, 'headers' | 'ip' | 'socket'>): string => {
  if (!req) return '';
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return String(forwarded[0]).trim();
  }
  return req.ip || req.socket?.remoteAddress || '';
};

export const sanitizeAuditLog = (doc: any): AuditLogDTO => {
  const populatedActor =
    doc.actor && typeof doc.actor === 'object' && ('name' in doc.actor || 'email' in doc.actor)
      ? {
          id: String(doc.actor._id || doc.actor.id || ''),
          name: String(doc.actor.name || doc.actorName || 'System'),
          email: doc.actor.email ? String(doc.actor.email) : undefined,
          role: String(doc.actor.role || doc.actorRole || 'system'),
        }
      : doc.actor
        ? {
            id: String(doc.actor),
            name: String(doc.actorName || 'System'),
            role: String(doc.actorRole || 'system'),
          }
        : null;

  return {
    id: String(doc._id || doc.id || ''),
    action: String(doc.action || ''),
    category: (doc.category || 'system') as AuditCategory,
    actor: populatedActor,
    actorName: populatedActor?.name || String(doc.actorName || 'System'),
    actorRole: populatedActor?.role || String(doc.actorRole || 'system'),
    targetType: String(doc.targetType || ''),
    targetId: String(doc.targetId || ''),
    targetLabel: String(doc.targetLabel || ''),
    status: String(doc.status || 'SUCCESS'),
    details: (doc.details && typeof doc.details === 'object' ? doc.details : {}) as Record<string, unknown>,
    ipAddress: String(doc.ipAddress || ''),
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
  };
};

/**
 * Persists an administrative/security audit event without throwing into caller requests.
 * When MongoDB is disconnected in isolated unit tests (and not stubbed), skips DB write cleanly.
 */
export const recordAuditEvent = async (input: CreateAuditLogInput): Promise<AuditLogDTO | null> => {
  try {
    const isUsingDefaultCreate = auditPersistenceDeps.create === defaultCreateAuditLog;
    if (isUsingDefaultCreate && mongoose.connection.readyState !== 1) {
      return null;
    }

    const actorObjectId =
      input.actorId && mongoose.Types.ObjectId.isValid(String(input.actorId))
        ? new mongoose.Types.ObjectId(String(input.actorId))
        : null;

    const created = await auditPersistenceDeps.create({
      action: input.action.trim(),
      category: input.category,
      actor: actorObjectId,
      actorName: (input.actorName || 'System').trim(),
      actorRole: (input.actorRole || 'system').trim(),
      targetType: input.targetType.trim(),
      targetId: input.targetId ? String(input.targetId).trim() : '',
      targetLabel: input.targetLabel.trim(),
      status: (input.status || 'SUCCESS').trim(),
      details: input.details || {},
      ipAddress: input.ipAddress ? input.ipAddress.trim() : '',
    });

    return sanitizeAuditLog(created);
  } catch (error) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[Audit] Failed to persist audit log entry:', error);
    }
    return null;
  }
};

export const listAuditLogs = async (options: AuditLogQueryOptions = {}): Promise<AuditLogListResult> => {
  const page = Math.max(1, Number.isFinite(Number(options.page)) ? Math.floor(Number(options.page)) : 1);
  const rawLimit = Number.isFinite(Number(options.limit)) ? Math.floor(Number(options.limit)) : 20;
  const limit = Math.min(100, Math.max(1, rawLimit));

  const filter: Record<string, unknown> = {};

  if (options.category && options.category !== 'all') {
    filter.category = options.category.trim();
  }

  if (options.action && options.action !== 'all') {
    filter.action = options.action.trim();
  }

  if (options.search && options.search.trim()) {
    const regex = new RegExp(options.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { action: regex },
      { actorName: regex },
      { targetLabel: regex },
      { status: regex },
    ];
  }

  const skip = (page - 1) * limit;

  const [docs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('actor', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    AuditLog.countDocuments(filter),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    logs: docs.map(sanitizeAuditLog),
    total,
    page,
    limit,
    totalPages,
  };
};
