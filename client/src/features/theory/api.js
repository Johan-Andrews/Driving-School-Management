import { apiFetch } from '../../app/api/http.js';

export const startPracticeTest = (payload) =>
  apiFetch('/theory/attempts/start', { method: 'POST', body: payload });

export const submitPracticeTest = (attemptId, answers) =>
  apiFetch(`/theory/attempts/${attemptId}/submit`, { method: 'POST', body: { answers } });

export const fetchMyAttempts = () => apiFetch('/theory/attempts/mine');
export const fetchQuestions = (params = '') => apiFetch(`/theory/questions${params}`);
export const createQuestion = (payload) =>
  apiFetch('/theory/questions', { method: 'POST', body: payload });
export const toggleQuestion = (id, isActive) =>
  apiFetch(`/theory/questions/${id}`, { method: 'PATCH', body: { isActive } });
export const fetchReadinessRoster = () => apiFetch('/theory/readiness');
