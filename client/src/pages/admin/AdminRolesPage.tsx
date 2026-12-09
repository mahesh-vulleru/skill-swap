import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Plus,
  Save,
  Users,
  Check,
  RotateCcw,
  KeyRound,
} from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../context/ToastContext';

type SubPermissionKey = 'view' | 'createEdit' | 'approveModerate' | 'deleteExport';

interface PermissionModule {
  id: string;
  name: string;
  description: string;
}

interface AdminRoleConfig {
  id: string;
  name: string;
  summary: string;
  membersCount: number;
  isLocked: boolean;
}

type PermissionMatrixState = Record<
  string, // roleId
  Record<string, Record<SubPermissionKey, boolean>> // moduleId -> subPermission
>;

const PERMISSION_MODULES: PermissionModule[] = [
  {
    id: 'users',
    name: 'User Management',
    description: 'View member directory, update roles, and manage suspensions',
  },
  {
    id: 'moderation',
    name: 'Moderation Queue',
    description: 'Inspect flagged content, issue warnings, and resolve reports',
  },
  {
    id: 'skills',
    name: 'Skills & Exchanges',
    description: 'Curate skill categories, exchange listings, and session overrides',
  },
  {
    id: 'credits',
    name: 'Credit Economy',
    description: 'Inspect escrow ledger, issue rewards, and apply adjustments',
  },
  {
    id: 'settings',
    name: 'Platform Settings',
    description: 'Configure welcome bonuses, maintenance mode, and system defaults',
  },
  {
    id: 'audit',
    name: 'Audit Logs',
    description: 'Review immutable security and administrative action trails',
  },
  {
    id: 'reports',
    name: 'Reports & Exports',
    description: 'Generate CSV/JSON snapshots and manage scheduled exports',
  },
];

const SUB_PERMISSIONS: Array<{ key: SubPermissionKey; label: string }> = [
  { key: 'view', label: 'View' },
  { key: 'createEdit', label: 'Create / Edit' },
  { key: 'approveModerate', label: 'Approve / Moderate' },
  { key: 'deleteExport', label: 'Delete / Export' },
];

const INITIAL_ROLES: AdminRoleConfig[] = [
  {
    id: 'super_admin',
    name: 'Super Admin',
    summary: 'Full platform access',
    membersCount: 2,
    isLocked: true,
  },
  {
    id: 'moderator',
    name: 'Trust & Safety Moderator',
    summary: 'Users, Moderation, Support',
    membersCount: 5,
    isLocked: false,
  },
  {
    id: 'finance_ops',
    name: 'Credit & Finance Ops',
    summary: 'Credits, Reports, Analytics',
    membersCount: 3,
    isLocked: false,
  },
  {
    id: 'support_specialist',
    name: 'Support Specialist',
    summary: 'Support Desk, Read-only Users',
    membersCount: 4,
    isLocked: false,
  },
];

const buildAllTrueModulePerms = (): Record<
  string,
  Record<SubPermissionKey, boolean>
> => {
  const result: Record<string, Record<SubPermissionKey, boolean>> = {};
  for (const mod of PERMISSION_MODULES) {
    result[mod.id] = {
      view: true,
      createEdit: true,
      approveModerate: true,
      deleteExport: true,
    };
  }
  return result;
};

const INITIAL_MATRIX: PermissionMatrixState = {
  super_admin: buildAllTrueModulePerms(),
  moderator: {
    users: { view: true, createEdit: true, approveModerate: true, deleteExport: false },
    moderation: { view: true, createEdit: true, approveModerate: true, deleteExport: false },
    skills: { view: true, createEdit: true, approveModerate: true, deleteExport: false },
    credits: { view: true, createEdit: false, approveModerate: false, deleteExport: false },
    settings: { view: true, createEdit: false, approveModerate: false, deleteExport: false },
    audit: { view: true, createEdit: false, approveModerate: false, deleteExport: false },
    reports: { view: true, createEdit: false, approveModerate: false, deleteExport: true },
  },
  finance_ops: {
    users: { view: true, createEdit: false, approveModerate: false, deleteExport: false },
    moderation: { view: false, createEdit: false, approveModerate: false, deleteExport: false },
    skills: { view: true, createEdit: false, approveModerate: false, deleteExport: false },
    credits: { view: true, createEdit: true, approveModerate: true, deleteExport: true },
    settings: { view: true, createEdit: false, approveModerate: false, deleteExport: false },
    audit: { view: true, createEdit: false, approveModerate: false, deleteExport: true },
    reports: { view: true, createEdit: true, approveModerate: false, deleteExport: true },
  },
  support_specialist: {
    users: { view: true, createEdit: false, approveModerate: false, deleteExport: false },
    moderation: { view: true, createEdit: false, approveModerate: false, deleteExport: false },
    skills: { view: true, createEdit: false, approveModerate: false, deleteExport: false },
    credits: { view: true, createEdit: false, approveModerate: false, deleteExport: false },
    settings: { view: false, createEdit: false, approveModerate: false, deleteExport: false },
    audit: { view: false, createEdit: false, approveModerate: false, deleteExport: false },
    reports: { view: true, createEdit: false, approveModerate: false, deleteExport: false },
  },
};

