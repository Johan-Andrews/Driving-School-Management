import { forbidden, unauthorized } from '../shared/errors.js';

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(forbidden(`Role '${req.user.role}' cannot access this endpoint`));
    }
    next();
  };
}
