import { AppError } from '../shared/errors.js';

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
  }

  // SQLite constraint mapping
  const code = err?.code || '';
  if (code === 'SQLITE_CONSTRAINT_UNIQUE' || code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
    const msg = err.message?.includes('lesson_slots')
      ? 'That slot was just taken'
      : 'Duplicate record already exists';
    return res.status(409).json({
      error: { code: 'CONFLICT', message: msg, details: { sqlite: err.message } },
    });
  }
  if (code === 'SQLITE_CONSTRAINT_TRIGGER') {
    return res.status(422).json({
      error: { code: 'BUSINESS_RULE_VIOLATION', message: err.message, details: {} },
    });
  }
  if (code.startsWith('SQLITE_CONSTRAINT')) {
    return res.status(400).json({
      error: { code: 'CONSTRAINT_ERROR', message: err.message, details: {} },
    });
  }

  console.error(err);
  return res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Internal server error', details: {} },
  });
}
