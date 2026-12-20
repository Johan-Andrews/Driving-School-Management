import * as billingPublic from '../billing/public.js';
import * as learnersPublic from '../learners/public.js';
import { getDb } from '../../config/db.js';
import { enqueueInAppAndExternal, enqueueNotification } from '../../shared/notify.js';
import { AppError, badRequest, conflict, forbidden, notFound } from '../../shared/errors.js';
import { formatIST } from '../../shared/time.js';
import {
  addMinutesUtcSql,
  formatHHMM,
  hoursBetweenUtcSql,
  istDayBoundsUtc,
  istToUtcSql,
  minutesFromHHMM,
  nowUtcSql,
  utcSqlToIstParts,
} from './timeUtils.js';
import * as repo from './repo.js';

const TRIGGER_MESSAGES = {
  INSTRUCTOR_ON_LEAVE: 'The selected instructor is on approved leave during this slot.',
  INSTRUCTOR_NOT_ON_SHIFT: 'The selected instructor is not on shift during this time.',
  VEHICLE_RETIRED: 'The selected vehicle is retired and cannot be booked.',
  VEHICLE_UNAVAILABLE: 'The selected vehicle is in downtime/maintenance during this slot.',
  INSTRUCTOR_NOT_CERTIFIED: 'The selected instructor is not certified for this vehicle type.',
  VEHICLE_INSURANCE_EXPIRED: 'The selected vehicle has expired insurance for that date.',
};

function mapDbError(err) {
  const code = err?.code || '';
  const errcode = err?.errcode;
  const msg = err?.message || '';
  if (
    code === 'SQLITE_CONSTRAINT_UNIQUE' ||
    errcode === 2067 ||
    msg.includes('UNIQUE constraint failed: lesson_slots')
  ) {
    return conflict('That slot was just taken. Please pick another time.', 'SLOT_TAKEN');
  }
  if (code === 'SQLITE_CONSTRAINT_TRIGGER' || errcode === 1811 || code === 'ERR_SQLITE_ERROR') {
    const key = Object.keys(TRIGGER_MESSAGES).find((k) => msg.includes(k));
    if (key) {
      return new AppError(422, key, TRIGGER_MESSAGES[key]);
    }
    if (errcode === 1811 || code === 'SQLITE_CONSTRAINT_TRIGGER') {
      return new AppError(422, 'BUSINESS_RULE_VIOLATION', msg);
    }
  }
  return err;
}

function getSlotTicks(startAt, endAt) {
  const ticks = [];
  let cur = startAt;
  while (cur < endAt) {
    ticks.push(cur);
    cur = addMinutesUtcSql(cur, 15);
  }
  return ticks;
}

function buildOccupiedIndex(occupiedRows) {
  const map = new Set();
  for (const r of occupiedRows) {
    map.add(`${r.resource_type}:${r.resource_id}:${r.slot_start}`);
  }
  return map;
}

function isResourceFree(occupiedSet, type, id, ticks) {
  return ticks.every((t) => !occupiedSet.has(`${type}:${id}:${t}`));
}

function isInstructorFreeForSlot(instructor, startAt, endAt, startIST, endIST, timeOffRows, occupiedSet, ticks) {
  const onShift = instructor.shifts.some(
    (s) => s.weekday === startIST.weekday && s.start_time <= startIST.time && s.end_time >= endIST.time
  );
  if (!onShift) return false;

  const onLeave = timeOffRows.some(
    (t) => t.instructor_id === instructor.id && t.start_at < endAt && t.end_at > startAt
  );
  if (onLeave) return false;

  return isResourceFree(occupiedSet, 'instructor', instructor.id, ticks);
}

function isVehicleFreeForSlot(vehicle, startAt, endAt, istDate, downtimeRows, occupiedSet, ticks) {
  if (vehicle.status !== 'available') return false;
  if (vehicle.insurance_expires_on && vehicle.insurance_expires_on < istDate) return false;

  const down = downtimeRows.some(
    (d) =>
      d.vehicle_id === vehicle.id &&
      d.start_at < endAt &&
      (d.end_at || '9999-12-31 23:59:59') > startAt
  );
  if (down) return false;

  return isResourceFree(occupiedSet, 'vehicle', vehicle.id, ticks);
}

