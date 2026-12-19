import { AppError } from '../shared/errors.js';

const TRIGGER_MESSAGES = {
  LL_NOT_ISSUED: "Learner's licence must be issued before booking a driving test.",
  TEST_BEFORE_EARLIEST_DATE: "Driving test cannot be booked before the mandatory waiting period after learner's licence issue.",
  TEST_AFTER_LL_EXPIRY: "Driving test cannot be booked after the learner's licence expires.",
  INSTRUCTOR_ON_LEAVE: 'Instructor is on approved leave during this time.',
  INSTRUCTOR_NOT_ON_SHIFT: 'Instructor is not on shift during this time.',
  VEHICLE_RETIRED: 'Selected vehicle is retired.',
  VEHICLE_UNAVAILABLE: 'Selected vehicle is unavailable / in downtime.',
  INSTRUCTOR_NOT_CERTIFIED: 'Instructor is not certified for this vehicle type.',
  VEHICLE_INSURANCE_EXPIRED: 'Selected vehicle insurance is expired for this date.',
};

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
  }

  // SQLite constraint mapping (supports both node:sqlite errcode and better-sqlite3 code)
  const code = err?.code || '';
  const errcode = err?.errcode;
  const msgText = String(err?.message || '');

  const isUnique =
    code === 'SQLITE_CONSTRAINT_UNIQUE' ||
    code === 'SQLITE_CONSTRAINT_PRIMARYKEY' ||
    errcode === 2067 ||
    errcode === 1555 ||
    msgText.includes('UNIQUE constraint failed');

  if (isUnique) {
    const msg = msgText.includes('lesson_slots')
      ? 'That slot was just taken'
      : 'Duplicate record already exists';
    return res.status(409).json({
      error: { code: 'CONFLICT', message: msg, details: { sqlite: msgText } },
    });
  }

  const isTrigger =
    code === 'SQLITE_CONSTRAINT_TRIGGER' ||
    errcode === 1811 ||
    TRIGGER_MESSAGES[msgText];

  if (isTrigger) {
    const friendly = TRIGGER_MESSAGES[msgText]
      ? `${TRIGGER_MESSAGES[msgText]} (${msgText})`
      : msgText;
    return res.status(422).json({
      error: { code: 'BUSINESS_RULE_VIOLATION', message: friendly, details: { rule: msgText } },
    });
  }

  const isOtherConstraint =
    code.startsWith('SQLITE_CONSTRAINT') ||
    (typeof errcode === 'number' && (errcode & 0xff) === 19);

  if (isOtherConstraint) {
    return res.status(400).json({
      error: { code: 'CONSTRAINT_ERROR', message: msgText, details: {} },
    });
  }

  console.error(err);
  return res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Internal server error', details: {} },
  });
}
