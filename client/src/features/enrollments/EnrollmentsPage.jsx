import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { createEnrollment, fetchCourses, fetchEnrollments, searchLearners } from './api.js';
import { SignaturePad } from './SignaturePad.jsx';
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
import { formatDateIST, formatRupees, formatShortDate } from '../../shared/utils/format.js';

export function EnrollmentsPage() {
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const initialLearnerId = params.get('learnerId') || '';

  const [showCreate, setShowCreate] = useState(Boolean(initialLearnerId));
  const [statusFilter, setStatusFilter] = useState('');
  const [form, setForm] = useState({
    learnerId: initialLearnerId,
    courseId: '',
    discountRupees: '0',
    pickupRequired: false,
    pickupAddress: '',
    notes: '',
    signatureDataUrl: '',
  });
  const [formError, setFormError] = useState('');
  const [hookNotice, setHookNotice] = useState('');

  const { data: courses = [] } = useQuery({ queryKey: ['public-courses'], queryFn: fetchCourses });
  const { data: learnersRes } = useQuery({
    queryKey: ['learners-dropdown'],
    queryFn: () => searchLearners(''),
    enabled: showCreate,
  });
  const learners = learnersRes?.data || [];

  const { data, isLoading, error } = useQuery({
    queryKey: ['enrollments', statusFilter],
    queryFn: () => fetchEnrollments({ status: statusFilter, pageSize: 50 }),
  });

  const createMut = useMutation({
    mutationFn: createEnrollment,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['enrollments'] });
      qc.invalidateQueries({ queryKey: ['learners'] });
      setShowCreate(false);
      setFormError('');
      setHookNotice(
        res.invoiceHookStatus === 'created'
          ? 'Enrollment created and GST invoice generated.'
          : 'Enrollment created with price snapshot (invoice hook pending Member C implementation).'
      );
      setForm({
        learnerId: '',
        courseId: '',
        discountRupees: '0',
        pickupRequired: false,
        pickupAddress: '',
        notes: '',
        signatureDataUrl: '',
      });
    },
    onError: (err) => setFormError(err.message),
  });

  const selectedCourse = courses.find((c) => String(c.id) === String(form.courseId));

  function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    createMut.mutate({
      learnerId: Number(form.learnerId),
      courseId: Number(form.courseId),
      discountPaise: Math.round(Number(form.discountRupees || 0) * 100),
      pickupRequired: form.pickupRequired,
      pickupAddress: form.pickupAddress || null,
      notes: form.notes || null,
      signatureDataUrl: form.signatureDataUrl || null,
    });
  }

  const rows = data?.data || [];

  return (
    <div>
      <PageHeader
        title="Enrollments"
        subtitle="Course enrollments with immutable price snapshots and phone e-signatures."
        actions={
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" /> New Enrollment
          </Button>
        }
      />

      {hookNotice && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {hookNotice}
        </div>
      )}

      <Card className="mb-4">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${inputClass} sm:w-56`}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
          <option value="paused">Paused</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </Card>

      <ErrorBanner error={error} />
      {isLoading ? (
        <LoadingSpinner />
      ) : rows.length === 0 ? (
        <EmptyState title="No enrollments yet" description="Enroll a learner in a course to start tracking progress." />
      ) : (
        <Card className="overflow-x-auto p-0 sm:p-0">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Learner</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Agreed Fee</th>
                <th className="px-4 py-3">Countdown</th>
                <th className="px-4 py-3">Signed</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((en) => (
                <tr key={en.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <Link to={`/learners/${en.learner_id}`} className="font-medium text-indigo-700 hover:underline">
                      {en.learner_name}
                    </Link>
                    <div className="text-xs text-slate-500">{en.learner_code}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{en.course_name}</div>
                    <div className="text-xs text-slate-500">Enrolled {formatShortDate(en.enrolled_on)}</div>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {formatRupees(en.fee_agreed_paise)}
                    {en.discount_paise > 0 && (
                      <div className="text-xs font-normal text-emerald-700">
                        -{formatRupees(en.discount_paise)} disc.
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {en.lessons_included != null
                      ? `${en.lessons_used || 0} / ${en.lessons_included} (${en.lessons_remaining ?? en.lessons_included} left)`
                      : 'Per lesson'}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {en.signed_at ? (
                      <a
                        href={`/api/v1/enrollments/${en.id}/signature`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-600 hover:underline"
                      >
                        Signed {formatDateIST(en.signed_at)}
                      </a>
                    ) : (
                      <span className="text-slate-400">Pending</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge color={en.status === 'active' ? 'emerald' : 'slate'} className="capitalize">
                      {en.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create Enrollment" maxWidth="max-w-xl">
        <ErrorBanner error={formError} />
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Learner" required>
            <select
              required
              value={form.learnerId}
              onChange={(e) => setForm((f) => ({ ...f, learnerId: e.target.value }))}
              className={inputClass}
            >
              <option value="">Select learner...</option>
              {learners.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.full_name} ({l.phone || l.learner_code})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Course" required>
            <select
              required
              value={form.courseId}
              onChange={(e) => setForm((f) => ({ ...f, courseId: e.target.value }))}
              className={inputClass}
            >
              <option value="">Select course...</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {formatRupees(c.price_paise)}
                </option>
              ))}
            </select>
          </Field>
          {selectedCourse && (
            <div className="rounded-lg bg-indigo-50 p-3 text-xs text-indigo-900">
              Snapshot: <strong>{formatRupees(selectedCourse.price_paise)}</strong> •{' '}
              {selectedCourse.lessons_included ? `${selectedCourse.lessons_included} lessons` : 'Per lesson'} •{' '}
              {selectedCourse.lesson_minutes} min each
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Discount (Rs)">
              <input
                type="number"
                min="0"
                step="1"
                value={form.discountRupees}
                onChange={(e) => setForm((f) => ({ ...f, discountRupees: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <Field label="Pick-up Address">
              <input
                type="text"
                value={form.pickupAddress}
                onChange={(e) => setForm((f) => ({ ...f, pickupAddress: e.target.value }))}
                className={inputClass}
              />
            </Field>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.pickupRequired}
              onChange={(e) => setForm((f) => ({ ...f, pickupRequired: e.target.checked }))}
            />
            Home pick-up required
          </label>
          <Field label="Learner E-Signature (Optional)">
            <SignaturePad onChange={(url) => setForm((f) => ({ ...f, signatureDataUrl: url }))} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMut.isPending}>
              {createMut.isPending ? 'Enrolling...' : 'Create Enrollment'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
