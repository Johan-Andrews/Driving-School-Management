import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CalendarPlus, Plus } from 'lucide-react';
import {
  bookAppointment,
  createApplication,
  fetchApplication,
  fetchApplications,
  fetchLearnersDropdown,
  fetchLicenceAlerts,
  recordAppointmentResult,
  updateApplication,
} from './api.js';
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
import { formatDateIST, formatShortDate } from '../../shared/utils/format.js';

const STAGES = [
  'documents_pending',
  'documents_collected',
  'll_applied',
  'll_test_booked',
  'll_issued',
  'dl_test_booked',
  'dl_test_failed',
  'dl_test_passed',
  'dl_issued',
];

const ALERT_COLOR = {
  expired: 'red',
  expiring_soon: 'amber',
  eligible_book_test: 'indigo',
};

export function LicencePage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'owner' || user?.role === 'office_staff';
  const qc = useQueryClient();

  const [view, setView] = useState('board');
  const [showNew, setShowNew] = useState(false);
  const [newForm, setNewForm] = useState({ learnerId: '', rtoOffice: 'Pune RTO', llNumber: '', llIssuedOn: '' });
  const [newError, setNewError] = useState('');

  const [selectedId, setSelectedId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [llForm, setLlForm] = useState({ stage: '', llNumber: '', llIssuedOn: '', dlNumber: '', dlIssuedOn: '' });
  const [apptForm, setApptForm] = useState({ apptType: 'dl_test', scheduledAt: '', bookingRef: '' });
  const [failReason, setFailReason] = useState('');

  const { data: appsRes, isLoading, error } = useQuery({
    queryKey: ['licence-apps'],
    queryFn: () => fetchApplications({ pageSize: 200 }),
  });
  const { data: alerts = [] } = useQuery({ queryKey: ['licence-alerts'], queryFn: fetchLicenceAlerts });
  const { data: learnersRes } = useQuery({
    queryKey: ['learners-dropdown'],
    queryFn: fetchLearnersDropdown,
    enabled: showNew,
  });

  const { data: detail } = useQuery({
    queryKey: ['licence-app', selectedId],
    queryFn: () => fetchApplication(selectedId),
    enabled: Boolean(selectedId),
  });

  const createMut = useMutation({
    mutationFn: createApplication,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['licence-apps'] });
      qc.invalidateQueries({ queryKey: ['licence-alerts'] });
      setShowNew(false);
      setNewForm({ learnerId: '', rtoOffice: 'Pune RTO', llNumber: '', llIssuedOn: '' });
      setNewError('');
    },
    onError: (err) => setNewError(err.message),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => updateApplication(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['licence-apps'] });
      qc.invalidateQueries({ queryKey: ['licence-app', selectedId] });
      qc.invalidateQueries({ queryKey: ['licence-alerts'] });
      setActionError('');
      setActionMsg('Licence record updated (30-day & 6-month dates auto-calculated).');
    },
    onError: (err) => setActionError(err.message),
  });

  const bookMut = useMutation({
    mutationFn: ({ id, payload }) => bookAppointment(id, payload),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['licence-apps'] });
      qc.invalidateQueries({ queryKey: ['licence-app', selectedId] });
      qc.invalidateQueries({ queryKey: ['licence-alerts'] });
      setActionError('');
      setActionMsg(
        res.testDayHookStatus === 'created'
          ? 'RTO appointment booked and test-day lesson reserved.'
          : 'RTO appointment booked (test-day lesson hook pending Member B implementation).'
      );
      setApptForm({ apptType: 'dl_test', scheduledAt: '', bookingRef: '' });
    },
    onError: (err) => setActionError(err.message),
  });

  const resultMut = useMutation({
    mutationFn: ({ id, apptId, payload }) => recordAppointmentResult(id, apptId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['licence-apps'] });
      qc.invalidateQueries({ queryKey: ['licence-app', selectedId] });
      qc.invalidateQueries({ queryKey: ['licence-alerts'] });
      setActionError('');
      setActionMsg('Appointment result recorded.');
      setFailReason('');
    },
    onError: (err) => setActionError(err.message),
  });

  const apps = appsRes?.data || [];

  function openDetail(app) {
    setSelectedId(app.id);
    setLlForm({
      stage: app.stage,
      llNumber: app.ll_number || '',
      llIssuedOn: app.ll_issued_on || '',
      dlNumber: app.dl_number || '',
      dlIssuedOn: app.dl_issued_on || '',
    });
    setActionError('');
    setActionMsg('');
  }

  return (
    <div>
      <PageHeader
        title="Licence & RTO Pipeline"
        subtitle="Track LL → 30-day wait → DL test with database-enforced validity windows."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
              {['board', 'alerts'].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={`rounded-md px-3 py-1.5 font-medium capitalize ${
                    view === v ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {v === 'alerts' ? `Alerts (${alerts.length})` : 'Pipeline Board'}
                </button>
              ))}
            </div>
            {canEdit && (
              <Button onClick={() => setShowNew(true)}>
                <Plus className="h-4 w-4" /> New Application
              </Button>
            )}
          </>
        }
      />

      <ErrorBanner error={error} />

      {view === 'alerts' ? (
        alerts.length === 0 ? (
          <EmptyState title="No active licence alerts" description="No expiring or eligible learner licences right now." />
        ) : (
          <div className="space-y-2">
            {alerts.map((al) => (
              <Card key={al.application_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <div className="font-medium text-slate-900">
                      {al.learner_name} <span className="text-xs text-slate-500">({al.learner_phone || al.learner_code})</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      Earliest test: {formatShortDate(al.earliest_test_on)} • LL expires: {formatShortDate(al.ll_expires_on)} (
                      {al.days_to_expiry} days)
                    </div>
                  </div>
                </div>
                <Badge color={ALERT_COLOR[al.alert] || 'slate'} className="capitalize">
                  {(al.alert || '').replace(/_/g, ' ')}
                </Badge>
              </Card>
            ))}
          </div>
        )
      ) : isLoading ? (
        <LoadingSpinner />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {STAGES.map((stage) => {
            const stageApps = apps.filter((a) => a.stage === stage);
            return (
              <Card key={stage} className="p-3.5 sm:p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {stage.replace(/_/g, ' ')}
                  </h2>
                  <Badge color={stageApps.length ? 'indigo' : 'slate'}>{stageApps.length}</Badge>
                </div>
                {stageApps.length === 0 ? (
                  <p className="text-xs text-slate-400">Empty</p>
                ) : (
                  <ul className="space-y-2">
                    {stageApps.map((app) => (
                      <li
                        key={app.id}
                        onClick={() => openDetail(app)}
                        className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-sm transition hover:border-indigo-300 hover:bg-indigo-50/40"
                      >
                        <div className="font-medium text-slate-900">{app.learner_name}</div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {app.ll_number ? `LL: ${app.ll_number}` : app.rto_office}
                        </div>
                        {app.earliest_test_on && (
                          <div className="mt-1 text-[11px] text-slate-500">
                            Test window: {formatShortDate(app.earliest_test_on)} → {formatShortDate(app.ll_expires_on)}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Application Modal */}
      <Modal open={showNew} onClose={() => setShowNew(false)} title="New Licence Application">
        <ErrorBanner error={newError} />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate({
              learnerId: Number(newForm.learnerId),
              rtoOffice: newForm.rtoOffice,
              llNumber: newForm.llNumber || null,
              llIssuedOn: newForm.llIssuedOn || null,
            });
          }}
          className="space-y-4"
        >
          <Field label="Learner" required>
            <select
              required
              value={newForm.learnerId}
              onChange={(e) => setNewForm((f) => ({ ...f, learnerId: e.target.value }))}
              className={inputClass}
            >
              <option value="">Select learner...</option>
              {(learnersRes?.data || []).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.full_name} ({l.phone || l.learner_code})
                </option>
              ))}
            </select>
          </Field>
          <Field label="RTO Office">
            <input
              type="text"
              value={newForm.rtoOffice}
              onChange={(e) => setNewForm((f) => ({ ...f, rtoOffice: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="LL Number (if issued)">
              <input
                type="text"
                value={newForm.llNumber}
                onChange={(e) => setNewForm((f) => ({ ...f, llNumber: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <Field label="LL Issue Date">
              <input
                type="date"
                value={newForm.llIssuedOn}
                onChange={(e) => setNewForm((f) => ({ ...f, llIssuedOn: e.target.value }))}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setShowNew(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMut.isPending}>
              {createMut.isPending ? 'Creating...' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Detail / RTO Booking Modal */}
      <Modal
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        title={detail ? `Licence: ${detail.learner_name}` : 'Licence Application'}
        maxWidth="max-w-2xl"
      >
        <ErrorBanner error={actionError} />
        {actionMsg && (
          <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {actionMsg}
          </div>
        )}
        {!detail ? (
          <LoadingSpinner />
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-sm">
              <div>
                <Link to={`/learners/${detail.learner_id}`} className="font-medium text-indigo-700 hover:underline">
                  {detail.learner_name}
                </Link>{' '}
                <span className="text-xs text-slate-500">• {detail.rto_office}</span>
                {detail.earliest_test_on && (
                  <div className="mt-0.5 text-xs text-slate-600">
                    Earliest DL test: <strong>{formatShortDate(detail.earliest_test_on)}</strong> • Expires:{' '}
                    <strong>{formatShortDate(detail.ll_expires_on)}</strong>
                  </div>
                )}
              </div>
              <Badge color="indigo" className="capitalize">
                {detail.stage.replace(/_/g, ' ')}
              </Badge>
            </div>

            {canEdit && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateMut.mutate({ id: detail.id, payload: llForm });
                }}
                className="space-y-3 rounded-lg border border-slate-200 p-3.5"
              >
                <div className="text-xs font-semibold uppercase text-slate-500">Update Stage & Licence Details</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Stage">
                    <select
                      value={llForm.stage}
                      onChange={(e) => setLlForm((f) => ({ ...f, stage: e.target.value }))}
                      className={inputClass}
                    >
                      {STAGES.map((s) => (
                        <option key={s} value={s}>
                          {s.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="LL Issue Date">
                    <input
                      type="date"
                      value={llForm.llIssuedOn}
                      onChange={(e) => setLlForm((f) => ({ ...f, llIssuedOn: e.target.value }))}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="LL Number">
                    <input
                      type="text"
                      value={llForm.llNumber}
                      onChange={(e) => setLlForm((f) => ({ ...f, llNumber: e.target.value }))}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="DL Number">
                    <input
                      type="text"
                      value={llForm.dlNumber}
                      onChange={(e) => setLlForm((f) => ({ ...f, dlNumber: e.target.value }))}
                      className={inputClass}
                    />
                  </Field>
                </div>
                <Button type="submit" size="sm" disabled={updateMut.isPending}>
                  Save Updates
                </Button>
              </form>
            )}

            {canEdit && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  bookMut.mutate({
                    id: detail.id,
                    payload: {
                      apptType: apptForm.apptType,
                      scheduledAt: apptForm.scheduledAt ? new Date(apptForm.scheduledAt).toISOString() : '',
                      bookingRef: apptForm.bookingRef || null,
                    },
                  });
                }}
                className="space-y-3 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3.5"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-indigo-800">
                  <CalendarPlus className="h-3.5 w-3.5" /> Book RTO Appointment (DB-enforced window)
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    value={apptForm.apptType}
                    onChange={(e) => setApptForm((f) => ({ ...f, apptType: e.target.value }))}
                    className={inputClass}
                  >
                    <option value="ll_test">LL Test</option>
                    <option value="dl_test">DL Driving Test</option>
                  </select>
                  <input
                    type="datetime-local"
                    required
                    value={apptForm.scheduledAt}
                    onChange={(e) => setApptForm((f) => ({ ...f, scheduledAt: e.target.value }))}
                    className={inputClass}
                  />
                  <input
                    type="text"
                    placeholder="Booking ref"
                    value={apptForm.bookingRef}
                    onChange={(e) => setApptForm((f) => ({ ...f, bookingRef: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <Button type="submit" size="sm" disabled={bookMut.isPending}>
                  Book Test Slot
                </Button>
              </form>
            )}

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase text-slate-500">
                Appointments ({detail.appointments.length})
              </h3>
              {detail.appointments.length === 0 ? (
                <p className="text-xs text-slate-500">No appointments booked yet.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {detail.appointments.map((a) => (
                    <li key={a.id} className="rounded-lg border border-slate-200 p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-medium uppercase">{a.appt_type.replace('_', ' ')}</span>{' '}
                          <span className="text-xs text-slate-500">Attempt #{a.attempt_no}</span>
                          <div className="text-xs text-slate-600">{formatDateIST(a.scheduled_at)}</div>
                        </div>
                        <Badge
                          color={a.status === 'passed' ? 'emerald' : a.status === 'failed' ? 'red' : 'indigo'}
                          className="capitalize"
                        >
                          {a.status}
                        </Badge>
                      </div>
                      {a.fail_reason && <div className="mt-1 text-xs text-red-700">Fail reason: {a.fail_reason}</div>}
                      {canEdit && a.status === 'booked' && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              resultMut.mutate({ id: detail.id, apptId: a.id, payload: { status: 'passed' } })
                            }
                          >
                            Mark Passed
                          </Button>
                          <input
                            type="text"
                            placeholder="Fail reason"
                            value={failReason}
                            onChange={(e) => setFailReason(e.target.value)}
                            className="rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              resultMut.mutate({
                                id: detail.id,
                                apptId: a.id,
                                payload: { status: 'failed', failReason: failReason || 'Did not pass track test' },
                              })
                            }
                          >
                            Mark Failed
                          </Button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-t border-slate-200 pt-3">
              <h3 className="mb-2 text-xs font-semibold uppercase text-slate-500">Stage History</h3>
              <ul className="max-h-36 space-y-1 overflow-y-auto text-xs text-slate-600">
                {detail.history.map((h) => (
                  <li key={h.id} className="flex items-center justify-between gap-2 py-0.5">
                    <span>
                      {h.from_stage ? `${h.from_stage.replace(/_/g, ' ')} → ` : ''}
                      <strong>{h.to_stage.replace(/_/g, ' ')}</strong>
                      {h.note ? ` (${h.note})` : ''}
                    </span>
                    <span className="whitespace-nowrap text-slate-400">{formatDateIST(h.changed_at)}</span>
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
