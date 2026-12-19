import { apiFetch } from '../../app/api/http.js';

export const fetchReportSummary = ({ from, to } = {}) => {
  const qs = from && to ? `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}` : '';
  return apiFetch(`/reports/summary${qs}`);
};
export const fetchReportShares = () => apiFetch('/reports/shares');
export const createReportShare = (payload) =>
  apiFetch('/reports/shares', { method: 'POST', body: payload });
export const fetchSharedReport = (token) => apiFetch(`/reports/shared/${token}`);
