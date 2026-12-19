import { apiFetch, apiFetchRaw } from '../../app/api/http.js';

export function fetchEnrollments(params = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== '' && v != null) qs.set(k, v);
  }
  const q = qs.toString();
  return apiFetchRaw(`/enrollments${q ? `?${q}` : ''}`);
}

export const createEnrollment = (payload) => apiFetch('/enrollments', { method: 'POST', body: payload });
export const fetchCourses = () => apiFetch('/enquiries/courses');
export const searchLearners = (q) => apiFetchRaw(`/learners?q=${encodeURIComponent(q || '')}&pageSize=30`);
