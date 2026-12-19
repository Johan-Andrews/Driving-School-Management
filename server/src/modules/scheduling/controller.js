import { ok, created } from '../../shared/respond.js';
import * as service from './service.js';

export function getMeta(_req, res, next) {
  try {
    return ok(res, service.getSchedulingMeta());
  } catch (err) {
    next(err);
  }
}

export function searchSlots(req, res, next) {
  try {
    return ok(res, service.searchSlots(req.query));
  } catch (err) {
    next(err);
  }
}

export function listLessons(req, res, next) {
  try {
    return ok(res, service.listLessons(req.query, req.user));
  } catch (err) {
    next(err);
  }
}

export function getLesson(req, res, next) {
  try {
    return ok(res, service.getLesson(Number(req.params.id), req.user));
  } catch (err) {
    next(err);
  }
}

export function bookLesson(req, res, next) {
  try {
    return created(res, service.bookLesson(req.body, req.user));
  } catch (err) {
    next(err);
  }
}

export function rescheduleLesson(req, res, next) {
  try {
    return ok(res, service.rescheduleLesson(Number(req.params.id), req.body, req.user));
  } catch (err) {
    next(err);
  }
}

export function cancelLesson(req, res, next) {
  try {
    return ok(res, service.cancelLesson(Number(req.params.id), req.body, req.user));
  } catch (err) {
    next(err);
  }
}

export function updateLessonStatus(req, res, next) {
  try {
    return ok(res, service.updateLessonStatus(Number(req.params.id), req.body, req.user));
  } catch (err) {
    next(err);
  }
}

export function getDailyBoard(req, res, next) {
  try {
    const todayIst = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
    return ok(res, service.getDailyBoard(req.query.date || todayIst));
  } catch (err) {
    next(err);
  }
}

export function markInstructorSick(req, res, next) {
  try {
    return ok(res, service.markInstructorSickAndReassign(Number(req.params.id), req.body, req.user));
  } catch (err) {
    next(err);
  }
}

export function reassignVehicle(req, res, next) {
  try {
    return ok(
      res,
      service.reassignLessonsForVehicle({
        vehicleId: Number(req.params.id),
        from: req.body.from,
        to: req.body.to,
        reason: req.body.reason,
        incidentId: req.body.incidentId ?? null,
        actorId: req.user.id,
      })
    );
  } catch (err) {
    next(err);
  }
}

export function getChangeLog(req, res, next) {
  try {
    const lessonId = req.query.lessonId ? Number(req.query.lessonId) : null;
    return ok(res, service.getChangeLog(lessonId));
  } catch (err) {
    next(err);
  }
}

export function getCountdown(req, res, next) {
  try {
    const learnerId = req.params.learnerId ? Number(req.params.learnerId) : null;
    return ok(res, service.getEnrollmentCountdown(learnerId, req.user));
  } catch (err) {
    next(err);
  }
}

export function listSimulators(_req, res, next) {
  try {
    return ok(res, service.listSimulators());
  } catch (err) {
    next(err);
  }
}

export function createSimulator(req, res, next) {
  try {
    return created(res, service.createSimulator(req.body));
  } catch (err) {
    next(err);
  }
}

export function toggleSimulator(req, res, next) {
  try {
    return ok(res, service.toggleSimulator(Number(req.params.id), req.body.isActive));
  } catch (err) {
    next(err);
  }
}

export function listClassSessions(req, res, next) {
  try {
    return ok(res, service.listClassSessions(req.query));
  } catch (err) {
    next(err);
  }
}

export function getClassSession(req, res, next) {
  try {
    return ok(res, service.getClassSession(Number(req.params.id)));
  } catch (err) {
    next(err);
  }
}

export function createClassSession(req, res, next) {
  try {
    return created(res, service.createClassSession(req.body));
  } catch (err) {
    next(err);
  }
}

export function markClassAttendance(req, res, next) {
  try {
    return ok(res, service.markClassAttendance(Number(req.params.id), req.body.records));
  } catch (err) {
    next(err);
  }
}

