import { api } from './api';
import { IPlatformSettings, ISettingsRuntimeInfo, MeetingMode } from '../types';

export const MEETING_MODE_OPTIONS: Array<{ value: MeetingMode; label: string }> = [
  { value: 'Google Meet', label: 'Google Meet' },
  { value: 'Zoom', label: 'Zoom' },
  { value: 'SkillSwap Live Video', label: 'SkillSwap Live Video' },
];

export const SETTINGS_LIMITS = {
  welcomeCredits: { min: 0, max: 500 },
  sessionTeachingCredits: { min: 1, max: 200 },
  reviewBonusCredits: { min: 0, max: 50 },
  maintenanceMessage: { minLength: 5, maxLength: 300 },
} as const;

export interface PlatformSettingsPayload {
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

export const validatePlatformSettingsForm = (
  payload: PlatformSettingsPayload
): { ok: true; cleanPayload: PlatformSettingsPayload } | { ok: false; message: string } => {
  if (
    !Number.isInteger(payload.welcomeCredits) ||
    payload.welcomeCredits < SETTINGS_LIMITS.welcomeCredits.min ||
    payload.welcomeCredits > SETTINGS_LIMITS.welcomeCredits.max
  ) {
    return {
      ok: false,
      message: `Initial welcome credits must be an integer between ${SETTINGS_LIMITS.welcomeCredits.min} and ${SETTINGS_LIMITS.welcomeCredits.max}.`,
    };
  }

  if (
    !Number.isInteger(payload.sessionTeachingCredits) ||
    payload.sessionTeachingCredits < SETTINGS_LIMITS.sessionTeachingCredits.min ||
    payload.sessionTeachingCredits > SETTINGS_LIMITS.sessionTeachingCredits.max
  ) {
    return {
      ok: false,
      message: `Session teaching reward must be an integer between ${SETTINGS_LIMITS.sessionTeachingCredits.min} and ${SETTINGS_LIMITS.sessionTeachingCredits.max}.`,
    };
  }

  if (
    !Number.isInteger(payload.reviewBonusCredits) ||
    payload.reviewBonusCredits < SETTINGS_LIMITS.reviewBonusCredits.min ||
    payload.reviewBonusCredits > SETTINGS_LIMITS.reviewBonusCredits.max
  ) {
    return {
      ok: false,
      message: `Peer review bonus must be an integer between ${SETTINGS_LIMITS.reviewBonusCredits.min} and ${SETTINGS_LIMITS.reviewBonusCredits.max}.`,
    };
  }

  const trimmedMessage = payload.maintenanceMessage.trim();
  if (trimmedMessage.length > SETTINGS_LIMITS.maintenanceMessage.maxLength) {
    return {
      ok: false,
      message: `Maintenance message cannot exceed ${SETTINGS_LIMITS.maintenanceMessage.maxLength} characters.`,
    };
  }

  if (
    payload.maintenanceMode &&
    trimmedMessage.length < SETTINGS_LIMITS.maintenanceMessage.minLength
  ) {
    return {
      ok: false,
      message: `Maintenance message must be at least ${SETTINGS_LIMITS.maintenanceMessage.minLength} characters when maintenance mode is enabled.`,
    };
  }

  return {
    ok: true,
    cleanPayload: {
      ...payload,
      maintenanceMessage: trimmedMessage,
    },
  };
};

export const fetchAdminSettings = async (): Promise<{
  settings: IPlatformSettings;
  runtimeInfo: ISettingsRuntimeInfo;
}> => {
  const res = await api.get('/admin/settings');
  if (!res.data?.success || !res.data?.settings) {
    throw new Error(res.data?.message || 'Failed to load platform settings.');
  }
  return {
    settings: res.data.settings,
    runtimeInfo: res.data.runtimeInfo || { jwtExpiresIn: '7d', environment: 'development' },
  };
};

export const updateAdminSettings = async (
  payload: PlatformSettingsPayload
): Promise<{
  settings: IPlatformSettings;
  runtimeInfo: ISettingsRuntimeInfo;
  message: string;
}> => {
  const validation = validatePlatformSettingsForm(payload);
  if (!validation.ok) {
    throw new Error(validation.message);
  }

  const res = await api.put('/admin/settings', validation.cleanPayload);
  if (!res.data?.success || !res.data?.settings) {
    throw new Error(res.data?.message || 'Failed to update platform settings.');
  }
  return {
    settings: res.data.settings,
    runtimeInfo: res.data.runtimeInfo || { jwtExpiresIn: '7d', environment: 'development' },
    message: res.data.message || 'Platform settings updated successfully.',
  };
};
