import { ok, created } from '../../shared/respond.js';
import * as service from './service.js';

export function listSkills(req, res, next) {
  try {
    return ok(res, service.listSkills(req.query));
  } catch (err) {
    next(err);
  }
}

export function createSkill(req, res, next) {
  try {
    return created(res, service.createSkill(req.body));
  } catch (err) {
    next(err);
  }
}

export function listLearners(req, res, next) {
  try {
    return ok(res, service.listAccessibleLearners(req.user));
  } catch (err) {
    next(err);
  }
}

export function listPendingNotes(req, res, next) {
  try {
    return ok(res, service.listLessonsPendingNote(req.query, req.user));
  } catch (err) {
    next(err);
  }
}

export function getLessonNote(req, res, next) {
  try {
    return ok(res, service.getLessonNote(Number(req.params.lessonId), req.user));
  } catch (err) {
    next(err);
  }
}

export function saveLessonNote(req, res, next) {
  try {
    return ok(res, service.saveLessonNote(Number(req.params.lessonId), req.body, req.user));
  } catch (err) {
    next(err);
  }
}

export function getLearnerProgress(req, res, next) {
  try {
    return ok(res, service.getLearnerProgress(Number(req.params.learnerId), req.user));
  } catch (err) {
    next(err);
  }
}

export function getHandover(req, res, next) {
  try {
    return ok(res, service.getInstructorHandover(Number(req.params.instructorId), req.user));
  } catch (err) {
    next(err);
  }
}

