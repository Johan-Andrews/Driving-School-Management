import { notFound } from '../../shared/errors.js';
import { recordAudit } from '../audit/public.js';
import * as repo from './repo.js';

export function listSettings() {
  return repo.listSettings();
}

export function updateSetting(key, { value, description }, actorId = null) {
  const prev = repo.getSetting(key);
  const updated = repo.upsertSetting(key, value, description);
  recordAudit({
    actorId,
    action: 'setting.updated',
    entityType: 'school_setting',
    entityId: null,
    changes: { key, from: prev?.value ?? null, to: value },
  });
  return updated;
}

export function listCourses() {
  return repo.listCourses();
}

export function createCourse(body, actorId = null) {
  const course = repo.createCourse({ ...body, isActive: body.isActive ? 1 : 0 });
  recordAudit({
    actorId,
    action: 'course.created',
    entityType: 'course',
    entityId: course.id,
    changes: { code: course.code, name: course.name, price_paise: course.price_paise },
  });
  return course;
}

export function updateCourse(id, body, actorId = null) {
  const existing = repo.getCourseById(id);
  if (!existing) throw notFound('Course not found');
  const updated = repo.updateCourse(id, body);
  recordAudit({
    actorId,
    action: 'course.updated',
    entityType: 'course',
    entityId: updated.id,
    changes: body,
  });
  return updated;
}
