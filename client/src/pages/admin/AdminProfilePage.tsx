import React, { useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Globe,
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  Monitor,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Modal } from '../../components/common/Modal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

interface DigestPreferences {
  highPriorityTickets: boolean;
  moderationFlags: boolean;
  systemWarnings: boolean;
}

interface LoginSession {
  id: string;
  deviceLabel: string;
  platformType: 'desktop' | 'laptop' | 'mobile';
  ipAddress: string;
  lastActive: string;
  isCurrent: boolean;
}

const TIMEZONE_OPTIONS = [
  'Asia/Kolkata (IST)',
  'UTC',
  'America/New_York',
] as const;

const BACKUP_RECOVERY_CODES = [
  'SKLP-8419-20FA',
  'SKLP-5392-77BC',
  'SKLP-1048-93DE',
  'SKLP-6721-44MN',
  'SKLP-3984-12PQ',
  'SKLP-9205-68XY',
];

const INITIAL_SESSIONS: LoginSession[] = [
  {
    id: 'sess-current',
    deviceLabel: 'Windows 11 • Chrome • Hyderabad, IN — Current Session',
    platformType: 'desktop',
    ipAddress: '103.87.142.19',
    lastActive: 'Active now',
    isCurrent: true,
  },
  {
    id: 'sess-macbook',
    deviceLabel: 'MacBook Pro • Safari • Bengaluru, IN',
    platformType: 'laptop',
    ipAddress: '49.207.88.114',
    lastActive: '2 hours ago',
    isCurrent: false,
  },
  {
    id: 'sess-iphone',
    deviceLabel: 'iPhone 15 Pro • iOS Companion • Hyderabad, IN',
    platformType: 'mobile',
    ipAddress: '103.87.142.22',
    lastActive: 'Yesterday, 08:40 PM',
    isCurrent: false,
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (!parts[0]) return 'AD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getPasswordStrength(password: string): {
  score: number;
  label: string;
  barColor: string;
  textColor: string;
} {
  if (!password) {
    return { score: 0, label: 'Enter a password', barColor: 'bg-slate-200', textColor: 'text-slate-400' };
  }
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) {
    return { score: 1, label: 'Weak', barColor: 'bg-rose-500', textColor: 'text-rose-600' };
  }
  if (score === 2) {
    return { score: 2, label: 'Fair', barColor: 'bg-[#D9822B]', textColor: 'text-[#B45309]' };
  }
  if (score === 3) {
    return { score: 3, label: 'Good', barColor: 'bg-sky-500', textColor: 'text-sky-700' };
  }
  return { score: 4, label: 'Strong', barColor: 'bg-emerald-500', textColor: 'text-emerald-700' };
}

