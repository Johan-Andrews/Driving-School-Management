import { getDb } from '../../config/db.js';
import * as repo from './repo.js';
import * as service from './service.js';

export function getLesson(id) {
  return repo.getLessonById(id);
}

export function getLessonsForVehicleBetween(vehicleId, from, to) {
  return repo.getLessonsForVehicleBetween(vehicleId, from, to);
}

export function getLessonsForInstructorBetween(instructorId, from, to) {
  return repo.getLessonsForInstructorBetween(instructorId, from, to);
}

export function reassignLessonsForVehicle({ vehicleId, from, to, reason, incidentId, actorId }) {
  return service.reassignLessonsForVehicle({ vehicleId, from, to, reason, incidentId, actorId });
}

export function createTestDayLesson({ learnerId, appointmentId, startAt, durationMinutes, actorId }) {
  return service.createTestDayLesson({ learnerId, appointmentId, startAt, durationMinutes, actorId });
}

export function getInstructorHours({ instructorId, from, to }) {
  return repo.getInstructorHoursBetween({ instructorId, from, to });
}

// Kept here because Member D's portal/index.js imports getLearnerProgress from scheduling/public.js
export function getLearnerProgress(learnerId) {
  const db = getDb();
  const enrollments = db.prepare('SELECT * FROM v_enrollment_progress WHERE learner_id = ?').all(learnerId);
  const skills = db.prepare('SELECT * FROM v_learner_skill_latest WHERE learner_id = ?').all(learnerId);
  return { enrollments, skills };
}
