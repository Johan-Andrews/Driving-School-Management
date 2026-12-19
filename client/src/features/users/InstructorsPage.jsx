import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../app/auth/AuthContext.jsx';
import { createInstructor, deleteInstructor, fetchInstructors } from './api.js';
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  ErrorBanner,
  Field,
  LoadingSpinner,
  Modal,
  PageHeader,
  inputClass,
} from '../../shared/ui/index.jsx';
import { formatShortDate } from '../../shared/utils/format.js';

const EMPTY_FORM = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
};

export function InstructorsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const [showCreate, setShowCreate] = useState(searchParams.get('add') === '1');
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['instructors'],
    queryFn: () => fetchInstructors({ isActive: true, pageSize: 100 }),
  });

  const deleteMut = useMutation({
    mutationFn: deleteInstructor,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['instructors'] });
      qc.invalidateQueries({ queryKey: ['users'] });
      setNotice(
        res?.deactivated
          ? 'Instructor deactivated (historical lessons/records preserved).'
          : 'Instructor deleted.'
      );
    },
  });

  const createMut = useMutation({
    mutationFn: createInstructor,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['instructors'] });
      qc.invalidateQueries({ queryKey: ['users'] });
      setShowCreate(false);
      setForm(EMPTY_FORM);
      setFormError('');
      setNotice(`Instructor login created for ${res.user.full_name}. ${res.note}`);
    },
    onError: (err) => setFormError(err.message),
  });

  function handleCreate(e) {
    e.preventDefault();
    setFormError('');
    createMut.mutate({
      fullName: form.fullName,
      email: form.email || null,
      phone: form.phone || null,
      password: form.password,
    });
  }

  const rows = data?.data || [];

  const columns = [
    {
      key: 'full_name',
      label: 'Instructor',
      sortValue: (inst) => `${inst.full_name} ${inst.employee_code || ''}`,
      render: (inst) => (
        <div>
          <Link to={`/instructors/${inst.user_id}`} className="font-semibold text-[#C81035] hover:underline">
            {inst.full_name}
          </Link>
          <div className="text-xs text-[#666666]">{inst.employee_code || 'Profile pending'}</div>
        </div>
      ),
    },
    {
      key: 'phone',
      label: 'Contact',
      sortValue: (inst) => `${inst.phone || ''} ${inst.email || ''}`,
      render: (inst) => (
        <div className="text-[#666666]">
          <div>{inst.phone || '—'}</div>
          <div className="text-xs text-[#888888]">{inst.email || '—'}</div>
        </div>
      ),
    },
    {
      key: 'vehicle_types',
      label: 'Vehicles',
      render: (inst) => (
        <span className="capitalize text-[#171717]">
          {inst.vehicle_types || <span className="text-xs text-[#888888]">Not set</span>}
        </span>
      ),
    },
    {
      key: 'licence_expires_on',
      label: 'Licence Expiry',
      cellClassName: 'whitespace-nowrap text-xs text-[#666666]',
      render: (inst) => formatShortDate(inst.licence_expires_on),
    },
    {
      key: 'month_hours',
      label: 'This Month',
      sortValue: (inst) => Number(inst.month_hours || 0),
      cellClassName: 'whitespace-nowrap text-xs text-[#171717]',
      render: (inst) => `${inst.month_lessons || 0} lessons • ${inst.month_hours || 0} hrs`,
    },
    {
      key: 'is_active',
      label: 'Status',
      sortValue: (inst) => (inst.is_active ? 'Active' : 'Disabled'),
      render: (inst) => (
        <Badge color={inst.is_active ? 'emerald' : 'red'}>{inst.is_active ? 'Active' : 'Disabled'}</Badge>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Instructors"
        subtitle="View instructor details, schedules, hours taught, and add new instructor logins."
        actions={
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" />
            Add Instructor
          </Button>
        }
      />

      {notice && (
        <div className="mb-4 rounded-2xl border border-[#B7E4C7] bg-[#E9F7EF] px-4 py-2.5 text-sm font-medium text-[#1D6F42]">
          {notice}
        </div>
      )}

      <ErrorBanner error={error || deleteMut.error} />
      {isLoading ? (
        <LoadingSpinner />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No instructors found"
          description="Add an instructor account to get started."
          action={
            <Button onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4" />
              Add Instructor
            </Button>
          }
        />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(inst) => inst.user_id}
          pageSize={8}
          searchPlaceholder="Search name, phone, code, vehicle..."
          actionsHeader="Actions"
          renderActions={(inst) => (
            <div className="flex items-center justify-end gap-3">
              <Link to={`/instructors/${inst.user_id}`} className="text-xs font-semibold text-[#C81035] hover:underline">
                View details
              </Link>
              {user?.role === 'owner' && (
                <button
                  type="button"
                  disabled={deleteMut.isPending}
                  onClick={() => {
                    if (window.confirm(`Delete instructor ${inst.full_name}?`)) {
                      deleteMut.mutate(inst.user_id);
                    }
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700 hover:underline disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
            </div>
          )}
        />
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Add Instructor Account">
        <ErrorBanner error={formError} />
        <p className="mb-3 rounded-xl bg-[#FCE6DC]/60 px-3.5 py-2.5 text-xs text-[#666666]">
          Creates the instructor login account so they can sign in. Instructors cannot self-register.
        </p>
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Full Name" required>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Phone" hint="Email or phone required">
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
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
              {createMut.isPending ? 'Adding...' : 'Add Instructor'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
