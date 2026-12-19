import { created, ok } from '../../shared/respond.js';
import * as service from './service.js';

export function listSettings(_req, res) {
  return ok(res, service.listSettings());
}

export function updateSetting(req, res, next) {
  try {
    return ok(res, service.updateSetting(req.params.key, req.body, req.user.id));
  } catch (err) {
    next(err);
  }
}

export function listCourses(_req, res) {
  return ok(res, service.listCourses());
}

export function createCourse(req, res, next) {
  try {
    return created(res, service.createCourse(req.body, req.user.id));
  } catch (err) {
    next(err);
  }
}

export function updateCourse(req, res, next) {
  try {
    return ok(res, service.updateCourse(req.params.id, req.body, req.user.id));
  } catch (err) {
    next(err);
  }
}
