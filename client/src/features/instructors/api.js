import { apiFetch } from '../../app/api/http.js';

export const fetchInstructors = (params = {}) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== ''));
  return apiFetch(`/instructors${qs.toString() ? `?${qs}` : ''}`);
};

export const fetchUnlinkedUsers = () => apiFetch('/instructors/unlinked-users');

export const createInstructor = (body) =>
  apiFetch('/instructors', { method: 'POST', body });

export const updateInstructor = (id, body) =>
  apiFetch(`/instructors/${id}`, { method: 'PATCH', body });

export const addShift = (id, body) =>
  apiFetch(`/instructors/${id}/shifts`, { method: 'POST', body });

export const deleteShift = (id, shiftId) =>
  apiFetch(`/instructors/${id}/shifts/${shiftId}`, { method: 'DELETE' });

export const fetchTimeOff = (params = {}) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== ''));
  return apiFetch(`/instructors/time-off${qs.toString() ? `?${qs}` : ''}`);
};

export const createTimeOff = (id, body) =>
  apiFetch(`/instructors/${id}/time-off`, { method: 'POST', body });

export const updateTimeOffStatus = (timeOffId, body) =>
  apiFetch(`/instructors/time-off/${timeOffId}`, { method: 'PATCH', body });

export const markInstructorSick = (id, body) =>
  apiFetch(`/scheduling/instructors/${id}/mark-sick`, { method: 'POST', body });