export function getSchedulingMeta() {
  const settings = repo.getSettingsMap();
  return {
    dayStart: settings.day_start || '06:00',
    dayEnd: settings.day_end || '20:00',
    cancelWindowHours: Number(settings.cancel_window_hours || 3),
    carLessonMinutes: Number(settings.car_lesson_minutes || 45),
    scooterLessonMinutes: Number(settings.scooter_lesson_minutes || 30),
    refresherLessonMinutes: 60,
    learners: repo.getActiveLearnersList(),
    simulators: repo.listSimulatorStations(),
    vehicles: repo.getActiveVehicles(),
  };
}

export function searchSlots(query) {
  const settings = repo.getSettingsMap();
  const dayStartMin = minutesFromHHMM(settings.day_start || '06:00');
  const dayEndMin = minutesFromHHMM(settings.day_end || '20:00');

  let duration = query.durationMinutes;
  if (!duration) {
    if (query.kind === 'refresher') duration = 60;
    else if (query.kind === 'simulator') duration = 45;
    else duration = query.vehicleType === 'scooter' ? Number(settings.scooter_lesson_minutes || 30) : Number(settings.car_lesson_minutes || 45);
  }
  if (duration % 15 !== 0) {
    throw badRequest('durationMinutes must be a multiple of 15');
  }

  const prefersFemale = query.prefersFemale === 'true';
  const strictFemale = query.strictFemale === 'true';
  const { dayStartUtc, dayEndUtc } = istDayBoundsUtc(query.date);
  const sampleWeekday = utcSqlToIstParts(istToUtcSql(query.date, '12:00:00')).weekday;

  const occupiedRows = repo.getOccupiedSlotsBetween(dayStartUtc, dayEndUtc);
  const occupiedSet = buildOccupiedIndex(occupiedRows);
  const timeOffRows = repo.getApprovedTimeOffBetween(dayStartUtc, dayEndUtc);
  const downtimeRows = repo.getVehicleDowntimeBetween(dayStartUtc, dayEndUtc);

  const instructors = repo.getActiveInstructorsForScheduling({
    vehicleType: query.kind === 'simulator' ? null : query.vehicleType,
    weekday: sampleWeekday,
    instructorId: query.instructorId || null,
  });

  const vehicles = query.kind === 'simulator' ? [] : repo.getActiveVehicles(query.vehicleType);
  const simulators = query.kind === 'simulator' ? repo.getActiveSimulatorStations() : [];

  const slots = [];
  for (let startMin = dayStartMin; startMin + duration <= dayEndMin; startMin += 15) {
    const startTimeHHMM = formatHHMM(startMin);
    const endTimeHHMM = formatHHMM(startMin + duration);
    const startAt = istToUtcSql(query.date, startTimeHHMM);
    const endAt = istToUtcSql(query.date, endTimeHHMM);
    const ticks = getSlotTicks(startAt, endAt);
    const startIST = { date: query.date, time: `${startTimeHHMM}:00`, weekday: sampleWeekday };
    const endIST = { date: query.date, time: `${endTimeHHMM}:00`, weekday: sampleWeekday };

    if (query.kind === 'simulator') {
      const freeSims = simulators.filter((s) => isResourceFree(occupiedSet, 'simulator', s.id, ticks));
      if (freeSims.length === 0) continue;
      const freeInstructors = instructors.filter((inst) =>
        isInstructorFreeForSlot(inst, startAt, endAt, startIST, endIST, timeOffRows, occupiedSet, ticks)
      );
      slots.push({
        startAt,
        endAt,
        startTimeIST: startTimeHHMM,
        endTimeIST: endTimeHHMM,
        durationMinutes: duration,
        kind: 'simulator',
        availableSimulators: freeSims.map((s) => ({ id: s.id, name: s.name })),
        availableInstructors: freeInstructors.map((i) => ({ id: i.id, name: i.full_name, gender: i.gender })),
        availableVehicles: [],
        matchesFemalePreference: freeInstructors.some((i) => i.gender === 'female'),
      });
      continue;
    }

    let freeInstructors = instructors.filter((inst) =>
      isInstructorFreeForSlot(inst, startAt, endAt, startIST, endIST, timeOffRows, occupiedSet, ticks)
    );
    const freeVehicles = vehicles.filter((v) =>
      isVehicleFreeForSlot(v, startAt, endAt, query.date, downtimeRows, occupiedSet, ticks)
    );

    if (freeInstructors.length === 0 || freeVehicles.length === 0) continue;

    const hasFemale = freeInstructors.some((i) => i.gender === 'female');
    if (strictFemale && !hasFemale) continue;

    if (prefersFemale) {
      freeInstructors = [...freeInstructors].sort((a, b) => {
        if (a.gender === 'female' && b.gender !== 'female') return -1;
        if (b.gender === 'female' && a.gender !== 'female') return 1;
        return a.full_name.localeCompare(b.full_name);
      });
    }

    slots.push({
      startAt,
      endAt,
      startTimeIST: startTimeHHMM,
      endTimeIST: endTimeHHMM,
      durationMinutes: duration,
      kind: query.kind,
      vehicleType: query.vehicleType,
      availableInstructors: freeInstructors.map((i) => ({ id: i.id, name: i.full_name, gender: i.gender })),
      availableVehicles: freeVehicles.map((v) => ({ id: v.id, fleetNo: v.fleet_no, transmission: v.transmission })),
      availableSimulators: [],
      matchesFemalePreference: hasFemale,
    });
  }

  return {
    date: query.date,
    vehicleType: query.vehicleType,
    kind: query.kind,
    durationMinutes: duration,
    pickupRequired: query.pickupRequired === 'true',
    prefersFemale,
    strictFemale,
    cancelWindowHours: Number(settings.cancel_window_hours || 3),
    slots,
  };
}

