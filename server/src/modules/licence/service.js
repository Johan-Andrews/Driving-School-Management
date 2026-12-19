import { badRequest, notFound } from '../../shared/errors.js';
import { utcNowSql } from '../../shared/time.js';
import { recordAudit } from '../audit/public.js';
import { getLearner } from '../learners/public.js';
import * as schedulingPublic from '../scheduling/public.js';
import * as repo from './repo.js';

function normalizeUtcSql(str) {
  const s = String(str || '').trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) return s;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) {
    throw badRequest('Invalid appointment date/time', 'INVALID_DATETIME');
  }
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

export function listApplications(query) {
  const page = Number(query.page || 1);
  const pageSize = Math.min(Number(query.pageSize || 100), 200);
  const offset = (page - 1) * pageSize;

  const { rows, total } = repo.listApplications({
    stage: query.stage,
    q: query.q,
    limit: pageSize,
    offset,
  });

  return { data: rows, meta: { page, pageSize, total } };
}

export function getApplication(id) {
  const app = repo.getApplicationById(id);
  if (!app) throw notFound('Licence application not found');
  return app;
}

export function listAlerts() {
  return repo.listAlerts();
}

export function createApplication(body, actorId = null) {
  const learner = getLearner(body.learnerId);
  if (!learner) throw notFound('Learner not found');

  const stage = body.llIssuedOn && body.stage === 'documents_pending' ? 'll_issued' : body.stage;
  const app = repo.createApplication({ ...body, stage }, actorId);

  recordAudit({
    actorId,
    action: 'licence.application_created',
    entityType: 'licence_application',
    entityId: app.id,
    changes: { learner_id: learner.id, stage: app.stage, ll_issued_on: app.ll_issued_on },
  });

  return app;
}

export function updateApplication(id, body, actorId = null) {
  const { stageNote, ...fields } = body;
  const updated = repo.updateApplication(id, fields, actorId, stageNote);
  if (!updated) throw notFound('Licence application not found');

  recordAudit({
    actorId,
    action: 'licence.application_updated',
    entityType: 'licence_application',
    entityId: updated.id,
    changes: body,
  });

  return updated;
}

/**
 * Books an LL or DL test appointment.
 * For DL tests, DB trigger rto_validate_bi enforces:
 *   - LL must be issued
 *   - >= 30 days wait after LL issue (earliest_test_on)
 *   - <= 6 months expiry (ll_expires_on)
 * Then invokes Member B's createTestDayLesson if exported.
 */
export function bookAppointment(applicationId, body, actorId = null) {
  const app = repo.getApplicationById(applicationId);
  if (!app) throw notFound('Licence application not found');

  const scheduledAt = normalizeUtcSql(body.scheduledAt);
  const attemptNo = repo.getNextAttemptNo(app.id, body.apptType);

  const appointment = repo.createAppointment({
    applicationId: app.id,
    apptType: body.apptType,
    attemptNo,
    scheduledAt,
    bookingRef: body.bookingRef || null,
    feePaise: body.feePaise ?? null,
    status: 'booked',
  });

  const nextStage = body.apptType === 'dl_test' ? 'dl_test_booked' : 'll_test_booked';
  repo.updateApplication(
    app.id,
    { stage: nextStage },
    actorId,
    `Booked ${body.apptType} attempt #${attemptNo}`
  );

  // Cross-module hook: call Member B's createTestDayLesson if available
  let testDayLesson = null;
  let testDayHookStatus = 'not_applicable';
  if (body.apptType === 'dl_test') {
    if (typeof schedulingPublic.createTestDayLesson === 'function') {
      try {
        testDayLesson = schedulingPublic.createTestDayLesson({
          learnerId: app.learner_id,
          appointmentId: appointment.id,
          startAt: scheduledAt,
        });
        if (testDayLesson?.id) {
          repo.setAppointmentLesson(appointment.id, testDayLesson.id);
        }
        testDayHookStatus = 'created';
      } catch (err) {
        testDayHookStatus = `error:${err.message}`;
      }
    } else {
      testDayHookStatus = 'not_implemented_by_member_b';
    }
  }

  recordAudit({
    actorId,
    action: 'licence.appointment_booked',
    entityType: 'rto_appointment',
    entityId: appointment.id,
    changes: { application_id: app.id, appt_type: body.apptType, attempt_no: attemptNo, scheduled_at: scheduledAt },
  });

  return {
    appointment: repo.getAppointmentById(appointment.id),
    application: repo.getApplicationById(app.id),
    testDayLesson,
    testDayHookStatus,
  };
}

export function recordAppointmentResult(applicationId, appointmentId, body, actorId = null) {
  const app = repo.getApplicationById(applicationId);
  if (!app) throw notFound('Licence application not found');
  const appt = repo.getAppointmentById(appointmentId);
  if (!appt || appt.application_id !== app.id) throw notFound('Appointment not found');

  const updatedAppt = repo.updateAppointmentResult(appt.id, {
    status: body.status,
    failReason: body.failReason || null,
    resultAt: utcNowSql(),
  });

  let nextStage = null;
  if (appt.appt_type === 'dl_test') {
    if (body.status === 'passed') nextStage = 'dl_test_passed';
    else if (body.status === 'failed') nextStage = 'dl_test_failed';
  }

  if (nextStage) {
    repo.updateApplication(
      app.id,
      { stage: nextStage },
      actorId,
      `${appt.appt_type} attempt #${appt.attempt_no} marked ${body.status}${body.failReason ? `: ${body.failReason}` : ''}`
    );
  }

  recordAudit({
    actorId,
    action: 'licence.appointment_result',
    entityType: 'rto_appointment',
    entityId: updatedAppt.id,
    changes: { status: body.status, fail_reason: body.failReason || null },
  });

  return {
    appointment: updatedAppt,
    application: repo.getApplicationById(app.id),
  };
}
