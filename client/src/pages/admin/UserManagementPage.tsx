import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Search, Trash2, Edit2, CheckCircle2, XCircle, UserPlus, Users, Shield, Award, GraduationCap } from 'lucide-react';
import { AdminHeader } from '../../components/layout/AdminHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { Avatar } from '../../components/common/Avatar';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { ConfirmationDialog } from '../../components/common/ConfirmationDialog';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { useToast } from '../../context/ToastContext';
import { api } from '../../services/api';
import { IUser, UserRole } from '../../types';

export const UserManagementPage: React.FC = () => {
  const { success: toastSuccess, error: toastError } = useToast();
  const location = useLocation();

  const [users, setUsers] = useState<IUser[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRole, setSelectedRole] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [loading, setLoading] = useState(true);

  // Edit Modal State
  const [editingUser, setEditingUser] = useState<IUser | null>(null);
  const [editRole, setEditRole] = useState<UserRole>('learner_mentor');
  const [editCredits, setEditCredits] = useState<number>(30);
  const [editStatus, setEditStatus] = useState<'active' | 'inactive'>('active');

  // Add User Modal State
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('learner');
  const [creatingUser, setCreatingUser] = useState(false);

  // Delete User Confirmation State
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<{ id: string; name: string } | null>(null);

  const fetchUsers = async () => {
    try {
      const query = new URLSearchParams();
      if (searchTerm) query.append('search', searchTerm);
      if (selectedRole !== 'all') query.append('role', selectedRole);
      if (selectedStatus !== 'all') query.append('status', selectedStatus);

      const res = await api.get(`/admin/users?${query.toString()}`);
      if (res.data?.success) {
        setUsers(res.data.users || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [searchTerm, selectedRole, selectedStatus]);

  useEffect(() => {
    if (new URLSearchParams(location.search).get('action') === 'add') {
      setAddOpen(true);
    }
  }, [location.search]);

  const handleOpenEdit = (user: IUser) => {
    setEditingUser(user);
    setEditRole(user.role);
    setEditCredits(user.credits);
    setEditStatus(user.status);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    try {
      const res = await api.put(`/admin/users/${editingUser._id}`, {
        role: editRole,
        credits: editCredits,
        status: editStatus,
      });

      if (res.data?.success) {
        toastSuccess(`Updated settings for ${editingUser.name}`);
        setEditingUser(null);
        fetchUsers();
      }
    } catch (err: any) {
      toastError(err.message || 'Error updating user');
    }
  };

  const handlePromptDelete = (id: string, name: string) => {
    setUserToDelete({ id, name });
    setDeleteConfirmOpen(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingUser(true);
    try {
      const res = await api.post('/admin/users', {
        name: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
      });
      if (res.data?.success) {
        toastSuccess('User created successfully');
        setAddOpen(false);
        setNewName('');
        setNewEmail('');
        setNewPassword('');
        setNewRole('learner');
        fetchUsers();
      }
    } catch (err: any) {
      toastError(err?.response?.data?.message || err.message || 'Error creating user');
    } finally {
      setCreatingUser(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!userToDelete) return;
    try {
      const res = await api.delete(`/admin/users/${userToDelete.id}`);
      if (res.data?.success) {
        toastSuccess(`User ${userToDelete.name} permanently deleted.`);
        fetchUsers();
      }
    } catch (err: any) {
      toastError(err.message || 'Error deleting user');
    } finally {
      setDeleteConfirmOpen(false);
      setUserToDelete(null);
    }
  };

  return (
    <div className="min-h-screen bg-cream-100 flex flex-col">
      <AdminHeader
        title="Admin User Management"
        subtitle="Review community members, regulate account permissions, and grant credit adjustments"
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6 sm:space-y-8">
        <Breadcrumbs
          items={[
            { label: 'Administration', href: '/admin' },
            { label: 'User Management' },
          ]}
        />

        {/* Admin User Summary + Role Summary Cards */}
        {(() => {
          const totalCount = users.length;
          const activeCount = users.filter((u) => u.status === 'active').length;
          const inactiveCount = users.filter((u) => u.status !== 'active').length;
          const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
          const new30dCount = users.filter(
            (u) => u.createdAt && new Date(u.createdAt).getTime() >= cutoff
          ).length;

          const roleBuckets = [
            { label: 'Admin', count: users.filter((u) => u.role === 'admin').length, icon: Shield, color: 'bg-amber-50 text-amber-800 border-amber-200/70' },
            { label: 'Dual Role', count: users.filter((u) => u.role === 'learner_mentor').length, icon: Users, color: 'bg-sky-50 text-sky-800 border-sky-200/70' },
            { label: 'Mentor', count: users.filter((u) => u.role === 'mentor').length, icon: Award, color: 'bg-emerald-50 text-emerald-800 border-emerald-200/70' },
            { label: 'Learner', count: users.filter((u) => u.role === 'learner').length, icon: GraduationCap, color: 'bg-lime-50 text-lime-800 border-lime-200/70' },
          ];

          return (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <Card className="p-5 bg-white">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-[#1B3D36]">User Summary</h3>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    leftIcon={<UserPlus className="w-4 h-4" />}
                    onClick={() => setAddOpen(true)}
                  >
                    Add User
                  </Button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-[#FAF6EF] border border-stone-200/70">
                    <div className="text-xl font-extrabold text-[#1B3D36]">{totalCount}</div>
                    <div className="text-[11px] font-medium text-stone-500">Total Users</div>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200/70">
                    <div className="text-xl font-extrabold text-emerald-800">{activeCount}</div>
                    <div className="text-[11px] font-medium text-emerald-700">Active Users</div>
                  </div>
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200/70">
                    <div className="text-xl font-extrabold text-sky-800">+{new30dCount}</div>
                    <div className="text-[11px] font-medium text-sky-700">New (30D)</div>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200/70">
                    <div className="text-xl font-extrabold text-rose-800">{inactiveCount}</div>
                    <div className="text-[11px] font-medium text-rose-700">Inactive</div>
                  </div>
                </div>
              </Card>

              <Card className="p-5 bg-white">
                <h3 className="text-sm font-bold text-[#1B3D36] mb-3">User Roles Summary</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {roleBuckets.map((rb) => {
                    const Icon = rb.icon;
                    const pct = totalCount > 0 ? ((rb.count / totalCount) * 100).toFixed(1) : '0.0';
                    return (
                      <div key={rb.label} className={`p-3 rounded-xl border text-center ${rb.color}`}>
                        <Icon className="w-4 h-4 mx-auto mb-1" />
                        <div className="text-lg font-extrabold">{rb.count}</div>
                        <div className="text-[11px] font-semibold">{rb.label}</div>
                        <div className="text-[10px] opacity-75">{pct}%</div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          );
        })()}

        {/* Search & Filter Controls */}
        <div className="p-4 bg-white rounded-2xl border border-stone-200/80 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3 sm:gap-4">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              placeholder="Search by name, email or location..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600"
            />
          </div>

          <div className="flex items-center gap-2 sm:gap-3 w-full md:w-auto justify-end">
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            >
              <option value="all">All Roles</option>
              <option value="learner">Learners</option>
              <option value="mentor">Mentors</option>
              <option value="learner_mentor">Learner + Mentor</option>
              <option value="admin">Administrators</option>
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {/* Users Table Card */}
        <Card className="p-4 sm:p-6">
          <div className="overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-stone-200/80 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                  <th className="pb-3">User Profile</th>
                  <th className="pb-3">Role</th>
                  <th className="pb-3">Credits</th>
                  <th className="pb-3">Rating / Rep</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-xs">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-stone-400">
                      No users match the search criteria.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u._id} className="hover:bg-stone-50/80 transition-colors">
                      <td className="py-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar
                            src={u.avatar}
                            name={u.name}
                            size="md"
                          />
                          <div className="min-w-0">
                            <h4 className="font-bold text-stone-900 truncate">{u.name}</h4>
                            <p className="text-[11px] text-stone-400 truncate">{u.email}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5">
                        <Badge
                          variant={
                            u.role === 'admin'
                              ? 'purple'
                              : u.role === 'mentor'
                              ? 'forest'
                              : u.role === 'learner'
                              ? 'blue'
                              : 'orange'
                          }
                          size="sm"
                        >
                          {u.role}
                        </Badge>
                      </td>

                      <td className="py-3.5 font-bold text-action whitespace-nowrap">
                        {u.credits} Credits
                      </td>

                      <td className="py-3.5 whitespace-nowrap">
                        <span className="font-bold text-stone-800">{u.rating || 5.0} ★</span>
                        <span className="text-[10px] text-stone-400 ml-1.5">({u.reputationScore} Rep)</span>
                      </td>

                      <td className="py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                            u.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.status === 'active' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          {u.status}
                        </span>
                      </td>

                      <td className="py-3.5 text-right space-x-1 whitespace-nowrap">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenEdit(u)}
                          title="Edit user details"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-stone-600" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handlePromptDelete(u._id, u.name)}
                          title="Delete user"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Edit User Modal */}
      <Modal
        isOpen={!!editingUser}
        onClose={() => setEditingUser(null)}
        title={`Edit User: ${editingUser?.name}`}
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <Select
            label="Account Role"
            value={editRole}
            onChange={(e) => setEditRole(e.target.value as UserRole)}
            options={[
              { value: 'learner', label: 'Learner' },
              { value: 'mentor', label: 'Mentor' },
              { value: 'learner_mentor', label: 'Learner + Mentor' },
              { value: 'admin', label: 'Administrator' },
            ]}
          />

          <Input
            label="Learning Credits Balance"
            type="number"
            value={editCredits}
            onChange={(e) => setEditCredits(Number(e.target.value))}
          />

          <Select
            label="Account Status"
            value={editStatus}
            onChange={(e) => setEditStatus(e.target.value as 'active' | 'inactive')}
            options={[
              { value: 'active', label: 'Active (Access Granted)' },
              { value: 'inactive', label: 'Inactive (Suspended)' },
            ]}
          />

          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setEditingUser(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add User Modal */}
      <Modal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Platform User"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <Input
            label="Full Name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <Input
            label="Email Address"
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            required
          />
          <Input
            label="Initial Password"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <Select
            label="Assigned Role"
            value={newRole}
            onChange={(e) => setNewRole(e.target.value as UserRole)}
            options={[
              { value: 'learner', label: 'Learner' },
              { value: 'mentor', label: 'Mentor' },
              { value: 'learner_mentor', label: 'Learner & Mentor' },
              { value: 'admin', label: 'Administrator' },
            ]}
          />
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={creatingUser}>
              Create User
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete User Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={deleteConfirmOpen}
        title="Permanently Delete User"
        message={`Are you sure you want to permanently delete user '${userToDelete?.name}'? This action cannot be undone.`}
        confirmText="Delete User"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          setDeleteConfirmOpen(false);
          setUserToDelete(null);
        }}
      />
    </div>
  );
};
