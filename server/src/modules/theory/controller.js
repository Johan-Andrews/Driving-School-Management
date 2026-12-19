import * as service from './service.js';
import { created, ok } from '../../shared/respond.js';

export function listQuestions(req, res) {
  return ok(res, service.listQuestions(req.query, req.user));
}

export function createQuestion(req, res) {
  return created(res, service.createQuestion(req.body));
}

export function toggleQuestion(req, res) {
  return ok(res, service.toggleQuestion(Number(req.params.id), Boolean(req.body.isActive)));
}

export function startTest(req, res) {
  return created(res, service.startPracticeTest(req.user, req.body));
}

export function submitTest(req, res) {
  return ok(res, service.submitPracticeTest(req.user, Number(req.params.id), req.body.answers));
}

export function myAttempts(req, res) {
  return ok(res, service.getMyAttempts(req.user));
}

export function readinessRoster(_req, res) {
  return ok(res, service.getReadinessRoster());
}
