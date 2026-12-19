import * as repo from './repo.js';

export function getInstructor(id) {
  return repo.getInstructorById(id);
}

export function getInstructorByUserId(userId) {
  return repo.getInstructorByUserId(userId);
}

export function listActiveInstructors() {
  return repo.listInstructors({ activeOnly: true });
}

