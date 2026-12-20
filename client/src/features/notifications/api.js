import { apiFetch, apiFetchRaw } from '../../app/api/http.js';

function toQuery(params = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== '' && v != null) qs.set(k, v);
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

// Authenticated user inbox & two-way messaging
export const fetchInbox = (params = {}) => apiFetchRaw(`/notifications/inbox${toQuery(params)}`);
export const fetchSentNotifications = (params = {}) => apiFetchRaw(`/notifications/sent${toQuery(params)}`);
export const fetchUnreadCount = () => apiFetch('/notifications/inbox/unread-count');
export const markInboxRead = (id) => apiFetch(`/notifications/inbox/${id}/read`, { method: 'PATCH' });
export const markAllInboxRead = () => apiFetch('/notifications/inbox/read-all', { method: 'POST' });
export const replyToNotification = (id, message) =>
  apiFetch(`/notifications/${id}/reply`, { method: 'POST', body: { message } });

// Owner, Office Staff & Instructor sending
export const fetchRecipients = (params = {}) => apiFetch(`/notifications/recipients${toQuery(params)}`);
export const sendNotification = (payload) =>
  apiFetch('/notifications/send', { method: 'POST', body: payload });

// Owner global management
export const fetchProviderStatus = () => apiFetch('/notifications/providers/status');
export const fetchNotifications = (params = {}) => apiFetchRaw(`/notifications${toQuery(params)}`);
export const fetchTemplates = () => apiFetch('/notifications/templates');
export const saveTemplate = (payload) => apiFetch('/notifications/templates', { method: 'PUT', body: payload });
export const runReminderJobs = () => apiFetch('/notifications/run-jobs', { method: 'POST' });
export const dispatchQueued = () => apiFetch('/notifications/dispatch', { method: 'POST' });
export const retryNotification = (id) => apiFetch(`/notifications/${id}/retry`, { method: 'POST' });
export const cancelNotification = (id) => apiFetch(`/notifications/${id}/cancel`, { method: 'POST' });
