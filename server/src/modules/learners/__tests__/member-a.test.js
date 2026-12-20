import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openSqlite } from '../../../../../db/migrate.js';
import { setDbForTest } from '../../../config/db.js';
import { createApp } from '../../../app.js';
import { resolveUploadPath } from '../../../shared/uploads.js';
import { createUser as createUserPublic } from '../../users/public.js';
import { searchLearners } from '../public.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, '../../../../../db/migrations');

// 1x1 transparent PNG data URL
const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

async function loginAs(app, identifier, password = 'FirstGear@123') {
  const agent = request.agent(app);
  const res = await agent.post('/api/v1/auth/login').send({ identifier, password });
  expect(res.status).toBe(200);
  return agent;
}

describe('Member A modules: auth, users, learners, enquiries, enrollments, licence, settings, audit', () => {
  let db;
  let app;
  const createdFiles = [];

  beforeEach(async () => {
    db = openSqlite(':memory:');
    for (const file of ['001_schema.sql', '002_seed.sql', '003_member_d_fields.sql', '004_dev_data.sql']) {
      db.exec(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
    }
    setDbForTest(db);
    app = await createApp();
  });

  afterEach(() => {
    db.close();
    for (const fileUrl of createdFiles.splice(0)) {
      const full = resolveUploadPath(fileUrl);
      if (full && fs.existsSync(full)) fs.unlinkSync(full);
    }
  });

  it('supports phone login, forgot/reset password stub, and rejects wrong credentials', async () => {
    const bad = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: '9822000001', password: 'wrong' });
    expect(bad.status).toBe(401);

    const okPhone = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: '9822000001', password: 'FirstGear@123' });
    expect(okPhone.status).toBe(200);
    expect(okPhone.body.data.user.role).toBe('owner');

    const forgot = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ identifier: 'office@firstgear.in' });
    expect(forgot.status).toBe(200);
    expect(forgot.body.data.devResetToken).toBeTruthy();

    const reset = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: forgot.body.data.devResetToken, newPassword: 'NewPassword@123' });
    expect(reset.status).toBe(200);

    const loginNew = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'office@firstgear.in', password: 'NewPassword@123' });
    expect(loginNew.status).toBe(200);
  });

  it('restricts user management to owner, hashes passwords, and supports createUser public contract', async () => {
    const staff = await loginAs(app, 'office@firstgear.in');
    const forbiddenRes = await staff.get('/api/v1/users');
    expect(forbiddenRes.status).toBe(403);

    const owner = await loginAs(app, 'owner@firstgear.in');
    const createRes = await owner.post('/api/v1/users').send({
      role: 'office_staff',
      fullName: 'Neha Deshpande',
      email: 'neha@firstgear.in',
      phone: '9822099999',
      password: 'StrongPassword@1',
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.password_hash).toBeUndefined();

    // Newly created user can log in
    await loginAs(app, 'neha@firstgear.in', 'StrongPassword@1');

    // Disable prevents login
    const disableRes = await owner.patch(`/api/v1/users/${createRes.body.data.id}`).send({ isActive: false });
    expect(disableRes.status).toBe(200);
    const blocked = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'neha@firstgear.in', password: 'StrongPassword@1' });
    expect(blocked.status).toBe(401);

    // Public contract used by Member B
    const instUser = createUserPublic({
      role: 'instructor',
      fullName: 'Rohan More',
      phone: '9822088888',
      email: 'rohan@firstgear.in',
      password: 'InstructorPassword@1',
    });
    expect(instUser.role).toBe('instructor');
  });

  it('dedupes learners by phone, hides private_note from learners/guardians, uploads & verifies docs', async () => {
    const staff = await loginAs(app, 'office@firstgear.in');

    // Duplicate phone returns 409 with existing learner details
    const dup = await staff.post('/api/v1/learners').send({
      fullName: 'Duplicate Aarav',
      phone: '9822000005',
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('PHONE_EXISTS');
    expect(dup.body.error.details.existingLearner.id).toBe(1);

    // Fast search contract
    const found = searchLearners('Aarav');
    expect(found.length).toBeGreaterThan(0);

    // Private note visible to staff, hidden from learner & guardian
    const staffHistory = await staff.get('/api/v1/learners/1/history');
    expect(staffHistory.status).toBe(200);
    expect(staffHistory.body.data.lessons.some((l) => l.private_note)).toBe(true);

    const learner = await loginAs(app, 'aarav@example.com');
    const learnerHistory = await learner.get('/api/v1/learners/1/history');
    expect(learnerHistory.status).toBe(200);
    expect(learnerHistory.body.data.lessons.every((l) => l.private_note === undefined)).toBe(true);

    const guardian = await loginAs(app, 'suresh.parent@example.com');
    const guardianHistory = await guardian.get('/api/v1/learners/1/history');
    expect(guardianHistory.status).toBe(200);
    expect(guardianHistory.body.data.lessons.every((l) => l.private_note === undefined)).toBe(true);

    // Learner cannot view another learner's history
    const otherLearner = await learner.get('/api/v1/learners/2/history');
    expect(otherLearner.status).toBe(403);

    // Upload document outside web root & verify
    const docRes = await staff.post('/api/v1/learners/1/documents').send({
      docType: 'id_proof',
      docNumber: 'AADHAAR-TEST-1234',
      fileDataUrl: TINY_PNG,
    });
    expect(docRes.status).toBe(201);
    createdFiles.push(docRes.body.data.file_url);

    const verifyRes = await staff.patch(`/api/v1/learners/1/documents/${docRes.body.data.id}/verify`);
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.verified_at).toBeTruthy();

    // Link guardian
    const gRes = await staff.post('/api/v1/learners/2/guardians').send({
      fullName: 'Meena Nair',
      phone: '9822077777',
      relationship: 'Mother',
      isPayer: true,
    });
    expect(gRes.status).toBe(201);
  });

  it('requires lostReason for lost enquiries and converts enquiry to enrollment with price snapshot', async () => {
    const staff = await loginAs(app, 'office@firstgear.in');
    const owner = await loginAs(app, 'owner@firstgear.in');

    const enqRes = await staff.post('/api/v1/enquiries').send({
      fullName: 'Kavita Gokhale',
      phone: '9890012345',
      source: 'call',
      vehicleType: 'car',
      interestedCourseId: 2,
      pickupArea: 'Aundh',
      preferredSlotNote: 'Morning 7-8 AM',
      enquiryDate: '2026-12-18 10:00:00',
      notes: 'Prefers morning slot',
    });
    expect(enqRes.status).toBe(201);
    const { enquiryId, learner } = enqRes.body.data;

    const statsRes = await staff.get('/api/v1/enquiries/stats');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.phone_call_enquiries).toBeGreaterThanOrEqual(1);

    // Lost without reason rejected
    const lostFail = await staff.patch(`/api/v1/enquiries/${enquiryId}`).send({ status: 'lost' });
    expect(lostFail.status).toBe(400);

    // Convert without re-entering learner info + capture signature
    const convertRes = await staff.post(`/api/v1/enquiries/${enquiryId}/convert`).send({
      signatureDataUrl: TINY_PNG,
    });
    expect(convertRes.status).toBe(201);
    const enrollment = convertRes.body.data.enrollment;
    expect(enrollment.learner_id).toBe(learner.id);
    expect(enrollment.fee_agreed_paise).toBe(750000);
    createdFiles.push(enrollment.signature_file_url);

    // Learner promoted to active
    const learnerAfter = await staff.get(`/api/v1/learners/${learner.id}`);
    expect(learnerAfter.body.data.status).toBe('active');

    // Change course price -> existing enrollment snapshot must stay 750000
    const priceChange = await owner.patch('/api/v1/settings/courses/2').send({ pricePaise: 900000 });
    expect(priceChange.status).toBe(200);

    const enrCheck = await staff.get(`/api/v1/enrollments/${enrollment.id}`);
    expect(enrCheck.body.data.fee_agreed_paise).toBe(750000);
  });

  it('enforces 30-day LL wait via DB trigger, handles failed test retry, and records audit logs', async () => {
    const staff = await loginAs(app, 'office@firstgear.in');
    const owner = await loginAs(app, 'owner@firstgear.in');

    const today = new Date().toISOString().slice(0, 10);
    const updateLl = await staff.patch('/api/v1/licence/2').send({
      stage: 'll_issued',
      llNumber: 'MH12LL2026999999',
      llIssuedOn: today,
    });
    expect(updateLl.status).toBe(200);
    expect(updateLl.body.data.earliest_test_on).toBeTruthy();
    expect(updateLl.body.data.ll_expires_on).toBeTruthy();

    // Booking DL test before 30-day wait must fail with 422
    const tooSoon = new Date(Date.now() + 5 * 86400 * 1000).toISOString();
    const failBook = await staff.post('/api/v1/licence/2/appointments').send({
      apptType: 'dl_test',
      scheduledAt: tooSoon,
    });
    expect(failBook.status).toBe(422);
    expect(failBook.body.error.message).toMatch(/TEST_BEFORE_EARLIEST_DATE/);

    // Booking inside valid window succeeds
    const validDate = new Date(Date.now() + 40 * 86400 * 1000).toISOString();
    const book1 = await staff.post('/api/v1/licence/2/appointments').send({
      apptType: 'dl_test',
      scheduledAt: validDate,
      bookingRef: 'RTO-101',
    });
    expect(book1.status).toBe(201);
    expect(book1.body.data.appointment.attempt_no).toBe(1);

    // Mark failed -> stage moves to dl_test_failed
    const failResult = await staff
      .patch(`/api/v1/licence/2/appointments/${book1.body.data.appointment.id}/result`)
      .send({ status: 'failed', failReason: 'Stalled on hill start' });
    expect(failResult.status).toBe(200);
    expect(failResult.body.data.application.stage).toBe('dl_test_failed');

    // Retry creates attempt_no = 2
    const retryDate = new Date(Date.now() + 55 * 86400 * 1000).toISOString();
    const book2 = await staff.post('/api/v1/licence/2/appointments').send({
      apptType: 'dl_test',
      scheduledAt: retryDate,
      bookingRef: 'RTO-102',
    });
    expect(book2.status).toBe(201);
    expect(book2.body.data.appointment.attempt_no).toBe(2);

    // Alerts endpoint works
    const alerts = await staff.get('/api/v1/licence/alerts');
    expect(alerts.status).toBe(200);

    // Settings restricted to owner
    expect((await staff.get('/api/v1/settings')).status).toBe(403);
    const setRes = await owner.put('/api/v1/settings/cancel_window_hours').send({ value: '4' });
    expect(setRes.status).toBe(200);
    expect(setRes.body.data.value).toBe('4');

    // Audit log restricted to owner and captures events
    expect((await staff.get('/api/v1/audit')).status).toBe(403);
    const auditRes = await owner.get('/api/v1/audit?entityType=school_setting');
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.length).toBeGreaterThan(0);
  });

  it('serves role-scoped dashboards for owner, office_staff, instructor, learner, and guardian', async () => {
    const owner = await loginAs(app, 'owner@firstgear.in');
    const ownerDash = await owner.get('/api/v1/learners/dashboard');
    expect(ownerDash.status).toBe(200);
    expect(ownerDash.body.data.role).toBe('owner');
    expect(ownerDash.body.data.counts).toBeDefined();
    expect(Array.isArray(ownerDash.body.data.usersByRole)).toBe(true);

    const office = await loginAs(app, 'office@firstgear.in');
    const officeDash = await office.get('/api/v1/learners/dashboard');
    expect(officeDash.status).toBe(200);
    expect(officeDash.body.data.role).toBe('office_staff');
    expect(Array.isArray(officeDash.body.data.followUps)).toBe(true);

    const instructor = await loginAs(app, 'anjali@firstgear.in');
    const instDash = await instructor.get('/api/v1/learners/dashboard');
    expect(instDash.status).toBe(200);
    expect(instDash.body.data.role).toBe('instructor');
    expect(instDash.body.data.instructor.employee_code).toBe('INST-01');
    expect(Array.isArray(instDash.body.data.shifts)).toBe(true);

    const learner = await loginAs(app, 'aarav@example.com');
    const learnerDash = await learner.get('/api/v1/learners/dashboard');
    expect(learnerDash.status).toBe(200);
    expect(learnerDash.body.data.role).toBe('learner');
    expect(learnerDash.body.data.learners).toHaveLength(1);
    expect(learnerDash.body.data.learners[0].recentNotes.every((n) => n.private_note === undefined)).toBe(true);

    const guardian = await loginAs(app, 'suresh.parent@example.com');
    const guardianDash = await guardian.get('/api/v1/learners/dashboard');
    expect(guardianDash.status).toBe(200);
    expect(guardianDash.body.data.role).toBe('guardian');
    expect(guardianDash.body.data.learners).toHaveLength(1);
    expect(guardianDash.body.data.learners[0].learner.full_name).toBe('Aarav Sharma');
    expect(guardianDash.body.data.learners[0].recentNotes.every((n) => n.private_note === undefined)).toBe(true);
  });

  it('restricts self-registration to learners, office_staff creation to owner, and instructor management to owner/office_staff', async () => {
    // Public registration MUST reject non-learner roles / extra role field
    for (const forbiddenRole of ['owner', 'office_staff', 'instructor', 'guardian']) {
      const denied = await request(app).post('/api/v1/auth/register').send({
        role: forbiddenRole,
        fullName: 'Blocked User',
        email: `${forbiddenRole}@example.com`,
        password: 'Password@123',
      });
      expect(denied.status).toBe(400);
    }

    // Learner self-registration succeeds and creates a linked learner row
    const newLearner = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Riya Kulkarni',
      email: 'riya@example.com',
      phone: '9822100004',
      area: 'Viman Nagar',
      password: 'Password@123',
    });
    expect(newLearner.status).toBe(201);
    expect(newLearner.body.data.user.role).toBe('learner');
    expect(newLearner.body.data.learnerId).toBeTruthy();

    // Duplicate email rejected with 409
    const dup = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Dup User',
      email: 'riya@example.com',
      password: 'Password@123',
    });
    expect(dup.status).toBe(409);

    // Only OWNER can create office_staff
    const office = await loginAs(app, 'office@firstgear.in');
    const officeCannotCreateStaff = await office.post('/api/v1/users').send({
      role: 'office_staff',
      fullName: 'Unauthorized Staff',
      email: 'unauth.staff@firstgear.in',
      password: 'Password@123',
    });
    expect(officeCannotCreateStaff.status).toBe(403);

    const owner = await loginAs(app, 'owner@firstgear.in');
    const ownerCreatesStaff = await owner.post('/api/v1/users').send({
      role: 'office_staff',
      fullName: 'Pooja Kale',
      email: 'pooja.office@firstgear.in',
      phone: '9822100002',
      password: 'Password@123',
    });
    expect(ownerCreatesStaff.status).toBe(201);
    expect(ownerCreatesStaff.body.data.role).toBe('office_staff');

    // BOTH owner and office_staff can add instructors & view instructor details
    const staffAddsInst = await office.post('/api/v1/users/instructors').send({
      fullName: 'Kiran Shinde',
      email: 'kiran.inst@firstgear.in',
      phone: '9822100003',
      password: 'Password@123',
    });
    expect(staffAddsInst.status).toBe(201);
    expect(staffAddsInst.body.data.user.role).toBe('instructor');

    const instListByOffice = await office.get('/api/v1/users/instructors');
    expect(instListByOffice.status).toBe(200);
    expect(instListByOffice.body.data.length).toBeGreaterThanOrEqual(3);

    const instDetailByOffice = await office.get('/api/v1/users/instructors/3');
    expect(instDetailByOffice.status).toBe(200);
    expect(instDetailByOffice.body.data.employee_code).toBe('INST-01');
    expect(instDetailByOffice.body.data.vehicle_types).toContain('car');

    const instDetailByOwner = await owner.get('/api/v1/users/instructors/3');
    expect(instDetailByOwner.status).toBe(200);

    // Instructors and learners cannot access instructor management endpoints
    const instructor = await loginAs(app, 'anjali@firstgear.in');
    expect((await instructor.get('/api/v1/users/instructors')).status).toBe(403);
    expect((await instructor.post('/api/v1/users/instructors').send({
      fullName: 'Nope',
      email: 'nope@firstgear.in',
      password: 'Password@123',
    })).status).toBe(403);

    const learnerAgent = await loginAs(app, 'aarav@example.com');
    expect((await learnerAgent.get('/api/v1/users/instructors')).status).toBe(403);

    // Owner can delete an unlinked instructor (hard delete) and deactivate a linked one
    const newInstId = staffAddsInst.body.data.user.id;
    expect((await office.delete(`/api/v1/users/instructors/${newInstId}`)).status).toBe(403);
    const delUnlinked = await owner.delete(`/api/v1/users/instructors/${newInstId}`);
    expect(delUnlinked.status).toBe(200);
    expect(delUnlinked.body.data.deleted).toBe(true);

    const delLinked = await owner.delete('/api/v1/users/instructors/3');
    expect(delLinked.status).toBe(200);
    expect(delLinked.body.data.deactivated).toBe(true);

    const activeList = await owner.get('/api/v1/users/instructors?isActive=true');
    expect(activeList.body.data.some((i) => i.user_id === 3)).toBe(false);
  });

  it('allows any logged-in user to view and update their own basic profile', async () => {
    const staff = await loginAs(app, 'office@firstgear.in');
    const getRes = await staff.get('/api/v1/auth/profile');
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.email).toBe('office@firstgear.in');

    const patchRes = await staff.patch('/api/v1/auth/profile').send({
      fullName: 'Sneha Joshi-Patil',
      email: 'office@firstgear.in',
      phone: '9822000099',
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.user.fullName).toBe('Sneha Joshi-Patil');
    expect(patchRes.body.data.profile.phone).toBe('9822000099');
  });

  it('supports selecting multiple vehicles for a new learner and deleting learners safely', async () => {
    const staff = await loginAs(app, 'office@firstgear.in');

    const createRes = await staff.post('/api/v1/learners').send({
      fullName: 'Multi Vehicle Learner',
      phone: '9822098765',
      wantsVehicles: ['car', 'scooter'],
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.wants_vehicle).toBe('car');

    // Deleting a learner with existing enrollments/lessons must be blocked with 409
    const blockedDel = await staff.delete('/api/v1/learners/1');
    expect(blockedDel.status).toBe(409);
    expect(blockedDel.body.error.code).toBe('CANNOT_DELETE_LEARNER');

    // Deleting a fresh prospect learner succeeds
    const delRes = await staff.delete(`/api/v1/learners/${createRes.body.data.id}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);
  });

  it('supports uploading PDF/DOCX documents, replacing, downloading, and deleting from learners', async () => {
    const staff = await loginAs(app, 'office@firstgear.in');
    const pdfDataUrl = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 test').toString('base64');
    const docxDataUrl =
      'data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,' +
      Buffer.from('PK-docx-test').toString('base64');

    const up1 = await staff.post('/api/v1/learners/1/documents').send({
      fileName: 'aarav_form.pdf',
      fileDataUrl: pdfDataUrl,
    });
    expect(up1.status).toBe(201);
    expect(up1.body.data.doc_number).toBe('aarav_form.pdf');

    // Replace with DOCX
    const up2 = await staff.post('/api/v1/learners/1/documents').send({
      fileName: 'aarav_updated.docx',
      replaceDocId: up1.body.data.id,
      fileDataUrl: docxDataUrl,
    });
    expect(up2.status).toBe(201);
    expect(up2.body.data.doc_number).toBe('aarav_updated.docx');

    // Download works
    const dl = await staff.get(`/api/v1/learners/1/documents/${up2.body.data.id}/file?download=1`);
    expect(dl.status).toBe(200);

    // Delete removes record and file
    const del = await staff.delete(`/api/v1/learners/1/documents/${up2.body.data.id}`);
    expect(del.status).toBe(200);
    expect(del.body.data.deleted).toBe(true);
  });
});
