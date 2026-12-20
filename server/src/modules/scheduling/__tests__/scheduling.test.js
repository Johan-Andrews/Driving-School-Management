import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openSqlite } from '../../../../../db/migrate.js';
import { setDbForTest } from '../../../config/db.js';
import { createApp } from '../../../app.js';
import {
  createTestDayLesson,
  getInstructorHours,
  getLesson,
  reassignLessonsForVehicle,
} from '../public.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, '../../../../../db/migrations');

function toUtcSql(date) {
  return date.toISOString().replace('T', ' ').slice(0, 19);
}

describe('Scheduling module API & contracts', () => {
  let db;
  let app;

  beforeEach(async () => {
    db = openSqlite(':memory:');
    for (const file of ['001_schema.sql', '002_seed.sql', '003_member_d_fields.sql', '004_dev_data.sql', '007_enquiry_followup_template.sql', '008_notifications_system.sql']) {
      db.exec(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
    }
    // Keep vehicle insurance valid for future test dates
    db.prepare("UPDATE vehicle_documents SET expires_on = '2028-12-31' WHERE doc_type = 'insurance'").run();
    setDbForTest(db);
    app = await createApp();
  });

  afterEach(() => {
    db.close();
  });

  async function loginAs(identifier) {
    const agent = request.agent(app);
    const res = await agent.post('/api/v1/auth/login').send({ identifier, password: 'FirstGear@123' });
    expect(res.status).toBe(200);
    return agent;
  }

  it('searches free 15-minute slots with soft and strict female instructor preference', async () => {
    const owner = await loginAs('office@firstgear.in');
    const res = await owner.get('/api/v1/scheduling/slots?date=2026-12-28&vehicleType=car&prefersFemale=true');
    expect(res.status).toBe(200);
    expect(res.body.data.durationMinutes).toBe(45);
    expect(res.body.data.slots.length).toBeGreaterThan(0);

    // 09:00 IST should list female instructor Anjali first
    const morning = res.body.data.slots.find((s) => s.startTimeIST === '09:00');
    expect(morning).toBeTruthy();
    expect(morning.availableInstructors[0].gender).toBe('female');

    // Strict female filter excludes slots after 14:00 IST (Anjali's shift ends at 14:00)
    const strictRes = await owner.get('/api/v1/scheduling/slots?date=2026-12-28&vehicleType=car&strictFemale=true');
    expect(strictRes.status).toBe(200);
    expect(strictRes.body.data.slots.every((s) => s.endTimeIST <= '14:00')).toBe(true);
  });

  it('returns 409 SLOT_TAKEN on double booking and 422 on shift/downtime violations', async () => {
    const owner = await loginAs('office@firstgear.in');

    // 2026-12-28 03:30 UTC = 09:00 IST
    const b1 = await owner.post('/api/v1/scheduling/lessons').send({
      learnerId: 1,
      enrollmentId: 1,
      kind: 'driving',
      instructorId: 2,
      vehicleId: 1,
      startAt: '2026-12-28 03:30:00',
      endAt: '2026-12-28 04:15:00',
    });
    expect(b1.status).toBe(201);

    // Double book same instructor & overlapping time
    const b2 = await owner.post('/api/v1/scheduling/lessons').send({
      learnerId: 2,
      enrollmentId: 2,
      kind: 'driving',
      instructorId: 2,
      vehicleId: 2,
      startAt: '2026-12-28 03:45:00',
      endAt: '2026-12-28 04:30:00',
    });
    expect(b2.status).toBe(409);
    expect(b2.body.error.code).toBe('SLOT_TAKEN');

    // Outside instructor 1 shift (16:30 IST = 11:00 UTC)
    const b3 = await owner.post('/api/v1/scheduling/lessons').send({
      learnerId: 2,
      enrollmentId: 2,
      kind: 'driving',
      instructorId: 1,
      vehicleId: 2,
      startAt: '2026-12-28 11:00:00',
      endAt: '2026-12-28 11:45:00',
    });
    expect(b3.status).toBe(422);
    expect(b3.body.error.code).toBe('INSTRUCTOR_NOT_ON_SHIFT');

    // Vehicle downtime
    db.prepare(
      "INSERT INTO vehicle_downtime (vehicle_id, start_at, end_at, reason) VALUES (2, '2026-12-28 00:00:00', '2026-12-28 18:00:00', 'Service')"
    ).run();
    const b4 = await owner.post('/api/v1/scheduling/lessons').send({
      learnerId: 2,
      enrollmentId: 2,
      kind: 'driving',
      instructorId: 1,
      vehicleId: 2,
      startAt: '2026-12-28 05:00:00',
      endAt: '2026-12-28 05:45:00',
    });
    expect(b4.status).toBe(422);
    expect(b4.body.error.code).toBe('VEHICLE_UNAVAILABLE');
  });

  it('enforces the 3-hour cancellation rule (cancelled vs cancelled_late)', async () => {
    const owner = await loginAs('office@firstgear.in');

    // Construct a lesson ~1 hour from now (inside 3h window) or far future (outside 3h window)
    // Pick a valid 15-min UTC slot far in future
    const farRes = await owner.post('/api/v1/scheduling/lessons').send({
      learnerId: 1,
      enrollmentId: 1,
      kind: 'driving',
      instructorId: 2,
      vehicleId: 1,
      startAt: '2027-01-15 03:30:00',
      endAt: '2027-01-15 04:15:00',
    });
    expect(farRes.status).toBe(201);

    const cancelFar = await owner
      .post(`/api/v1/scheduling/lessons/${farRes.body.data.id}/cancel`)
      .send({ reason: 'Changed plans' });
    expect(cancelFar.status).toBe(200);
    expect(cancelFar.body.data.lesson.status).toBe('cancelled');
    expect(cancelFar.body.data.countsTowardCourse).toBe(false);

    // Insert a lesson directly starting 1 hour from now (bypassing IST window check if needed by setting fixed past/near time)
    const nowPlus1h = new Date(Date.now() + 60 * 60 * 1000);
    nowPlus1h.setUTCMinutes(Math.ceil(nowPlus1h.getUTCMinutes() / 15) * 15, 0, 0);
    // Ensure valid IST 06:00-20:00; if outside IST hours, mock cancel_window_hours to large value for this assertion
    db.prepare("UPDATE school_settings SET value = '50000' WHERE key = 'cancel_window_hours'").run();
    const nearRes = await owner.post('/api/v1/scheduling/lessons').send({
      learnerId: 1,
      enrollmentId: 1,
      kind: 'driving',
      instructorId: 2,
      vehicleId: 1,
      startAt: '2027-01-16 03:30:00',
      endAt: '2027-01-16 04:15:00',
    });
    expect(nearRes.status).toBe(201);
    const cancelLate = await owner
      .post(`/api/v1/scheduling/lessons/${nearRes.body.data.id}/cancel`)
      .send({ reason: 'Emergency' });
    expect(cancelLate.status).toBe(200);
    expect(cancelLate.body.data.lesson.status).toBe('cancelled_late');
    expect(cancelLate.body.data.countsTowardCourse).toBe(true);
  });

  it('flags lessons beyond enrollment quota as is_extra = 1 and allows trial lessons', async () => {
    const owner = await loginAs('office@firstgear.in');
    // Reduce enrollment 1 quota to 2 (already has 2 completed + 1 scheduled in seed)
    db.prepare('UPDATE enrollments SET lessons_included = 2 WHERE id = 1').run();

    const extraRes = await owner.post('/api/v1/scheduling/lessons').send({
      learnerId: 1,
      enrollmentId: 1,
      kind: 'driving',
      instructorId: 2,
      vehicleId: 1,
      startAt: '2026-12-28 03:30:00',
      endAt: '2026-12-28 04:15:00',
    });
    expect(extraRes.status).toBe(201);
    expect(extraRes.body.data.is_extra).toBe(1);

    const trialRes = await owner.post('/api/v1/scheduling/lessons').send({
      learnerId: 2,
      kind: 'trial',
      instructorId: 1,
      vehicleId: 2,
      startAt: '2026-12-28 05:00:00',
      endAt: '2026-12-28 05:45:00',
    });
    expect(trialRes.status).toBe(201);
    expect(trialRes.body.data.enrollment_id).toBeNull();
    expect(trialRes.body.data.is_extra).toBe(0);
  });

  it('handles daily board, instructor-sick reassignment, and breakdown vehicle reassignment', async () => {
    const owner = await loginAs('office@firstgear.in');

    // Book lesson on 2026-12-28 09:00 IST with instructor 2 and vehicle 1 (Car 1)
    const booked = await owner.post('/api/v1/scheduling/lessons').send({
      learnerId: 1,
      enrollmentId: 1,
      kind: 'driving',
      instructorId: 2,
      vehicleId: 1,
      startAt: '2026-12-28 03:30:00',
      endAt: '2026-12-28 04:15:00',
    });
    expect(booked.status).toBe(201);

    // One-click instructor sick for instructor 2 -> moves lesson to instructor 1
    const sickRes = await owner.post('/api/v1/scheduling/instructors/2/mark-sick').send({
      from: '2026-12-28 00:00:00',
      to: '2026-12-28 18:00:00',
      reason: 'Fever',
    });
    expect(sickRes.status).toBe(200);
    expect(sickRes.body.data.moved.length).toBe(1);
    expect(sickRes.body.data.moved[0].toInstructorId).toBe(1);

    // Breakdown contract for vehicle 1 -> moves lesson to vehicle 2 (Car 7)
    const movedVeh = reassignLessonsForVehicle({
      vehicleId: 1,
      from: '2026-12-28 00:00:00',
      to: '2026-12-28 18:00:00',
      reason: 'Clutch failure',
      incidentId: null,
      actorId: 1,
    });
    expect(movedVeh.moved.length).toBe(1);
    expect(movedVeh.moved[0].toVehicleId).toBe(2);

    const updated = getLesson(booked.body.data.id);
    expect(updated.instructor_id).toBe(1);
    expect(updated.vehicle_id).toBe(2);

    // Verify change log and notification queued
    const logs = await owner.get(`/api/v1/scheduling/change-log?lessonId=${booked.body.data.id}`);
    expect(logs.status).toBe(200);
    expect(logs.body.data.length).toBe(2);

    const notifCount = db.prepare("SELECT COUNT(*) AS c FROM notifications WHERE entity_type = 'lesson' AND entity_id = ?").get(booked.body.data.id).c;
    expect(notifCount).toBeGreaterThanOrEqual(1);

    // Daily board reflects the lesson
    const board = await owner.get('/api/v1/scheduling/daily-board?date=2026-12-28');
    expect(board.status).toBe(200);
    expect(board.body.data.lessons.length).toBe(1);
  });

  it('supports test-day lesson creation, instructor hours contract, simulators, and group classes', async () => {
    const owner = await loginAs('office@firstgear.in');

    // Test day lesson reuses learner 1's practice car (1) & instructor (2) and returns lesson id at top level for Member A
    const td = createTestDayLesson({
      learnerId: 1,
      appointmentId: 99,
      startAt: '2026-12-29 03:30:00',
      actorId: 1,
    });
    expect(td.id).toBeTruthy();
    expect(td.kind).toBe('test_day');
    expect(td.instructor_id).toBe(2);
    expect(td.vehicle_id).toBe(1);
    expect(td.appointmentId).toBe(99);

    // Instructor hours contract
    const hrs = getInstructorHours({
      instructorId: 2,
      from: '2020-01-01 00:00:00',
      to: toUtcSql(new Date(Date.now() + 86400000)),
    });
    expect(hrs.lessonCount).toBeGreaterThanOrEqual(2);
    expect(hrs.totalMinutes).toBeGreaterThanOrEqual(90);

    // Simulator station creation & booking
    const sim = await owner.post('/api/v1/scheduling/simulators').send({ name: 'Sim 1' });
    expect(sim.status).toBe(201);
    const simLesson = await owner.post('/api/v1/scheduling/lessons').send({
      learnerId: 1,
      enrollmentId: 1,
      kind: 'simulator',
      simulatorStationId: sim.body.data.id,
      startAt: '2026-12-28 06:00:00',
      endAt: '2026-12-28 06:45:00',
    });
    expect(simLesson.status).toBe(201);

    // Group theory class & attendance
    const cls = await owner.post('/api/v1/scheduling/classes').send({
      title: 'Road Signs Basics',
      vehicleType: 'car',
      instructorId: 1,
      startAt: '2026-12-28 07:00:00',
      endAt: '2026-12-28 08:00:00',
      room: 'Room A',
      capacity: 15,
    });
    expect(cls.status).toBe(201);

    const att = await owner.post(`/api/v1/scheduling/classes/${cls.body.data.id}/attendance`).send({
      records: [{ learnerId: 1, enrollmentId: 1, attended: true }],
    });
    expect(att.status).toBe(200);
    expect(att.body.data.attendance.length).toBe(1);
    expect(att.body.data.attendance[0].attended).toBe(1);
  });

  it('prevents learners from booking lessons for other learners', async () => {
    const aarav = await loginAs('aarav@example.com');
    const res = await aarav.post('/api/v1/scheduling/lessons').send({
      learnerId: 2,
      kind: 'driving',
      instructorId: 1,
      vehicleId: 2,
      startAt: '2026-12-28 03:30:00',
      endAt: '2026-12-28 04:15:00',
    });
    expect(res.status).toBe(403);
  });

  it('supports reassignLessonsForVehicle with open-ended downtime, incident link, nested transaction, and unassigned fallback', async () => {
    const owner = await loginAs('office@firstgear.in');

    // Car lesson on Car 7 (vehicle 2)
    const carLesson = await owner.post('/api/v1/scheduling/lessons').send({
      learnerId: 1,
      enrollmentId: 1,
      kind: 'driving',
      instructorId: 2,
      vehicleId: 2,
      startAt: '2026-12-30 03:30:00',
      endAt: '2026-12-30 04:15:00',
    });
    expect(carLesson.status).toBe(201);

    // Simulate Member C's breakdown flow inside an open transaction
    let result;
    const runBreakdown = db.transaction(() => {
      const incidentId = Number(
        db
          .prepare("INSERT INTO vehicle_incidents (vehicle_id, kind, reported_by, description) VALUES (2, 'breakdown', 1, 'Won''t start')")
          .run().lastInsertRowid
      );
      db.prepare(
        "INSERT INTO vehicle_downtime (vehicle_id, start_at, end_at, reason, incident_id) VALUES (2, '2026-12-30 00:00:00', NULL, 'Won''t start', ?)"
      ).run(incidentId);

      result = reassignLessonsForVehicle({
        vehicleId: 2,
        from: '2026-12-30 00:00:00',
        to: null,
        reason: "Car 7 won't start",
        incidentId,
        actorId: 1,
      });
    });
    runBreakdown();

    expect(result.moved.length).toBe(1);
    expect(result.moved[0].toVehicleId).toBe(1);
    expect(result.unassigned.length).toBe(0);

    const logRow = db.prepare('SELECT * FROM lesson_change_log WHERE lesson_id = ?').get(carLesson.body.data.id);
    expect(logRow.change_type).toBe('vehicle_changed');
    expect(logRow.incident_id).toBeTruthy();

    // Scooter lesson on Scooter 1 (vehicle 3) — no second scooter exists -> unassigned
    const scLesson = await owner.post('/api/v1/scheduling/lessons').send({
      learnerId: 2,
      kind: 'trial',
      instructorId: 1,
      vehicleId: 3,
      startAt: '2026-12-30 05:00:00',
      endAt: '2026-12-30 05:30:00',
    });
    expect(scLesson.status).toBe(201);

    const scResult = reassignLessonsForVehicle({
      vehicleId: 3,
      from: '2026-12-30 00:00:00',
      to: null,
      reason: 'Scooter puncture',
      incidentId: null,
      actorId: 1,
    });
    expect(scResult.moved.length).toBe(0);
    expect(scResult.unassigned.length).toBe(1);
    expect(scResult.unassigned[0].lessonId).toBe(scLesson.body.data.id);
  });

  it('bills extra lessons once via Member C createExtraLessonCharge when completed', async () => {
    const owner = await loginAs('office@firstgear.in');
    db.prepare('UPDATE enrollments SET lessons_included = 2 WHERE id = 1').run();
    const beforeInvoice = db.prepare('SELECT total_paise FROM invoices WHERE enrollment_id = 1').get();

    const extraRes = await owner.post('/api/v1/scheduling/lessons').send({
      learnerId: 1,
      enrollmentId: 1,
      kind: 'driving',
      instructorId: 2,
      vehicleId: 1,
      startAt: '2026-12-31 03:30:00',
      endAt: '2026-12-31 04:15:00',
    });
    expect(extraRes.status).toBe(201);
    expect(extraRes.body.data.is_extra).toBe(1);

    const completeRes = await owner
      .patch(`/api/v1/scheduling/lessons/${extraRes.body.data.id}/status`)
      .send({ status: 'completed' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.extraCharge?.invoice_no).toBeTruthy();

    const afterInvoice = db.prepare('SELECT total_paise FROM invoices WHERE enrollment_id = 1').get();
    expect(afterInvoice.total_paise).toBe(beforeInvoice.total_paise + 45000);

    // Repeating status update to completed must NOT double-charge
    const repeatRes = await owner
      .patch(`/api/v1/scheduling/lessons/${extraRes.body.data.id}/status`)
      .send({ status: 'completed' });
    expect(repeatRes.status).toBe(200);
    expect(repeatRes.body.data.extraCharge).toBeNull();
    const finalInvoice = db.prepare('SELECT total_paise FROM invoices WHERE enrollment_id = 1').get();
    expect(finalInvoice.total_paise).toBe(afterInvoice.total_paise);
  });

  it('enforces the role-based access matrix across all 4 roles (and keeps Guardian access)', async () => {
    const admin = await loginAs('office@firstgear.in');
    const owner = await loginAs('owner@firstgear.in');
    const instructor = await loginAs('anjali@firstgear.in');
    const learner = await loginAs('aarav@example.com');
    const guardian = await loginAs('suresh.parent@example.com');

    // Admin (office_staff): allowed Shifts & Leave, Book Lesson, Daily Board, Classes & Sims, Handover; blocked from Progress & Notes
    expect((await admin.get('/api/v1/instructors')).status).toBe(200);
    expect((await admin.get('/api/v1/scheduling/meta')).status).toBe(200);
    expect((await admin.get('/api/v1/scheduling/slots?date=2026-12-28&vehicleType=car')).status).toBe(200);
    expect((await admin.get('/api/v1/scheduling/daily-board?date=2026-12-28')).status).toBe(200);
    expect((await admin.get('/api/v1/scheduling/classes')).status).toBe(200);
    expect((await admin.get('/api/v1/scheduling/simulators')).status).toBe(200);
    expect((await admin.get('/api/v1/progress/handover/2')).status).toBe(200);
    expect((await admin.get('/api/v1/progress/skills')).status).toBe(403);
    expect((await admin.get('/api/v1/progress/learners')).status).toBe(403);
    expect((await admin.get('/api/v1/progress/learners/1')).status).toBe(403);
    expect((await admin.get('/api/v1/progress/pending-notes')).status).toBe(403);
    expect((await admin.put('/api/v1/progress/lessons/3/note').send({ summary: 'blocked' })).status).toBe(403);

    // Owner: allowed Shifts & Leave, Daily Board, Progress & Notes, Handover; blocked from Book Lesson & Classes & Sims
    expect((await owner.get('/api/v1/instructors')).status).toBe(200);
    expect((await owner.get('/api/v1/scheduling/daily-board?date=2026-12-28')).status).toBe(200);
    expect((await owner.get('/api/v1/progress/skills')).status).toBe(200);
    expect((await owner.get('/api/v1/progress/learners/1')).status).toBe(200);
    expect((await owner.get('/api/v1/progress/handover/2')).status).toBe(200);
    expect((await owner.get('/api/v1/scheduling/meta')).status).toBe(403);
    expect((await owner.get('/api/v1/scheduling/slots?date=2026-12-28&vehicleType=car')).status).toBe(403);
    expect((await owner.get('/api/v1/scheduling/countdown/1')).status).toBe(403);
    expect((await owner.get('/api/v1/scheduling/classes')).status).toBe(403);
    expect((await owner.get('/api/v1/scheduling/simulators')).status).toBe(403);

    // Instructor: allowed Shifts & Leave, Daily Board, Classes & Sims (read + shared meta), Progress & Notes, Handover; blocked from Book Lesson slots
    expect((await instructor.get('/api/v1/instructors')).status).toBe(200);
    expect((await instructor.get('/api/v1/scheduling/meta')).status).toBe(200);
    expect((await instructor.get('/api/v1/scheduling/daily-board?date=2026-12-28')).status).toBe(200);
    expect((await instructor.get('/api/v1/scheduling/classes')).status).toBe(200);
    expect((await instructor.get('/api/v1/scheduling/simulators')).status).toBe(200);
    expect((await instructor.get('/api/v1/progress/skills')).status).toBe(200);
    expect((await instructor.get('/api/v1/progress/handover/2')).status).toBe(200);
    expect((await instructor.get('/api/v1/scheduling/slots?date=2026-12-28&vehicleType=car')).status).toBe(403);
    expect((await instructor.get('/api/v1/scheduling/countdown/1')).status).toBe(403);
    expect((await instructor.post('/api/v1/scheduling/lessons').send({
      learnerId: 1,
      kind: 'driving',
      instructorId: 1,
      vehicleId: 1,
      startAt: '2026-12-28 03:30:00',
      endAt: '2026-12-28 04:15:00',
    })).status).toBe(403);
    expect((await instructor.post('/api/v1/scheduling/simulators').send({ name: 'Sim X' })).status).toBe(403);
    expect((await instructor.post('/api/v1/scheduling/classes').send({
      title: 'Blocked',
      startAt: '2026-12-28 07:00:00',
      endAt: '2026-12-28 08:00:00',
    })).status).toBe(403);

    // Learner: allowed Book Lesson & Progress & Notes (no private_note); blocked from Shifts & Leave, Daily Board, Classes & Sims, Handover
    expect((await learner.get('/api/v1/scheduling/meta')).status).toBe(200);
    expect((await learner.get('/api/v1/scheduling/slots?date=2026-12-28&vehicleType=car')).status).toBe(200);
    expect((await learner.get('/api/v1/scheduling/countdown/1')).status).toBe(200);
    const learnerProg = await learner.get('/api/v1/progress/learners/1');
    expect(learnerProg.status).toBe(200);
    for (const note of learnerProg.body.data.lessonNotes) {
      expect(note).not.toHaveProperty('private_note');
    }
    expect((await learner.get('/api/v1/instructors')).status).toBe(403);
    expect((await learner.get('/api/v1/scheduling/daily-board?date=2026-12-28')).status).toBe(403);
    expect((await learner.get('/api/v1/scheduling/classes')).status).toBe(403);
    expect((await learner.get('/api/v1/scheduling/simulators')).status).toBe(403);
    expect((await learner.get('/api/v1/progress/handover/2')).status).toBe(403);

    // Guardian keeps existing access (Progress without private_note)
    const guardProg = await guardian.get('/api/v1/progress/learners/1');
    expect(guardProg.status).toBe(200);
    for (const note of guardProg.body.data.lessonNotes) {
      expect(note).not.toHaveProperty('private_note');
    }
    expect((await guardian.get('/api/v1/scheduling/countdown/1')).status).toBe(200);
  });
});

