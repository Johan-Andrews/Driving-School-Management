import { apiFetch, apiFetchRaw } from '../../app/api/http.js';

export function fetchLearners(params = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== '' && v != null) qs.set(k, v);
  }
  const q = qs.toString();
  return apiFetchRaw(`/learners${q ? `?${q}` : ''}`);
}

export const fetchLearner = (id) => apiFetch(`/learners/${id}`);
export const fetchLearnerHistory = (id) => apiFetch(`/learners/${id}/history`);
export const createLearner = (payload) => apiFetch('/learners', { method: 'POST', body: payload });
export const updateLearner = (id, payload) => apiFetch(`/learners/${id}`, { method: 'PATCH', body: payload });
export const deleteLearner = (id) => apiFetch(`/learners/${id}`, { method: 'DELETE' });
export const uploadLearnerDoc = (id, payload) =>
  apiFetch(`/learners/${id}/documents`, { method: 'POST', body: payload });
export const verifyLearnerDoc = (learnerId, docId) =>
  apiFetch(`/learners/${learnerId}/documents/${docId}/verify`, { method: 'PATCH' });
export const deleteLearnerDoc = (learnerId, docId) =>
  apiFetch(`/learners/${learnerId}/documents/${docId}`, { method: 'DELETE' });
export const linkLearnerGuardian = (id, payload) =>
  apiFetch(`/learners/${id}/guardians`, { method: 'POST', body: payload });
export const unlinkLearnerGuardian = (learnerId, guardianId) =>
  apiFetch(`/learners/${learnerId}/guardians/${guardianId}`, { method: 'DELETE' });
