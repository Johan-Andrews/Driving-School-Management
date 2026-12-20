import { apiFetch, apiFetchRaw } from '../../app/api/http.js';

export const fetchCourses = () => apiFetch('/enquiries/courses');
export const fetchEnquiryStats = () => apiFetch('/enquiries/stats');

export function fetchEnquiries(params = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== '' && v != null) qs.set(k, v);
  }
  const q = qs.toString();
  return apiFetchRaw(`/enquiries${q ? `?${q}` : ''}`);
}

export const fetchEnquiry = (id) => apiFetch(`/enquiries/${id}`);
export const createEnquiry = (payload) => apiFetch('/enquiries', { method: 'POST', body: payload });
export const updateEnquiry = (id, payload) => apiFetch(`/enquiries/${id}`, { method: 'PATCH', body: payload });
export const addEnquiryNote = (id, note) => apiFetch(`/enquiries/${id}/notes`, { method: 'POST', body: { note } });
export const convertEnquiry = (id, payload) =>
  apiFetch(`/enquiries/${id}/convert`, { method: 'POST', body: payload });
