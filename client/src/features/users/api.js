import { apiFetch, apiFetchRaw } from '../../app/api/http.js';

export function fetchUsers(params = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== '' && v != null) qs.set(k, v);
  }
  const q = qs.toString();
  return apiFetchRaw(`/users${q ? `?${q}` : ''}`);
}

export const createUser = (payload) => apiFetch('/users', { method: 'POST', body: payload });
export const updateUser = (id, payload) => apiFetch(`/users/${id}`, { method: 'PATCH', body: payload });
export const deleteUser = (id) => apiFetch(`/users/${id}`, { method: 'DELETE' });
export const restoreUser = (id) => apiFetch(`/users/${id}/restore`, { method: 'POST' });

export function fetchInstructors(params = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== '' && v != null) qs.set(k, v);
  }
  const q = qs.toString();
  return apiFetchRaw(`/users/instructors${q ? `?${q}` : ''}`);
}

export const fetchInstructorDetail = (userId) => apiFetch(`/users/instructors/${userId}`);
export const createInstructor = (payload) => apiFetch('/users/instructors', { method: 'POST', body: payload });
export const deleteInstructor = (userId) => apiFetch(`/users/instructors/${userId}`, { method: 'DELETE' });
