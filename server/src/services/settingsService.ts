import mongoose from 'mongoose';
import { recordAuditEvent } from './auditService';
import {
  DEFAULT_PLATFORM_SETTINGS,
  IPlatformSettings,
  MEETING_MODES,
  MeetingMode,
  PlatformSettings,
  SETTINGS_CONSTRAINTS,
} from '../models/PlatformSettings';

export interface PlatformSettingsValues {
  welcomeCredits: number;
  sessionTeachingCredits: number;
  reviewBonusCredits: number;
  defaultMeetingMode: MeetingMode;
  allowRegistration?: boolean;
  allowExchanges?: boolean;
  enableRealtimeNotifications?: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
}

export const ALLOWED_SETTINGS_FIELDS = [
  'welcomeCredits',
  'sessionTeachingCredits',
  'reviewBonusCredits',
  'defaultMeetingMode',
  'allowRegistration',
  'allowExchanges',
  'enableRealtimeNotifications',
  'maintenanceMode',
  'maintenanceMessage',
] as const;

export interface SettingsAuditEntry {
  action: 'PLATFORM_SETTINGS_UPDATED';
  actorId: string;
  actorName?: string;
  actorRole: string;
  changedFields: Record<string, { previous: unknown; next: unknown }>;
  ipAddress?: string;
  timestamp: string;
}

const isStrictInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value);

export const validateSettingsUpdatePayload = (
  body: unknown
): { ok: true; updates: Partial<PlatformSettingsValues> } | { ok: false; message: string } => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, message: 'Invalid settings payload.' };
  }

  const record = body as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length === 0) {
    return { ok: false, message: 'At least one configurable setting must be provided.' };
  }

  const disallowed = keys.filter(
    (k) => !(ALLOWED_SETTINGS_FIELDS as readonly string[]).includes(k)
  );
  if (disallowed.length > 0) {
    return {
      ok: false,
      message: `Unsupported setting field(s): ${disallowed.join(', ')}.`,
    };
  }

  const updates: Partial<PlatformSettingsValues> = {};

  if ('welcomeCredits' in record) {
    const val = record.welcomeCredits;
    if (
      !isStrictInteger(val) ||
      val < SETTINGS_CONSTRAINTS.welcomeCredits.min ||
      val > SETTINGS_CONSTRAINTS.welcomeCredits.max
    ) {
      return {
        ok: false,
        message: `welcomeCredits must be an integer between ${SETTINGS_CONSTRAINTS.welcomeCredits.min} and ${SETTINGS_CONSTRAINTS.welcomeCredits.max}.`,
      };
    }
    updates.welcomeCredits = val;
  }

  if ('sessionTeachingCredits' in record) {
    const val = record.sessionTeachingCredits;
    if (
      !isStrictInteger(val) ||
      val < SETTINGS_CONSTRAINTS.sessionTeachingCredits.min ||
      val > SETTINGS_CONSTRAINTS.sessionTeachingCredits.max
    ) {
      return {
        ok: false,
        message: `sessionTeachingCredits must be an integer between ${SETTINGS_CONSTRAINTS.sessionTeachingCredits.min} and ${SETTINGS_CONSTRAINTS.sessionTeachingCredits.max}.`,
      };
    }
    updates.sessionTeachingCredits = val;
  }

  if ('reviewBonusCredits' in record) {
    const val = record.reviewBonusCredits;
    if (
      !isStrictInteger(val) ||
      val < SETTINGS_CONSTRAINTS.reviewBonusCredits.min ||
      val > SETTINGS_CONSTRAINTS.reviewBonusCredits.max
    ) {
      return {
        ok: false,
        message: `reviewBonusCredits must be an integer between ${SETTINGS_CONSTRAINTS.reviewBonusCredits.min} and ${SETTINGS_CONSTRAINTS.reviewBonusCredits.max}.`,
      };
    }
    updates.reviewBonusCredits = val;
  }

  if ('defaultMeetingMode' in record) {
    const val = record.defaultMeetingMode;
    if (typeof val !== 'string' || !(MEETING_MODES as readonly string[]).includes(val)) {
      return {
        ok: false,
        message: `defaultMeetingMode must be one of: ${MEETING_MODES.join(', ')}.`,
      };
    }
    updates.defaultMeetingMode = val as MeetingMode;
  }

  for (const boolField of ['allowRegistration', 'allowExchanges', 'enableRealtimeNotifications'] as const) {
    if (boolField in record) {
      const val = record[boolField];
      if (typeof val !== 'boolean') {
        return { ok: false, message: `${boolField} must be a boolean.` };
      }
      updates[boolField] = val;
    }
  }

  if ('maintenanceMode' in record) {
    const val = record.maintenanceMode;
    if (typeof val !== 'boolean') {
      return { ok: false, message: 'maintenanceMode must be a boolean.' };
    }
    updates.maintenanceMode = val;
  }

  if ('maintenanceMessage' in record) {
    const val = record.maintenanceMessage;
    if (typeof val !== 'string') {
      return { ok: false, message: 'maintenanceMessage must be a string.' };
    }
    const trimmed = val.trim();
    if (trimmed.length > SETTINGS_CONSTRAINTS.maintenanceMessage.maxLength) {
      return {
        ok: false,
        message: `maintenanceMessage cannot exceed ${SETTINGS_CONSTRAINTS.maintenanceMessage.maxLength} characters.`,
      };
    }
    updates.maintenanceMessage = trimmed;
  }

  return { ok: true, updates };
};

