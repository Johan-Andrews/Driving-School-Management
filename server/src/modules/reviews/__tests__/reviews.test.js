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

describe('Reviews API', () => {
  let db;
  let app;

  beforeEach(async () => {
    db = openSqlite(':memory:');
    for (const file of ['001_schema.sql', '002_seed.sql', '003_member_d_fields.sql', '004_dev_data.sql', '007_enquiry_followup_template.sql', '008_notifications_system.sql']) {
      db.exec(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
    }
    setDbForTest(db);
    app = await createApp();
  });

  afterEach(() => {
    db.close();
  });

  it('requests a review with next-course offer and lets learner submit it', async () => {
    const staffAgent = request.agent(app);
    await staffAgent.post('/api/v1/auth/login').send({ identifier: 'owner@firstgear.in', password: 'FirstGear@123' });

    const reqRes = await staffAgent
      .post('/api/v1/reviews/request')
      .send({ learnerId: 2, enrollmentId: 2, offeredCourseId: 4 });
    expect(reqRes.status).toBe(201);
    const reviewId = reqRes.body.data.id;

    const learnerAgent = request.agent(app);
    await learnerAgent.post('/api/v1/auth/login').send({ identifier: 'priya@example.com', password: 'FirstGear@123' });

    const subRes = await learnerAgent
      .post(`/api/v1/reviews/${reviewId}/submit`)
      .send({ rating: 5, comment: 'Great experience!', isPublic: true, offerAccepted: true });
    expect(subRes.status).toBe(200);
    expect(subRes.body.data.rating).toBe(5);
    expect(subRes.body.data.offer_accepted).toBe(1);

    const pubRes = await request(app).get('/api/v1/reviews/public');
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.some((r) => r.id === reviewId)).toBe(true);
  });
});