const cloneMatrix = (src: PermissionMatrixState): PermissionMatrixState =>
  JSON.parse(JSON.stringify(src)) as PermissionMatrixState;

export const AdminRolesPage: React.FC = () => {
  const toast = useToast();

  const [roles, setRoles] = useState<AdminRoleConfig[]>(INITIAL_ROLES);
  const [savedMatrix, setSavedMatrix] =
    useState<PermissionMatrixState>(() => cloneMatrix(INITIAL_MATRIX));
  const [draftMatrix, setDraftMatrix] =
    useState<PermissionMatrixState>(() => cloneMatrix(INITIAL_MATRIX));

  // Create Custom Role Modal
  const [createOpen, setCreateOpen] = useState<boolean>(false);
  const [newRoleName, setNewRoleName] = useState<string>('');
  const [newRoleDesc, setNewRoleDesc] = useState<string>('');
  const [basePresetId, setBasePresetId] = useState<string>('moderator');
  const [formError, setFormError] = useState<string | null>(null);

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(draftMatrix) !== JSON.stringify(savedMatrix),
    [draftMatrix, savedMatrix]
  );

  const handleTogglePermission = (
    roleId: string,
    moduleId: string,
    subKey: SubPermissionKey
  ) => {
    const role = roles.find((r) => r.id === roleId);
    if (!role || role.isLocked) return;

    setDraftMatrix((prev) => {
      const rolePerms = prev[roleId] || {};
      const modPerms = rolePerms[moduleId] || {
        view: false,
        createEdit: false,
        approveModerate: false,
        deleteExport: false,
      };
      return {
        ...prev,
        [roleId]: {
          ...rolePerms,
          [moduleId]: {
            ...modPerms,
            [subKey]: !modPerms[subKey],
          },
        },
      };
    });
  };

  const handleSaveChanges = () => {
    setSavedMatrix(cloneMatrix(draftMatrix));
    toast.success(
      'Role permission matrix updated and saved.',
      'Permissions Saved'
    );
  };

  const handleDiscardChanges = () => {
    setDraftMatrix(cloneMatrix(savedMatrix));
    toast.info('Reverted unsaved permission edits.', 'Changes Discarded');
  };

  const handleCreateRole = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = newRoleName.trim();
    if (trimmedName.length < 2) {
      setFormError('Role name must be at least 2 characters.');
      return;
    }

    const newRoleId = `custom_${Date.now()}`;
    const basePerms = draftMatrix[basePresetId] || INITIAL_MATRIX.support_specialist;
    const clonedPerms = JSON.parse(JSON.stringify(basePerms));

    const newRole: AdminRoleConfig = {
      id: newRoleId,
      name: trimmedName,
      summary: newRoleDesc.trim() || 'Custom admin access profile',
      membersCount: 0,
      isLocked: false,
    };

    setRoles((prev) => [...prev, newRole]);
    setDraftMatrix((prev) => ({ ...prev, [newRoleId]: clonedPerms }));
    setSavedMatrix((prev) => ({ ...prev, [newRoleId]: clonedPerms }));
    setCreateOpen(false);
    setNewRoleName('');
    setNewRoleDesc('');

    toast.success(
      `Created custom role "${trimmedName}" from preset.`,
      'Role Created'
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <AdminHeader
        title="Roles & Permissions"
        subtitle="Configure granular access controls for Super Admins, Moderators, Support Agents, and Finance Analysts"
      />

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* Page Header & Top Action Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight font-['Plus_Jakarta_Sans']">
              Roles &amp; Permissions
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Configure granular access controls for Super Admins, Moderators, Support Agents, and Finance Analysts
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
            {hasUnsavedChanges && (
              <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-[#FEF3C7] text-[#D9822B] border border-[#D9822B]/30 text-xs font-bold">
                Unsaved changes
              </span>
            )}

            <button
              type="button"
              disabled={!hasUnsavedChanges}
              onClick={handleSaveChanges}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                hasUnsavedChanges
                  ? 'bg-[#0F172A] hover:bg-slate-800 text-white border-[#0F172A] shadow-sm'
                  : 'bg-white text-slate-400 border-[#E2E8F0] cursor-not-allowed'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>Save Permission Changes</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D9822B] hover:bg-[#B8691D] text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>+ Create Custom Role</span>
            </button>
          </div>
        </div>

        {/* Role Summary Cards (4 Compact Cards + Any Custom Roles) */}
        <section
          aria-label="Admin role summaries"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5"
        >
          {roles.map((role) => (
            <div
              key={role.id}
              className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#D9822B] flex items-center justify-center shrink-0">
                  {role.isLocked ? (
                    <ShieldCheck className="w-5 h-5" />
                  ) : (
                    <KeyRound className="w-5 h-5" />
                  )}
                </div>

                {role.isLocked ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                    <Lock className="w-3 h-3" /> Locked
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#16A34A] text-[11px] font-semibold">
                    <Check className="w-3 h-3" /> Editable
                  </span>
                )}
              </div>

              <div>
                <h3 className="text-sm font-bold text-[#0F172A] font-['Plus_Jakarta_Sans']">
                  {role.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{role.summary}</p>
              </div>

              <div className="pt-2.5 border-t border-[#E2E8F0] flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Users className="w-3.5 h-3.5 text-[#D9822B]" />
                <span>{role.membersCount} members</span>
              </div>
            </div>
          ))}
        </section>

        {/* Interactive Permissions Matrix Table */}
        <section
          aria-label="Permissions matrix"
          className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden"
        >
          <div className="px-5 sm:px-6 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#0F172A] font-['Plus_Jakarta_Sans']">
                Permissions Matrix
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Toggle module-level permissions per role. Super Admin permissions are locked.
              </p>
            </div>
            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={handleDiscardChanges}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Discard Edits
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th scope="col" className="py-3.5 px-5 w-72">
                    Module &amp; Permission
                  </th>
                  {roles.map((role) => (
                    <th
                      key={role.id}
                      scope="col"
                      className="py-3.5 px-4 text-center"
                    >
                      <div className="inline-flex items-center justify-center gap-1.5 text-[#0F172A]">
                        {role.isLocked && (
                          <Lock className="w-3 h-3 text-slate-400" />
                        )}
                        <span>{role.name}</span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {PERMISSION_MODULES.map((mod) => (
                  <React.Fragment key={mod.id}>
                    {/* Module Group Header Row */}
                    <tr className="bg-[#F8FAFC]/80">
                      <td
                        colSpan={roles.length + 1}
                        className="py-2.5 px-5"
                      >
                        <span className="font-bold text-[#0F172A] text-xs">
                          {mod.name}
                        </span>
                        <span className="text-[11px] text-slate-500 ml-2">
                          — {mod.description}
                        </span>
                      </td>
                    </tr>

                    {/* Sub-Permission Rows */}
                    {SUB_PERMISSIONS.map((sub) => (
                      <tr
                        key={`${mod.id}-${sub.key}`}
                        className="hover:bg-[#F8FAFC]/50 transition-colors"
                      >
                        <td className="py-2.5 px-5 pl-9 text-xs font-medium text-slate-700">
                          {sub.label}
                        </td>

                        {roles.map((role) => {
                          const enabled = Boolean(
                            draftMatrix[role.id]?.[mod.id]?.[sub.key]
                          );

                          return (
                            <td
                              key={`${role.id}-${mod.id}-${sub.key}`}
                              className="py-2.5 px-4 text-center"
                            >
                              {role.isLocked ? (
                                <span
                                  aria-label={`${role.name} ${mod.name} ${sub.label} locked enabled`}
                                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#D9822B] text-[10px] font-bold"
                                >
                                  <Lock className="w-3 h-3" />
                                  Enabled
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={enabled}
                                  aria-label={`${role.name} ${mod.name} ${sub.label}`}
                                  onClick={() =>
                                    handleTogglePermission(role.id, mod.id, sub.key)
                                  }
                                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#D9822B]/30 ${
                                    enabled ? 'bg-[#D9822B]' : 'bg-slate-200'
                                  }`}
                                >
                                  <span
                                    aria-hidden="true"
                                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transform transition-transform duration-150 ${
                                      enabled
                                        ? 'translate-x-[18px]'
                                        : 'translate-x-[3px]'
                                    }`}
                                  />
                                </button>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Create Custom Role Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Custom Admin Role"
        maxWidth="md"
      >
        <form onSubmit={handleCreateRole} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="custom-role-name"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Role Name
            </label>
            <input
              id="custom-role-name"
              type="text"
              required
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              placeholder="e.g., Community Operations Lead"
              className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#D9822B] focus:ring-2 focus:ring-[#D9822B]/20"
            />
          </div>

          <div>
            <label
              htmlFor="custom-role-desc"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Description
            </label>
            <textarea
              id="custom-role-desc"
              rows={2}
              value={newRoleDesc}
              onChange={(e) => setNewRoleDesc(e.target.value)}
              placeholder="Short scope summary (e.g., Skills, Exchanges, Reports)"
              className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#D9822B] focus:ring-2 focus:ring-[#D9822B]/20"
            />
          </div>

          <div>
            <label
              htmlFor="custom-role-preset"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Base Role Preset
            </label>
            <select
              id="custom-role-preset"
              value={basePresetId}
              onChange={(e) => setBasePresetId(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] bg-white focus:outline-none focus:border-[#D9822B]"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.summary})
                </option>
              ))}
            </select>
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#D9822B] hover:bg-[#B8691D] text-white text-xs font-semibold"
            >
              Create Role
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
