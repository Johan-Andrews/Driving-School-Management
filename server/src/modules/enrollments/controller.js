import fs from 'node:fs';
import { created, ok } from '../../shared/respond.js';
import { notFound } from '../../shared/errors.js';
import * as service from './service.js';

export function listEnrollments(req, res, next) {
  try {
    const result = service.listEnrollments(req.query);
    return ok(res, result.data, result.meta);
  } catch (err) {
    next(err);
  }
}

export function getEnrollment(req, res, next) {
  try {
    return ok(res, service.getEnrollment(req.params.id, req.user));
  } catch (err) {
    next(err);
  }
}

export function createEnrollment(req, res, next) {
  try {
    const result = service.createEnrollment(req.body, {
      actorId: req.user.id,
      signedIp: req.ip || null,
    });
    return created(res, result);
  } catch (err) {
    next(err);
  }
}

export function updateEnrollment(req, res, next) {
  try {
    const updated = service.updateEnrollment(req.params.id, req.body, {
      actorId: req.user.id,
      signedIp: req.ip || null,
    });
    return ok(res, updated);
  } catch (err) {
    next(err);
  }
}

export function downloadSignature(req, res, next) {
  try {
    const fullPath = service.getSignatureFile(req.params.id, req.user);
    if (!fs.existsSync(fullPath)) return next(notFound('Signature file missing'));
    return res.sendFile(fullPath);
  } catch (err) {
    next(err);
  }
}
