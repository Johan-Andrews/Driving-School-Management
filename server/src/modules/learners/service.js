import { conflict, forbidden, notFound } from '../../shared/errors.js';
import { resolveUploadPath, saveDataUrlFile } from '../../shared/uploads.js';
import { recordAudit } from '../audit/public.js';
import { getLearnerBalance } from '../billing/public.js';
import { getLearnerProgress } from '../scheduling/public.js';
import { getReadiness } from '../theory/public.js';
import * as repo from './repo.js';

function assertCanViewLearner(user, learner) {
  if (!user) throw forbidden();
  if (['owner', 'office_staff', 'instructor'].includes(user.role)) return;
  if (user.role === 'learner' && learner.user_id === user.id) return;
  if (user.role === 'guardian' && repo.isGuardianOfLearner(user.id, learner.id)) return;
  throw forbidden('You do not have access to this learner');
}

export function listLearners(query) {
  const page = Number(query.page || 1);
  const pageSize = Math.min(Number(query.pageSize || 25), 100);
  const offset = (page - 1) * pageSize;

  const { rows, total } = repo.listLearners({
    q: query.q,
    status: query.status,
    limit: pageSize,
    offset,
  });
  return { data: rows, meta: { page, pageSize, total } };
}

export function getLearner(id, user = null) {
  const learner = repo.getLearnerById(id);
  if (!learner) throw notFound('Learner not found');
  if (user) assertCanViewLearner(user, learner);
  return learner;
}

export function createLearner(body, actorId = null) {
  if (body.phone) {
    const existing = repo.getLearnerByPhone(body.phone);
    if (existing) {
      throw conflict(`A learner with phone ${body.phone} already exists`, 'PHONE_EXISTS', {
        existingLearner: {
          id: existing.id,
          learner_code: existing.learner_code,
          full_name: existing.full_name,
          phone: existing.phone,
          status: existing.status,
        },
      });
    }
  }

  const learner = repo.insertLearner(body);
  recordAudit({
    actorId,
    action: 'learner.created',
    entityType: 'learner',
    entityId: learner.id,
    changes: { full_name: learner.full_name, phone: learner.phone, status: learner.status },
  });
  return learner;
}

export function updateLearner(id, body, actorId = null) {
  const existing = repo.getLearnerById(id);
  if (!existing) throw notFound('Learner not found');

  if (body.phone && body.phone !== existing.phone) {
    const dup = repo.getLearnerByPhone(body.phone);
    if (dup && dup.id !== existing.id) {
      throw conflict(`Phone ${body.phone} belongs to another learner (${dup.full_name})`, 'PHONE_EXISTS', {
        existingLearnerId: dup.id,
      });
    }
  }

  const updated = repo.updateLearner(id, body);
  recordAudit({
    actorId,
    action: 'learner.updated',
    entityType: 'learner',
    entityId: updated.id,
    changes: body,
  });
  return updated;
}

export function deleteLearner(id, actorId = null) {
  const existing = repo.getLearnerById(id);
  if (!existing) throw notFound('Learner not found');

  const deps = repo.getLearnerDependencies(id);
  const blocking = [];
  if (deps.enrollments > 0) blocking.push(`${deps.enrollments} enrollment(s)`);
  if (deps.lessons > 0) blocking.push(`${deps.lessons} lesson(s)`);
  if (deps.invoices > 0) blocking.push(`${deps.invoices} invoice(s)`);
  if (deps.payments > 0) blocking.push(`${deps.payments} payment(s)`);
  if (deps.licence_applications > 0) blocking.push(`${deps.licence_applications} licence record(s)`);

  if (blocking.length > 0) {
    throw conflict(
      `Cannot delete ${existing.full_name} because they have ${blocking.join(', ')}. Mark them as inactive instead.`,
      'CANNOT_DELETE_LEARNER',
      deps
    );
  }

  repo.deleteLearnerTx(id);
  recordAudit({
    actorId,
    action: 'learner.deleted',
    entityType: 'learner',
    entityId: existing.id,
    changes: { full_name: existing.full_name, phone: existing.phone },
  });
  return { deleted: true, id: existing.id };
}

