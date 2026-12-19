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

describe('Progress module API & privacy rules', () => {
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

  it('allows instructor to save post-lesson note and skill scores', async () => {
    const vikram = await loginAs('vikram@firstgear.in');
    // Lesson 3 belongs to instructor 2 (Vikram) and learner 1 (Aarav)
    const saveRes = await vikram.put('/api/v1/progress/lessons/3/note').send({
      summary: 'Strong hill start practice today.',
      overallRating: 5,
      homework: 'Practice reverse parking.',
      privateNote: 'Confidential: nervous near heavy buses.',
      markCompleted: true,
      skillScores: [
        { skillId: 9, rating: 5, comment: 'No rollback' },
        { skillId: 7, rating: 3, comment: 'Needs mirror adjustment' },
      ],
    });
    expect(saveRes.status).toBe(200);
    expect(saveRes.body.data.note.private_note).toBe('Confidential: nervous near heavy buses.');
    expect(saveRes.body.data.skillScores.length).toBe(2);

    const lessonStatus = db.prepare('SELECT status FROM lessons WHERE id = 3').get().status;
    expect(lessonStatus).toBe('completed');
  });

  it('never leaks private_note to learners or guardians and enforces linking', async () => {
    const aarav = await loginAs('aarav@example.com');
    const learnerView = await aarav.get('/api/v1/progress/learners/1');
    expect(learnerView.status).toBe(200);
    expect(learnerView.body.data.lessonNotes.length).toBeGreaterThan(0);
    for (const note of learnerView.body.data.lessonNotes) {
      expect(note).not.toHaveProperty('private_note');
    }

    // Learner cannot view another learner's progress
    const otherLearner = await aarav.get('/api/v1/progress/learners/2');
    expect(otherLearner.status).toBe(403);

    // Guardian Suresh is linked to Aarav (1), NOT Priya (2)
    const guardian = await loginAs('suresh.parent@example.com');
    const linkedRes = await guardian.get('/api/v1/progress/learners/1');
    expect(linkedRes.status).toBe(200);
    for (const note of linkedRes.body.data.lessonNotes) {
      expect(note).not.toHaveProperty('private_note');
    }

    const unlinkedRes = await guardian.get('/api/v1/progress/learners/2');
    expect(unlinkedRes.status).toBe(403);

    // Staff CAN see private_note
    const owner = await loginAs('owner@firstgear.in');
    const staffRes = await owner.get('/api/v1/progress/learners/1');
    expect(staffRes.status).toBe(200);
    const noteWithPrivate = staffRes.body.data.lessonNotes.find((n) => n.lesson_id === 1);
    expect(noteWithPrivate.private_note).toBe('Ready for hill start next week.');
  });

  it('provides handover view for an instructor going on leave', async () => {
    const owner = await loginAs('owner@firstgear.in');
    const res = await owner.get('/api/v1/progress/handover/2');
    expect(res.status).toBe(200);
    expect(res.body.data.instructor.full_name).toBe('Vikram Patil');
    expect(res.body.data.learners.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.learners[0].lastNote.private_note).toBe('Ready for hill start next week.');
  });
});

