import fs from 'node:fs';
import { created, ok } from '../../shared/respond.js';
import { notFound } from '../../shared/errors.js';
import * as service from './service.js';

export function listLearners(req, res, next) {
  try {
    const result = service.listLearners(req.query);
    return ok(res, result.data, result.meta);
  } catch (err) {
    next(err);
  }
}

export function getDashboard(req, res, next) {
  try {
    return ok(res, service.getDashboard(req.user));
  } catch (err) {
    next(err);
  }
}

export function getLearner(req, res, next) {
  try {
    return ok(res, service.getLearner(req.params.id, req.user));
  } catch (err) {
    next(err);
  }
}

export function createLearner(req, res, next) {
  try {
    return created(res, service.createLearner(req.body, req.user.id));
  } catch (err) {
    next(err);
  }
}

export function updateLearner(req, res, next) {
  try {
    return ok(res, service.updateLearner(req.params.id, req.body, req.user.id));
  } catch (err) {
    next(err);
  }
}

export function deleteLearner(req, res, next) {
  try {
    return ok(res, service.deleteLearner(req.params.id, req.user.id));
  } catch (err) {
    next(err);
  }
}

export function getLearnerHistory(req, res, next) {
  try {
    return ok(res, service.getLearnerHistory(req.params.id, req.user));
  } catch (err) {
    next(err);
  }
}

export function uploadDocument(req, res, next) {
  try {
    return created(res, service.uploadDocument(req.params.id, req.body, req.user.id));
  } catch (err) {
    next(err);
  }
}

export function downloadDocument(req, res, next) {
  try {
    const { doc, fullPath } = service.getDocumentFile(req.params.id, req.params.docId, req.user);
    if (!fs.existsSync(fullPath)) return next(notFound('Stored file is missing'));
    if (req.query.download === '1') {
      return res.download(fullPath, doc.doc_number || undefined);
    }
    return res.sendFile(fullPath);
  } catch (err) {
    next(err);
  }
}

export function deleteDocument(req, res, next) {
  try {
    return ok(res, service.deleteDocument(req.params.id, req.params.docId, req.user.id));
  } catch (err) {
    next(err);
  }
}

export function verifyDocument(req, res, next) {
  try {
    return ok(res, service.verifyDocument(req.params.id, req.params.docId, req.user.id));
  } catch (err) {
    next(err);
  }
}

export function linkGuardian(req, res, next) {
  try {
    return created(res, service.linkGuardian(req.params.id, req.body, req.user.id));
  } catch (err) {
    next(err);
  }
}

export function unlinkGuardian(req, res, next) {
  try {
    return ok(res, service.unlinkGuardian(req.params.id, req.params.guardianId, req.user.id));
  } catch (err) {
    next(err);
  }
}
