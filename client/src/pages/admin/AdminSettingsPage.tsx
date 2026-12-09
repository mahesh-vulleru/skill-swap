import React, { useState, useEffect, useCallback } from 'react';
import {
  Sliders,
  ShieldCheck,
  Save,
  RotateCcw,
  AlertTriangle,
  RefreshCw,
  Server,
  Coins,
  Wrench,
  Lock,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Textarea } from '../../components/common/Textarea';
import { SkeletonRow } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  MEETING_MODE_OPTIONS,
  PlatformSettingsPayload,
  SETTINGS_LIMITS,
  fetchAdminSettings,
  updateAdminSettings,
  validatePlatformSettingsForm,
} from '../../services/settingsService';
import { IPlatformSettings, ISettingsRuntimeInfo, MeetingMode } from '../../types';

const getUpdatedByDisplay = (updatedBy: IPlatformSettings['updatedBy']): string => {
  if (!updatedBy) return 'System Defaults';
  if (typeof updatedBy === 'string') return updatedBy;
  return updatedBy.name || updatedBy.email || 'Administrator';
};

export const AdminSettingsPage: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();

  const [savedSettings, setSavedSettings] = useState<IPlatformSettings | null>(null);
  const [runtimeInfo, setRuntimeInfo] = useState<ISettingsRuntimeInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Form fields
  const [welcomeCredits, setWelcomeCredits] = useState<number>(30);
  const [sessionTeachingCredits, setSessionTeachingCredits] = useState<number>(10);
  const [reviewBonusCredits, setReviewBonusCredits] = useState<number>(2);
  const [defaultMeetingMode, setDefaultMeetingMode] = useState<MeetingMode>('Google Meet');
  const [allowRegistration, setAllowRegistration] = useState<boolean>(true);
  const [allowExchanges, setAllowExchanges] = useState<boolean>(true);
  const [enableRealtimeNotifications, setEnableRealtimeNotifications] = useState<boolean>(true);
  const [maintenanceMode, setMaintenanceMode] = useState<boolean>(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState<string>(
    'SkillSwap is currently undergoing scheduled maintenance. Please check back shortly.'
  );

  const hydrateForm = useCallback((settings: IPlatformSettings) => {
    setWelcomeCredits(settings.welcomeCredits);
    setSessionTeachingCredits(settings.sessionTeachingCredits);
    setReviewBonusCredits(settings.reviewBonusCredits);
    setDefaultMeetingMode(settings.defaultMeetingMode);
    setAllowRegistration(settings.allowRegistration ?? true);
    setAllowExchanges(settings.allowExchanges ?? true);
    setEnableRealtimeNotifications(settings.enableRealtimeNotifications ?? true);
    setMaintenanceMode(settings.maintenanceMode);
    setMaintenanceMessage(settings.maintenanceMessage || '');
    setFormError(null);
  }, []);

  const loadSettings = useCallback(async () => {
    if (authLoading) return;
    if (!user || user.role !== 'admin') {
      setError('Administrator privileges are required to view or modify platform settings.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await fetchAdminSettings();
      setSavedSettings(result.settings);
      setRuntimeInfo(result.runtimeInfo);
      hydrateForm(result.settings);
    } catch (err: any) {
      const message = err.message || 'Failed to load platform settings.';
      setError(message);
      toastError(message);
    } finally {
      setLoading(false);
    }
  }, [authLoading, user, hydrateForm, toastError]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const currentPayload: PlatformSettingsPayload = {
    welcomeCredits,
    sessionTeachingCredits,
    reviewBonusCredits,
    defaultMeetingMode,
    allowRegistration,
    allowExchanges,
    enableRealtimeNotifications,
    maintenanceMode,
    maintenanceMessage,
  };

  const isDirty = savedSettings
    ? savedSettings.welcomeCredits !== welcomeCredits ||
      savedSettings.sessionTeachingCredits !== sessionTeachingCredits ||
      savedSettings.reviewBonusCredits !== reviewBonusCredits ||
      savedSettings.defaultMeetingMode !== defaultMeetingMode ||
      (savedSettings.allowRegistration ?? true) !== allowRegistration ||
      (savedSettings.allowExchanges ?? true) !== allowExchanges ||
      (savedSettings.enableRealtimeNotifications ?? true) !== enableRealtimeNotifications ||
      savedSettings.maintenanceMode !== maintenanceMode ||
      (savedSettings.maintenanceMessage || '') !== maintenanceMessage.trim()
    : false;

  const handleReset = () => {
    if (savedSettings) {
      hydrateForm(savedSettings);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validatePlatformSettingsForm(currentPayload);
    if (!validation.ok) {
      setFormError(validation.message);
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      const result = await updateAdminSettings(currentPayload);
      setSavedSettings(result.settings);
      setRuntimeInfo(result.runtimeInfo);
      hydrateForm(result.settings);
      toastSuccess(result.message);
    } catch (err: any) {
      const message = err.message || 'Failed to save platform settings.';
      setFormError(message);
      toastError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream-100 flex flex-col font-sans">
      <AdminHeader
        title="Platform Configuration & Settings"
        subtitle="Manage database-backed credit rules, session defaults, and maintenance mode"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        <Breadcrumbs
          items={[
            { label: 'Administration', href: '/admin' },
            { label: 'Platform Settings' },
          ]}
        />

        {/* Status Banner */}
        <div className="p-5 sm:p-6 rounded-2xl bg-purple-950 text-white border border-purple-800 shadow-elevated flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-xl bg-purple-900 border border-purple-700 text-purple-300 flex-shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold font-['Plus_Jakarta_Sans']">
                  Database-Backed Runtime Settings
                </h2>
                <Badge variant="purple" size="sm">
                  Admin-Only Access
                </Badge>
                {savedSettings?.maintenanceMode && (
                  <Badge variant="amber" size="sm">
                    Maintenance Active
                  </Badge>
                )}
              </div>
              <p className="text-xs text-purple-200 mt-1 max-w-2xl leading-relaxed">
                Changes take effect immediately for new registrations, completed sessions, peer reviews, and platform availability. Secrets such as JWT signing keys and database URIs remain isolated in server environment configuration.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadSettings}
            disabled={loading}
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            className="bg-purple-900/40 text-purple-200 border-purple-700 hover:bg-purple-900 hover:text-white flex-shrink-0"
          >
            Refresh
          </Button>
        </div>

        {loading ? (
          <Card className="p-6 bg-white space-y-3" aria-busy="true">
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </Card>
        ) : error ? (
          <Card className="p-6 bg-white">
            <div
              role="alert"
              className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-rose-950">Unable to load settings</h3>
                  <p className="text-xs text-rose-700 mt-1">{error}</p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={loadSettings}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Retry
              </Button>
            </div>
          </Card>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Platform Settings Overview Cards */}
            <Card className="p-6 bg-white">
              <h3 className="text-base font-bold text-stone-900 mb-1">Platform Settings Overview</h3>
              <p className="text-xs text-stone-500 mb-4">
                Core configuration domains governing credits, user onboarding, exchanges, and real-time systems
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {[
                  { title: 'General', desc: 'Credit economy & meeting defaults' },
                  { title: 'Users', desc: 'Registration & role permissions' },
                  { title: 'Exchanges', desc: 'Skill exchange & booking rules' },
                  { title: 'Notifications', desc: 'Real-time Socket.IO & alerts' },
                  { title: 'Security', desc: 'Admin auth & audit trail' },
                  { title: 'Maintenance', desc: 'Platform availability gate' },
                ].map((cat) => (
                  <div
                    key={cat.title}
                    className="p-4 rounded-xl border border-stone-200/80 bg-[#FAF6EF]/60"
                  >
                    <p className="text-sm font-bold text-[#1B3D36]">{cat.title}</p>
                    <p className="text-xs text-stone-500 mt-0.5">{cat.desc}</p>
                  </div>
                ))}
              </div>
            </Card>

            {/* Quick Feature Toggles */}
            <Card className="p-6 bg-white">
              <h3 className="text-base font-bold text-stone-900 mb-1">Quick Toggle Switches</h3>
              <p className="text-xs text-stone-500 mb-4">
                Enable or pause key platform capabilities (click Save Settings below to persist)
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {[
                  {
                    label: 'Enable New User Registration',
                    desc: 'Allow new learners and mentors to sign up',
                    value: allowRegistration,
                    toggle: () => setAllowRegistration((v) => !v),
                  },
                  {
                    label: 'Enable Skill Exchanges',
                    desc: 'Allow learners to request and accept exchanges',
                    value: allowExchanges,
                    toggle: () => setAllowExchanges((v) => !v),
                  },
                  {
                    label: 'Enable Real-time Notifications',
                    desc: 'Push in-app Socket.IO alerts on events',
                    value: enableRealtimeNotifications,
                    toggle: () => setEnableRealtimeNotifications((v) => !v),
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-4 rounded-xl border border-stone-200/80 bg-[#FAF6EF]/40 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-stone-900">{item.label}</p>
                      <p className="text-[11px] text-stone-500 mt-0.5">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.value}
                      onClick={item.toggle}
                      className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                        item.value ? 'bg-[#1B3D36]' : 'bg-stone-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                          item.value ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </Card>
            {formError && (
              <div
                role="alert"
                className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2.5"
              >
                <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Credit Economy Rules */}
              <Card className="p-5 sm:p-6 bg-white space-y-5">
                <div className="pb-3 border-b border-stone-100 flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                      <Coins className="w-4 h-4 text-action" /> Credit Economy Rules
                    </h3>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Control credits minted on signup, teaching, and feedback
                    </p>
                  </div>
                  <Badge variant="emerald" size="sm">
                    Persisted
                  </Badge>
                </div>

                <Input
                  label="Initial Welcome Credits"
                  type="number"
                  min={SETTINGS_LIMITS.welcomeCredits.min}
                  max={SETTINGS_LIMITS.welcomeCredits.max}
                  step={1}
                  value={welcomeCredits}
                  onChange={(e) => setWelcomeCredits(Number(e.target.value))}
                  helperText={`Integer between ${SETTINGS_LIMITS.welcomeCredits.min} and ${SETTINGS_LIMITS.welcomeCredits.max} credits awarded on registration.`}
                />

                <Input
                  label="Session Teaching Reward"
                  type="number"
                  min={SETTINGS_LIMITS.sessionTeachingCredits.min}
                  max={SETTINGS_LIMITS.sessionTeachingCredits.max}
                  step={1}
                  value={sessionTeachingCredits}
                  onChange={(e) => setSessionTeachingCredits(Number(e.target.value))}
                  helperText={`Integer between ${SETTINGS_LIMITS.sessionTeachingCredits.min} and ${SETTINGS_LIMITS.sessionTeachingCredits.max} credits earned by mentor when a session completes.`}
                />

                <Input
                  label="Peer Review Bonus"
                  type="number"
                  min={SETTINGS_LIMITS.reviewBonusCredits.min}
                  max={SETTINGS_LIMITS.reviewBonusCredits.max}
                  step={1}
                  value={reviewBonusCredits}
                  onChange={(e) => setReviewBonusCredits(Number(e.target.value))}
                  helperText={`Integer between ${SETTINGS_LIMITS.reviewBonusCredits.min} and ${SETTINGS_LIMITS.reviewBonusCredits.max} bonus credits awarded for submitting a session review.`}
                />
              </Card>

              {/* Operations & Maintenance Mode */}
              <Card className="p-5 sm:p-6 bg-white space-y-5">
                <div className="pb-3 border-b border-stone-100 flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-purple-700" /> Session & Maintenance Controls
                    </h3>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Default conferencing mode and platform maintenance gate
                    </p>
                  </div>
                  <Badge variant={maintenanceMode ? 'amber' : 'forest'} size="sm">
                    {maintenanceMode ? 'Maintenance On' : 'Operational'}
                  </Badge>
                </div>

                <Select
                  label="Default Meeting Mode"
                  value={defaultMeetingMode}
                  onChange={(e) => setDefaultMeetingMode(e.target.value as MeetingMode)}
                  options={MEETING_MODE_OPTIONS}
                  helperText="Default video provider pre-selected for newly scheduled sessions."
                />

                <div className="p-4 rounded-xl bg-stone-50 border border-stone-200/80 flex items-center justify-between gap-4">
                  <div>
                    <h4 className="text-xs font-bold text-stone-900">Maintenance Mode</h4>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      Returns HTTP 503 to non-admin API traffic while preserving admin console access.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={maintenanceMode}
                    aria-label="Toggle maintenance mode"
                    onClick={() => setMaintenanceMode((prev) => !prev)}
                    className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-purple-500/30 ${
                      maintenanceMode ? 'bg-amber-500' : 'bg-stone-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                        maintenanceMode ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <Textarea
                  label={
                    maintenanceMode
                      ? 'Maintenance Message (Required)'
                      : 'Maintenance Message'
                  }
                  value={maintenanceMessage}
                  onChange={(e) => setMaintenanceMessage(e.target.value)}
                  maxLength={SETTINGS_LIMITS.maintenanceMessage.maxLength}
                  showCount
                  rows={3}
                  required={maintenanceMode}
                  helperText="Displayed to users when maintenance mode is active."
                />
              </Card>
            </div>

            {/* Action Bar */}
            <Card className="p-4 sm:p-5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-stone-500">
                <span>
                  Last updated by{' '}
                  <strong className="text-stone-800">
                    {getUpdatedByDisplay(savedSettings?.updatedBy)}
                  </strong>
                  {savedSettings?.updatedAt
                    ? ` on ${new Date(savedSettings.updatedAt).toLocaleString()}`
                    : ''}
                </span>
                <span className="block text-[11px] text-stone-400 mt-0.5">
                  Setting updates emit server audit events (full DB audit journal integration scheduled for PR 15).
                </span>
              </div>

              <div className="flex items-center gap-2.5 self-end sm:self-auto">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleReset}
                  disabled={!isDirty || saving}
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                >
                  Reset
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={saving}
                  disabled={!isDirty}
                  leftIcon={<Save className="w-3.5 h-3.5" />}
                >
                  Save Settings
                </Button>
              </div>
            </Card>

            {/* Non-Secret Runtime Environment Info */}
            <Card className="p-5 sm:p-6 bg-white">
              <div className="pb-4 border-b border-stone-100 mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                    <Server className="w-4 h-4 text-purple-700" /> Read-Only Environment Summary
                  </h3>
                  <p className="text-xs text-stone-500">
                    Non-sensitive server runtime metadata (secrets are never exposed)
                  </p>
                </div>
                <Badge variant="stone" size="sm" icon={<Lock className="w-3 h-3" />}>
                  Secrets Protected
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/70 flex items-center justify-between">
                  <span className="font-semibold text-stone-600">JWT Token Expiration</span>
                  <span className="font-mono font-bold text-purple-900">
                    {runtimeInfo?.jwtExpiresIn || '7d'}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/70 flex items-center justify-between">
                  <span className="font-semibold text-stone-600">Runtime Environment</span>
                  <span className="font-mono font-bold text-purple-900 capitalize">
                    {runtimeInfo?.environment || 'development'}
                  </span>
                </div>
              </div>
            </Card>
          </form>
        )}
      </div>
    </div>
  );
};
