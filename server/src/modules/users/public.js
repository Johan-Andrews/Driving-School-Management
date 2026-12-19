import { createUser as createUserSvc, getUser as getUserSvc } from './service.js';

/**
 * Cross-module contract (AGENTS.md section 7):
 * Used by B (creating instructors) and D.
 */
export function createUser({ role, fullName, phone, email, password }) {
  return createUserSvc({ role, fullName, phone, email, password, actorId: null });
}

export function getUserById(id) {
  return getUserSvc(id);
}
