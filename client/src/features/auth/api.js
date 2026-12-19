import { apiFetch } from '../../app/api/http.js';

export const fetchDashboard = () => apiFetch('/learners/dashboard');
