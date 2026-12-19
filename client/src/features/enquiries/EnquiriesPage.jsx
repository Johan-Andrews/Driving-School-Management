import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquarePlus, Plus } from 'lucide-react';
import {
  addEnquiryNote,
  convertEnquiry,
  createEnquiry,
  fetchCourses,
  fetchEnquiries,
  fetchEnquiry,
  updateEnquiry,
} from './api.js';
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
import { formatDateIST, formatRupees } from '../../shared/utils/format.js';

const STATUS_COLOR = {
  new: 'indigo',
  contacted: 'sky',
  trial_booked: 'purple',
  trial_done: 'amber',
  converted: 'emerald',
  lost: 'red',
};

const EMPTY_NEW = {
  fullName: '',
  phone: '',
  source: 'call',
  vehicleType: 'car',
  interestedCourseId: '',
  hasLl: false,
  pickupArea: '',
  nextFollowUpAt: '',
  notes: '',
};

export function EnquiriesPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [q, setQ] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState(EMPTY_NEW);
  const [formError, setFormError] = useState('');

  const [selectedId, setSelectedId] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [lostReason, setLostReason] = useState('');
  const [convertCourseId, setConvertCourseId] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const { data: courses = [] } = useQuery({ queryKey: ['public-courses'], queryFn: fetchCourses });
  const { data, isLoading, error } = useQuery({
    queryKey: ['enquiries', { statusFilter, sourceFilter, q }],
    queryFn: () => fetchEnquiries({ status: statusFilter, source: sourceFilter, q, pageSize: 50 }),
  });

  const { data: detail } = useQuery({
    queryKey: ['enquiry', selectedId],
    queryFn: () => fetchEnquiry(selectedId),
    enabled: Boolean(selectedId),
  });

  const createMut = useMutation({
    mutationFn: createEnquiry,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['enquiries'] });
      setShowNew(false);
      setForm(EMPTY_NEW);
      setFormError('');
    },
    onError: (err) => setFormError(err.message),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => updateEnquiry(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['enquiries'] });
      qc.invalidateQueries({ queryKey: ['enquiry', selectedId] });
      setActionError('');
      setActionSuccess('Enquiry updated.');
    },
    onError: (err) => setActionError(err.message),
  });

  const noteMut = useMutation({
    mutationFn: ({ id, note }) => addEnquiryNote(id, note),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['enquiry', selectedId] });
      setNoteText('');
    },
    onError: (err) => setActionError(err.message),
  });

  const convertMut = useMutation({
    mutationFn: ({ id, payload }) => convertEnquiry(id, payload),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['enquiries'] });
      qc.invalidateQueries({ queryKey: ['enquiry', selectedId] });
      qc.invalidateQueries({ queryKey: ['learners'] });
      setActionError('');
      setActionSuccess(`Converted! Enrollment #${res.enrollment.id} created (learner data reused).`);
    },
    onError: (err) => setActionError(err.message),
  });

  function handleCreate(e) {
    e.preventDefault();
    setFormError('');
    createMut.mutate({
      ...form,
      interestedCourseId: form.interestedCourseId ? Number(form.interestedCourseId) : undefined,
      nextFollowUpAt: form.nextFollowUpAt ? form.nextFollowUpAt.replace('T', ' ') + ':00' : null,
    });
  }

  const rows = data?.data || [];

  return (
    <div>
      <PageHeader
        title="Enquiries"
        subtitle="Quick-add calls, walk-ins, and WhatsApp leads — convert without re-entering details."
        actions={
          <Button onClick={() => setShowNew(true)}>
            <Plus className="h-4 w-4" />
            Quick Add Enquiry
          </Button>
        }
      />

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            placeholder="Search name, phone, area..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className={inputClass}
          />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputClass}>
            <option value="">All statuses</option>
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="trial_booked">Trial booked</option>
            <option value="trial_done">Trial done</option>
            <option value="converted">Converted</option>
            <option value="lost">Lost</option>
          </select>
          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className={inputClass}>
            <option value="">All sources</option>
            <option value="call">Phone call</option>
            <option value="walk_in">Walk-in</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="website">Website</option>
            <option value="referral">Referral</option>
          </select>
        </div>
      </Card>

      <ErrorBanner error={error} />
      {isLoading ? (
        <LoadingSpinner />
      ) : rows.length === 0 ? (
        <EmptyState title="No enquiries found" description="Add a call, walk-in, or WhatsApp lead above." />
      ) : (
        <Card className="overflow-x-auto p-0 sm:p-0">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Prospect</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Interest</th>
                <th className="px-4 py-3">Follow-up</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((enq) => (
                <tr key={enq.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{enq.full_name}</div>
                    <div className="text-xs text-slate-500">
                      {enq.phone} {enq.area ? `• ${enq.area}` : ''}
                    </div>
                  </td>
                  <td className="px-4 py-3 capitalize text-slate-600">{enq.source.replace('_', ' ')}</td>
                  <td className="px-4 py-3 text-slate-700">
                    <div>{enq.course_name || enq.wants_vehicle || '—'}</div>
                    {enq.has_learner_licence === 1 && <span className="text-xs text-emerald-700">Has LL</span>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                    {formatDateIST(enq.next_follow_up_at)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge color={STATUS_COLOR[enq.status] || 'slate'} className="capitalize">
                      {enq.status.replace('_', ' ')}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setSelectedId(enq.id);
                        setConvertCourseId(enq.interested_course ? String(enq.interested_course) : '');
                        setLostReason(enq.lost_reason || '');
                        setActionError('');
                        setActionSuccess('');
                      }}
                    >
                      Manage
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Quick Add Modal */}
      <Modal open={showNew} onClose={() => setShowNew(false)} title="Quick Add Enquiry">
        <ErrorBanner error={formError} />
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name" required>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <Field label="Phone" required hint="Deduplicates automatically">
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Source">
              <select
                value={form.source}
                onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))}
                className={inputClass}
              >
                <option value="call">Phone call</option>
                <option value="walk_in">Walk-in</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="referral">Referral</option>
                <option value="website">Website</option>
              </select>
            </Field>
            <Field label="Vehicle Wanted">
              <select
                value={form.vehicleType}
                onChange={(e) => setForm((f) => ({ ...f, vehicleType: e.target.value }))}
                className={inputClass}
              >
                <option value="car">Car</option>
                <option value="scooter">Scooter</option>
              </select>
            </Field>
          </div>
          <Field label="Interested Course">
            <select
              value={form.interestedCourseId}
              onChange={(e) => setForm((f) => ({ ...f, interestedCourseId: e.target.value }))}
              className={inputClass}
            >
              <option value="">Undecided</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({formatRupees(c.price_paise)})
                </option>
              ))}
            </select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Pick-up Area / Address">
              <input
                type="text"
                value={form.pickupArea}
                onChange={(e) => setForm((f) => ({ ...f, pickupArea: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <Field label="Next Follow-up">
              <input
                type="datetime-local"
                value={form.nextFollowUpAt}
                onChange={(e) => setForm((f) => ({ ...f, nextFollowUpAt: e.target.value }))}
                className={inputClass}
              />
            </Field>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.hasLl}
              onChange={(e) => setForm((f) => ({ ...f, hasLl: e.target.checked }))}
            />
            Already has Learner&apos;s Licence
          </label>
          <Field label="Notes">
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setShowNew(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMut.isPending}>
              {createMut.isPending ? 'Saving...' : 'Save Enquiry'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Manage / Convert Modal */}
      <Modal
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        title={detail ? `Enquiry: ${detail.full_name}` : 'Enquiry Details'}
        maxWidth="max-w-xl"
      >
        <ErrorBanner error={actionError} />
        {actionSuccess && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {actionSuccess}
          </div>
        )}
        {!detail ? (
          <LoadingSpinner />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-sm">
              <div>
                <div className="font-medium text-slate-900">{detail.phone}</div>
                <div className="text-xs text-slate-500">
                  <Link to={`/learners/${detail.learner_id}`} className="text-indigo-600 hover:underline">
                    {detail.learner_code}
                  </Link>{' '}
                  • {detail.area || 'Pune'}
                </div>
              </div>
              <Badge color={STATUS_COLOR[detail.status] || 'slate'} className="capitalize">
                {detail.status.replace('_', ' ')}
              </Badge>
            </div>

            {detail.status !== 'converted' && (
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
                <div className="mb-2 text-xs font-semibold uppercase text-indigo-800">
                  Convert to Enrollment (No Re-entry)
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <select
                    value={convertCourseId}
                    onChange={(e) => setConvertCourseId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select course...</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} — {formatRupees(c.price_paise)}
                      </option>
                    ))}
                  </select>
                  <Button
                    disabled={!convertCourseId || convertMut.isPending}
                    onClick={() =>
                      convertMut.mutate({
                        id: detail.id,
                        payload: { courseId: Number(convertCourseId) },
                      })
                    }
                  >
                    {convertMut.isPending ? 'Converting...' : 'Convert'}
                  </Button>
                </div>
              </div>
            )}

            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => updateMut.mutate({ id: detail.id, payload: { status: 'contacted' } })}
              >
                Mark Contacted
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => updateMut.mutate({ id: detail.id, payload: { status: 'trial_booked' } })}
              >
                Mark Trial Booked
              </Button>
            </div>

            {detail.status !== 'converted' && (
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Lost reason (e.g. Fees too high, timing mismatch)"
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value)}
                  className={inputClass}
                />
                <Button
                  variant="danger"
                  size="sm"
                  disabled={!lostReason.trim()}
                  onClick={() =>
                    updateMut.mutate({ id: detail.id, payload: { status: 'lost', lostReason } })
                  }
                >
                  Mark Lost
                </Button>
              </div>
            )}

            <div className="border-t border-slate-200 pt-3">
              <h3 className="mb-2 text-xs font-semibold uppercase text-slate-500">Notes & History</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (noteText.trim()) noteMut.mutate({ id: detail.id, note: noteText.trim() });
                }}
                className="mb-3 flex gap-2"
              >
                <input
                  type="text"
                  placeholder="Add follow-up note..."
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  className={inputClass}
                />
                <Button type="submit" size="sm" variant="secondary">
                  <MessageSquarePlus className="h-4 w-4" /> Add
                </Button>
              </form>
              <ul className="max-h-40 space-y-1.5 overflow-y-auto text-xs">
                {(detail.notes || []).map((n) => (
                  <li key={n.id} className="rounded bg-slate-50 px-2.5 py-2 text-slate-700">
                    <div>{n.note}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {n.author_name || 'Public'} • {formatDateIST(n.created_at)}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
