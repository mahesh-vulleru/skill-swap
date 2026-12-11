import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Bell,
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
import { api } from '../../services/api';

interface Profile {
  _id: string;
  name: string;
  email: string;
  avatar: string;
  timezone: string;
  adminDigestPreferences: {
    highPriorityTickets: boolean;
    moderationFlags: boolean;
    systemWarnings: boolean;
  };
  twoFactorEnabled: boolean;
}

interface Session {
  id: string;
  deviceLabel: string;
  platformType: 'desktop' | 'laptop' | 'mobile';
  ipAddress: string;
  lastActive: string;
  isCurrent: boolean;
}

const TIMEZONES = ['Asia/Kolkata (IST)', 'UTC', 'America/New_York'];

const passwordStrength = (password: string) => {
  let score = 0;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return { score, label: ['Enter a password', 'Weak', 'Fair', 'Good', 'Strong'][score] };
};

export const validateAdminPassword = (password: string): boolean =>
  password.length >= 12 &&
  /[A-Z]/.test(password) &&
  /[a-z]/.test(password) &&
  /\d/.test(password) &&
  /[^A-Za-z0-9]/.test(password);

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'An unexpected error occurred.';

export const AdminProfilePage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  const [digests, setDigests] = useState({
    highPriorityTickets: true,
    moderationFlags: true,
    systemWarnings: true,
  });
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupOpen, setSetupOpen] = useState(false);
  const [setup, setSetup] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');

  const strength = useMemo(() => passwordStrength(newPassword), [newPassword]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/admin/security/profile');
      setProfile(response.data.profile);
      setSessions(response.data.sessions || []);
      setName(response.data.profile.name);
      setTimezone(response.data.profile.timezone);
      setDigests(response.data.profile.adminDigestPreferences);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const storeToken = (nextToken?: string) => {
    if (nextToken) localStorage.setItem('skillswap_token', nextToken);
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await api.put('/admin/security/profile', {
        name,
        timezone,
        adminDigestPreferences: digests,
      });
      setProfile(response.data.profile);
      toast.success('Profile and notification preferences saved.', 'Profile Updated');
    } catch (saveError) {
      toast.error(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('New password and confirmation do not match.');
      return;
    }
    setSaving(true);
    try {
      const response = await api.put('/admin/security/password', {
        currentPassword,
        newPassword,
      });
      storeToken(response.data.token);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success(`Password changed. ${response.data.revokedSessions} other sessions revoked.`);
    } catch (passwordError) {
      toast.error(errorMessage(passwordError));
    } finally {
      setSaving(false);
    }
  };

  const beginSetup = async () => {
    try {
      const response = await api.post('/admin/security/2fa/setup');
      setSetup(response.data.setup);
      setRecoveryCodes([]);
      setTotpCode('');
      setSetupOpen(true);
    } catch (setupError) {
      toast.error(errorMessage(setupError));
    }
  };

  const verifySetup = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const response = await api.post('/admin/security/2fa/verify', { code: totpCode });
      storeToken(response.data.token);
      setRecoveryCodes(response.data.recoveryCodes);
      setProfile((current) => (current ? { ...current, twoFactorEnabled: true } : current));
      toast.success('Two-factor authentication is enabled.');
    } catch (verifyError) {
      toast.error(errorMessage(verifyError));
    }
  };

  const disable2fa = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const response = await api.post('/admin/security/2fa/disable', {
        password: disablePassword,
        code: disableCode,
      });
      storeToken(response.data.token);
      setProfile((current) => (current ? { ...current, twoFactorEnabled: false } : current));
      setDisablePassword('');
      setDisableCode('');
      toast.success('Two-factor authentication disabled.');
    } catch (disableError) {
      toast.error(errorMessage(disableError));
    }
  };

  const revokeSession = async (session: Session) => {
    try {
      await api.delete(`/admin/security/sessions/${session.id}`);
      setSessions((current) => current.filter((item) => item.id !== session.id));
      toast.success('Session revoked.');
    } catch (revokeError) {
      toast.error(errorMessage(revokeError));
    }
  };

  const revokeOthers = async () => {
    try {
      const response = await api.delete('/admin/security/sessions');
      setSessions((current) => current.filter((item) => item.isCurrent));
      toast.success(`${response.data.revokedSessions} sessions revoked.`);
    } catch (revokeError) {
      toast.error(errorMessage(revokeError));
    }
  };

  const copyCodes = async () => {
    await navigator.clipboard.writeText(recoveryCodes.join('\n'));
    toast.success('Recovery codes copied.');
  };

  const downloadCodes = () => {
    const blob = new Blob([`SkillSwap recovery codes\n\n${recoveryCodes.join('\n')}\n`], {
      type: 'text/plain',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'skillswap-recovery-codes.txt';
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <AdminHeader title="Admin Profile & Security" />
        <main className="p-6 text-sm text-slate-500">Loading security settings…</main>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen bg-slate-50">
        <AdminHeader title="Admin Profile & Security" />
        <main className="p-6">
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {error || 'Unable to load security settings.'}
            <button type="button" onClick={() => void load()} className="ml-3 font-semibold underline">Retry</button>
          </div>
        </main>
      </div>
    );
  }

  const DeviceIcon = (session: Session) =>
    session.platformType === 'mobile' ? Smartphone : session.platformType === 'laptop' ? Laptop : Monitor;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <AdminHeader title="Admin Profile & Security" subtitle="Manage authenticated account security and active sessions" />
      <main className="mx-auto max-w-[1440px] space-y-6 p-4 sm:p-6 lg:p-8">
        <section className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Admin Profile &amp; Security</h1>
            <p className="text-sm text-slate-500">Changes are persisted and protected by your authenticated session.</p>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <BadgeCheck className="mr-1 inline h-4 w-4" /> Verified Admin
          </span>
        </section>

        <section className="grid gap-6 xl:grid-cols-2">
          <form onSubmit={saveProfile} className="space-y-5 rounded-xl border bg-white p-6">
            <h2 className="border-b pb-4 text-base font-bold">Profile &amp; Preferences</h2>
            <label className="block text-xs font-semibold text-slate-600">
              Full Name
              <input required value={name} onChange={(event) => setName(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm" />
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              Work Email
              <input readOnly value={profile.email} className="mt-1 w-full rounded-lg border bg-slate-100 px-3 py-2 text-sm" />
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              Timezone
              <span className="relative mt-1 block">
                <Globe className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <select value={timezone} onChange={(event) => setTimezone(event.target.value)} className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm">
                  {TIMEZONES.map((item) => <option key={item}>{item}</option>)}
                </select>
              </span>
            </label>
            <div className="space-y-2">
              <p className="flex items-center gap-2 text-xs font-semibold text-slate-600"><Bell className="h-4 w-4 text-[#D9822B]" /> Notification Digest</p>
              {([
                ['highPriorityTickets', 'High-priority support tickets'],
                ['moderationFlags', 'Moderation flags'],
                ['systemWarnings', 'System health warnings'],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between rounded-lg border p-3 text-xs">
                  {label}
                  <input type="checkbox" checked={digests[key]} onChange={(event) => setDigests((current) => ({ ...current, [key]: event.target.checked }))} />
                </label>
              ))}
            </div>
            <button disabled={saving} className="rounded-lg bg-[#D9822B] px-4 py-2 text-sm font-semibold text-white"><Check className="mr-1 inline h-4 w-4" /> Save Profile</button>
          </form>

          <div className="space-y-6 rounded-xl border bg-white p-6">
            <form onSubmit={changePassword} className="space-y-4">
              <h2 className="border-b pb-4 text-base font-bold">Password</h2>
              <input required type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} placeholder="Current password" className="w-full rounded-lg border px-3 py-2 text-sm" />
              <input required type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="New password (12+ characters)" className="w-full rounded-lg border px-3 py-2 text-sm" />
              <input required type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Confirm new password" className="w-full rounded-lg border px-3 py-2 text-sm" />
              <p className="text-xs text-slate-500">Strength: <strong>{strength.label}</strong></p>
              <button disabled={saving} className="rounded-lg border border-[#D9822B] px-4 py-2 text-sm font-semibold text-[#B45309]"><KeyRound className="mr-1 inline h-4 w-4" /> Update Password</button>
            </form>

            <div className="rounded-xl border bg-slate-50 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold">Two-Factor Authentication</h3>
                  <p className="text-xs text-slate-500">{profile.twoFactorEnabled ? 'Enabled and enforced at login.' : 'Not configured.'}</p>
                </div>
                <span className={`rounded-full px-2 py-1 text-xs font-semibold ${profile.twoFactorEnabled ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                  {profile.twoFactorEnabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              {profile.twoFactorEnabled ? (
                <form onSubmit={disable2fa} className="mt-4 space-y-2">
                  <input required type="password" value={disablePassword} onChange={(event) => setDisablePassword(event.target.value)} placeholder="Current password" className="w-full rounded-lg border px-3 py-2 text-sm" />
                  <input required inputMode="numeric" maxLength={6} value={disableCode} onChange={(event) => setDisableCode(event.target.value.replace(/\D/g, ''))} placeholder="Authenticator code" className="w-full rounded-lg border px-3 py-2 text-sm" />
                  <button className="text-xs font-semibold text-rose-700">Disable 2FA</button>
                </form>
              ) : (
                <button type="button" onClick={() => void beginSetup()} className="mt-4 text-xs font-semibold text-[#D9822B]">Set Up Authenticator App →</button>
              )}
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border bg-white">
          <div className="flex items-center justify-between border-b p-5">
            <div>
              <h2 className="font-bold">Active Sessions</h2>
              <p className="text-xs text-slate-500">Revoked sessions cannot authenticate again.</p>
            </div>
            <button type="button" onClick={() => void revokeOthers()} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700"><LogOut className="mr-1 inline h-3.5 w-3.5" /> Sign Out Others</button>
          </div>
          <div className="divide-y">
            {sessions.map((session) => {
              const Icon = DeviceIcon(session);
              return (
                <div key={session.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
                  <div className="flex items-center gap-3">
                    <span className="rounded-lg border p-2"><Icon className="h-4 w-4" /></span>
                    <div><p className="text-xs font-semibold">{session.deviceLabel}</p><p className="text-[11px] text-slate-500">{session.ipAddress || 'Unknown IP'} • {new Date(session.lastActive).toLocaleString()}</p></div>
                  </div>
                  {session.isCurrent ? <span className="rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700">Current</span> : <button type="button" onClick={() => void revokeSession(session)} className="text-xs font-semibold text-rose-700"><Trash2 className="mr-1 inline h-3.5 w-3.5" /> Revoke</button>}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <Modal isOpen={setupOpen} onClose={() => setSetupOpen(false)} title={recoveryCodes.length ? 'Save Recovery Codes' : 'Configure Two-Factor Authentication'}>
        {recoveryCodes.length ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">Save these one-time recovery codes now. They cannot be shown again.</p>
            <div className="grid grid-cols-2 gap-2">{recoveryCodes.map((code) => <code key={code} className="rounded border bg-slate-50 p-2 text-center text-xs">{code}</code>)}</div>
            <div className="flex gap-2">
              <button type="button" onClick={() => void copyCodes()} className="rounded-lg border px-3 py-2 text-xs"><Copy className="mr-1 inline h-3 w-3" /> Copy</button>
              <button type="button" onClick={downloadCodes} className="rounded-lg border px-3 py-2 text-xs"><Download className="mr-1 inline h-3 w-3" /> Download</button>
              <button type="button" onClick={() => setSetupOpen(false)} className="ml-auto rounded-lg bg-[#D9822B] px-3 py-2 text-xs font-semibold text-white">Done</button>
            </div>
          </div>
        ) : setup ? (
          <form onSubmit={verifySetup} className="space-y-4">
            <div className="flex gap-4">
              <img src={setup.qrDataUrl} alt="TOTP QR code" className="h-32 w-32 rounded border" />
              <div className="text-xs text-slate-600"><p className="font-semibold text-slate-900">Scan with your authenticator app.</p><p className="mt-2">Manual setup key:</p><code className="mt-1 block break-all rounded bg-slate-100 p-2">{setup.secret}</code></div>
            </div>
            <input required inputMode="numeric" maxLength={6} value={totpCode} onChange={(event) => setTotpCode(event.target.value.replace(/\D/g, ''))} placeholder="6-digit code" className="w-full rounded-lg border px-3 py-2 text-center font-mono text-lg" />
            <button className="w-full rounded-lg bg-[#D9822B] px-4 py-2 text-sm font-semibold text-white"><ShieldCheck className="mr-1 inline h-4 w-4" /> Verify &amp; Enable</button>
          </form>
        ) : null}
      </Modal>
    </div>
  );
};

export default AdminProfilePage;