function resolveLearnerForBooking(body, user) {
  if (user.role === 'learner') {
    const learner = repo.getLearnerByUserId(user.id);
    if (!learner) throw notFound('Learner profile not found for current user');
    if (body.learnerId && body.learnerId !== learner.id) {
      throw forbidden('Learners can only book lessons for themselves');
    }
    return learner;
  }
  if (!body.learnerId) {
    throw badRequest('learnerId is required when booking on behalf of a learner');
  }
  const learner = learnersPublic.getLearner ? learnersPublic.getLearner(body.learnerId) : repo.getLearnerById(body.learnerId);
  if (!learner) throw notFound('Learner not found');
  return learner;
}

export function bookLesson(body, user) {
  const learner = resolveLearnerForBooking(body, user);

  let enrollmentId = body.enrollmentId ?? null;
  let isExtra = false;

  if (body.kind === 'trial') {
    enrollmentId = null;
    isExtra = false;
  } else if (body.kind === 'driving' || body.kind === 'refresher') {
    if (!enrollmentId) {
      const active = learnersPublic.getActiveEnrollments
        ? learnersPublic.getActiveEnrollments(learner.id)
        : [];
      if (active.length > 0) enrollmentId = active[0].id;
    }
    if (enrollmentId) {
      const progress = repo.getEnrollmentProgress(enrollmentId);
      if (progress && progress.lessons_included !== null) {
        const committed = Number(progress.lessons_used || 0) + Number(progress.lessons_booked_ahead || 0);
        if (committed >= Number(progress.lessons_included)) {
          isExtra = true;
        }
      }
    }
  }

  if (body.kind === 'simulator' && !body.simulatorStationId) {
    throw badRequest('simulatorStationId is required for simulator lessons');
  }
  if (body.kind !== 'simulator' && (!body.instructorId || !body.vehicleId)) {
    throw badRequest('instructorId and vehicleId are required for driving/trial/refresher/test_day lessons');
  }

  try {
    const lesson = repo.insertLesson({
      learnerId: learner.id,
      enrollmentId,
      kind: body.kind,
      instructorId: body.instructorId ?? null,
      vehicleId: body.kind === 'simulator' ? null : body.vehicleId ?? null,
      simulatorStationId: body.kind === 'simulator' ? body.simulatorStationId : null,
      startAt: body.startAt,
      endAt: body.endAt,
      status: 'scheduled',
      isExtra,
      pickupRequired: body.pickupRequired,
      pickupAddress: body.pickupAddress || learner.address_line || null,
      pickupLat: body.pickupLat ?? null,
      pickupLng: body.pickupLng ?? null,
      bookedBy: user.id,
    });

    enqueueInAppAndExternal({
      templateCode: 'lesson_booked',
      externalChannel: 'whatsapp',
      learnerId: lesson.learner_id,
      entityType: 'lesson',
      entityId: lesson.id,
      actionUrl: '/scheduling/book',
      payload: {
        name: lesson.learner_name || learner.full_name,
        course: lesson.course_name || lesson.kind.replace('_', ' '),
        time: formatIST(lesson.start_at),
        instructor: lesson.instructor_name || 'Assigned instructor',
      },
    });

    return lesson;
  } catch (err) {
    throw mapDbError(err);
  }
}

