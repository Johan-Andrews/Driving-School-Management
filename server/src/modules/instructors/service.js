import * as learnersPublic from '../learners/public.js';
import { AppError, badRequest, forbidden, notFound } from '../../shared/errors.js';
import * as repo from './repo.js';

export function listInstructors(query, user) {
  const activeOnly = query.activeOnly === 'true' || user?.role === 'learner' || user?.role === 'guardian';
  return repo.listInstructors({
    activeOnly,
    gender: query.gender || null,
    vehicleType: query.vehicleType || null,
  });
}

export function getInstructor(id) {
  const instructor = repo.getInstructorById(id);
  if (!instructor) throw notFound('Instructor not found');
  return instructor;
}

export function getUnlinkedInstructorUsers() {
  return repo.listAvailableUsersForInstructor();
}

export function createInstructor(body) {
  let userId = body.userId;

  if (!userId) {
    if (typeof learnersPublic.createUser === 'function') {
      if (!body.fullName || !body.phone || !body.password) {
        throw badRequest('fullName, phone, and password are required when userId is not provided');
      }
      const created = learnersPublic.createUser({
        role: 'instructor',
        fullName: body.fullName,
        phone: body.phone,
        email: body.email || null,
        password: body.password,
      });
      userId = created?.id;
    } else {
      throw new AppError(
        501,
        'USER_CONTRACT_NOT_READY',
        'Member A has not yet exported createUser() from learners/public.js. Pass an existing instructor userId to link a profile.'
      );
    }
  }

  const user = repo.getUserById(userId);
  if (!user) throw notFound('User not found');
  if (user.role !== 'instructor') {
    throw badRequest("Linked user must have role 'instructor'");
  }

  return repo.insertInstructor({
    userId,
    employeeCode: body.employeeCode || null,
    gender: body.gender,
    licenceNumber: body.licenceNumber || null,
    licenceExpiresOn: body.licenceExpiresOn || null,
    hiredOn: body.hiredOn || null,
    vehicleTypes: body.vehicleTypes,
  });
}

export function updateInstructor(id, body) {
  getInstructor(id);
  return repo.updateInstructorRecord(id, body);
}

export function getShifts(instructorId) {
  getInstructor(instructorId);
  return repo.listShifts(instructorId);
}

export function addShift(instructorId, body) {
  getInstructor(instructorId);
  const existing = repo.listShifts(instructorId).filter((s) => s.weekday === body.weekday);
  const overlaps = existing.some((s) => s.start_time < body.endTime && s.end_time > body.startTime);
  if (overlaps) {
    throw badRequest('Shift overlaps an existing shift on this weekday', 'SHIFT_OVERLAP');
  }
  return repo.addShift(instructorId, body);
}

export function replaceShifts(instructorId, shifts) {
  getInstructor(instructorId);
  // Check intra-weekday overlaps
  const byDay = new Map();
  for (const s of shifts) {
    const arr = byDay.get(s.weekday) || [];
    if (arr.some((x) => x.startTime < s.endTime && x.endTime > s.startTime)) {
      throw badRequest(`Overlapping shifts on weekday ${s.weekday}`, 'SHIFT_OVERLAP');
    }
    arr.push(s);
    byDay.set(s.weekday, arr);
  }
  return repo.replaceAllShifts(instructorId, shifts);
}

export function deleteShift(instructorId, shiftId) {
  getInstructor(instructorId);
  const removed = repo.deleteShift(instructorId, shiftId);
  if (!removed) throw notFound('Shift not found');
  return { deleted: true, id: shiftId };
}

export function listTimeOff(query, user) {
  let instructorId = query.instructorId ? Number(query.instructorId) : null;
  if (user.role === 'instructor') {
    const own = repo.getInstructorByUserId(user.id);
    if (!own) return [];
    instructorId = own.id;
  }
  return repo.listTimeOff({
    instructorId,
    from: query.from || null,
    to: query.to || null,
    status: query.status || null,
  });
}

export function createTimeOff(instructorId, body, user) {
  getInstructor(instructorId);
  if (user.role === 'instructor') {
    const own = repo.getInstructorByUserId(user.id);
    if (!own || own.id !== instructorId) {
      throw forbidden('Instructors can only request time off for themselves');
    }
  }
  const status = user.role === 'instructor' && body.kind === 'leave' ? 'pending' : body.status;
  return repo.insertTimeOff({
    instructorId,
    kind: body.kind,
    startAt: body.startAt,
    endAt: body.endAt,
    status,
    reason: body.reason || null,
    createdBy: user.id,
  });
}

export function updateTimeOffStatus(timeOffId, body) {
  const existing = repo.getTimeOffById(timeOffId);
  if (!existing) throw notFound('Time off record not found');
  return repo.updateTimeOffStatus(timeOffId, body);
}

