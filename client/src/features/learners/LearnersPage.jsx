import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Trash2 } from 'lucide-react';
import { createLearner, deleteLearner, fetchLearners } from './api.js';
import { useAuth } from '../../app/auth/AuthContext.jsx';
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

const STATUS_COLOR = {
  prospect: 'amber',
  active: 'emerald',
  alumni: 'sky',
  inactive: 'slate',
};

const EMPTY_FORM = {
  fullName: '',
  phone: '',
  email: '',
  area: '',
  pickupAddress: '',
  wantsVehicles: ['car'],
  hasLearnerLicence: false,
  prefersFemaleInstructor: false,
};

export function LearnersPage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'owner' || user?.role === 'office_staff';
  const qc = useQueryClient();

  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [duplicate, setDuplicate] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['learners', { q, status, page }],
    queryFn: () => fetchLearners({ q, status, page, pageSize: 25 }),
  });

  const createMut = useMutation({
    mutationFn: createLearner,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['learners'] });
      setShowCreate(false);
      setForm(EMPTY_FORM);
      setFormError('');
      setDuplicate(null);
    },
    onError: (err) => {
      setFormError(err.message);
      setDuplicate(err.details?.existingLearner || null);
    },
  });

  const deleteMut = useMutation({
    mutationFn: deleteLearner,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['learners'] });
      setDeleteTarget(null);
      setDeleteError('');
    },
    onError: (err) => setDeleteError(err.message),
  });

  function toggleVehicle(v) {
    setForm((f) => {
      const exists = f.wantsVehicles.includes(v);
      return {
        ...f,
        wantsVehicles: exists ? f.wantsVehicles.filter((x) => x !== v) : [...f.wantsVehicles, v],
      };
    });
  }

  function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setDuplicate(null);
    createMut.mutate({
      ...form,
      phone: form.phone || null,
      email: form.email || null,
      wantsVehicles: form.wantsVehicles,
      wantsVehicle: form.wantsVehicles[0] || null,
    });
  }

  const rows = data?.data || [];
  const meta = data?.meta || { page: 1, pageSize: 25, total: 0 };
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.pageSize));

  return (
    <div>
      <PageHeader
        title="Learners"
        subtitle="Unified directory from first enquiry to licence issued."
        actions={
          canEdit && (
            <Button onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4" />
              Add Learner
            </Button>
          )
        }
      />

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#888888]" />
            <input
              type="text"
              placeholder="Search by name, phone, or learner code..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              className={`${inputClass} pl-9`}
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className={inputClass}
          >
            <option value="">All statuses</option>
            <option value="prospect">Prospect</option>
            <option value="active">Active</option>
            <option value="alumni">Alumni</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </Card>

      <ErrorBanner error={error} />
      {isLoading ? (
        <LoadingSpinner />
      ) : rows.length === 0 ? (
        <EmptyState title="No learners found" description="Try another search term or add a new learner." />
      ) : (
        <Card className="overflow-x-auto p-0 sm:p-0">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-[#F2E9E5] bg-[#FFFDFC] text-xs font-semibold uppercase text-[#666666]">
              <tr>
                <th className="px-4 py-3">Learner</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Area</th>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5ECE8]">
              {rows.map((l) => (
                <tr key={l.id} className="hover:bg-[#FFFDFC]">
                  <td className="px-4 py-3">
                    <Link to={`/learners/${l.id}`} className="font-medium text-[#C81035] hover:underline">
                      {l.full_name}
                    </Link>
                    <div className="text-xs text-[#666666]">{l.learner_code}</div>
                  </td>
                  <td className="px-4 py-3 text-[#171717]">{l.phone || '—'}</td>
                  <td className="px-4 py-3 text-[#666666]">{l.area || '—'}</td>
                  <td className="px-4 py-3 capitalize text-[#666666]">
                    {(l.wants_vehicles || l.wants_vehicle || '—').replace(',', ', ')}
                  </td>
                  <td className="px-4 py-3">
                    <Badge color={STATUS_COLOR[l.status] || 'slate'} className="capitalize">
                      {l.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-3">
                      <Link to={`/learners/${l.id}`} className="text-xs font-medium text-[#C81035] hover:underline">
                        View 360°
                      </Link>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError('');
                            setDeleteTarget(l);
                          }}
                          className="cursor-pointer rounded-full p-1 text-[#888888] transition hover:bg-[#FDE8EC] hover:text-[#C81035]"
                          title="Delete learner"
                          aria-label={`Delete ${l.full_name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex items-center justify-between border-t border-[#F2E9E5] px-4 py-3 text-xs text-[#666666]">
            <span>
              Page {meta.page} of {totalPages} ({meta.total} learners)
            </span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Add New Learner">
        <ErrorBanner error={formError} />
        {duplicate && (
          <div className="mb-4 rounded-lg border border-[#F5CBB8] bg-[#FCE6DC] p-3 text-sm text-[#171717]">
            Existing learner found: <strong>{duplicate.full_name}</strong> ({duplicate.learner_code}).{' '}
            <Link to={`/learners/${duplicate.id}`} className="underline">
              Open profile
            </Link>
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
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
            <Field label="Phone">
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
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Area">
              <input
                type="text"
                value={form.area}
                onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <Field label="Vehicles Wanted" hint="Select one or more">
              <div className="flex flex-wrap gap-2 pt-1">
                {[
                  { value: 'car', label: 'Car' },
                  { value: 'scooter', label: 'Scooter' },
                ].map((opt) => {
                  const selected = form.wantsVehicles.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleVehicle(opt.value)}
                      className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? 'bg-[#C81035] text-white shadow-sm'
                          : 'border border-[#E6DCD7] bg-white text-[#666666] hover:border-[#C81035] hover:text-[#171717]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </Field>
          </div>
          <Field label="Pick-up Address">
            <input
              type="text"
              value={form.pickupAddress}
              onChange={(e) => setForm((f) => ({ ...f, pickupAddress: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <div className="flex flex-wrap gap-4 text-sm text-[#171717]">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.hasLearnerLicence}
                onChange={(e) => setForm((f) => ({ ...f, hasLearnerLicence: e.target.checked }))}
              />
              Already has Learner&apos;s Licence
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.prefersFemaleInstructor}
                onChange={(e) => setForm((f) => ({ ...f, prefersFemaleInstructor: e.target.checked }))}
              />
              Prefers female instructor
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMut.isPending}>
              {createMut.isPending ? 'Saving...' : 'Save Learner'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Delete Learner">
        <ErrorBanner error={deleteError} />
        <p className="text-sm text-[#171717]">
          Are you sure you want to delete <strong>{deleteTarget?.full_name}</strong> ({deleteTarget?.learner_code})?
          This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={deleteMut.isPending}
            onClick={() => deleteMut.mutate(deleteTarget.id)}
          >
            {deleteMut.isPending ? 'Deleting...' : 'Delete Learner'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
