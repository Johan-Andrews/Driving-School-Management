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

describe('Theory & Public Enquiry API', () => {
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

  it('creates a prospect learner and enquiry from public site and dedupes by phone', async () => {
    const res1 = await request(app)
      .post('/api/v1/enquiries/public')
      .send({ fullName: 'Meera Joshi', phone: '9890011223', pickupArea: 'Wakad', hasLl: false });
    expect(res1.status).toBe(201);
    expect(res1.body.data.learner.full_name).toBe('Meera Joshi');

    const res2 = await request(app)
      .post('/api/v1/enquiries/public')
      .send({ fullName: 'Meera Joshi', phone: '9890011223', pickupArea: 'Wakad' });
    expect(res2.status).toBe(201);
    expect(res2.body.data.learner.id).toBe(res1.body.data.learner.id);
  });

  it('allows learner to start and submit a graded practice test', async () => {
    const agent = request.agent(app);
    const loginRes = await agent
      .post('/api/v1/auth/login')
      .send({ identifier: 'aarav@example.com', password: 'FirstGear@123' });
    expect(loginRes.status).toBe(200);

    const startRes = await agent
      .post('/api/v1/theory/attempts/start')
      .send({ language: 'en', questionCount: 5 });
    expect(startRes.status).toBe(201);
    const { attempt, questions } = startRes.body.data;
    expect(questions.length).toBe(5);

    const answers = questions.map((q) => ({ questionId: q.id, selectedOptionId: q.options[0].id }));
    const submitRes = await agent
      .post(`/api/v1/theory/attempts/${attempt.id}/submit`)
      .send({ answers });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.attempt.submitted_at).toBeTruthy();
    expect(submitRes.body.data.review.length).toBe(5);
  });
});
