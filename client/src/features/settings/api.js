import { apiFetch } from '../../app/api/http.js';

export const fetchSettings = () => apiFetch('/settings');
export const updateSetting = (key, payload) => apiFetch(`/settings/${encodeURIComponent(key)}`, { method: 'PUT', body: payload });
export const fetchAdminCourses = () => apiFetch('/settings/courses');
export const createCourse = (payload) => apiFetch('/settings/courses', { method: 'POST', body: payload });
export const updateCourse = (id, payload) => apiFetch(`/settings/courses/${id}`, { method: 'PATCH', body: payload });
