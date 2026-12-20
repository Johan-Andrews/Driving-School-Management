import { badRequest, notFound } from '../../shared/errors.js';
import { utcNowSql } from '../../shared/time.js';
import { recordAudit } from '../audit/public.js';
import { createEnrollment } from '../enrollments/public.js';
import * as repo from './repo.js';

export function listActiveCourses() {
  return repo.listActiveCourses();
}

export function getStats() {
  return repo.getEnquiryStats();
}

export function listEnquiries(query) {
  const page = Number(query.page || 1);
  const pageSize = Math.min(Number(query.pageSize || 25), 100);
  const offset = (page - 1) * pageSize;

  const { rows, total } = repo.listEnquiries({
    status: query.status,
    source: query.source,
    q: query.q,
    followUpDue: query.followUpDue,
    limit: pageSize,
    offset,
  });
  return { data: rows, meta: { page, pageSize, total } };
}

export function getEnquiry(id) {
  const enquiry = repo.getEnquiryById(id);
  if (!enquiry) throw notFound('Enquiry not found');
  return enquiry;
}

export function submitEnquiry(body, createdBy = null) {
  const result = repo.createEnquiryWithLearner({ ...body, createdBy });
  recordAudit({
    actorId: createdBy,
    action: 'enquiry.created',
    entityType: 'enquiry',
    entityId: result.enquiryId,
    changes: { learner_id: result.learner.id, source: body.source, deduped: result.deduped },
  });
  return result;
}

export function updateEnquiry(id, body, actorId = null) {
  const existing = repo.getEnquiryById(id);
  if (!existing) throw notFound('Enquiry not found');

  if (body.status === 'lost' && !body.lostReason && !existing.lost_reason) {
    throw badRequest('Lost reason is required when marking an enquiry as lost', 'LOST_REASON_REQUIRED');
  }

  const updates = { ...body };
  if (body.status === 'converted' && !existing.converted_at) {
    updates.convertedAt = utcNowSql();
  }

  const updated = repo.updateEnquiry(id, updates);
  recordAudit({
    actorId,
    action: 'enquiry.updated',
    entityType: 'enquiry',
    entityId: updated.id,
    changes: body,
  });
  return updated;
}

export function addNote(id, note, actorId = null) {
  const existing = repo.getEnquiryById(id);
  if (!existing) throw notFound('Enquiry not found');
  return repo.addNote(id, note, actorId);
}

/**
 * Convert enquiry -> enrollment without asking the user to re-enter learner details.
 */
export function convertToEnrollment(id, body, { actorId = null, signedIp = null } = {}) {
  const enquiry = repo.getEnquiryById(id);
  if (!enquiry) throw notFound('Enquiry not found');
  if (enquiry.status === 'converted') {
    throw badRequest('Enquiry has already been converted', 'ALREADY_CONVERTED');
  }

  const courseId = body.courseId || enquiry.interested_course;
  if (!courseId) {
    throw badRequest('Select a course to convert this enquiry', 'COURSE_REQUIRED');
  }

  const enrollmentResult = createEnrollment(
    {
      learnerId: enquiry.learner_id,
      courseId,
      discountPaise: body.discountPaise || 0,
      pickupRequired: body.pickupRequired,
      pickupAddress: body.pickupAddress || enquiry.pickup_address || enquiry.address_line || null,
      signatureDataUrl: body.signatureDataUrl || null,
      notes: body.notes || null,
      schedule: body.schedule || [],
    },
    { actorId, signedIp }
  );

  const updatedEnquiry = repo.updateEnquiry(enquiry.id, {
    status: 'converted',
    interestedCourseId: courseId,
    convertedAt: utcNowSql(),
  });

  repo.addNote(enquiry.id, `Converted to enrollment #${enrollmentResult.enrollment.id}`, actorId);

  recordAudit({
    actorId,
    action: 'enquiry.converted',
    entityType: 'enquiry',
    entityId: enquiry.id,
    changes: { enrollment_id: enrollmentResult.enrollment.id, course_id: courseId },
  });

  return { enquiry: updatedEnquiry, ...enrollmentResult };
}
