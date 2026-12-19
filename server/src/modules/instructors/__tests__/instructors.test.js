import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openSqlite } from '../../../../../db/migrate.js';
import { setDbForTest } from '../../../config/db.js';
import { createApp } from '../../../app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, '../../../../../db/migrations');

describe('Instructors module API', () => {
  let db;
  let app;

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
  });

  async function loginAs(identifier) {
    const agent = request.agent(app);
    const res = await agent.post('/api/v1/auth/login').send({ identifier, password: 'FirstGear@123' });
    expect(res.status).toBe(200);
    return agent;
  }

  it('lists and filters instructors by gender and vehicleType', async () => {
    const owner = await loginAs('owner@firstgear.in');
    const allRes = await owner.get('/api/v1/instructors');
    expect(allRes.status).toBe(200);
    expect(allRes.body.data.length).toBe(2);

    const femaleRes = await owner.get('/api/v1/instructors?gender=female&vehicleType=scooter');
    expect(femaleRes.status).toBe(200);
    expect(femaleRes.body.data.length).toBe(1);
    expect(femaleRes.body.data[0].full_name).toBe('Anjali Deshmukh');
    expect(femaleRes.body.data[0].vehicle_types).toEqual(['car', 'scooter']);
  });

  it('updates vehicle certifications and rejects overlapping shifts', async () => {
    const owner = await loginAs('owner@firstgear.in');
    const updateRes = await owner.patch('/api/v1/instructors/2').send({ vehicleTypes: ['car', 'scooter'] });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.vehicle_types).toEqual(['car', 'scooter']);

    // Instructor 1 works 06:00-14:00 every weekday; adding 13:00-16:00 overlaps
    const overlapRes = await owner.post('/api/v1/instructors/1/shifts').send({
      weekday: 1,
      startTime: '13:00',
      endTime: '16:00',
    });
    expect(overlapRes.status).toBe(400);
    expect(overlapRes.body.error.code).toBe('SHIFT_OVERLAP');

    // Adding 15:00-19:00 is valid
    const okRes = await owner.post('/api/v1/instructors/1/shifts').send({
      weekday: 1,
      startTime: '15:00',
      endTime: '19:00',
      label: 'Evening',
    });
    expect(okRes.status).toBe(201);
  });

  it('creates both login account and instructor profile via Member A users/public.js createUser', async () => {
    const owner = await loginAs('owner@firstgear.in');
    const res = await owner.post('/api/v1/instructors').send({
      fullName: 'New Instructor',
      phone: '9822999999',
      email: 'newinst@firstgear.in',
      password: 'Password@123',
      gender: 'female',
      vehicleTypes: ['car', 'scooter'],
      employeeCode: 'INST-03',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.full_name).toBe('New Instructor');
    expect(res.body.data.employee_code).toBe('INST-03');
    expect(res.body.data.vehicle_types).toEqual(['car', 'scooter']);

    // Verify the newly created instructor can actually log in
    const newAgent = request.agent(app);
    const loginRes = await newAgent
      .post('/api/v1/auth/login')
      .send({ identifier: '9822999999', password: 'Password@123' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.role).toBe('instructor');
  });

  it('handles instructor leave request as pending and allows owner approval', async () => {
    const inst = await loginAs('anjali@firstgear.in');
    const reqRes = await inst.post('/api/v1/instructors/1/time-off').send({
      kind: 'leave',
      startAt: '2026-12-28 00:00:00',
      endAt: '2026-12-28 15:00:00',
      reason: 'Family function',
    });
    expect(reqRes.status).toBe(201);
    expect(reqRes.body.data.status).toBe('pending');

    // Instructor cannot submit leave for another instructor
    const forbiddenRes = await inst.post('/api/v1/instructors/2/time-off').send({
      kind: 'leave',
      startAt: '2026-12-28 00:00:00',
      endAt: '2026-12-28 15:00:00',
    });
    expect(forbiddenRes.status).toBe(403);

    const owner = await loginAs('owner@firstgear.in');
    const approveRes = await owner.patch(`/api/v1/instructors/time-off/${reqRes.body.data.id}`).send({ status: 'approved' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('approved');

    // Sick day requested by instructor must also start as pending so owner can accept or reject
    const sickReq = await inst.post('/api/v1/instructors/1/time-off').send({
      kind: 'sick',
      startAt: '2026-12-29 00:00:00',
      endAt: '2026-12-29 15:00:00',
      reason: 'Fever',
    });
    expect(sickReq.status).toBe(201);
    expect(sickReq.body.data.status).toBe('pending');

    const rejectRes = await owner.patch(`/api/v1/instructors/time-off/${sickReq.body.data.id}`).send({ status: 'rejected' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.status).toBe('rejected');
  });
});

