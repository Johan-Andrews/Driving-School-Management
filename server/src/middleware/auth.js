import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { unauthorized } from '../shared/errors.js';

export function optionalAuth(req, _res, next) {
  const token = req.cookies?.fg_token || req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return next();
  try {
    req.user = jwt.verify(token, env.jwtSecret);
  } catch {
    // ignore invalid token on optional routes
  }
  next();
}

export function requireAuth(req, _res, next) {
  const token = req.cookies?.fg_token || req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return next(unauthorized());
  try {
    req.user = jwt.verify(token, env.jwtSecret);
    next();
  } catch {
    next(unauthorized('Invalid or expired session'));
  }
}
