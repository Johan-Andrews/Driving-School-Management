import * as service from './service.js';
import { ok } from '../../shared/respond.js';

export function listAuditLogs(req, res, next) {
  try {
    const result = service.getAuditLogs(req.query);
    return ok(res, result.data, result.meta);
  } catch (err) {
    next(err);
  }
}
