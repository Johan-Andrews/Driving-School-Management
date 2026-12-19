import { apiFetch } from '../../app/api/http.js';

export const fetchPublicCourses = () => apiFetch('/enquiries/courses');
export const fetchPublicReviews = () => apiFetch('/reviews/public');
export const submitPublicEnquiry = (payload) =>
  apiFetch('/enquiries/public', { method: 'POST', body: payload });