export function getLesson(id, user) {
  const lesson = repo.getLessonById(id);
  if (!lesson) throw notFound('Lesson not found');
  if (user.role === 'learner') {
    const learner = repo.getLearnerByUserId(user.id);
    if (!learner || learner.id !== lesson.learner_id) throw forbidden();
  } else if (user.role === 'guardian') {
    const ids = repo.getGuardianLinkedLearnerIds(user.id);
    if (!ids.includes(lesson.learner_id)) throw forbidden();
  } else if (user.role === 'instructor') {
    const inst = repo.getInstructorByUserId(user.id);
    if (!inst || inst.id !== lesson.instructor_id) throw forbidden();
  }
  return lesson;
}

export function listLessons(query, user) {
  const opts = {
    from: query.from || null,
    to: query.to || null,
    status: query.status || null,
    kind: query.kind || null,
    limit: query.limit ? Math.min(Number(query.limit), 250) : 100,
  };

  if (user.role === 'learner') {
    const learner = repo.getLearnerByUserId(user.id);
    if (!learner) return [];
    opts.learnerId = learner.id;
  } else if (user.role === 'guardian') {
    opts.learnerIds = repo.getGuardianLinkedLearnerIds(user.id);
  } else if (user.role === 'instructor') {
    const inst = repo.getInstructorByUserId(user.id);
    if (!inst) return [];
    opts.instructorId = inst.id;
  } else {
    if (query.learnerId) opts.learnerId = Number(query.learnerId);
    if (query.instructorId) opts.instructorId = Number(query.instructorId);
    if (query.vehicleId) opts.vehicleId = Number(query.vehicleId);
  }
  return repo.listLessons(opts);
}

export function rescheduleLesson(id, body, user) {
  const existing = repo.getLessonById(id);
  if (!existing) throw notFound('Lesson not found');

  if (user.role === 'learner') {
    const learner = repo.getLearnerByUserId(user.id);
    if (!learner || learner.id !== existing.learner_id) throw forbidden();
  }

  if (['completed', 'cancelled', 'cancelled_late', 'no_show'].includes(existing.status)) {
    throw badRequest(`Cannot reschedule a lesson with status '${existing.status}'`);
  }

  const nextStart = body.startAt || existing.start_at;
  const nextEnd = body.endAt || existing.end_at;
  if (nextEnd <= nextStart) throw badRequest('endAt must be after startAt');

  const oldValues = {
    start_at: existing.start_at,
    end_at: existing.end_at,
    instructor_id: existing.instructor_id,
    vehicle_id: existing.vehicle_id,
  };
  const newValues = {
    start_at: nextStart,
    end_at: nextEnd,
    instructor_id: body.instructorId !== undefined ? body.instructorId : existing.instructor_id,
    vehicle_id: body.vehicleId !== undefined ? body.vehicleId : existing.vehicle_id,
  };

  let changeType = 'rescheduled';
  if (oldValues.start_at === newValues.start_at && oldValues.end_at === newValues.end_at) {
    if (oldValues.instructor_id !== newValues.instructor_id) changeType = 'instructor_changed';
    else if (oldValues.vehicle_id !== newValues.vehicle_id) changeType = 'vehicle_changed';
  }

  try {
    const updated = repo.updateLesson(id, {
      startAt: nextStart,
      endAt: nextEnd,
      instructorId: newValues.instructor_id,
      vehicleId: newValues.vehicle_id,
      simulatorStationId: body.simulatorStationId,
      pickupRequired: body.pickupRequired,
      pickupAddress: body.pickupAddress,
    });

    repo.insertChangeLog({
      lessonId: id,
      changeType,
      oldValues,
      newValues,
      reason: body.reason || 'Rescheduled',
      changedBy: user.id,
    });

    enqueueInAppAndExternal({
      templateCode: 'lesson_moved',
      externalChannel: 'whatsapp',
      learnerId: existing.learner_id,
      entityType: 'lesson',
      entityId: id,
      actionUrl: '/scheduling/book',
      payload: {
        name: existing.learner_name,
        old_time: formatIST(existing.start_at),
        new_time: formatIST(updated.start_at),
        reason: body.reason || 'Schedule updated',
      },
    });

    const officeStaff = getDb()
      .prepare("SELECT id FROM users WHERE role = 'office_staff' AND is_active = 1")
      .all();
    for (const s of officeStaff) {
      enqueueNotification({
        templateCode: 'lesson_moved',
        channel: 'in_app',
        userId: s.id,
        entityType: 'lesson:staff',
        entityId: id,
        actionUrl: '/scheduling/board',
        payload: {
          name: existing.learner_name,
          old_time: formatIST(existing.start_at),
          new_time: formatIST(updated.start_at),
          reason: body.reason || 'Schedule updated',
        },
      });
    }

    return updated;
  } catch (err) {
    throw mapDbError(err);
  }
}

