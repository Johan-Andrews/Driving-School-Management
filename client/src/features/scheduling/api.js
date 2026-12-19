import { apiFetch } from '../../app/api/http.js';

const toQuery = (params = {}) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  return qs.toString() ? `?${qs}` : '';
};

export const fetchSchedulingMeta = () => apiFetch('/scheduling/meta');

export const searchSlots = (params) => apiFetch(`/scheduling/slots${toQuery(params)}`);

export const fetchLessons = (params = {}) => apiFetch(`/scheduling/lessons${toQuery(params)}`);

export const bookLesson = (body) =>
  apiFetch('/scheduling/lessons', { method: 'POST', body });

export const rescheduleLesson = (id, body) =>
  apiFetch(`/scheduling/lessons/${id}/reschedule`, { method: 'PATCH', body });

export const cancelLesson = (id, body = {}) =>
  apiFetch(`/scheduling/lessons/${id}/cancel`, { method: 'POST', body });

export const updateLessonStatus = (id, status) =>
  apiFetch(`/scheduling/lessons/${id}/status`, { method: 'PATCH', body: { status } });

export const fetchDailyBoard = (date) =>
  apiFetch(`/scheduling/daily-board${toQuery({ date })}`);

export const fetchChangeLog = (lessonId) =>
  apiFetch(`/scheduling/change-log${toQuery({ lessonId })}`);

export const fetchCountdown = (learnerId) =>
  apiFetch(`/scheduling/countdown/${learnerId}`);

export const markInstructorSick = (id, body) =>
  apiFetch(`/scheduling/instructors/${id}/mark-sick`, { method: 'POST', body });

export const reassignVehicle = (id, body) =>
  apiFetch(`/scheduling/vehicles/${id}/reassign`, { method: 'POST', body });

export const fetchSimulators = () => apiFetch('/scheduling/simulators');

export const createSimulator = (body) =>
  apiFetch('/scheduling/simulators', { method: 'POST', body });

export const toggleSimulator = (id, isActive) =>
  apiFetch(`/scheduling/simulators/${id}`, { method: 'PATCH', body: { isActive } });

export const fetchClasses = () => apiFetch('/scheduling/classes');

export const fetchClassDetail = (id) => apiFetch(`/scheduling/classes/${id}`);

export const createClassSession = (body) =>
  apiFetch('/scheduling/classes', { method: 'POST', body });

export const markClassAttendance = (id, records) =>
  apiFetch(`/scheduling/classes/${id}/attendance`, { method: 'POST', body: { records } });

