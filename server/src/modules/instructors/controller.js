import { ok, created } from '../../shared/respond.js';
import * as service from './service.js';

export function listInstructors(req, res, next) {
  try {
    return ok(res, service.listInstructors(req.query, req.user));
  } catch (err) {
    next(err);
  }
}

export function getUnlinkedUsers(_req, res, next) {
  try {
    return ok(res, service.getUnlinkedInstructorUsers());
  } catch (err) {
    next(err);
  }
}

export function getInstructor(req, res, next) {
  try {
    return ok(res, service.getInstructor(Number(req.params.id)));
  } catch (err) {
    next(err);
  }
}

export function createInstructor(req, res, next) {
  try {
    return created(res, service.createInstructor(req.body));
  } catch (err) {
    next(err);
  }
}

export function updateInstructor(req, res, next) {
  try {
    return ok(res, service.updateInstructor(Number(req.params.id), req.body));
  } catch (err) {
    next(err);
  }
}

export function listShifts(req, res, next) {
  try {
    return ok(res, service.getShifts(Number(req.params.id)));
  } catch (err) {
    next(err);
  }
}

export function addShift(req, res, next) {
  try {
    return created(res, service.addShift(Number(req.params.id), req.body));
  } catch (err) {
    next(err);
  }
}

export function replaceShifts(req, res, next) {
  try {
    return ok(res, service.replaceShifts(Number(req.params.id), req.body.shifts));
  } catch (err) {
    next(err);
  }
}

export function deleteShift(req, res, next) {
  try {
    return ok(res, service.deleteShift(Number(req.params.id), Number(req.params.shiftId)));
  } catch (err) {
    next(err);
  }
}

export function listTimeOff(req, res, next) {
  try {
    return ok(res, service.listTimeOff(req.query, req.user));
  } catch (err) {
    next(err);
  }
}

export function createTimeOff(req, res, next) {
  try {
    return created(res, service.createTimeOff(Number(req.params.id), req.body, req.user));
  } catch (err) {
    next(err);
  }
}

export function updateTimeOffStatus(req, res, next) {
  try {
    return ok(res, service.updateTimeOffStatus(Number(req.params.timeOffId), req.body));
  } catch (err) {
    next(err);
  }
}

