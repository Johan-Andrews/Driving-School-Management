import { created, ok } from '../../shared/respond.js';
import * as service from './service.js';

export function listApplications(req, res, next) {
  try {
    const result = service.listApplications(req.query);
    return ok(res, result.data, result.meta);
  } catch (err) {
    next(err);
  }
}

export function getApplication(req, res, next) {
  try {
    return ok(res, service.getApplication(req.params.id));
  } catch (err) {
    next(err);
  }
}

export function listAlerts(_req, res, next) {
  try {
    return ok(res, service.listAlerts());
  } catch (err) {
    next(err);
  }
}

export function createApplication(req, res, next) {
  try {
    return created(res, service.createApplication(req.body, req.user.id));
  } catch (err) {
    next(err);
  }
}

export function updateApplication(req, res, next) {
  try {
    return ok(res, service.updateApplication(req.params.id, req.body, req.user.id));
  } catch (err) {
    next(err);
  }
}

export function bookAppointment(req, res, next) {
  try {
    return created(res, service.bookAppointment(req.params.id, req.body, req.user.id));
  } catch (err) {
    next(err);
  }
}

export function recordResult(req, res, next) {
  try {
    return ok(res, service.recordAppointmentResult(req.params.id, req.params.apptId, req.body, req.user.id));
  } catch (err) {
    next(err);
  }
}
