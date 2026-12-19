import { created, ok } from '../../shared/respond.js';
import * as service from './service.js';

export function listUsers(req, res, next) {
  try {
    const result = service.listUsers(req.query);
    return ok(res, result.data, result.meta);
  } catch (err) {
    next(err);
  }
}

export function getUser(req, res, next) {
  try {
    return ok(res, service.getUser(req.params.id));
  } catch (err) {
    next(err);
  }
}

export function createUser(req, res, next) {
  try {
    return created(res, service.createUser({ ...req.body, actorId: req.user.id }));
  } catch (err) {
    next(err);
  }
}

export function updateUser(req, res, next) {
  try {
    return ok(res, service.updateUser(req.params.id, req.body, req.user.id));
  } catch (err) {
    next(err);
  }
}
