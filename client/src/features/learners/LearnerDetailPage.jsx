import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, FileUp, Trash2, UserPlus } from 'lucide-react';
import {
  fetchLearnerHistory,
  linkLearnerGuardian,
  unlinkLearnerGuardian,
  uploadLearnerDoc,
  verifyLearnerDoc,
} from './api.js';
import { useAuth } from '../../app/auth/AuthContext.jsx';
import { recordPayment } from '../billing/api.js';
import {
  Badge,
  Button,
  Card,
  ErrorBanner,
  Field,
  LoadingSpinner,
  Modal,
  PageHeader,
  inputClass,
} from '../../shared/ui/index.jsx';
import { formatDateIST, formatRupees, formatShortDate } from '../../shared/utils/format.js';

const DOC_TYPES = [
  'id_proof',
  'address_proof',
  'age_proof',
  'photo',
  'signature',
  'medical_form',
  'll_copy',
  'dl_copy',
  'other',
];

export function LearnerDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const canEdit = user?.role === 'owner' || user?.role === 'office_staff';
  const qc = useQueryClient();

  const [docModal, setDocModal] = useState(false);
  const [docForm, setDocForm] = useState({ docType: 'id_proof', docNumber: '', expiresOn: '', fileDataUrl: '' });
  const [docError, setDocError] = useState('');

  const [guardianModal, setGuardianModal] = useState(false);
  const [gForm, setGForm] = useState({ fullName: '', phone: '', email: '', relationship: 'Parent', isPayer: true });
  const [gError, setGError] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['learner-history', id],
    queryFn: () => fetchLearnerHistory(id),
  });

  const uploadMut = useMutation({
    mutationFn: (payload) => uploadLearnerDoc(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['learner-history', id] });
      setDocModal(false);
      setDocForm({ docType: 'id_proof', docNumber: '', expiresOn: '', fileDataUrl: '' });
      setDocError('');
    },
    onError: (err) => setDocError(err.message),
  });

  const verifyMut = useMutation({
    mutationFn: (docId) => verifyLearnerDoc(id, docId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['learner-history', id] }),
  });

  const linkMut = useMutation({
    mutationFn: (payload) => linkLearnerGuardian(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['learner-history', id] });
      setGuardianModal(false);
      setGForm({ fullName: '', phone: '', email: '', relationship: 'Parent', isPayer: true });
      setGError('');
    },
    onError: (err) => setGError(err.message),
  });

  const payMut = useMutation({
    mutationFn: (invoice) => recordPayment(invoice.id, {
      amountPaise: Number(invoice.balance_paise || 0),
      method: 'upi',
      referenceNo: 'UPI-STUDENT-PAY',
      notes: 'Recorded from learner detail',
    }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['learner-history', id] }),
  });

  const unlinkMut = useMutation({
    mutationFn: (guardianId) => unlinkLearnerGuardian(id, guardianId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['learner-history', id] }),
  });

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setDocForm((f) => ({ ...f, fileDataUrl: reader.result }));
    reader.readAsDataURL(file);
  }

  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorBanner error={error} />;
  if (!data) return null;

  const { learner, guardians, documents, enquiries, enrollments, lessons, licenceApplications, invoices, balance, readiness } = data;

  return (
    <div className="space-y-5">
      <div className="mb-1">
        <Link to="/learners" className="inline-flex items-center gap-1 text-sm text-[#C81035] hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to Learners
        </Link>
      </div>

      <PageHeader
        title={learner.full_name}
        subtitle={`${learner.learner_code} • ${learner.phone || 'No phone'} • ${learner.area || 'Pune'}`}
        actions={
          <>
            <Badge color={learner.status === 'active' ? 'emerald' : 'amber'} className="capitalize">
              {learner.status}
            </Badge>
            {learner.prefers_female_instructor === 1 && <Badge color="purple">Prefers Female Instructor</Badge>}
            {canEdit && (
              <Link to={`/enrollments?learnerId=${learner.id}`}>
                <Button size="sm">Enroll in Course</Button>
              </Link>
            )}
          </>
        }
      />

      {/* Summary Metrics */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="text-xs font-medium uppercase text-[#666666]">Outstanding Balance</div>
          <div className="mt-1 text-xl font-bold text-[#171717]">
            {formatRupees(balance?.outstanding_paise || 0)}
          </div>
        </Card>
        <Card>
          <div className="text-xs font-medium uppercase text-[#666666]">Active Enrollments</div>
          <div className="mt-1 text-xl font-bold text-[#171717]">
            {enrollments.filter((e) => e.status === 'active').length}
          </div>
        </Card>
        <Card>
          <div className="text-xs font-medium uppercase text-[#666666]">Licence Stage</div>
          <div className="mt-1 text-base font-semibold capitalize text-[#171717]">
            {licenceApplications[0]?.stage?.replace(/_/g, ' ') || 'Not started'}
          </div>
        </Card>
        <Card>
          <div className="text-xs font-medium uppercase text-[#666666]">Theory Readiness</div>
          <div className="mt-1 text-base font-semibold text-[#171717]">
            {readiness ? `${readiness.avg_score_pct ?? 0}% (${readiness.is_ready ? 'Ready' : 'Practicing'})` : 'No attempts'}
          </div>
        </Card>
      </div>

      {/* Enrollments */}
      <Card>
        <h2 className="mb-3 text-base font-semibold text-[#171717]">Enrollments & Countdown</h2>
        {enrollments.length === 0 ? (
          <p className="text-sm text-[#666666]">No enrollments yet.</p>
        ) : (
          <div className="space-y-2">
            {enrollments.map((en) => (
              <div key={en.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F2E9E5] p-3 text-sm">
                <div>
                  <div className="font-medium text-[#171717]">{en.course_name}</div>
                  <div className="text-xs text-[#666666]">
                    Enrolled {formatShortDate(en.enrolled_on)} • Agreed fee {formatRupees(en.fee_agreed_paise)}
                    {en.signed_at ? ` • Signed ${formatDateIST(en.signed_at)}` : ' • Unsigned'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {en.lessons_included != null && (
                    <Badge color="indigo">
                      {en.lessons_used || 0} / {en.lessons_included} used ({en.lessons_remaining ?? en.lessons_included} left)
                    </Badge>
                  )}
                  <Badge color={en.status === 'active' ? 'emerald' : 'slate'} className="capitalize">
                    {en.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Documents */}
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#171717]">Documents ({documents.length})</h2>
            {canEdit && (
              <Button size="sm" variant="secondary" onClick={() => setDocModal(true)}>
                <FileUp className="h-3.5 w-3.5" /> Upload
              </Button>
            )}
          </div>
          {documents.length === 0 ? (
            <p className="text-sm text-[#666666]">No documents uploaded yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {documents.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F2E9E5] p-2.5">
                  <div>
                    <div className="font-medium capitalize text-[#171717]">{d.doc_type.replace(/_/g, ' ')}</div>
                    <div className="text-xs text-[#666666]">
                      {d.doc_number || 'No number'} • Uploaded {formatShortDate(d.uploaded_at)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={`/api/v1/learners/${learner.id}/documents/${d.id}/file`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-medium text-[#C81035] hover:underline"
                    >
                      Open
                    </a>
                    {d.verified_at ? (
                      <Badge color="emerald">
                        <CheckCircle2 className="mr-1 h-3 w-3" /> Verified
                      </Badge>
                    ) : canEdit ? (
                      <Button size="sm" variant="secondary" onClick={() => verifyMut.mutate(d.id)}>
                        Verify
                      </Button>
                    ) : (
                      <Badge color="amber">Pending</Badge>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Guardians */}
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#171717]">Guardians ({guardians.length})</h2>
            {canEdit && (
              <Button size="sm" variant="secondary" onClick={() => setGuardianModal(true)}>
                <UserPlus className="h-3.5 w-3.5" /> Link
              </Button>
            )}
          </div>
          {guardians.length === 0 ? (
            <p className="text-sm text-[#666666]">No linked guardians.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {guardians.map((g) => (
                <li key={g.id} className="flex items-center justify-between rounded-lg border border-[#F2E9E5] p-2.5">
                  <div>
                    <div className="font-medium text-[#171717]">
                      {g.full_name} {g.relationship && <span className="text-xs text-[#666666]">({g.relationship})</span>}
                    </div>
                    <div className="text-xs text-[#666666]">
                      {g.phone || g.email || '—'} {g.is_payer ? '• Payer' : ''}
                    </div>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => unlinkMut.mutate(g.id)}
                      className="rounded p-1 text-[#888888] hover:bg-[#FDE8EC] hover:text-[#C81035]"
                      aria-label="Unlink guardian"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Lessons, Invoices & Enquiries */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-base font-semibold text-[#171717]">Recent Lessons ({lessons.length})</h2>
          {lessons.length === 0 ? (
            <p className="text-sm text-[#666666]">No lessons scheduled yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {lessons.slice(0, 10).map((l) => (
                <li key={l.id} className="rounded-lg border border-[#F2E9E5] p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#171717]">{formatDateIST(l.start_at)}</span>
                    <Badge color={l.status === 'completed' ? 'emerald' : 'slate'} className="capitalize">
                      {l.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <div className="mt-0.5 text-xs text-[#666666]">
                    {l.instructor_name || 'Unassigned'} • {l.vehicle_fleet_no || l.kind}
                  </div>
                  {l.note_summary && <p className="mt-1 text-xs text-[#171717]">{l.note_summary}</p>}
                  {l.private_note && (
                    <p className="mt-1 rounded bg-[#FCE6DC] px-2 py-1 text-xs text-[#A30C2A]">
                      Staff note: {l.private_note}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 text-base font-semibold text-[#171717]">Invoices & Enquiries</h2>
          {invoices.length === 0 ? (
            <p className="text-sm text-[#666666]">No invoices yet.</p>
          ) : (
            <ul className="mb-4 space-y-2 text-sm">
              {invoices.map((inv) => (
                <li key={inv.id} className="flex items-center justify-between rounded-lg border border-[#F2E9E5] p-2.5">
                  <div>
                    <div className="font-medium text-[#171717]">{inv.invoice_no}</div>
                    <div className="text-xs text-[#666666]">Issued {formatShortDate(inv.issued_on)}</div>
                  </div>
                  <div className="flex items-center gap-2 text-right">
                    <div>
                      <div className="font-semibold text-[#171717]">{formatRupees(inv.total_paise)}</div>
                      <div className="text-xs text-[#666666]">Bal: {formatRupees(inv.balance_paise ?? 0)}</div>
                    </div>
                    {canEdit && Number(inv.balance_paise || 0) > 0 && (
                      <Button size="sm" variant="secondary" disabled={payMut.isPending} onClick={() => payMut.mutate(inv)}>
                        {payMut.isPending ? 'Paying...' : 'Pay now'}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-[#F2E9E5] pt-3">
            <h3 className="mb-2 text-xs font-semibold uppercase text-[#666666]">Enquiries ({enquiries.length})</h3>
            {enquiries.map((enq) => (
              <div key={enq.id} className="flex items-center justify-between py-1 text-xs text-[#666666]">
                <span className="capitalize">
                  {enq.source.replace('_', ' ')} • {enq.course_name || 'Unspecified'}
                </span>
                <Badge color="slate" className="capitalize">
                  {enq.status.replace('_', ' ')}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Upload Document Modal */}
      <Modal open={docModal} onClose={() => setDocModal(false)} title="Upload Learner Document">
        <ErrorBanner error={docError} />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            uploadMut.mutate(docForm);
          }}
          className="space-y-4"
        >
          <Field label="Document Type" required>
            <select
              value={docForm.docType}
              onChange={(e) => setDocForm((f) => ({ ...f, docType: e.target.value }))}
              className={inputClass}
            >
              {DOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Document Number">
            <input
              type="text"
              value={docForm.docNumber}
              onChange={(e) => setDocForm((f) => ({ ...f, docNumber: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <Field label="Expiry Date">
            <input
              type="date"
              value={docForm.expiresOn}
              onChange={(e) => setDocForm((f) => ({ ...f, expiresOn: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <Field label="File (PNG, JPG, WEBP, PDF — max 5 MB)" required>
            <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" required onChange={handleFileChange} className={inputClass} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setDocModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={uploadMut.isPending || !docForm.fileDataUrl}>
              {uploadMut.isPending ? 'Uploading...' : 'Upload'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Link Guardian Modal */}
      <Modal open={guardianModal} onClose={() => setGuardianModal(false)} title="Link Guardian / Parent">
        <ErrorBanner error={gError} />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            linkMut.mutate(gForm);
          }}
          className="space-y-4"
        >
          <Field label="Full Name" required>
            <input
              type="text"
              required
              value={gForm.fullName}
              onChange={(e) => setGForm((f) => ({ ...f, fullName: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Phone">
              <input
                type="tel"
                value={gForm.phone}
                onChange={(e) => setGForm((f) => ({ ...f, phone: e.target.value }))}
                className={inputClass}
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                value={gForm.email}
                onChange={(e) => setGForm((f) => ({ ...f, email: e.target.value }))}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="Relationship">
            <input
              type="text"
              value={gForm.relationship}
              onChange={(e) => setGForm((f) => ({ ...f, relationship: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <label className="inline-flex items-center gap-2 text-sm text-[#171717]">
            <input
              type="checkbox"
              checked={gForm.isPayer}
              onChange={(e) => setGForm((f) => ({ ...f, isPayer: e.target.checked }))}
            />
            Responsible for payments (payer)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setGuardianModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={linkMut.isPending}>
              {linkMut.isPending ? 'Linking...' : 'Link Guardian'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
