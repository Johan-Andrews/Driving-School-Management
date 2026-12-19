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
