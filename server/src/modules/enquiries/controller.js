import { created, ok } from '../../shared/respond.js';
import * as service from './service.js';

export function listCourses(_req, res) {
  return ok(res, service.listActiveCourses());
}

export function getStats(_req, res, next) {
  try {
    return ok(res, service.getStats());
  } catch (err) {
    next(err);
  }
}

export function submitPublicEnquiry(req, res, next) {
  try {
    return created(res, service.submitEnquiry(req.body, null));
  } catch (err) {
    next(err);
  }
}

export function createStaffEnquiry(req, res, next) {
  try {
    return created(res, service.submitEnquiry(req.body, req.user.id));
  } catch (err) {
    next(err);
  }
}

export function listEnquiries(req, res, next) {
  try {
    const result = service.listEnquiries(req.query);
    return ok(res, result.data, result.meta);
  } catch (err) {
    next(err);
  }
}

export function getEnquiry(req, res, next) {
  try {
    return ok(res, service.getEnquiry(req.params.id));
  } catch (err) {
    next(err);
  }
}

export function updateEnquiry(req, res, next) {
  try {
    return ok(res, service.updateEnquiry(req.params.id, req.body, req.user.id));
  } catch (err) {
    next(err);
  }
}

export function addNote(req, res, next) {
  try {
    return created(res, service.addNote(req.params.id, req.body.note, req.user.id));
  } catch (err) {
    next(err);
  }
}

export function convertEnquiry(req, res, next) {
  try {
    return created(
      res,
      service.convertToEnrollment(req.params.id, req.body, {
        actorId: req.user.id,
        signedIp: req.ip || null,
      })
    );
  } catch (err) {
    next(err);
  }
}