export function cancelLesson(id, body, user) {
  const existing = repo.getLessonById(id);
  if (!existing) throw notFound('Lesson not found');

  if (user.role === 'learner') {
    const learner = repo.getLearnerByUserId(user.id);
    if (!learner || learner.id !== existing.learner_id) throw forbidden();
  }

  if (['completed', 'cancelled', 'cancelled_late', 'no_show'].includes(existing.status)) {
    throw badRequest(`Lesson is already '${existing.status}'`);
  }

  const cancelWindowHours = Number(repo.getSetting('cancel_window_hours', '3'));
  const nowSql = nowUtcSql();
  const hoursUntil = hoursBetweenUtcSql(nowSql, existing.start_at);
  const newStatus = hoursUntil < cancelWindowHours ? 'cancelled_late' : 'cancelled';

  const updated = repo.updateLesson(id, {
    status: newStatus,
    cancelledAt: nowSql,
    cancelledBy: user.id,
    cancelReason: body.reason || null,
  });

  repo.insertChangeLog({
    lessonId: id,
    changeType: 'cancelled',
    oldValues: { status: existing.status, start_at: existing.start_at },
    newValues: { status: newStatus, hours_until_start: Number(hoursUntil.toFixed(2)), cancel_window_hours: cancelWindowHours },
    reason: body.reason || (newStatus === 'cancelled_late' ? `Cancelled inside ${cancelWindowHours}h window` : 'Cancelled in time'),
    changedBy: user.id,
  });

  const cancelPayload = {
    name: existing.learner_name,
    time: formatIST(existing.start_at),
    reason: body.reason || (newStatus === 'cancelled_late' ? 'Late cancellation' : 'Cancelled'),
  };
  enqueueInAppAndExternal({
    templateCode: 'lesson_cancelled',
    externalChannel: 'whatsapp',
    learnerId: existing.learner_id,
    entityType: 'lesson',
    entityId: id,
    actionUrl: '/scheduling/book',
    payload: cancelPayload,
  });
  const staffOnCancel = getDb()
    .prepare("SELECT id FROM users WHERE role = 'office_staff' AND is_active = 1")
    .all();
  for (const s of staffOnCancel) {
    enqueueNotification({
      templateCode: 'lesson_cancelled',
      channel: 'in_app',
      userId: s.id,
      entityType: 'lesson:staff',
      entityId: id,
      actionUrl: '/scheduling/board',
      payload: cancelPayload,
    });
  }

  // Charge extra lesson if cancelled inside the late-cancel window (still counts toward course)
  let extraCharge = null;
  if (
    existing.is_extra === 1 &&
    existing.enrollment_id &&
    newStatus === 'cancelled_late' &&
    typeof billingPublic.createExtraLessonCharge === 'function'
  ) {
    extraCharge = billingPublic.createExtraLessonCharge(id);
  }

  return {
    lesson: updated,
    countsTowardCourse: newStatus === 'cancelled_late',
    cancelWindowHours,
    hoursBeforeStart: Number(hoursUntil.toFixed(2)),
    extraCharge,
  };
}

export function updateLessonStatus(id, { status }, user) {
  const existing = repo.getLessonById(id);
  if (!existing) throw notFound('Lesson not found');

  if (user.role === 'instructor') {
    const inst = repo.getInstructorByUserId(user.id);
    if (!inst || inst.id !== existing.instructor_id) {
      throw forbidden('Instructors can only update their own lessons');
    }
  }

  const updated = repo.updateLesson(id, { status });

  const wasBillable = ['completed', 'no_show', 'cancelled_late'].includes(existing.status);
  let extraCharge = null;
  if (
    existing.is_extra === 1 &&
    existing.enrollment_id &&
    !wasBillable &&
    ['completed', 'no_show'].includes(status) &&
    typeof billingPublic.createExtraLessonCharge === 'function'
  ) {
    extraCharge = billingPublic.createExtraLessonCharge(id);
  }

  return { lesson: updated, extraCharge };
}

