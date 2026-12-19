import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { createInstructor, fetchInstructors } from './api.js';
import {
  Badge,
  Button,
  Card,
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
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [showCreate, setShowCreate] = useState(searchParams.get('add') === '1');
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['instructors', q],
    queryFn: () => fetchInstructors({ q, pageSize: 50 }),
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

      <Card className="mb-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#888888]" />
          <input
            type="text"
            placeholder="Search name, email, phone, or employee code..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className={`${inputClass} pl-9`}
          />
        </div>
      </Card>

      <ErrorBanner error={error} />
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
        <Card className="overflow-x-auto p-0 sm:p-0">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-[#F2E9E5] bg-[#FFFDFC] text-xs font-semibold uppercase text-[#666666]">
              <tr>
                <th className="px-4 py-3">Instructor</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Vehicles</th>
                <th className="px-4 py-3">Licence Expiry</th>
                <th className="px-4 py-3">This Month</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5ECE8]">
              {rows.map((inst) => (
                <tr key={inst.user_id} className="hover:bg-[#FCE6DC]/25">
                  <td className="px-4 py-3">
                    <Link
                      to={`/instructors/${inst.user_id}`}
                      className="font-semibold text-[#C81035] hover:underline"
                    >
                      {inst.full_name}
                    </Link>
                    <div className="text-xs text-[#666666]">
                      {inst.employee_code || 'Profile pending'}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#666666]">
                    <div>{inst.phone || '—'}</div>
                    <div className="text-xs text-[#888888]">{inst.email || '—'}</div>
                  </td>
                  <td className="px-4 py-3 capitalize text-[#171717]">
                    {inst.vehicle_types || <span className="text-xs text-[#888888]">Not set</span>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-[#666666]">
                    {formatShortDate(inst.licence_expires_on)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-[#171717]">
                    {inst.month_lessons || 0} lessons • {inst.month_hours || 0} hrs
                  </td>
                  <td className="px-4 py-3">
                    <Badge color={inst.is_active ? 'emerald' : 'red'}>
                      {inst.is_active ? 'Active' : 'Disabled'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/instructors/${inst.user_id}`}
                      className="text-xs font-semibold text-[#C81035] hover:underline"
                    >
                      View details
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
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