export function getLearnerHistory(id, user) {
  const learner = getLearner(id, user);
  const isStaffOrInstructor = ['owner', 'office_staff', 'instructor'].includes(user.role);

  const documents = repo.listLearnerDocuments(learner.id);
  const guardians = repo.listGuardiansForLearner(learner.id);
  const enquiries = repo.getEnquiriesForLearner(learner.id);
  const enrollments = repo.getEnrollmentsForLearner(learner.id);
  const lessons = repo.getRecentLessonsForLearner(learner.id, isStaffOrInstructor);
  const licenceApplications = repo.getLicenceApplicationsForLearner(learner.id);
  const invoices = repo.getInvoicesForLearner(learner.id);

  // Cross-module public.js calls (gracefully tolerate missing optional data)
  const balance = safeCall(() => getLearnerBalance(learner.id), { learner_id: learner.id, outstanding_paise: 0 });
  const progress = safeCall(() => getLearnerProgress(learner.id), { enrollments: [], skills: [] });
  const readiness = safeCall(() => getReadiness(learner.id), null);

  return {
    learner,
    guardians,
    documents,
    enquiries,
    enrollments,
    lessons,
    licenceApplications,
    invoices,
    balance,
    progress,
    readiness,
  };
}

export function uploadDocument(learnerId, body, actorId) {
  const learner = repo.getLearnerById(learnerId);
  if (!learner) throw notFound('Learner not found');

  const saved = saveDataUrlFile({
    dataUrl: body.fileDataUrl,
    subdir: 'learner-docs',
  });

  const doc = repo.insertLearnerDocument({
    learnerId: learner.id,
    docType: body.docType,
    docNumber: body.docNumber,
    fileUrl: saved.fileUrl,
    expiresOn: body.expiresOn || null,
  });

  recordAudit({
    actorId,
    action: 'learner.document_uploaded',
    entityType: 'learner_document',
    entityId: doc.id,
    changes: { learner_id: learner.id, doc_type: doc.doc_type },
  });

  return doc;
}

export function getDocumentFile(learnerId, docId, user) {
  const learner = getLearner(learnerId, user);
  const doc = repo.getLearnerDocument(learner.id, docId);
  if (!doc) throw notFound('Document not found');
  const fullPath = resolveUploadPath(doc.file_url);
  if (!fullPath) throw notFound('Document file not found');
  return { doc, fullPath };
}

export function verifyDocument(learnerId, docId, actorId) {
  const doc = repo.getLearnerDocument(learnerId, docId);
  if (!doc) throw notFound('Document not found');
  const updated = repo.verifyLearnerDocument(learnerId, docId, actorId);
  recordAudit({
    actorId,
    action: 'learner.document_verified',
    entityType: 'learner_document',
    entityId: updated.id,
    changes: { learner_id: Number(learnerId), doc_type: updated.doc_type },
  });
  return updated;
}

export function linkGuardian(learnerId, body, actorId) {
  const learner = repo.getLearnerById(learnerId);
  if (!learner) throw notFound('Learner not found');

  const linked = repo.linkGuardian({
    learnerId: learner.id,
    fullName: body.fullName,
    phone: body.phone || null,
    email: body.email || null,
    relationship: body.relationship || null,
    isPayer: body.isPayer,
    canViewProgress: body.canViewProgress,
  });

  recordAudit({
    actorId,
    action: 'learner.guardian_linked',
    entityType: 'learner',
    entityId: learner.id,
    changes: { guardian_id: linked.id, relationship: linked.relationship },
  });

  return linked;
}

export function unlinkGuardian(learnerId, guardianId, actorId) {
  const removed = repo.unlinkGuardian(learnerId, guardianId);
  if (!removed) throw notFound('Guardian link not found');

  recordAudit({
    actorId,
    action: 'learner.guardian_unlinked',
    entityType: 'learner',
    entityId: Number(learnerId),
    changes: { guardian_id: Number(guardianId) },
  });

  return { removed: true };
}

function safeCall(fn, fallback) {
  try {
    return fn() ?? fallback;
  } catch {
    return fallback;
  }
}

export function getDashboard(user) {
  switch (user.role) {
    case 'owner':
      return { role: 'owner', ...repo.getOwnerDashboardData() };
    case 'office_staff':
      return { role: 'office_staff', ...repo.getOfficeDashboardData() };
    case 'instructor':
      return { role: 'instructor', ...repo.getInstructorDashboardData(user.id) };
    case 'learner':
    case 'guardian':
      return repo.getLearnerOrGuardianDashboardData(user);
    default:
      throw forbidden('Unsupported role');
  }
}