export function getDailyBoard(istDate) {
  const { dayStartUtc, dayEndUtc } = istDayBoundsUtc(istDate);
  const weekday = utcSqlToIstParts(istToUtcSql(istDate, '12:00:00')).weekday;

  const instructors = repo.getActiveInstructorsForScheduling({ weekday });
  const timeOff = repo.getApprovedTimeOffBetween(dayStartUtc, dayEndUtc);
  const downtime = repo.getVehicleDowntimeBetween(dayStartUtc, dayEndUtc);
  const vehicles = repo.getActiveVehicles();
  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));

  const lessons = repo
    .listLessons({ from: dayStartUtc, to: dayEndUtc, limit: 300 })
    .filter((l) => l.status !== 'rescheduled');

  const enrichedLessons = lessons.map((l) => {
    const riskFlags = [];
    if (l.kind !== 'simulator' && !l.instructor_id) riskFlags.push('no_instructor');
    if (l.kind !== 'simulator' && !l.vehicle_id) riskFlags.push('no_vehicle');
    if (l.instructor_id && timeOff.some((t) => t.instructor_id === l.instructor_id && t.start_at < l.end_at && t.end_at > l.start_at)) {
      riskFlags.push('instructor_on_leave');
    }
    if (l.vehicle_id) {
      const v = vehicleMap.get(l.vehicle_id);
      if (!v || v.status !== 'available') riskFlags.push('vehicle_unavailable');
      if (downtime.some((d) => d.vehicle_id === l.vehicle_id && d.start_at < l.end_at && (d.end_at || '9999-12-31 23:59:59') > l.start_at)) {
        riskFlags.push('vehicle_in_downtime');
      }
      if (v?.insurance_expires_on && v.insurance_expires_on < istDate) {
        riskFlags.push('insurance_expired');
      }
    }
    if (l.is_extra === 1) riskFlags.push('extra_lesson');
    if (l.kind === 'test_day') riskFlags.push('test_day');

    const startIst = utcSqlToIstParts(l.start_at);
    const endIst = utcSqlToIstParts(l.end_at);
    return {
      ...l,
      startTimeIST: startIst.time.slice(0, 5),
      endTimeIST: endIst.time.slice(0, 5),
      riskFlags,
      atRisk: riskFlags.some((f) => ['no_instructor', 'no_vehicle', 'instructor_on_leave', 'vehicle_in_downtime', 'vehicle_unavailable', 'insurance_expired'].includes(f)),
    };
  });

  const atRiskLessons = enrichedLessons.filter((l) => l.atRisk && ['scheduled', 'confirmed'].includes(l.status));
  const unassignedLessons = enrichedLessons.filter(
    (l) => l.kind !== 'simulator' && (!l.instructor_id || !l.vehicle_id) && ['scheduled', 'confirmed'].includes(l.status)
  );

  return {
    date: istDate,
    weekday,
    instructors: instructors.map((inst) => ({
      ...inst,
      timeOff: timeOff.filter((t) => t.instructor_id === inst.id),
    })),
    vehicles,
    lessons: enrichedLessons,
    atRiskCount: atRiskLessons.length,
    unassignedCount: unassignedLessons.length,
    atRiskLessons,
  };
}

function runInTransaction(db, fn) {
  if (db.isTransaction) return fn();
  return db.transaction(fn)();
}

export function reassignLessonsForVehicle({ vehicleId, from, to = null, reason = 'Vehicle breakdown', incidentId = null, actorId = null }) {
  const db = getDb();
  const brokenVehicle = repo.getVehicleById(vehicleId);
  if (!brokenVehicle) throw notFound('Vehicle not found');

  const effectiveTo = to || '9999-12-31 23:59:59';
  const affected = repo
    .listLessons({ vehicleId, from, to: effectiveTo, limit: 200 })
    .filter((l) => ['scheduled', 'confirmed'].includes(l.status));

  const moved = [];
  const unassigned = [];

  runInTransaction(db, () => {
    for (const lesson of affected) {
      const istParts = utcSqlToIstParts(lesson.start_at);
      const ticks = getSlotTicks(lesson.start_at, lesson.end_at);
      const occupiedSet = buildOccupiedIndex(repo.getOccupiedSlotsBetween(lesson.start_at, lesson.end_at));
      const downtimeRows = repo.getVehicleDowntimeBetween(lesson.start_at, lesson.end_at);
      const candidates = repo
        .getActiveVehicles(brokenVehicle.vehicle_type)
        .filter((v) => v.id !== vehicleId);

      const replacement = candidates.find((v) =>
        isVehicleFreeForSlot(v, lesson.start_at, lesson.end_at, istParts.date, downtimeRows, occupiedSet, ticks)
      );

      if (!replacement) {
        unassigned.push({
          lessonId: lesson.id,
          learnerName: lesson.learner_name,
          startAt: lesson.start_at,
          reason: 'No free replacement vehicle of same type available',
        });
        continue;
      }

      let updated;
      try {
        updated = repo.updateLesson(lesson.id, { vehicleId: replacement.id });
      } catch (err) {
        const mapped = mapDbError(err);
        unassigned.push({
          lessonId: lesson.id,
          learnerName: lesson.learner_name,
          startAt: lesson.start_at,
          reason: mapped.message || 'Could not move lesson to replacement vehicle',
        });
        continue;
      }

      repo.insertChangeLog({
        lessonId: lesson.id,
        changeType: 'vehicle_changed',
        oldValues: { vehicle_id: vehicleId, fleet_no: brokenVehicle.fleet_no },
        newValues: { vehicle_id: replacement.id, fleet_no: replacement.fleet_no },
        reason,
        incidentId,
        changedBy: actorId,
      });

      enqueueInAppAndExternal({
        templateCode: 'lesson_moved',
        externalChannel: 'whatsapp',
        learnerId: lesson.learner_id,
        entityType: 'lesson',
        entityId: lesson.id,
        actionUrl: '/scheduling/book',
        payload: {
          name: lesson.learner_name,
          old_time: `${formatIST(lesson.start_at)} (${brokenVehicle.fleet_no})`,
          new_time: `${formatIST(lesson.start_at)} (${replacement.fleet_no})`,
          reason,
        },
      });

      moved.push({
        lessonId: lesson.id,
        learnerName: lesson.learner_name,
        startAt: updated.start_at,
        fromVehicle: brokenVehicle.fleet_no,
        toVehicle: replacement.fleet_no,
        toVehicleId: replacement.id,
      });
    }
  });

  return { vehicleId, from, to, moved, unassigned };
}

