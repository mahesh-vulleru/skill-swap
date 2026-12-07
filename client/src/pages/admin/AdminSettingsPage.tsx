import React, { useState, useEffect, useCallback } from 'react';
import {
  Sliders,
  Save,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import { Header } from '../../components/layout/Header';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { SkeletonRow } from '../../components/common/Skeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';

interface PlatformSettingItem {
  _id: string;
  key: string;
  value: string | number | boolean;
  description?: string;
  updatedBy?: { _id: string; name?: string; email?: string } | string | null;
  updatedAt: string;
}

const SETTING_LABELS: Record<string, string> = {
  welcomeCredits: 'Initial Welcome Credits',
  sessionMentorCredits: 'Session Mentorship Reward (Credits)',
  reviewBonusCredits: 'Peer Review Bonus (Credits)',
  maintenanceMode: 'Platform Maintenance Mode',
  defaultMeetingMode: 'Default Video Meeting Provider',
  maxSessionDurationMinutes: 'Maximum Session Duration (Minutes)',
};

export const AdminSettingsPage: React.FC = () => {
  const { success, error: toastError } = useToast();

  const [settings, setSettings] = useState<PlatformSettingItem[]>([]);
  const [draftValues, setDraftValues] = useState<Record<string, string | number | boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const syncDrafts = (items: PlatformSettingItem[]) => {
    const next: Record<string, string | number | boolean> = {};
    for (const item of items) {
      next[item.key] = item.value;
    }
    setDraftValues(next);
  };

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/admin/settings');
      if (res.data?.success) {
        const list: PlatformSettingItem[] = res.data.settings || [];
        setSettings(list);
        syncDrafts(list);
      } else {
        setError(res.data?.message || 'Failed to load platform settings.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load platform settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const changedSettings = settings.filter((item) => draftValues[item.key] !== item.value);
  const hasChanges = changedSettings.length > 0;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasChanges) return;

    setSaving(true);
    try {
      const payload = changedSettings.map((item) => ({
        key: item.key,
        value: draftValues[item.key],
      }));

      const res = await api.put('/admin/settings', { settings: payload });
      if (res.data?.success) {
        const updatedList: PlatformSettingItem[] = res.data.settings || [];
        setSettings(updatedList);
        syncDrafts(updatedList);
        success('Platform settings saved and logged to audit trail.');
      } else {
        toastError(res.data?.message || 'Failed to save platform settings.');
      }
    } catch (err: any) {
      toastError(err?.message || 'Failed to save platform settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col font-sans">
      <Header
        title="Platform Configuration & Settings"
        subtitle="Manage persistent platform parameters, credit economy defaults, and maintenance controls"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        <Breadcrumbs
          items={[
            { label: 'Administration', href: '/admin' },
            { label: 'Platform Settings' },
          ]}
        />

        {/* Status Banner */}
        <div className="p-5 rounded-2xl bg-purple-900/10 border border-purple-300 text-purple-950 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-xl bg-purple-100 border border-purple-300 text-purple-800 flex-shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-stone-900">
                  Database-Backed Runtime Configuration
                </h3>
                <Badge variant="emerald" size="sm">Live Persistence</Badge>
              </div>
              <p className="text-xs text-stone-600 mt-1 max-w-2xl leading-relaxed">
                Changes saved here persist in MongoDB and automatically generate an immutable audit log entry.
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchSettings}
            isLoading={loading}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            className="self-end sm:self-auto flex-shrink-0"
          >
            Refresh
          </Button>
        </div>

        {/* Settings Form Card */}
        <Card className="p-6 bg-white">
          <div className="pb-4 border-b border-stone-100 mb-6 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-purple-700" /> Active System Parameters
              </h3>
              <p className="text-xs text-stone-500">Edit values below and save to apply</p>
            </div>
            {hasChanges && (
              <Badge variant="amber" size="sm">
                {changedSettings.length} Unsaved Change{changedSettings.length > 1 ? 's' : ''}
              </Badge>
            )}
          </div>

          {loading ? (
            <div className="space-y-3">
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
            </div>
          ) : error ? (
            <div className="p-5 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-rose-800">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-bold">Could not load platform settings</p>
                  <p className="text-[11px] text-rose-700 mt-0.5">{error}</p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchSettings}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Retry
              </Button>
            </div>
          ) : settings.length === 0 ? (
            <EmptyState
              title="No Platform Settings Found"
              description="No configuration keys exist in the database yet."
            />
          ) : (
            <form onSubmit={handleSave} className="space-y-6">
              <div className="divide-y divide-stone-100">
                {settings.map((cfg) => {
                  const val = draftValues[cfg.key] ?? cfg.value;
                  const updatedByObj =
                    cfg.updatedBy && typeof cfg.updatedBy === 'object' ? cfg.updatedBy : null;

                  return (
                    <div
                      key={cfg.key}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-stone-900">
                            {SETTING_LABELS[cfg.key] || cfg.key}
                          </h4>
                          <span className="font-mono text-[10px] text-stone-400">({cfg.key})</span>
                        </div>
                        {cfg.description && (
                          <p className="text-[11px] text-stone-500">{cfg.description}</p>
                        )}
                        <p className="text-[10px] text-stone-400">
                          Last updated: {new Date(cfg.updatedAt).toLocaleString()}
                          {updatedByObj?.name ? ` by ${updatedByObj.name}` : ''}
                        </p>
                      </div>

                      <div className="w-full sm:w-64 flex-shrink-0">
                        {typeof cfg.value === 'boolean' ? (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftValues((prev) => ({ ...prev, [cfg.key]: !Boolean(val) }))
                            }
                            className={`w-full px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                              Boolean(val)
                                ? 'bg-amber-50 border-amber-300 text-amber-900'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            }`}
                          >
                            {Boolean(val) ? 'Enabled (Maintenance Active)' : 'Disabled (Normal Operation)'}
                          </button>
                        ) : cfg.key === 'defaultMeetingMode' ? (
                          <Select
                            value={String(val)}
                            onChange={(e) =>
                              setDraftValues((prev) => ({ ...prev, [cfg.key]: e.target.value }))
                            }
                            options={[
                              { value: 'Google Meet', label: 'Google Meet' },
                              { value: 'Zoom', label: 'Zoom' },
                              { value: 'SkillSwap Live Video', label: 'SkillSwap Live Video' },
                            ]}
                          />
                        ) : typeof cfg.value === 'number' ? (
                          <Input
                            type="number"
                            min={0}
                            value={String(val)}
                            onChange={(e) =>
                              setDraftValues((prev) => ({
                                ...prev,
                                [cfg.key]: e.target.value === '' ? 0 : Number(e.target.value),
                              }))
                            }
                          />
                        ) : (
                          <Input
                            type="text"
                            value={String(val)}
                            onChange={(e) =>
                              setDraftValues((prev) => ({ ...prev, [cfg.key]: e.target.value }))
                            }
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-stone-100 flex items-center justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!hasChanges || saving}
                  onClick={() => syncDrafts(settings)}
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                >
                  Reset
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={!hasChanges}
                  isLoading={saving}
                  leftIcon={<Save className="w-3.5 h-3.5" />}
                >
                  Save Settings
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
};
