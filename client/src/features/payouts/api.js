import { apiFetch } from '../../app/api/http.js';

export function calculatePayout(body) {
  return apiFetch('/payouts/calculate', { method: 'POST', body });
}

export function upsertPayRate(body) {
  return apiFetch('/payouts/rates', { method: 'POST', body });
}

export function setPayoutStatus(payoutId, status) {
  return apiFetch(`/payouts/${payoutId}/status`, { method: 'PATCH', body: { status } });
}

export function listPayRates(instructorId) {
  const query = instructorId ? `?instructorId=${encodeURIComponent(instructorId)}` : '';
  return apiFetch(`/payouts/rates${query}`);
}