export const AdminProfilePage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const defaultName =
    !user?.name || user.name === 'Admin Master' ? 'Aarav Sharma' : user.name;
  const workEmail = user?.email || 'admin@skillswap.com';

  // Personal Profile & Preferences State
  const [fullName, setFullName] = useState(defaultName);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [timezone, setTimezone] = useState<string>('Asia/Kolkata (IST)');
  const [digests, setDigests] = useState<DigestPreferences>({
    highPriorityTickets: true,
    moderationFlags: true,
    systemWarnings: true,
  });

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Two-Factor Authentication State
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [codesCopied, setCodesCopied] = useState(false);

  // Active Sessions State
  const [sessions, setSessions] = useState<LoginSession[]>(INITIAL_SESSIONS);

  const passwordStrength = useMemo(
    () => getPasswordStrength(newPassword),
    [newPassword]
  );

  const handleAvatarUploadChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.warning('Please select a valid PNG, JPG, or WebP image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarPreviewUrl(reader.result);
        toast.info(`Loaded preview for ${file.name}. Click Save Profile to apply.`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = (event: React.FormEvent) => {
    event.preventDefault();
    if (!fullName.trim()) {
      toast.warning('Full Name cannot be empty.');
      return;
    }
    toast.success(
      `Saved administrator profile and ${timezone} notification preferences.`,
      'Profile Updated'
    );
  };

  const handleUpdatePassword = (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.warning('Please fill in all password fields.');
      return;
    }
    if (newPassword.length < 8) {
      toast.warning('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New password and confirmation do not match.');
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    toast.success('Your administrator password has been updated.', 'Password Changed');
  };

  const handleToggleTwoFactor = () => {
    if (twoFactorEnabled) {
      setTwoFactorEnabled(false);
      toast.info('Two-factor authentication has been disabled.', '2FA Disabled');
      return;
    }
    setTotpCode('');
    setCodesCopied(false);
    setSetupModalOpen(true);
  };

  const handleVerifyAndEnable2FA = (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = totpCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleaned)) {
      toast.warning('Enter a valid 6-digit authenticator verification code.');
      return;
    }
    setTwoFactorEnabled(true);
    setSetupModalOpen(false);
    toast.success(
      'Two-factor authentication (TOTP) is now active on your account.',
      '2FA Enabled'
    );
  };

  const handleCopyRecoveryCodes = async () => {
    const formatted = BACKUP_RECOVERY_CODES.join('\n');
    try {
      await navigator.clipboard.writeText(formatted);
      setCodesCopied(true);
      toast.success('Backup recovery codes copied to clipboard.');
    } catch {
      setCodesCopied(true);
      toast.info('Recovery codes ready to save.');
    }
  };

  const handleDownloadRecoveryCodes = () => {
    const content = `SkillSwap Admin Backup Recovery Codes\nAccount: ${workEmail}\n\n${BACKUP_RECOVERY_CODES.join(
      '\n'
    )}\n`;
    try {
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'skillswap-admin-recovery-codes.txt');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      // Safe fallback outside DOM
    }
    toast.success('Downloaded backup recovery codes file.');
  };

  const handleRevokeSession = (session: LoginSession) => {
    setSessions((prev) => prev.filter((item) => item.id !== session.id));
    toast.info(`Revoked session: ${session.deviceLabel}`, 'Session Revoked');
  };

  const handleSignOutAllOtherSessions = () => {
    const otherCount = sessions.filter((item) => !item.isCurrent).length;
    if (otherCount === 0) {
      toast.info('No other active login sessions to revoke.');
      return;
    }
    setSessions((prev) => prev.filter((item) => item.isCurrent));
    toast.success(
      `Signed out ${otherCount} other active session(s).`,
      'Sessions Cleared'
    );
  };

  const renderDeviceIcon = (platformType: LoginSession['platformType']) => {
    if (platformType === 'mobile') return Smartphone;
    if (platformType === 'laptop') return Laptop;
    return Monitor;
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <AdminHeader
        title="Admin Profile & Security"
        subtitle="Manage your administrator identity, password credentials, two-factor authentication, and active login sessions"
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Page Header */}
        <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#D9822B] ring-1 ring-amber-200/70">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
                Admin Profile &amp; Security
              </h1>
              <p className="text-sm text-slate-500">
                Manage your administrator identity, password credentials, two-factor authentication, and active login sessions
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-2 self-start rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 sm:self-auto">
            <BadgeCheck className="h-4 w-4 text-emerald-600" />
            Super Admin • Verified Account
          </span>
        </section>

        {/* Top 2-Column Grid: Personal Profile + Password & 2FA */}
        <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Card 1: Personal Profile & Preferences */}
          <form
            onSubmit={handleSaveProfile}
            className="xl:col-span-6 flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-xs space-y-6"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Personal Profile &amp; Preferences
                  </h2>
                  <p className="text-xs text-slate-500">
                    Identity details, regional timezone, and email digest alerts
                  </p>
                </div>
                <span className="rounded-full border border-amber-200 bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#B45309]">
                  Super Admin
                </span>
              </div>

              {/* Avatar + Upload Preview */}
              <div className="flex flex-wrap items-center gap-4">
                {avatarPreviewUrl ? (
                  <img
                    src={avatarPreviewUrl}
                    alt={fullName}
                    className="h-16 w-16 rounded-2xl object-cover ring-2 ring-[#D9822B]/30"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FEF3C7] text-lg font-bold text-[#B45309] ring-1 ring-amber-200">
                    {getInitials(fullName)}
                  </div>
                )}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUploadChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#D9822B] hover:text-[#D9822B]"
                    >
                      <Camera className="h-3.5 w-3.5 text-[#D9822B]" />
                      Upload Photo Preview
                    </button>
                    {avatarPreviewUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarPreviewUrl(null)}
                        className="text-xs font-semibold text-slate-500 hover:text-rose-600"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    PNG, JPG or WebP up to 2MB. Displayed across audit logs and replies.
                  </p>
                </div>
              </div>

              {/* Name, Email, Timezone */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="admin-full-name"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Full Name
                  </label>
                  <input
                    id="admin-full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm font-medium text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-timezone"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Timezone
                  </label>
                  <div className="relative mt-1.5">
                    <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <select
                      id="admin-timezone"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm font-medium text-[#0F172A] focus:border-[#D9822B] focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
                    >
                      {TIMEZONE_OPTIONS.map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="admin-work-email"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Work Email
                  </label>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    Verified
                  </span>
                </div>
                <input
                  id="admin-work-email"
                  type="email"
                  readOnly
                  value={workEmail}
                  className="mt-1.5 w-full cursor-not-allowed rounded-lg border border-[#E2E8F0] bg-slate-100 px-3 py-2 text-sm text-slate-600"
                />
              </div>

              {/* Notification Digest Switches */}
              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Bell className="h-3.5 w-3.5 text-[#D9822B]" />
                  Notification Digest
                </div>

                {[
                  {
                    key: 'highPriorityTickets' as const,
                    label: 'High-priority support tickets',
                    desc: 'Immediate email alert when a critical user dispute is escalated.',
                  },
                  {
                    key: 'moderationFlags' as const,
                    label: 'Moderation flags & safety reports',
                    desc: 'Receive instant summaries for high-severity community reports.',
                  },
                  {
                    key: 'systemWarnings' as const,
                    label: 'System health & latency warnings',
                    desc: 'Notify on API degradation, database failovers, or webhook spikes.',
                  },
                ].map((item) => {
                  const enabled = digests[item.key];
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#0F172A]">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-slate-500">{item.desc}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        aria-label={item.label}
                        onClick={() =>
                          setDigests((prev) => ({
                            ...prev,
                            [item.key]: !prev[item.key],
                          }))
                        }
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                          enabled ? 'bg-[#D9822B]' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition ${
                            enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-[#D9822B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-[#D9822B]/25 transition-colors hover:bg-[#c27222]"
              >
                <Check className="h-4 w-4" />
                Save Profile
              </button>
            </div>
          </form>

          {/* Card 2: Password & Two-Factor Authentication (2FA) */}
          <div className="xl:col-span-6 flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-xs space-y-6">
            {/* Change Password Form */}
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Password &amp; Two-Factor Authentication
                  </h2>
                  <p className="text-xs text-slate-500">
                    Rotate your password regularly and secure admin access with TOTP 2FA
                  </p>
                </div>
                <Lock className="h-5 w-5 text-[#D9822B]" />
              </div>

              <div>
                <label
                  htmlFor="current-password"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                >
                  Current Password
                </label>
                <input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="new-password"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    New Password
                  </label>
                  <input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="confirm-password"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Confirm New Password
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#D9822B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
                  />
                </div>
              </div>

              {/* Password Strength Meter Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Password strength</span>
                  <span className={`font-semibold ${passwordStrength.textColor}`}>
                    {passwordStrength.label}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((segment) => (
                    <div
                      key={segment}
                      className={`h-1.5 rounded-full transition-colors ${
                        segment <= passwordStrength.score
                          ? passwordStrength.barColor
                          : 'bg-slate-200'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9822B]/35 bg-[#FEF3C7]/70 px-4 py-2 text-xs font-semibold text-[#B45309] transition-colors hover:bg-[#D9822B] hover:text-white"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Update Password
                </button>
              </div>
            </form>

            {/* Two-Factor Authentication (2FA) Section */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-[#0F172A]">
                      Two-Factor Authentication (2FA)
                    </h3>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        twoFactorEnabled
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-amber-200 bg-amber-50 text-[#B45309]'
                      }`}
                    >
                      {twoFactorEnabled ? 'Enabled' : 'Not Configured'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Require a 6-digit authenticator app code during admin sign-in and sensitive ledger edits.
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={twoFactorEnabled}
                  aria-label="Toggle two-factor authentication"
                  onClick={handleToggleTwoFactor}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                    twoFactorEnabled ? 'bg-emerald-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition ${
                      twoFactorEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                <span className="text-[11px] text-slate-500">
                  Authenticator App (Google Authenticator, 1Password, Authy)
                </span>
                <button
                  type="button"
                  onClick={() => setSetupModalOpen(true)}
                  className="text-xs font-semibold text-[#D9822B] hover:underline"
                >
                  {twoFactorEnabled ? 'View Backup Recovery Codes' : 'Set Up Authenticator App →'}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Card 3: Active Sessions & Login History */}
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs">
          <div className="flex flex-col gap-3 border-b border-[#E2E8F0] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Active Sessions &amp; Login History
              </h2>
              <p className="text-xs text-slate-500">
                Review authenticated administrator devices and revoke unfamiliar sessions immediately
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOutAllOtherSessions}
              className="inline-flex items-center gap-1.5 self-start rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-600 hover:text-white sm:self-auto"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out All Other Sessions
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-6 py-3.5">
                    Device &amp; Location
                  </th>
                  <th scope="col" className="px-6 py-3.5">
                    IP Address
                  </th>
                  <th scope="col" className="px-6 py-3.5">
                    Last Active
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {sessions.map((session) => {
                  const DeviceIcon = renderDeviceIcon(session.platformType);
                  return (
                    <tr key={session.id} className="hover:bg-slate-50/80">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-slate-600">
                            <DeviceIcon className="h-4 w-4" />
                          </div>
                          <div className="flex items-center gap-2">
                            {session.isCurrent && (
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500 ring-2 ring-emerald-100"
                                title="Current active session"
                              />
                            )}
                            <span className="text-xs font-semibold text-[#0F172A]">
                              {session.deviceLabel}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 font-mono text-xs text-slate-600">
                        {session.ipAddress}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-xs text-slate-500">
                        {session.lastActive}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-right">
                        {session.isCurrent ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            Current Session
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleRevokeSession(session)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition-colors hover:border-rose-300 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Two-Factor Authenticator Setup Modal */}
      <Modal
        isOpen={setupModalOpen}
        onClose={() => setSetupModalOpen(false)}
        title="Configure Two-Factor Authentication"
        maxWidth="lg"
      >
        <form onSubmit={handleVerifyAndEnable2FA} className="space-y-5">
          <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center">
            {/* Mock QR Code Box */}
            <div className="flex h-32 w-32 shrink-0 flex-col items-center justify-center rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-2xs">
              <div className="grid grid-cols-5 gap-1">
                {[
                  1, 1, 1, 0, 1,
                  1, 0, 1, 1, 0,
                  1, 1, 0, 1, 1,
                  0, 1, 1, 0, 1,
                  1, 0, 1, 1, 1,
                ].map((cell, idx) => (
                  <span
                    key={idx}
                    className={`h-3.5 w-3.5 rounded-[2px] ${
                      cell ? 'bg-[#0F172A]' : 'bg-slate-100'
                    }`}
                  />
                ))}
              </div>
              <span className="mt-1.5 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                Scan TOTP QR
              </span>
            </div>

            <div className="space-y-2 text-xs text-slate-600">
              <p className="font-semibold text-[#0F172A]">
                1. Scan QR Code in your Authenticator App
              </p>
              <p>
                Open Google Authenticator, 1Password, or Authy and scan the QR matrix or enter the setup key manually:
              </p>
              <div className="inline-block rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-mono text-xs font-bold tracking-wider text-[#B45309]">
                JBSW Y3DP EHPK 3PXP
              </div>
            </div>
          </div>

          {/* 6-digit verification code input */}
          <div>
            <label
              htmlFor="totp-code-input"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              2. Enter 6-Digit Verification Code
            </label>
            <input
              id="totp-code-input"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              className="mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-center font-mono text-base font-bold tracking-[0.35em] text-[#0F172A] focus:border-[#D9822B] focus:outline-none focus:ring-2 focus:ring-[#D9822B]/20"
            />
          </div>

          {/* Backup Recovery Codes */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#B45309]">
                Backup Recovery Codes (Save Securely)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyRecoveryCodes}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#B45309] hover:bg-amber-100"
                >
                  <Copy className="h-3 w-3" />
                  {codesCopied ? 'Copied' : 'Copy Codes'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadRecoveryCodes}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#B45309] hover:bg-amber-100"
                >
                  <Download className="h-3 w-3" />
                  Download .txt
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {BACKUP_RECOVERY_CODES.map((code) => (
                <code
                  key={code}
                  className="rounded-md border border-amber-200/70 bg-white px-2.5 py-1 text-center font-mono text-xs font-semibold text-[#0F172A]"
                >
                  {code}
                </code>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setSetupModalOpen(false)}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Close
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#D9822B] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#c27222]"
            >
              Verify &amp; Enable 2FA
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AdminProfilePage;
