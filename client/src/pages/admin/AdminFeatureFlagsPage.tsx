import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  History,
  Plus,
  Search,
  Sliders,
  ToggleRight,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';

type EnvironmentName = 'Production' | 'Staging' | 'Development';
type FlagStatus = 'Enabled' | 'Gradual Rollout' | 'Disabled';
type StatusFilter = 'All Flags' | FlagStatus;
type TargetSegment = 'All Users' | 'Verified Mentors' | 'Beta Testers';

interface EnvRolloutState {
  enabled: boolean;
  rolloutPercent: number;
  segment: TargetSegment;
}

interface FeatureFlagItem {
  id: string;
  key: string;
  name: string;
  description: string;
  environments: Record<EnvironmentName, EnvRolloutState>;
}

interface FlagChangeLog {
  id: string;
  timestamp: string;
  flagKey: string;
  environment: EnvironmentName;
  summary: string;
  isKillSwitch?: boolean;
}

const ENVIRONMENTS: EnvironmentName[] = ['Production', 'Staging', 'Development'];
const STATUS_FILTERS: StatusFilter[] = [
  'All Flags',
  'Enabled',
  'Gradual Rollout',
  'Disabled',
];
const TARGET_SEGMENTS: TargetSegment[] = [
  'All Users',
  'Verified Mentors',
  'Beta Testers',
];

const INITIAL_FLAGS: FeatureFlagItem[] = [
  {
    id: 'ff-ai-match',
    key: 'ai_mentor_matching_v2',
    name: 'AI-Powered Skill & Mentor Matching',
    description:
      'Semantic vector matching engine pairing learners with verified mentors by skill depth and availability.',
    environments: {
      Production: { enabled: true, rolloutPercent: 100, segment: 'All Users' },
      Staging: { enabled: true, rolloutPercent: 100, segment: 'All Users' },
      Development: { enabled: true, rolloutPercent: 100, segment: 'All Users' },
    },
  },
  {
    id: 'ff-group-rooms',
    key: 'group_study_rooms',
    name: 'Multi-Learner Live Study Rooms',
    description:
      'Shared WebRTC study rooms supporting up to 6 learners with collaborative whiteboard and credit split.',
    environments: {
      Production: { enabled: true, rolloutPercent: 35, segment: 'Beta Testers' },
      Staging: { enabled: true, rolloutPercent: 80, segment: 'All Users' },
      Development: { enabled: true, rolloutPercent: 100, segment: 'All Users' },
    },
  },
  {
    id: 'ff-credit-topup',
    key: 'instant_credit_topup',
    name: 'Instant Credit Top-Up via UPI/Stripe',
    description:
      'Sub-second credit wallet settlement via Stripe Checkout and UPI Instant Pay rails.',
    environments: {
      Production: { enabled: true, rolloutPercent: 100, segment: 'All Users' },
      Staging: { enabled: true, rolloutPercent: 100, segment: 'All Users' },
      Development: { enabled: true, rolloutPercent: 100, segment: 'All Users' },
    },
  },
  {
    id: 'ff-code-sandbox',
    key: 'peer_code_sandbox',
    name: 'In-Browser Collaborative Code Sandbox',
    description:
      'Real-time multiplayer TypeScript and Python execution containers inside video sessions.',
    environments: {
      Production: { enabled: true, rolloutPercent: 15, segment: 'Verified Mentors' },
      Staging: { enabled: true, rolloutPercent: 60, segment: 'Verified Mentors' },
      Development: { enabled: true, rolloutPercent: 100, segment: 'All Users' },
    },
  },
  {
    id: 'ff-legacy-sched',
    key: 'legacy_session_scheduler',
    name: 'Legacy Calendar Booking Flow',
    description:
      'Deprecated v1 timezone booking widget retained strictly for emergency rollback compatibility.',
    environments: {
      Production: { enabled: false, rolloutPercent: 0, segment: 'All Users' },
      Staging: { enabled: false, rolloutPercent: 0, segment: 'Beta Testers' },
      Development: { enabled: true, rolloutPercent: 25, segment: 'Beta Testers' },
    },
  },
];

