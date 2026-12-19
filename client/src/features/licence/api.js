import { apiFetch, apiFetchRaw } from '../../app/api/http.js';

export function fetchApplications(params = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== '' && v != null) qs.set(k, v);
  }
  const q = qs.toString();
  return apiFetchRaw(`/licence${q ? `?${q}` : ''}`);
}

export const fetchApplication = (id) => apiFetch(`/licence/${id}`);
export const fetchLicenceAlerts = () => apiFetch('/licence/alerts');
export const createApplication = (payload) => apiFetch('/licence', { method: 'POST', body: payload });
export const updateApplication = (id, payload) => apiFetch(`/licence/${id}`, { method: 'PATCH', body: payload });
export const bookAppointment = (id, payload) =>
  apiFetch(`/licence/${id}/appointments`, { method: 'POST', body: payload });
export const recordAppointmentResult = (id, apptId, payload) =>
  apiFetch(`/licence/${id}/appointments/${apptId}/result`, { method: 'PATCH', body: payload });
export const fetchLearnersDropdown = () => apiFetchRaw('/learners?pageSize=50');
