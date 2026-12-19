import { badRequest, forbidden, notFound } from '../../shared/errors.js';
import { utcNowSql } from '../../shared/time.js';
import { resolveUploadPath, saveDataUrlFile } from '../../shared/uploads.js';
import { recordAudit } from '../audit/public.js';
import { getLearner } from '../learners/public.js';
import * as billingPublic from '../billing/public.js';
import * as repo from './repo.js';

export function listEnrollments(query) {
  const page = Number(query.page || 1);
  const pageSize = Math.min(Number(query.pageSize || 25), 100);
  const offset = (page - 1) * pageSize;

  const { rows, total } = repo.listEnrollments({
    learnerId: query.learnerId,
    status: query.status,
    limit: pageSize,
    offset,
  });
  return { data: rows, meta: { page, pageSize, total } };
}

export function getEnrollment(id, user = null) {
  const enrollment = repo.getEnrollmentById(id);
  if (!enrollment) throw notFound('Enrollment not found');
  if (user && !['owner', 'office_staff', 'instructor'].includes(user.role)) {
    if (user.role === 'learner' && enrollment.learner_user_id !== user.id) {
      throw forbidden('You do not have access to this enrollment');
    }
  }
  return enrollment;
}

export function createEnrollment(body, { actorId = null, signedIp = null } = {}) {
  const learner = getLearner(body.learnerId);
  if (!learner) throw notFound('Learner not found');

  const course = repo.getCourseById(body.courseId);
  if (!course || !course.is_active) throw notFound('Active course not found');

  const discountPaise = Number(body.discountPaise || 0);
  if (discountPaise > course.price_paise) {
    throw badRequest('Discount cannot exceed course price', 'INVALID_DISCOUNT');
  }

  let signatureFileUrl = null;
  if (body.signatureDataUrl) {
    const saved = saveDataUrlFile({
      dataUrl: body.signatureDataUrl,
      subdir: 'signatures',
      allowedMimes: ['image/png', 'image/jpeg', 'image/webp'],
    });
    signatureFileUrl = saved.fileUrl;
  }

  // Price snapshot: immune to future course price changes
  const enrollment = repo.createEnrollmentTx({
    learnerId: learner.id,
    courseId: course.id,
    status: body.status || 'active',
    startsOn: body.startsOn || null,
    endsOn: body.endsOn || null,
    feeAgreedPaise: course.price_paise - discountPaise,
    discountPaise,
    lessonsIncluded: course.lessons_included,
    extraLessonPricePaise: course.extra_lesson_price_paise,
    primaryInstructorId: body.primaryInstructorId || null,
    pickupRequired: body.pickupRequired ?? Boolean(course.includes_pickup),
    pickupAddress: body.pickupAddress || learner.pickup_address || learner.address_line || null,
    termsVersion: body.termsVersion || 'v1',
    signatureFileUrl,
    signedIp,
    enrolledBy: actorId,
    notes: body.notes || null,
  });

  // Cross-module contract: call Member C's createInvoiceForEnrollment if available
  let invoice = null;
  let invoiceHookStatus = 'not_implemented_by_member_c';
  if (typeof billingPublic.createInvoiceForEnrollment === 'function') {
    try {
      invoice = billingPublic.createInvoiceForEnrollment(enrollment.id, {
        schedule: body.schedule || [],
      });
      invoiceHookStatus = 'created';
    } catch (err) {
      invoiceHookStatus = `error:${err.message}`;
    }
  }

  recordAudit({
    actorId,
    action: 'enrollment.created',
    entityType: 'enrollment',
    entityId: enrollment.id,
    changes: {
      learner_id: learner.id,
      course_id: course.id,
      fee_agreed_paise: enrollment.fee_agreed_paise,
      discount_paise: discountPaise,
      signed: Boolean(signatureFileUrl),
    },
  });

  return { enrollment, invoice, invoiceHookStatus };
}

export function updateEnrollment(id, body, { actorId = null, signedIp = null } = {}) {
  const existing = repo.getEnrollmentById(id);
  if (!existing) throw notFound('Enrollment not found');

  const updates = { ...body };
  delete updates.signatureDataUrl;

  if (body.signatureDataUrl) {
    const saved = saveDataUrlFile({
      dataUrl: body.signatureDataUrl,
      subdir: 'signatures',
      allowedMimes: ['image/png', 'image/jpeg', 'image/webp'],
    });
    updates.signatureFileUrl = saved.fileUrl;
    updates.signedAt = utcNowSql();
    updates.signedIp = signedIp;
  }

  const updated = repo.updateEnrollment(id, updates);
  recordAudit({
    actorId,
    action: 'enrollment.updated',
    entityType: 'enrollment',
    entityId: updated.id,
    changes: updates,
  });
  return updated;
}

export function getSignatureFile(id, user) {
  const enrollment = getEnrollment(id, user);
  if (!enrollment.signature_file_url) throw notFound('No signature on file');
  const fullPath = resolveUploadPath(enrollment.signature_file_url);
  if (!fullPath) throw notFound('Signature file not found');
  return fullPath;
}
