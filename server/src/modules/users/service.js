import bcrypt from 'bcryptjs';
import { badRequest, notFound } from '../../shared/errors.js';
import { recordAudit } from '../audit/public.js';
import * as repo from './repo.js';

export function listUsers(query) {
  const page = Number(query.page || 1);
  const pageSize = Math.min(Number(query.pageSize || 25), 100);
  const offset = (page - 1) * pageSize;

  const { rows, total } = repo.listUsers({
    role: query.role,
    q: query.q,
    isActive: query.isActive,
    limit: pageSize,
    offset,
  });

  return { data: rows, meta: { page, pageSize, total } };
}

export function getUser(id) {
  const user = repo.getUserById(Number(id));
  if (!user) throw notFound('User not found');
  return user;
}

export function createUser({ role, fullName, idNumber = null, phone = null, email = null, password, actorId = null }) {
  if (!email && !phone) {
    throw badRequest('Either email or phone is required');
  }
  const passwordHash = password ? bcrypt.hashSync(password, 10) : null;
  const user = repo.insertUser({
    role,
    fullName,
    idNumber: idNumber || null,
    phone: phone || null,
    email: email || null,
    passwordHash,
    isActive: true,
  });

  recordAudit({
    actorId,
    action: 'user.created',
    entityType: 'user',
    entityId: user.id,
    changes: {
      role: user.role,
      full_name: user.full_name,
      id_number: user.id_number,
      email: user.email,
      phone: user.phone,
    },
  });

  return user;
}

export function updateUser(id, fields, actorId = null) {
  const existing = repo.getUserById(Number(id));
  if (!existing) throw notFound('User not found');

  const payload = { ...fields };
  if (fields.password) {
    payload.passwordHash = bcrypt.hashSync(fields.password, 10);
    delete payload.password;
  }

  const updated = repo.updateUser(Number(id), payload);

  const auditChanges = { ...fields };
  if (auditChanges.password) auditChanges.password = '[REDACTED]';
  recordAudit({
    actorId,
    action: 'user.updated',
    entityType: 'user',
    entityId: updated.id,
    changes: auditChanges,
  });

  return updated;
}

export function deleteUser(id, actorId = null) {
  const userId = Number(id);
  const existing = repo.getUserById(userId);
  if (!existing) throw notFound('User not found');
  if (actorId && userId === Number(actorId)) {
    throw badRequest('You cannot delete your own account');
  }

  const deleted = repo.softDeleteUser(userId);
  recordAudit({
    actorId,
    action: 'user.deleted',
    entityType: 'user',
    entityId: userId,
    changes: { full_name: existing.full_name, id_number: existing.id_number, deleted_at: deleted.deleted_at },
  });

  return deleted;
}

export function restoreUser(id, actorId = null) {
  const userId = Number(id);
  const existing = repo.getUserById(userId);
  if (!existing) throw notFound('User not found');

  const restored = repo.restoreUser(userId);
  recordAudit({
    actorId,
    action: 'user.restored',
    entityType: 'user',
    entityId: userId,
    changes: { full_name: existing.full_name, id_number: existing.id_number, deleted_at: null },
  });

  return restored;
}

export function listInstructors(query) {
  const page = Number(query.page || 1);
  const pageSize = Math.min(Number(query.pageSize || 50), 100);
  const offset = (page - 1) * pageSize;

  const { rows, total } = repo.listInstructors({
    q: query.q,
    isActive: query.isActive,
    limit: pageSize,
    offset,
  });

  return { data: rows, meta: { page, pageSize, total } };
}

export function getInstructorDetail(userId) {
  const detail = repo.getInstructorDetailByUserId(userId);
  if (!detail) throw notFound('Instructor not found');
  return detail;
}

/**
 * Allows Owner & Office Staff to create an instructor login account (writes only `users`).
 * Vehicle certifications & shifts live in Member B's `instructors` module.
 */
export function createInstructorAccount({ fullName, email = null, phone = null, password, actorId = null }) {
  const user = createUser({
    role: 'instructor',
    fullName,
    email,
    phone,
    password,
    actorId,
  });
  return {
    user,
    profileLinked: false,
    note: 'Instructor login created. Add vehicle certifications and shifts via Member B\'s instructors module.',
  };
}

export function deleteInstructorAccount(userId, actorId = null) {
  const id = Number(userId);
  const existing = repo.getUserById(id);
  if (!existing || existing.role !== 'instructor') {
    throw notFound('Instructor not found');
  }

  const result = repo.deleteOrDeactivateInstructor(id);
  recordAudit({
    actorId,
    action: result.deleted ? 'instructor.deleted' : 'instructor.deactivated',
    entityType: 'user',
    entityId: id,
    changes: { full_name: existing.full_name, ...result },
  });

  return result;
}