export function markInstructorSickAndReassign(instructorId, { from, to, reason = 'Instructor sick leave', recordTimeOff = true }, user) {
  const db = getDb();
  const sickInstructor = repo.getInstructorBasic(instructorId);
  if (!sickInstructor) throw notFound('Instructor not found');

  const affected = repo
    .listLessons({ instructorId, from, to, limit: 200 })
    .filter((l) => ['scheduled', 'confirmed'].includes(l.status));

  let timeOffId = null;
  const moved = [];
  const unassigned = [];

  const run = db.transaction(() => {
    if (recordTimeOff) {
      timeOffId = repo.insertSickTimeOff({
        instructorId,
        startAt: from,
        endAt: to,
        reason,
        createdBy: user.id,
      });
    }

    for (const lesson of affected) {
      const startIST = utcSqlToIstParts(lesson.start_at);
      const endIST = utcSqlToIstParts(lesson.end_at);
      const ticks = getSlotTicks(lesson.start_at, lesson.end_at);
      const occupiedSet = buildOccupiedIndex(repo.getOccupiedSlotsBetween(lesson.start_at, lesson.end_at));
      const timeOffRows = repo.getApprovedTimeOffBetween(lesson.start_at, lesson.end_at);
      const vehicleType = lesson.kind === 'simulator' ? null : lesson.vehicle_type || 'car';

      const candidates = repo
        .getActiveInstructorsForScheduling({ vehicleType, weekday: startIST.weekday })
        .filter((i) => i.id !== instructorId);

      const replacement = candidates.find((inst) =>
        isInstructorFreeForSlot(inst, lesson.start_at, lesson.end_at, startIST, endIST, timeOffRows, occupiedSet, ticks)
      );

      if (!replacement) {
        unassigned.push({
          lessonId: lesson.id,
          learnerName: lesson.learner_name,
          startAt: lesson.start_at,
          reason: 'No free certified replacement instructor on shift',
        });
        continue;
      }

      const updated = repo.updateLesson(lesson.id, { instructorId: replacement.id });
      repo.insertChangeLog({
        lessonId: lesson.id,
        changeType: 'instructor_changed',
        oldValues: { instructor_id: instructorId, instructor_name: sickInstructor.full_name },
        newValues: { instructor_id: replacement.id, instructor_name: replacement.full_name },
        reason,
        changedBy: user.id,
      });

      enqueueInAppAndExternal({
        templateCode: 'lesson_moved',
        externalChannel: 'whatsapp',
        learnerId: lesson.learner_id,
        entityType: 'lesson',
        entityId: lesson.id,
        actionUrl: '/scheduling/book',
        payload: {
          name: lesson.learner_name,
          old_time: `${formatIST(lesson.start_at)} (${sickInstructor.full_name})`,
          new_time: `${formatIST(lesson.start_at)} (${replacement.full_name})`,
          reason,
        },
      });

      moved.push({
        lessonId: lesson.id,
        learnerName: lesson.learner_name,
        startAt: updated.start_at,
        fromInstructor: sickInstructor.full_name,
        toInstructor: replacement.full_name,
        toInstructorId: replacement.id,
      });
    }
  });

  run();

  const staffOnSick = db
    .prepare("SELECT id FROM users WHERE role = 'office_staff' AND is_active = 1")
    .all();
  for (const s of staffOnSick) {
    enqueueNotification({
      templateCode: 'instructor_absence',
      channel: 'in_app',
      userId: s.id,
      entityType: 'instructor_time_off',
      entityId: timeOffId || instructorId,
      actionUrl: '/scheduling/board',
      payload: {
        instructor: sickInstructor.full_name,
        date: formatIST(from),
        reason,
        count: affected.length,
      },
    });
  }

  return { instructorId, timeOffId, from, to, moved, unassigned };
}

