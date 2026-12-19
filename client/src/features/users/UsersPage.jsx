import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useAuth } from '../../app/auth/AuthContext.jsx';
import { createUser, deleteUser, fetchUsers, restoreUser, updateUser } from './api.js';
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  ErrorBanner,
  Field,
  LoadingSpinner,
  Modal,
  PageHeader,
  inputClass,
} from '../../shared/ui/index.jsx';
import { formatDateIST } from '../../shared/utils/format.js';

const ROLES = ['owner', 'office_staff', 'instructor', 'learner', 'guardian'];

const EMPTY_FORM = {
  role: 'office_staff',
  fullName: '',
  idNumber: '',
  email: '',
  phone: '',
  password: '',
};

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const qc = useQueryClient();
  const [roleFilter, setRoleFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [lastDeleted, setLastDeleted] = useState(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['users', { roleFilter }],
    queryFn: () => fetchUsers({ role: roleFilter, pageSize: 100 }),
  });

  const createMut = useMutation({
    mutationFn: createUser,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      setShowCreate(false);
      setForm(EMPTY_FORM);
      setFormError('');
    },
    onError: (err) => setFormError(err.message),
  });

  const toggleActiveMut = useMutation({
    mutationFn: ({ id, isActive }) => updateUser(id, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });

  const deleteMut = useMutation({
    mutationFn: (u) => deleteUser(u.id),
    onSuccess: (_res, u) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      setLastDeleted({ id: u.id, fullName: u.full_name });
    },
  });

  const restoreMut = useMutation({
    mutationFn: (id) => restoreUser(id),
    onSuccess: (_res, id) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      if (lastDeleted?.id === id) setLastDeleted(null);
    },
  });

  function handleCreate(e) {
    e.preventDefault();
    setFormError('');
    createMut.mutate({
      role: form.role,
      fullName: form.fullName,
      idNumber: form.idNumber || null,
      email: form.email || null,
      phone: form.phone || null,
      password: form.password,
    });
  }

  const users = data?.data || [];

  const columns = [
    {
      key: 'id_number',
      label: 'ID Number',
      cellClassName: 'whitespace-nowrap font-mono text-xs text-[#666666]',
      render: (u) => u.id_number || '—',
    },
    {
      key: 'full_name',
      label: 'Name',
      cellClassName: 'font-medium text-[#171717]',
    },
    {
      key: 'role',
      label: 'Role',
      render: (u) => (
        <Badge color="indigo" className="capitalize">
          {u.role.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      key: 'email',
      label: 'Contact',
      sortValue: (u) => `${u.email || ''} ${u.phone || ''}`,
      render: (u) => (
        <div className="text-[#666666]">
          <div>{u.email || '—'}</div>
          <div className="text-xs text-[#666666]">{u.phone || '—'}</div>
        </div>
      ),
    },
    {
      key: 'last_login_at',
      label: 'Last Login',
      cellClassName: 'whitespace-nowrap text-xs text-[#666666]',
      render: (u) => formatDateIST(u.last_login_at),
    },
    {
      key: 'is_active',
      label: 'Status',
      sortValue: (u) => (u.deleted_at ? 'Deleted' : u.is_active ? 'Active' : 'Disabled'),
      render: (u) =>
        u.deleted_at ? (
          <Badge color="red">Deleted</Badge>
        ) : (
          <Badge color={u.is_active ? 'emerald' : 'red'}>{u.is_active ? 'Active' : 'Disabled'}</Badge>
        ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Users & Staff Accounts"
        subtitle="Manage logins for owners, office staff, instructors, learners, and guardians."
        actions={
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" />
            Create User
          </Button>
        }
      />

      <Card className="mb-4">
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className={`${inputClass} sm:w-56`}>
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r.replace('_', ' ')}
            </option>
          ))}
        </select>
      </Card>

      {lastDeleted && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F3C5CE] bg-[#FDE8EC] px-4 py-3 text-sm text-[#A30C2A]">
          <span>
            Deleted <strong>{lastDeleted.fullName}</strong>. You can undo this action.
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={restoreMut.isPending}
              onClick={() => restoreMut.mutate(lastDeleted.id)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Undo Delete
            </Button>
            <button
              type="button"
              onClick={() => setLastDeleted(null)}
              className="px-1 text-base font-semibold leading-none text-[#A30C2A] hover:text-[#171717]"
              aria-label="Dismiss"
            >
              ×
            </button>
          </div>
        </div>
      )}

      <ErrorBanner error={error || toggleActiveMut.error || deleteMut.error || restoreMut.error} />
      {isLoading ? (
        <LoadingSpinner />
      ) : users.length === 0 ? (
        <EmptyState title="No users found" description="Create a staff or user account to get started." />
      ) : (
        <DataTable
          rows={users}
          columns={columns}
          pageSize={8}
          searchPlaceholder="Search name, ID number, email, phone, role..."
          renderActions={(u) =>
            u.deleted_at ? (
              <Button
                variant="secondary"
                size="sm"
                disabled={restoreMut.isPending}
                onClick={() => restoreMut.mutate(u.id)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Undo Delete
              </Button>
            ) : (
              <div className="flex items-center justify-end gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => toggleActiveMut.mutate({ id: u.id, isActive: !u.is_active })}
                >
                  {u.is_active ? 'Disable' : 'Enable'}
                </Button>
                {currentUser?.id !== u.id && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={deleteMut.isPending}
                    onClick={() => deleteMut.mutate(u)}
                    className="border-[#F3C5CE] text-[#C81035] hover:bg-[#FDE8EC]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                )}
              </div>
            )
          }
        />
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create User Account">
        <ErrorBanner error={formError} />
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Role" required>
            <select
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              className={inputClass}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r.replace('_', ' ')}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Full Name" required>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <Field label="ID Number" hint="Optional unique ID (e.g. EMP-001)">
            <input
              type="text"
              maxLength={50}
              placeholder="e.g. EMP-001"
              value={form.idNumber}
              onChange={(e) => setForm((f) => ({ ...f, idNumber: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Email" hint="Email or phone required">
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <Field label="Phone">
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="Initial Password" required hint="Minimum 8 characters">
            <input
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMut.isPending}>
              {createMut.isPending ? 'Creating...' : 'Create User'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
