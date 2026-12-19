import { apiFetch } from '../../app/api/http.js';

export const fetchSkills = (vehicleType) =>
  apiFetch(`/progress/skills${vehicleType ? `?vehicleType=${vehicleType}` : ''}`);

export const fetchAccessibleLearners = () => apiFetch('/progress/learners');

export const fetchLearnerProgress = (learnerId) =>
  apiFetch(`/progress/learners/${learnerId}`);

export const fetchPendingNotes = () => apiFetch('/progress/pending-notes');

export const saveLessonNote = (lessonId, body) =>
  apiFetch(`/progress/lessons/${lessonId}/note`, { method: 'PUT', body });

export const fetchHandover = (instructorId) =>
  apiFetch(`/progress/handover/${instructorId}`);

export const fetchInstructorsList = () => apiFetch('/instructors');