function deriveFlagStatus(state: EnvRolloutState): FlagStatus {
  if (!state.enabled || state.rolloutPercent === 0) return 'Disabled';
  if (state.rolloutPercent < 100) return 'Gradual Rollout';
  return 'Enabled';
}

const STATUS_BADGE_MAP: Record<FlagStatus, string> = {
  Enabled: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  'Gradual Rollout': 'border-amber-200 bg-[#FEF3C7] text-[#B45309]',
  Disabled: 'border-slate-300 bg-slate-100 text-slate-600',
};

const SEGMENT_BADGE_MAP: Record<TargetSegment, string> = {
  'All Users': 'border-slate-200 bg-slate-100 text-slate-700',
  'Verified Mentors': 'border-teal-200 bg-teal-50 text-teal-700',
  'Beta Testers': 'border-violet-200 bg-violet-50 text-violet-700',
};

export const AdminFeatureFlagsPage: React.FC = () => {
  const toast = useToast();

  const [flags, setFlags] = useState<FeatureFlagItem[]>(INITIAL_FLAGS);
  const [activeEnv, setActiveEnv] = useState<EnvironmentName>('Production');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All Flags');
  const [copiedFlagKey, setCopiedFlagKey] = useState<string | null>(null);
  const [changeLogs, setChangeLogs] = useState<FlagChangeLog[]>([
    {
      id: 'log-init-1',
      timestamp: 'Dec 9, 2026 • 10:15 AM',
      flagKey: 'group_study_rooms',
      environment: 'Production',
      summary: 'Expanded rollout from 20% to 35% for Beta Testers',
    },
  ]);

  // Create Feature Flag Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newEnv, setNewEnv] = useState<EnvironmentName>('Production');
  const [newRollout, setNewRollout] = useState(25);

  // Edit Targeting Modal State
  const [editingFlag, setEditingFlag] = useState<FeatureFlagItem | null>(null);
  const [editSegment, setEditSegment] = useState<TargetSegment>('All Users');
  const [editRollout, setEditRollout] = useState(100);
  const [editDescription, setEditDescription] = useState('');

  // Emergency Kill-Switch Confirmation Modal State
  const [killSwitchTarget, setKillSwitchTarget] =
    useState<FeatureFlagItem | null>(null);

  const appendLog = (
    flagKey: string,
    environment: EnvironmentName,
    summary: string,
    isKillSwitch = false
  ) => {
    setChangeLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        timestamp: 'Just now',
        flagKey,
        environment,
        summary,
        isKillSwitch,
      },
      ...prev.slice(0, 7),
    ]);
  };

  const filteredFlags = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return flags.filter((flag) => {
      const envState = flag.environments[activeEnv];
      const status = deriveFlagStatus(envState);
      if (statusFilter !== 'All Flags' && status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      return (
        flag.key.toLowerCase().includes(query) ||
        flag.name.toLowerCase().includes(query) ||
        flag.description.toLowerCase().includes(query)
      );
    });
  }, [flags, activeEnv, statusFilter, searchQuery]);

  const handleCopyKey = async (flagKey: string) => {
    try {
      await navigator.clipboard.writeText(flagKey);
    } catch {
      // Safe fallback outside DOM clipboard
    }
    setCopiedFlagKey(flagKey);
    toast.info(`Copied flag key "${flagKey}" to clipboard.`);
    window.setTimeout(() => {
      setCopiedFlagKey((prev) => (prev === flagKey ? null : prev));
    }, 1800);
  };

  const commitToggleFlag = (flag: FeatureFlagItem, nextEnabled: boolean, isKillSwitch = false) => {
    setFlags((prev) =>
      prev.map((item) => {
        if (item.id !== flag.id) return item;
        const currentEnvState = item.environments[activeEnv];
        const nextPercent = nextEnabled
          ? currentEnvState.rolloutPercent === 0
            ? 100
            : currentEnvState.rolloutPercent
          : 0;
        return {
          ...item,
          environments: {
            ...item.environments,
            [activeEnv]: {
              ...currentEnvState,
              enabled: nextEnabled,
              rolloutPercent: nextPercent,
            },
          },
        };
      })
    );

    if (nextEnabled) {
      appendLog(flag.key, activeEnv, `Enabled flag in ${activeEnv}`);
      toast.success(`Enabled "${flag.key}" in ${activeEnv}.`, 'Flag Enabled');
    } else {
      appendLog(
        flag.key,
        activeEnv,
        isKillSwitch
          ? `Emergency kill-switch triggered in ${activeEnv} (0% rollout)`
          : `Disabled flag in ${activeEnv}`,
        isKillSwitch
      );
      toast.warning(
        `Disabled "${flag.key}" in ${activeEnv}.`,
        isKillSwitch ? 'Kill-Switch Activated' : 'Flag Disabled'
      );
    }
  };

  const handleMasterToggle = (flag: FeatureFlagItem) => {
    const currentState = flag.environments[activeEnv];
    const nextEnabled = !currentState.enabled;

    if (!nextEnabled && activeEnv === 'Production') {
      setKillSwitchTarget(flag);
      return;
    }

    commitToggleFlag(flag, nextEnabled, false);
  };

  const handleConfirmKillSwitch = () => {
    if (!killSwitchTarget) return;
    commitToggleFlag(killSwitchTarget, false, true);
    setKillSwitchTarget(null);
  };

  const handleRolloutChange = (flag: FeatureFlagItem, nextPercent: number) => {
    setFlags((prev) =>
      prev.map((item) => {
        if (item.id !== flag.id) return item;
        return {
          ...item,
          environments: {
            ...item.environments,
            [activeEnv]: {
              ...item.environments[activeEnv],
              enabled: nextPercent > 0,
              rolloutPercent: nextPercent,
            },
          },
        };
      })
    );
  };

  const openEditTargetingModal = (flag: FeatureFlagItem) => {
    const currentState = flag.environments[activeEnv];
    setEditingFlag(flag);
    setEditSegment(currentState.segment);
    setEditRollout(currentState.rolloutPercent);
    setEditDescription(flag.description);
  };

  const handleSaveTargeting = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingFlag) return;

    setFlags((prev) =>
      prev.map((item) => {
        if (item.id !== editingFlag.id) return item;
        return {
          ...item,
          description: editDescription.trim() || item.description,
          environments: {
            ...item.environments,
            [activeEnv]: {
              enabled: editRollout > 0,
              rolloutPercent: editRollout,
              segment: editSegment,
            },
          },
        };
      })
    );
    appendLog(
      editingFlag.key,
      activeEnv,
      `Updated targeting to ${editSegment} (${editRollout}%)`
    );
    toast.success(
      `Saved targeting for "${editingFlag.key}" (${editSegment} • ${editRollout}%).`,
      'Targeting Updated'
    );
    setEditingFlag(null);
  };

  const handleCreateFlag = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanedKey = newKey
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '');

    if (!cleanedKey || !newName.trim()) {
      toast.warning('Please enter both a Flag Key slug and Display Name.');
      return;
    }

    if (flags.some((f) => f.key === cleanedKey)) {
      toast.error(`Flag key "${cleanedKey}" already exists.`);
      return;
    }

    const createEnvState = (targetEnv: EnvironmentName): EnvRolloutState => {
      if (targetEnv === newEnv) {
        return {
          enabled: newRollout > 0,
          rolloutPercent: newRollout,
          segment: newRollout < 100 && newRollout > 0 ? 'Beta Testers' : 'All Users',
        };
      }
      return { enabled: false, rolloutPercent: 0, segment: 'Beta Testers' };
    };

    const created: FeatureFlagItem = {
      id: `ff-${Date.now()}`,
      key: cleanedKey,
      name: newName.trim(),
      description:
        newDescription.trim() ||
        'Gradual feature rollout configured from Feature Flags Manager.',
      environments: {
        Production: createEnvState('Production'),
        Staging: createEnvState('Staging'),
        Development: createEnvState('Development'),
      },
    };

    setFlags((prev) => [created, ...prev]);
    setActiveEnv(newEnv);
    appendLog(
      cleanedKey,
      newEnv,
      `Created flag with ${newRollout}% initial rollout in ${newEnv}`
    );
    setCreateModalOpen(false);
    setNewKey('');
    setNewName('');
    setNewDescription('');
    setNewRollout(25);
    toast.success(`Created feature flag "${cleanedKey}".`, 'Flag Created');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <AdminHeader
        title="Feature Flags & Rollouts"
        subtitle="Control gradual feature rollouts, beta experiments, and emergency kill-switches across environments"
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Page Header & Top Action Bar */}
        <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D9822B] ring-1 ring-amber-200/70">
              <ToggleRight className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
                Feature Flags &amp; Rollouts
              </h1>
              <p className="text-sm text-slate-500">
                Control gradual feature rollouts, beta experiments, and emergency kill-switches across environments
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-[#D9822B] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-[#D9822B]/25 transition-colors hover:bg-[#c27222] sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            Create Feature Flag
          </button>
        </section>

        {/* Environment Switcher & Filter Bar */}
        <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Environment Tabs */}
            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
              {ENVIRONMENTS.map((env) => {
                const isSelected = activeEnv === env;
                return (
                  <button
                    key={env}
                    type="button"
                    onClick={() => setActiveEnv(env)}
                    className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'bg-[#0F172A] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-white hover:text-[#0F172A]'
                    }`}
                  >
                    {env === 'Production' && (
                      <span className="h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-emerald-500/30" />
                    )}
                    {env}
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by flag key or feature name..."
                aria-label="Search feature flags"
                className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#D9822B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
              />
            </div>
          </div>

          {/* Status Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            {STATUS_FILTERS.map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#D9822B] text-white shadow-xs'
                      : 'border border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                  }`}
                >
                  {status}
                </button>
              );
            })}
            <span className="ml-auto text-xs text-slate-500">
              Showing {filteredFlags.length} flags in{' '}
              <strong className="text-[#0F172A]">{activeEnv}</strong>
            </span>
          </div>
        </section>

        {/* Feature Flags List / Table */}
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs">
          <div className="divide-y divide-slate-100">
            {filteredFlags.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500">
                No feature flags match your current environment or status filters.
              </div>
            ) : (
              filteredFlags.map((flag) => {
                const envState = flag.environments[activeEnv];
                const derivedStatus = deriveFlagStatus(envState);
                const isCopied = copiedFlagKey === flag.key;

                return (
                  <div
                    key={flag.id}
                    className="flex flex-col gap-4 px-5 py-5 transition-colors hover:bg-slate-50/70 lg:flex-row lg:items-center lg:justify-between"
                  >
                    {/* Left: Name, Key Chip, Description & Segment */}
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-sm font-bold text-[#0F172A]">
                          {flag.name}
                        </h3>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_MAP[derivedStatus]}`}
                        >
                          {derivedStatus}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${SEGMENT_BADGE_MAP[envState.segment]}`}
                        >
                          {envState.segment}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500">{flag.description}</p>

                      <div className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1">
                        <code className="font-mono text-xs font-semibold text-[#0F172A]">
                          {flag.key}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopyKey(flag.key)}
                          aria-label={`Copy flag key ${flag.key}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D9822B] hover:underline"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Right: Rollout Slider, Master Toggle & Edit Targeting */}
                    <div className="flex flex-wrap items-center gap-4 lg:shrink-0">
                      {/* Rollout Percentage Slider */}
                      <div className="w-44 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-500">Rollout</span>
                          <span className="font-bold text-[#0F172A]">
                            {envState.rolloutPercent}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={envState.rolloutPercent}
                          onChange={(e) =>
                            handleRolloutChange(flag, Number(e.target.value))
                          }
                          aria-label={`${flag.name} rollout percentage`}
                          className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-[#D9822B]"
                        />
                      </div>

                      {/* Edit Targeting Button */}
                      <button
                        type="button"
                        onClick={() => openEditTargetingModal(flag)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#D9822B] hover:text-[#D9822B]"
                      >
                        <Sliders className="h-3.5 w-3.5 text-[#D9822B]" />
                        Edit Targeting
                      </button>

                      {/* Master Enabled/Disabled Switch */}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={envState.enabled}
                        aria-label={`Toggle ${flag.key} in ${activeEnv}`}
                        onClick={() => handleMasterToggle(flag)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                          envState.enabled ? 'bg-[#D9822B]' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition ${
                            envState.enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Recent Flag & Kill-Switch Change Log */}
        <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#D9822B]" />
              <h2 className="text-sm font-bold text-[#0F172A]">
                Recent Rollout &amp; Kill-Switch Activity
              </h2>
            </div>
            <span className="text-xs text-slate-400">Session UI audit state</span>
          </div>
          <div className="mt-3 space-y-2">
            {changeLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <code className="rounded bg-white px-2 py-0.5 font-mono font-semibold text-[#0F172A] ring-1 ring-slate-200">
                    {log.flagKey}
                  </code>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      log.isKillSwitch
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-[#FEF3C7] text-[#B45309]'
                    }`}
                  >
                    {log.environment}
                  </span>
                  <span className="text-slate-700">{log.summary}</span>
                </div>
                <span className="text-[11px] text-slate-400">{log.timestamp}</span>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Create Feature Flag Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Create Feature Flag"
      >
        <form onSubmit={handleCreateFlag} className="space-y-4">
          <div>
            <label
              htmlFor="flag-key-input"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Flag Key Slug
            </label>
            <input
              id="flag-key-input"
              type="text"
              required
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              placeholder="e.g., ai_session_notes_v2"
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="flag-name-input"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Display Name
            </label>
            <input
              id="flag-name-input"
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Automated Session Takeaways"
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="flag-desc-input"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Description
            </label>
            <textarea
              id="flag-desc-input"
              rows={2}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Summarize experiment goal and fallback behavior..."
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="flag-env-select"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Environment
              </label>
              <select
                id="flag-env-select"
                value={newEnv}
                onChange={(e) => setNewEnv(e.target.value as EnvironmentName)}
                className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                {ENVIRONMENTS.map((env) => (
                  <option key={env} value={env}>
                    {env}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="flag-rollout-input"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Initial Rollout ({newRollout}%)
              </label>
              <input
                id="flag-rollout-input"
                type="range"
                min={0}
                max={100}
                step={5}
                value={newRollout}
                onChange={(e) => setNewRollout(Number(e.target.value))}
                className="mt-3.5 h-1.5 w-full cursor-pointer accent-[#D9822B]"
              />
            </div>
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
              className="rounded-lg bg-[#D9822B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#c27222]"
            >
              Create Flag
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Targeting Modal */}
      <Modal
        isOpen={Boolean(editingFlag)}
        onClose={() => setEditingFlag(null)}
        title={
          editingFlag
            ? `Edit Targeting: ${editingFlag.key} (${activeEnv})`
            : 'Edit Targeting'
        }
      >
        {editingFlag && (
          <form onSubmit={handleSaveTargeting} className="space-y-4">
            <div>
              <label
                htmlFor="edit-segment-select"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Target Audience Segment
              </label>
              <select
                id="edit-segment-select"
                value={editSegment}
                onChange={(e) => setEditSegment(e.target.value as TargetSegment)}
                className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-medium text-[#0F172A]"
              >
                {TARGET_SEGMENTS.map((seg) => (
                  <option key={seg} value={seg}>
                    {seg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-rollout-range"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Rollout Percentage ({editRollout}%)
              </label>
              <input
                id="edit-rollout-range"
                type="range"
                min={0}
                max={100}
                step={5}
                value={editRollout}
                onChange={(e) => setEditRollout(Number(e.target.value))}
                className="mt-2 h-1.5 w-full cursor-pointer accent-[#D9822B]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-flag-desc"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Notes &amp; Description
              </label>
              <textarea
                id="edit-flag-desc"
                rows={2}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingFlag(null)}
                className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#D9822B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#c27222]"
              >
                Save Targeting
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Emergency Kill-Switch Confirmation Modal */}
      <Modal
        isOpen={Boolean(killSwitchTarget)}
        onClose={() => setKillSwitchTarget(null)}
        title="Emergency Kill-Switch Confirmation"
      >
        {killSwitchTarget && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-4">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div className="space-y-1 text-xs text-rose-900">
                <p className="font-bold">
                  You are disabling{' '}
                  <code className="font-mono">{killSwitchTarget.key}</code> in Production.
                </p>
                <p>
                  This immediately drops rollout to 0% for active users and records an emergency kill-switch event in the audit log.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setKillSwitchTarget(null)}
                className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Keep Active
              </button>
              <button
                type="button"
                onClick={handleConfirmKillSwitch}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Confirm Kill-Switch
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AdminFeatureFlagsPage;
