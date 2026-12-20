import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../app/auth/AuthContext.jsx';
import { createUser, deleteUser, fetchUser, fetchUsers } from './api.js';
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
  const [viewUserId, setViewUserId] = useState(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['users', { roleFilter }],
    queryFn: () => fetchUsers({ role: roleFilter, pageSize: 100 }),
  });

  const detailQ = useQuery({
    queryKey: ['user-detail', viewUserId],
    queryFn: () => fetchUser(viewUserId),
    enabled: viewUserId !== null,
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

  const deleteMut = useMutation({
    mutationFn: (id) => deleteUser(id),
    onSuccess: (_res, id) => {
      qc.invalidateQueries({ queryKey: ['users'] });
      if (viewUserId === id) setViewUserId(null);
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
      sortValue: (u) => (u.is_active ? 'Active' : 'Disabled'),
      render: (u) => (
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

      <ErrorBanner error={error || deleteMut.error} />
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
          renderActions={(u) => (
            <div className="flex items-center justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setViewUserId(u.id)}>
                <Eye className="h-3.5 w-3.5" />
                View Details
              </Button>
              {currentUser?.id !== u.id && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={deleteMut.isPending}
                  onClick={() => deleteMut.mutate(u.id)}
                  className="border-[#F3C5CE] text-[#C81035] hover:bg-[#FDE8EC]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              )}
            </div>
          )}
        />
      )}

      <Modal
        open={viewUserId !== null}
        onClose={() => setViewUserId(null)}
        title="User Details"
        maxWidth="max-w-2xl"
      >
        {detailQ.isLoading ? (
          <LoadingSpinner label="Loading user details..." />
        ) : detailQ.isError ? (
          <ErrorBanner error={detailQ.error} />
        ) : detailQ.data ? (
          <UserDetailsContent user={detailQ.data} onClose={() => setViewUserId(null)} />
        ) : null}
      </Modal>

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

function DetailItem({ label, value, mono = false }) {
  return (
    <div className="rounded-xl border border-[#F2E9E5] bg-[#FFFDFC] px-3.5 py-2.5">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#888888]">{label}</div>
      <div className={`mt-0.5 break-words text-sm font-medium text-[#171717] ${mono ? 'font-mono text-xs' : ''}`}>
        {value ?? '—'}
      </div>
    </div>
  );
}

function UserDetailsContent({ user, onClose }) {
  const { learner, instructor, guardian } = user;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F2E9E5] pb-4">
        <div>
          <h3 className="text-xl font-extrabold text-[#171717]">{user.full_name}</h3>
          <p className="mt-0.5 text-xs text-[#666666]">
            Account ID #{user.id}
            {user.id_number ? ` · ID Number: ${user.id_number}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge color="indigo" className="capitalize">
            {user.role.replace('_', ' ')}
          </Badge>
          <Badge color={user.is_active ? 'emerald' : 'red'}>
            {user.is_active ? 'Active' : 'Disabled'}
          </Badge>
        </div>
      </div>

      <div>
        <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#C81035]">Account Information</h4>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <DetailItem label="Full Name" value={user.full_name} />
          <DetailItem label="ID Number" value={user.id_number || '—'} mono />
          <DetailItem label="Email" value={user.email || '—'} />
          <DetailItem label="Phone" value={user.phone || '—'} />
          <DetailItem label="Role" value={user.role.replace('_', ' ')} />
          <DetailItem label="Account Status" value={user.is_active ? 'Active' : 'Disabled'} />
          <DetailItem label="Last Login (IST)" value={user.last_login_at ? formatDateIST(user.last_login_at) : 'Never'} />
          <DetailItem label="Created At (IST)" value={formatDateIST(user.created_at)} />
          <DetailItem label="Updated At (IST)" value={formatDateIST(user.updated_at)} />
        </div>
      </div>

      {learner && (
        <div>
          <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#C81035]">Learner Profile</h4>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <DetailItem label="Learner Code" value={learner.learner_code || '—'} mono />
            <DetailItem label="Status" value={learner.status} />
            <DetailItem label="Date of Birth" value={learner.date_of_birth || '—'} />
            <DetailItem label="Gender" value={learner.gender || '—'} />
            <DetailItem label="WhatsApp" value={learner.whatsapp_phone || '—'} />
            <DetailItem label="Occupation" value={learner.occupation || '—'} />
            <DetailItem label="Vehicle Preference" value={learner.wants_vehicle || '—'} />
            <DetailItem label="Has Learner Licence" value={learner.has_learner_licence ? 'Yes' : 'No'} />
            <DetailItem label="Prefers Woman Instructor" value={learner.prefers_female_instructor ? 'Yes' : 'No'} />
            <DetailItem label="Area / City" value={[learner.area, learner.city, learner.pincode].filter(Boolean).join(', ') || '—'} />
            <DetailItem label="Address" value={learner.address_line || '—'} />
            <DetailItem label="Pick-up Address" value={learner.pickup_address || '—'} />
            <DetailItem label="Emergency Contact" value={learner.emergency_contact_name || '—'} />
            <DetailItem label="Emergency Phone" value={learner.emergency_contact_phone || '—'} />
            {learner.preferred_slot_note && <DetailItem label="Preferred Slot Note" value={learner.preferred_slot_note} />}
            {learner.notes && <DetailItem label="Notes" value={learner.notes} />}
          </div>
        </div>
      )}

      {instructor && (
        <div>
          <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#C81035]">Instructor Profile</h4>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <DetailItem label="Employee Code" value={instructor.employee_code || '—'} mono />
            <DetailItem label="Gender" value={instructor.gender || '—'} />
            <DetailItem label="Certified Vehicles" value={instructor.vehicle_types?.length ? instructor.vehicle_types.join(', ') : '—'} />
            <DetailItem label="Licence Number" value={instructor.licence_number || '—'} mono />
            <DetailItem label="Licence Expiry" value={instructor.licence_expires_on || '—'} />
            <DetailItem label="Hired On" value={instructor.hired_on || '—'} />
            <DetailItem label="Profile Status" value={instructor.is_active ? 'Active' : 'Inactive'} />
          </div>
        </div>
      )}

      {guardian && (
        <div>
          <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#C81035]">Guardian Profile</h4>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <DetailItem label="Guardian Name" value={guardian.full_name} />
            <DetailItem label="Phone" value={guardian.phone || '—'} />
            <DetailItem label="Email" value={guardian.email || '—'} />
            <DetailItem
              label="Linked Learners"
              value={
                guardian.linked_learners?.length
                  ? guardian.linked_learners
                      .map((l) => `${l.full_name}${l.relationship ? ` (${l.relationship})` : ''}`)
                      .join(', ')
                  : 'None'
              }
            />
          </div>
        </div>
      )}

      <div className="flex justify-end border-t border-[#F2E9E5] pt-4">
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
