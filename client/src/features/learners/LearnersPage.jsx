import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Eye, FileUp, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { createLearner, deleteLearner, deleteLearnerDoc, fetchLearners, uploadLearnerDoc } from './api.js';
import { useAuth } from '../../app/auth/AuthContext.jsx';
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

  const [status, setStatus] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [duplicate, setDuplicate] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [docError, setDocError] = useState('');
  const [pendingUpload, setPendingUpload] = useState(null);
  const fileInputRef = useRef(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['learners', { status }],
    queryFn: () => fetchLearners({ status, pageSize: 100 }),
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

  const uploadDocMut = useMutation({
    mutationFn: ({ learnerId, payload }) => uploadLearnerDoc(learnerId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['learners'] });
      setDocError('');
      setPendingUpload(null);
    },
    onError: (err) => {
      setDocError(err.message);
      setPendingUpload(null);
    },
  });

  const removeDocMut = useMutation({
    mutationFn: ({ learnerId, docId }) => deleteLearnerDoc(learnerId, docId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['learners'] });
      setDocError('');
    },
    onError: (err) => setDocError(err.message),
  });

  function triggerFilePicker(learnerId, replaceDocId = null) {
    setDocError('');
    setPendingUpload({ learnerId, replaceDocId });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  }

  function handleDocSelected(e) {
    const file = e.target.files?.[0];
    if (!file || !pendingUpload) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    const allowedExts = ['pdf', 'doc', 'docx'];
    if (!allowedExts.includes(ext)) {
      setDocError('Only PDF, DOC, and DOCX files are allowed.');
      setPendingUpload(null);
      return;
    }

    const mimeByExt = {
      pdf: 'application/pdf',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };

    const reader = new FileReader();
    reader.onload = () => {
      let dataUrl = String(reader.result || '');
      // Normalize octet-stream data URLs from some browsers for .doc/.docx
      if (dataUrl.startsWith('data:application/octet-stream;base64,')) {
        dataUrl = dataUrl.replace('data:application/octet-stream;base64,', `data:${mimeByExt[ext]};base64,`);
      }
      uploadDocMut.mutate({
        learnerId: pendingUpload.learnerId,
        payload: {
          docType: 'other',
          fileName: file.name,
          replaceDocId: pendingUpload.replaceDocId || null,
          fileDataUrl: dataUrl,
        },
      });
    };
    reader.readAsDataURL(file);
  }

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

  const columns = [
    {
      key: 'full_name',
      label: 'Learner',
      sortValue: (l) => `${l.full_name} ${l.learner_code}`,
      render: (l) => (
        <div>
          <Link to={`/learners/${l.id}`} className="font-medium text-[#C81035] hover:underline">
            {l.full_name}
          </Link>
          <div className="text-xs text-[#666666]">{l.learner_code}</div>
        </div>
      ),
    },
    {
      key: 'phone',
      label: 'Phone',
      sortable: false,
      cellClassName: 'text-[#171717]',
    },
    {
      key: 'area',
      label: 'Area',
      cellClassName: 'text-[#666666]',
    },
    {
      key: 'vehicles',
      label: 'Vehicle',
      sortValue: (l) => (l.wants_vehicles || l.wants_vehicle || '').replace(',', ', '),
      render: (l) => (
        <span className="capitalize text-[#666666]">
          {(l.wants_vehicles || l.wants_vehicle || '—').replace(',', ', ')}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (l) => (
        <Badge color={STATUS_COLOR[l.status] || 'slate'} className="capitalize">
          {l.status}
        </Badge>
      ),
    },
    {
      key: 'documents',
      label: 'Documents',
      sortValue: (l) => (l.latest_doc_id ? `Uploaded ${l.latest_doc_name || ''}` : 'Not Uploaded'),
      render: (l) => {
        const hasDoc = Boolean(l.latest_doc_id);
        const fileHref = `/api/v1/learners/${l.id}/documents/${l.latest_doc_id}/file`;
        return (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <Badge color={hasDoc ? 'emerald' : 'neutral'}>
                {hasDoc ? 'Uploaded' : 'Not Uploaded'}
              </Badge>
              {canEdit && !hasDoc && (
                <button
                  type="button"
                  onClick={() => triggerFilePicker(l.id, null)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#FCE6DC] px-2.5 py-0.5 text-xs font-semibold text-[#C81035] transition hover:bg-[#F5CBB8]"
                  title="Upload PDF, DOC, or DOCX"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  Upload
                </button>
              )}
            </div>
            {hasDoc && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span
                  className="max-w-[140px] truncate font-medium text-[#171717]"
                  title={l.latest_doc_name}
                >
                  {l.latest_doc_name}
                </span>
                <a
                  href={fileHref}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full p-1 text-[#666666] transition hover:bg-[#FCE6DC] hover:text-[#C81035]"
                  title="Preview document"
                  aria-label="Preview document"
                >
                  <Eye className="h-3.5 w-3.5" />
                </a>
                <a
                  href={`${fileHref}?download=1`}
                  className="rounded-full p-1 text-[#666666] transition hover:bg-[#FCE6DC] hover:text-[#C81035]"
                  title="Download document"
                  aria-label="Download document"
                >
                  <Download className="h-3.5 w-3.5" />
                </a>
                {canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() => triggerFilePicker(l.id, l.latest_doc_id)}
                      className="cursor-pointer rounded-full p-1 text-[#666666] transition hover:bg-[#FCE6DC] hover:text-[#C81035]"
                      title="Replace document"
                      aria-label="Replace document"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeDocMut.mutate({ learnerId: l.id, docId: l.latest_doc_id })}
                      className="cursor-pointer rounded-full p-1 text-[#888888] transition hover:bg-[#FDE8EC] hover:text-[#C81035]"
                      title="Remove document"
                      aria-label="Remove document"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        );
      },
    },
  ];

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
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className={`${inputClass} sm:w-56`}
          >
            <option value="">All statuses</option>
            <option value="prospect">Prospect</option>
            <option value="active">Active</option>
            <option value="alumni">Alumni</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </Card>

      <ErrorBanner error={error || docError} />
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        onChange={handleDocSelected}
      />
      {isLoading ? (
        <LoadingSpinner />
      ) : rows.length === 0 ? (
        <EmptyState title="No learners found" description="Try another status filter or add a new learner." />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          pageSize={8}
          searchPlaceholder="Search name, phone, code, area..."
          actionsHeader="History"
          renderActions={(l) => (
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
          )}
        />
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
