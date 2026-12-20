import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, MessageSquarePlus, Percent, PhoneCall, PhoneIncoming, Plus } from 'lucide-react';
import {
  addEnquiryNote,
  convertEnquiry,
  createEnquiry,
  fetchCourses,
  fetchEnquiries,
  fetchEnquiry,
  fetchEnquiryStats,
  updateEnquiry,
} from './api.js';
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
import { formatDateIST, formatRupees, formatShortDate } from '../../shared/utils/format.js';

const STATUS_META = {
  new: { label: 'New', color: 'indigo' },
  contacted: { label: 'Follow-up Required', color: 'amber' },
  trial_booked: { label: 'Trial Scheduled', color: 'purple' },
  trial_done: { label: 'Trial Done', color: 'sky' },
  converted: { label: 'Converted', color: 'emerald' },
  lost: { label: 'Not Interested', color: 'red' },
};

const SOURCE_LABELS = {
  call: 'Phone Call',
  whatsapp: 'WhatsApp',
  walk_in: 'Walk-in',
  website: 'Website',
  referral: 'Referral',
  other: 'Other',
};

function todayInputDate() {
  return new Date().toISOString().slice(0, 10);
}

const EMPTY_NEW = {
  fullName: '',
  phone: '',
  source: 'call',
  vehicleType: 'car',
  interestedCourseId: '',
  hasLl: false,
  preferredSlotNote: '',
  pickupArea: '',
  enquiryDate: todayInputDate(),
  nextFollowUpAt: '',
  notes: '',
};

