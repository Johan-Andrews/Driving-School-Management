import { badRequest, forbidden, notFound } from '../../shared/errors.js';
import * as repo from './repo.js';

const STAFF_ROLES = ['owner', 'office_staff', 'instructor'];

export function listSkills(query) {
  return repo.listSkills({
    vehicleType: query.vehicleType || null,
    activeOnly: query.includeInactive !== 'true',
  });
}

export function createSkill(body) {
  return repo.createSkill(body);
}

export function listAccessibleLearners(user) {
  return repo.listLearnersSummary(user);
}

export function listLessonsPendingNote(query, user) {
  let instructorId = query.instructorId ? Number(query.instructorId) : null;
  if (user.role === 'instructor') {
    const own = repo.getInstructorByUserId(user.id);
    if (!own) return [];
    instructorId = own.id;
  }
  return repo.getLessonsPendingNote(instructorId);
}

export function saveLessonNote(lessonId, body, user) {
  const lesson = repo.getLessonBasic(lessonId);
  if (!lesson) throw notFound('Lesson not found');

  let instructorId = lesson.instructor_id;
  if (user.role === 'instructor') {
    const own = repo.getInstructorByUserId(user.id);
    if (!own || own.id !== lesson.instructor_id) {
      throw forbidden('Instructors can only write notes for their own lessons');
    }
    instructorId = own.id;
  }
  if (!instructorId) {
    throw badRequest('Lesson has no assigned instructor');
  }

  return repo.saveLessonNoteAndScores({
    lessonId,
    instructorId,
    summary: body.summary,
    overallRating: body.overallRating,
    homework: body.homework,
    privateNote: body.privateNote,
    skillScores: body.skillScores,
    markCompleted: body.markCompleted,
  });
}

export function getLessonNote(lessonId, user) {
  const lesson = repo.getLessonBasic(lessonId);
  if (!lesson) throw notFound('Lesson not found');

  const isStaff = STAFF_ROLES.includes(user.role);
  if (user.role === 'learner') {
    const own = repo.getLearnerByUserId(user.id);
    if (!own || own.id !== lesson.learner_id) throw forbidden();
  } else if (user.role === 'guardian') {
    const ids = repo.getGuardianLinkedLearnerIds(user.id);
    if (!ids.includes(lesson.learner_id)) throw forbidden();
  }

  return repo.getLessonNoteDetail(lessonId, isStaff);
}

export function getLearnerProgress(learnerId, user) {
  const isStaff = STAFF_ROLES.includes(user.role);
  if (user.role === 'learner') {
    const own = repo.getLearnerByUserId(user.id);
    if (!own || own.id !== learnerId) throw forbidden();
  } else if (user.role === 'guardian') {
    const ids = repo.getGuardianLinkedLearnerIds(user.id);
    if (!ids.includes(learnerId)) throw forbidden();
  }

  const data = repo.getLearnerProgressOverview(learnerId, isStaff);
  if (!data) throw notFound('Learner not found');
  return data;
}

export function getInstructorHandover(instructorId, user) {
  if (user.role === 'instructor') {
    const own = repo.getInstructorByUserId(user.id);
    if (!own) throw forbidden();
  }
  const data = repo.getInstructorHandover(instructorId);
  if (!data) throw notFound('Instructor not found');
  return data;
}

