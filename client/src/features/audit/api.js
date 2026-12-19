import { apiFetchRaw } from '../../app/api/http.js';

export function fetchAuditLogs(params = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== '' && v != null) qs.set(k, v);
  }
  const q = qs.toString();
  return apiFetchRaw(`/audit${q ? `?${q}` : ''}`);
}