export function createTestDayLesson({ learnerId, appointmentId = null, startAt, durationMinutes = null, actorId = null }) {
  const lastPractice = repo.getLastPracticeLessonForLearner(learnerId);
  const activeEnrollments = learnersPublic.getActiveEnrollments
    ? learnersPublic.getActiveEnrollments(learnerId)
    : [];
  const enrollmentId = lastPractice?.enrollment_id || activeEnrollments[0]?.id || null;

  let instructorId = lastPractice?.instructor_id || null;
  let vehicleId = lastPractice?.vehicle_id || null;
  const duration = durationMinutes || (lastPractice?.vehicle_type === 'scooter' ? 30 : 45);
  const endAt = addMinutesUtcSql(startAt, duration);

  // Fallback only if learner has never had a practice lesson yet
  if (!instructorId || !vehicleId) {
    const startIST = utcSqlToIstParts(startAt);
    const endIST = utcSqlToIstParts(endAt);
    const ticks = getSlotTicks(startAt, endAt);
    const occupiedSet = buildOccupiedIndex(repo.getOccupiedSlotsBetween(startAt, endAt));
    const timeOffRows = repo.getApprovedTimeOffBetween(startAt, endAt);
    const downtimeRows = repo.getVehicleDowntimeBetween(startAt, endAt);

    if (!instructorId) {
      const freeInst = repo
        .getActiveInstructorsForScheduling({ vehicleType: 'car', weekday: startIST.weekday })
        .find((inst) => isInstructorFreeForSlot(inst, startAt, endAt, startIST, endIST, timeOffRows, occupiedSet, ticks));
      instructorId = freeInst?.id || null;
    }
    if (!vehicleId) {
      const freeVeh = repo
        .getActiveVehicles('car')
        .find((v) => isVehicleFreeForSlot(v, startAt, endAt, startIST.date, downtimeRows, occupiedSet, ticks));
      vehicleId = freeVeh?.id || null;
    }
  }

  try {
    const lesson = repo.insertLesson({
      learnerId,
      enrollmentId,
      kind: 'test_day',
      instructorId,
      vehicleId,
      startAt,
      endAt,
      status: 'scheduled',
      isExtra: false,
      pickupRequired: false,
      bookedBy: actorId,
    });
    // Return lesson fields at top level so Member A's licence module can link test_lesson_id via res.id
    return { ...lesson, appointmentId };
  } catch (err) {
    throw mapDbError(err);
  }
}

export function getChangeLog(lessonId = null) {
  return repo.listChangeLog(lessonId);
}

export function getEnrollmentCountdown(learnerId, user) {
  let targetLearnerId = learnerId;
  if (user.role === 'learner') {
    const own = repo.getLearnerByUserId(user.id);
    if (!own) return [];
    targetLearnerId = own.id;
  } else if (user.role === 'guardian') {
    const linked = repo.getGuardianLinkedLearnerIds(user.id);
    if (!linked.includes(targetLearnerId)) throw forbidden();
  }
  return repo.getEnrollmentProgressForLearner(targetLearnerId);
}

export function listSimulators() {
  return repo.listSimulatorStations();
}

export function createSimulator(body) {
  return repo.createSimulatorStation(body);
}

export function toggleSimulator(id, isActive) {
  const updated = repo.updateSimulatorStation(id, isActive);
  if (!updated) throw notFound('Simulator station not found');
  return updated;
}

export function listClassSessions(query) {
  return repo.listClassSessions({ from: query.from || null, to: query.to || null });
}

export function getClassSession(id) {
  const s = repo.getClassSessionById(id);
  if (!s) throw notFound('Class session not found');
  return s;
}

export function createClassSession(body) {
  return repo.createClassSession(body);
}

export function markClassAttendance(sessionId, records) {
  getClassSession(sessionId);
  return repo.upsertClassAttendance(sessionId, records);
}