export const sanitizeSettingsResponse = (doc: Partial<IPlatformSettings> & Record<string, any>) => ({
  welcomeCredits: doc.welcomeCredits ?? DEFAULT_PLATFORM_SETTINGS.welcomeCredits,
  sessionTeachingCredits:
    doc.sessionTeachingCredits ?? DEFAULT_PLATFORM_SETTINGS.sessionTeachingCredits,
  reviewBonusCredits: doc.reviewBonusCredits ?? DEFAULT_PLATFORM_SETTINGS.reviewBonusCredits,
  defaultMeetingMode: doc.defaultMeetingMode ?? DEFAULT_PLATFORM_SETTINGS.defaultMeetingMode,
  allowRegistration: doc.allowRegistration ?? DEFAULT_PLATFORM_SETTINGS.allowRegistration,
  allowExchanges: doc.allowExchanges ?? DEFAULT_PLATFORM_SETTINGS.allowExchanges,
  enableRealtimeNotifications:
    doc.enableRealtimeNotifications ?? DEFAULT_PLATFORM_SETTINGS.enableRealtimeNotifications,
  maintenanceMode: doc.maintenanceMode ?? DEFAULT_PLATFORM_SETTINGS.maintenanceMode,
  maintenanceMessage: doc.maintenanceMessage ?? DEFAULT_PLATFORM_SETTINGS.maintenanceMessage,
  updatedBy: doc.updatedBy ?? null,
  updatedAt: doc.updatedAt ?? null,
});

export const getEffectivePlatformSettings = async (): Promise<PlatformSettingsValues> => {
  if (mongoose.connection.readyState !== 1) {
    return {
      welcomeCredits: DEFAULT_PLATFORM_SETTINGS.welcomeCredits,
      sessionTeachingCredits: DEFAULT_PLATFORM_SETTINGS.sessionTeachingCredits,
      reviewBonusCredits: DEFAULT_PLATFORM_SETTINGS.reviewBonusCredits,
      defaultMeetingMode: DEFAULT_PLATFORM_SETTINGS.defaultMeetingMode,
      allowRegistration: DEFAULT_PLATFORM_SETTINGS.allowRegistration,
      allowExchanges: DEFAULT_PLATFORM_SETTINGS.allowExchanges,
      enableRealtimeNotifications: DEFAULT_PLATFORM_SETTINGS.enableRealtimeNotifications,
      maintenanceMode: DEFAULT_PLATFORM_SETTINGS.maintenanceMode,
      maintenanceMessage: DEFAULT_PLATFORM_SETTINGS.maintenanceMessage,
    };
  }

  const doc = await PlatformSettings.findOne({ key: 'global' });
  if (!doc) {
    return {
      welcomeCredits: DEFAULT_PLATFORM_SETTINGS.welcomeCredits,
      sessionTeachingCredits: DEFAULT_PLATFORM_SETTINGS.sessionTeachingCredits,
      reviewBonusCredits: DEFAULT_PLATFORM_SETTINGS.reviewBonusCredits,
      defaultMeetingMode: DEFAULT_PLATFORM_SETTINGS.defaultMeetingMode,
      allowRegistration: DEFAULT_PLATFORM_SETTINGS.allowRegistration,
      allowExchanges: DEFAULT_PLATFORM_SETTINGS.allowExchanges,
      enableRealtimeNotifications: DEFAULT_PLATFORM_SETTINGS.enableRealtimeNotifications,
      maintenanceMode: DEFAULT_PLATFORM_SETTINGS.maintenanceMode,
      maintenanceMessage: DEFAULT_PLATFORM_SETTINGS.maintenanceMessage,
    };
  }

  return {
    welcomeCredits: doc.welcomeCredits,
    sessionTeachingCredits: doc.sessionTeachingCredits,
    reviewBonusCredits: doc.reviewBonusCredits,
    defaultMeetingMode: doc.defaultMeetingMode,
    allowRegistration: doc.allowRegistration ?? DEFAULT_PLATFORM_SETTINGS.allowRegistration,
    allowExchanges: doc.allowExchanges ?? DEFAULT_PLATFORM_SETTINGS.allowExchanges,
    enableRealtimeNotifications:
      doc.enableRealtimeNotifications ?? DEFAULT_PLATFORM_SETTINGS.enableRealtimeNotifications,
    maintenanceMode: doc.maintenanceMode,
    maintenanceMessage: doc.maintenanceMessage,
  };
};

/**
 * Audit hook for platform setting mutations.
 * Persists asynchronously to the AuditLog collection when MongoDB is connected.
 */
export const recordSettingsAuditEvent = (entry: SettingsAuditEntry): SettingsAuditEntry => {
  if (process.env.NODE_ENV !== 'test') {
    console.info(
      `[Audit] ${entry.action} by ${entry.actorId} (${entry.actorRole}) fields=${Object.keys(
        entry.changedFields
      ).join(',')}`
    );
  }
  void recordAuditEvent({
    action: entry.action,
    category: 'settings',
    actorId: entry.actorId,
    actorName: entry.actorName || 'Admin',
    actorRole: entry.actorRole,
    targetType: 'PlatformSettings',
    targetId: 'global',
    targetLabel: Object.keys(entry.changedFields).join(', ') || 'Platform Settings',
    status: 'UPDATED',
    details: { changedFields: entry.changedFields },
    ipAddress: entry.ipAddress,
  });
  return entry;
};