export function EnquiriesPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState(EMPTY_NEW);
  const [formError, setFormError] = useState('');

  const [selectedId, setSelectedId] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [followUpInput, setFollowUpInput] = useState('');
  const [lostReason, setLostReason] = useState('');
  const [convertCourseId, setConvertCourseId] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const { data: courses = [] } = useQuery({ queryKey: ['public-courses'], queryFn: fetchCourses });
  const { data: stats } = useQuery({ queryKey: ['enquiry-stats'], queryFn: fetchEnquiryStats });
  const { data, isLoading, error } = useQuery({
    queryKey: ['enquiries', { statusFilter, sourceFilter }],
    queryFn: () => fetchEnquiries({ status: statusFilter, source: sourceFilter, pageSize: 100 }),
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
      qc.invalidateQueries({ queryKey: ['enquiry-stats'] });
      setShowNew(false);
      setForm({ ...EMPTY_NEW, enquiryDate: todayInputDate() });
      setFormError('');
    },
    onError: (err) => setFormError(err.message),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => updateEnquiry(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['enquiries'] });
      qc.invalidateQueries({ queryKey: ['enquiry-stats'] });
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
      qc.invalidateQueries({ queryKey: ['enquiry-stats'] });
      qc.invalidateQueries({ queryKey: ['enquiry', selectedId] });
      qc.invalidateQueries({ queryKey: ['learners'] });
      setActionError('');
      setActionSuccess(
        `Converted! Learner ${res.enquiry.learner_code} is now active (Enrollment #${res.enrollment.id} created without re-entering details).`
      );
    },
    onError: (err) => setActionError(err.message),
  });

  function handleCreate(e) {
    e.preventDefault();
    setFormError('');
    createMut.mutate({
      fullName: form.fullName,
      phone: form.phone,
      source: form.source,
      vehicleType: form.vehicleType,
      interestedCourseId: form.interestedCourseId ? Number(form.interestedCourseId) : undefined,
      hasLl: form.hasLl,
      preferredSlotNote: form.preferredSlotNote || null,
      pickupArea: form.pickupArea || undefined,
      pickupAddress: form.pickupArea || undefined,
      enquiryDate: form.enquiryDate ? `${form.enquiryDate} 09:00:00` : null,
      nextFollowUpAt: form.nextFollowUpAt ? form.nextFollowUpAt.replace('T', ' ') + ':00' : null,
      notes: form.notes || undefined,
    });
  }

  const rows = data?.data || [];

  const columns = [
    {
      key: 'full_name',
      label: 'Prospect',
      sortValue: (enq) => `${enq.full_name} ${enq.phone || ''} ${enq.area || ''}`,
      render: (enq) => (
        <div>
          <div className="font-medium text-[#171717]">{enq.full_name}</div>
          <div className="text-xs text-[#666666]">
            {enq.phone} {enq.area ? `• ${enq.area}` : ''}
          </div>
          {enq.preferred_slot_note && (
            <div className="text-[11px] text-[#888888]">Slot: {enq.preferred_slot_note}</div>
          )}
        </div>
      ),
    },
    {
      key: 'source',
      label: 'Source',
      sortValue: (enq) => SOURCE_LABELS[enq.source] || enq.source,
      render: (enq) => (
        <Badge color={enq.source === 'call' ? 'crimson' : 'neutral'}>
          {SOURCE_LABELS[enq.source] || enq.source}
        </Badge>
      ),
    },
    {
      key: 'course_name',
      label: 'Interest',
      sortValue: (enq) => enq.course_name || enq.wants_vehicle || '',
      render: (enq) => (
        <div className="text-[#171717]">
          <div>{enq.course_name || enq.wants_vehicle || '—'}</div>
          <div className="text-xs text-[#666666]">
            {enq.wants_vehicle ? <span className="capitalize">{enq.wants_vehicle}</span> : null}
            {enq.has_learner_licence === 1 && <span className="ml-1.5 font-medium text-[#1D6F42]">• Has LL</span>}
          </div>
        </div>
      ),
    },
    {
      key: 'created_at',
      label: 'Enquiry Date',
      cellClassName: 'whitespace-nowrap text-xs text-[#666666]',
      render: (enq) => formatShortDate(enq.created_at),
    },
    {
      key: 'next_follow_up_at',
      label: 'Follow-up',
      cellClassName: 'whitespace-nowrap text-xs text-[#666666]',
      render: (enq) => formatDateIST(enq.next_follow_up_at),
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (enq) => STATUS_META[enq.status]?.label || enq.status,
      render: (enq) => {
        const meta = STATUS_META[enq.status] || { label: enq.status, color: 'slate' };
        return <Badge color={meta.color}>{meta.label}</Badge>;
      },
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Enquiries & Phone Calls"
        subtitle="Register phone call, WhatsApp, and walk-in leads — follow up and convert without re-entering data."
        actions={
          <Button onClick={() => setShowNew(true)}>
            <Plus className="h-4 w-4" />
            Add Enquiry
          </Button>
        }
      />

      {/* Enquiry Statistics */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="border-l-4 border-l-[#C81035] p-4 sm:p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase text-[#666666]">Total Enquiries</div>
              <div className="mt-1 text-2xl font-extrabold text-[#171717]">{stats?.total_enquiries ?? 0}</div>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDE8EC] text-[#C81035]">
              <PhoneIncoming className="h-4 w-4" />
            </span>
          </div>
        </Card>
        <Card className="border-l-4 border-l-[#C81035] p-4 sm:p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase text-[#666666]">Phone Calls</div>
              <div className="mt-1 text-2xl font-extrabold text-[#171717]">{stats?.phone_call_enquiries ?? 0}</div>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCE6DC] text-[#C81035]">
              <PhoneCall className="h-4 w-4" />
            </span>
          </div>
        </Card>
        <Card className="border-l-4 border-l-[#F4A27E] p-4 sm:p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase text-[#666666]">Pending Follow-ups</div>
              <div className="mt-1 text-2xl font-extrabold text-[#171717]">{stats?.pending_follow_ups ?? 0}</div>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCE6DC] text-[#9A3412]">
              <Clock className="h-4 w-4" />
            </span>
          </div>
        </Card>
        <Card className="border-l-4 border-l-[#1D6F42] p-4 sm:p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase text-[#666666]">Converted</div>
              <div className="mt-1 text-2xl font-extrabold text-[#171717]">{stats?.converted_enquiries ?? 0}</div>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E9F7EF] text-[#1D6F42]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
        </Card>
        <Card className="border-l-4 border-l-[#171717] p-4 sm:p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase text-[#666666]">Conversion Rate</div>
              <div className="mt-1 text-2xl font-extrabold text-[#171717]">{stats?.conversion_rate_pct ?? 0}%</div>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3EFED] text-[#171717]">
              <Percent className="h-4 w-4" />
            </span>
          </div>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <div className="grid gap-3 sm:grid-cols-2">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputClass}>
            <option value="">All statuses</option>
            <option value="new">New</option>
            <option value="contacted">Follow-up Required</option>
            <option value="trial_booked">Trial Scheduled</option>
            <option value="converted">Converted</option>
            <option value="lost">Not Interested</option>
          </select>
          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className={inputClass}>
            <option value="">All sources</option>
            <option value="call">Phone Call</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="walk_in">Walk-in</option>
            <option value="website">Website</option>
          </select>
        </div>
      </Card>

      <ErrorBanner error={error} />
      {isLoading ? (
        <LoadingSpinner />
      ) : rows.length === 0 ? (
        <EmptyState title="No enquiries found" description="Add a phone call, WhatsApp, or walk-in lead above." />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          pageSize={8}
          searchPlaceholder="Search prospect, phone, area, course..."
          renderActions={(enq) => (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setSelectedId(enq.id);
                setConvertCourseId(enq.interested_course ? String(enq.interested_course) : '');
                setFollowUpInput(
                  enq.next_follow_up_at ? enq.next_follow_up_at.slice(0, 16).replace(' ', 'T') : ''
                );
                setLostReason(enq.lost_reason || '');
                setActionError('');
                setActionSuccess('');
              }}
            >
              Manage
            </Button>
          )}
        />
      )}

      {/* Quick Add Phone / Walk-in / WhatsApp Enquiry Modal */}
      <Modal open={showNew} onClose={() => setShowNew(false)} title="Register New Enquiry" maxWidth="max-w-xl">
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
            <Field label="Phone Number" required hint="Deduplicates automatically">
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Enquiry Source">
              <select
                value={form.source}
                onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))}
                className={inputClass}
              >
                <option value="call">Phone Call</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="walk_in">Walk-in</option>
              </select>
            </Field>
            <Field label="Preferred Vehicle">
              <select
                value={form.vehicleType}
                onChange={(e) => setForm((f) => ({ ...f, vehicleType: e.target.value }))}
                className={inputClass}
              >
                <option value="car">Car</option>
                <option value="scooter">Scooter</option>
              </select>
            </Field>
            <Field label="Enquiry Date">
              <input
                type="date"
                value={form.enquiryDate}
                onChange={(e) => setForm((f) => ({ ...f, enquiryDate: e.target.value }))}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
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
            <Field label="Preferred Learning Time">
              <input
                type="text"
                placeholder="e.g. Morning 7–9 AM, Weekends"
                value={form.preferredSlotNote}
                onChange={(e) => setForm((f) => ({ ...f, preferredSlotNote: e.target.value }))}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Pickup Location (if applicable)">
              <input
                type="text"
                placeholder="e.g. Kothrud Stand, Baner"
                value={form.pickupArea}
                onChange={(e) => setForm((f) => ({ ...f, pickupArea: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <Field label="Follow-up Date & Time">
              <input
                type="datetime-local"
                value={form.nextFollowUpAt}
                onChange={(e) => setForm((f) => ({ ...f, nextFollowUpAt: e.target.value }))}
                className={inputClass}
              />
            </Field>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-[#171717]">
            <input
              type="checkbox"
              checked={form.hasLl}
              onChange={(e) => setForm((f) => ({ ...f, hasLl: e.target.checked }))}
            />
            Already has Learner&apos;s Licence (LL)
          </label>
          <Field label="Additional Requirements / Notes">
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

      {/* Manage / Follow-up / Convert Modal */}
      <Modal
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        title={detail ? `Enquiry: ${detail.full_name}` : 'Enquiry Details'}
        maxWidth="max-w-xl"
      >
        <ErrorBanner error={actionError} />
        {actionSuccess && (
          <div className="mb-4 rounded-2xl border border-[#B7E4C7] bg-[#E9F7EF] px-3 py-2 text-sm text-[#1D6F42]">
            {actionSuccess}
          </div>
        )}
        {!detail ? (
          <LoadingSpinner />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FFFDFC] p-3.5 text-sm ring-1 ring-[#F2E9E5]">
              <div>
                <div className="font-semibold text-[#171717]">
                  {detail.phone} • {SOURCE_LABELS[detail.source] || detail.source}
                </div>
                <div className="text-xs text-[#666666]">
                  <Link to={`/learners/${detail.learner_id}`} className="text-[#C81035] hover:underline">
                    {detail.learner_code}
                  </Link>{' '}
                  • {detail.pickup_address || detail.area || 'Pune'}
                  {detail.preferred_slot_note ? ` • Slot: ${detail.preferred_slot_note}` : ''}
                </div>
              </div>
              <Badge color={STATUS_META[detail.status]?.color || 'slate'}>
                {STATUS_META[detail.status]?.label || detail.status}
              </Badge>
            </div>

            {detail.status !== 'converted' && (
              <div className="rounded-2xl border border-[#F5CBB8] bg-[#FCE6DC]/45 p-3.5">
                <div className="mb-2 text-xs font-semibold uppercase text-[#A30C2A]">
                  Convert to Registered Learner &amp; Enrollment (Reuses Existing Details)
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

            {/* Status & Follow-up Date Controls */}
            <div className="space-y-2.5 rounded-2xl border border-[#F2E9E5] p-3.5">
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => updateMut.mutate({ id: detail.id, payload: { status: 'contacted' } })}
                >
                  Follow-up Required
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => updateMut.mutate({ id: detail.id, payload: { status: 'trial_booked' } })}
                >
                  Trial Scheduled
                </Button>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="datetime-local"
                  value={followUpInput}
                  onChange={(e) => setFollowUpInput(e.target.value)}
                  className={inputClass}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    updateMut.mutate({
                      id: detail.id,
                      payload: {
                        nextFollowUpAt: followUpInput ? followUpInput.replace('T', ' ') + ':00' : null,
                      },
                    })
                  }
                >
                  Save Follow-up Date
                </Button>
              </div>
            </div>

            {detail.status !== 'converted' && (
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Reason if not interested..."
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
                  Not Interested
                </Button>
              </div>
            )}

            <div className="border-t border-[#F2E9E5] pt-3">
              <h3 className="mb-2 text-xs font-semibold uppercase text-[#666666]">Follow-up Notes</h3>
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
                  <li key={n.id} className="rounded-xl bg-[#FFFDFC] px-3 py-2 text-[#171717] ring-1 ring-[#F2E9E5]">
                    <div>{n.note}</div>
                    <div className="mt-0.5 text-[11px] text-[#888888]">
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
