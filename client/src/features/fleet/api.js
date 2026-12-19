import { apiFetch } from '../../app/api/http.js';

export function listVehicles() {
  return apiFetch('/fleet/vehicles');
}

export function createVehicle(body) {
  return apiFetch('/fleet/vehicles', { method: 'POST', body });
}

export function unretireVehicle(vehicleId) {
  return apiFetch(`/fleet/vehicles/${vehicleId}/unretire`, { method: 'PATCH' });
}

export function deleteVehicle(vehicleId) {
  return apiFetch(`/fleet/vehicles/${vehicleId}?hard=true`, { method: 'DELETE' });
}

export function retireVehicle(vehicleId) {
  return apiFetch(`/fleet/vehicles/${vehicleId}`, { method: 'DELETE' });
}

export function reportBreakdown(vehicleId, description) {
  return apiFetch(`/fleet/vehicles/${vehicleId}/incidents`, {
    method: 'POST',
    body: { kind: 'breakdown', description },
  });
}

export function createVehicleDocument(vehicleId, body) {
  return apiFetch(`/fleet/vehicles/${vehicleId}/documents`, { method: 'POST', body });
}

export function createMaintenance(vehicleId, body) {
  return apiFetch(`/fleet/vehicles/${vehicleId}/maintenance`, { method: 'POST', body });
}

export function createFuelLog(vehicleId, body) {
  return apiFetch(`/fleet/vehicles/${vehicleId}/fuel`, { method: 'POST', body });
}

export function createFine(vehicleId, body) {
  return apiFetch(`/fleet/vehicles/${vehicleId}/fines`, { method: 'POST', body });
}

export function getFleetReports() {
  return Promise.all([
    apiFetch('/fleet/alerts'),
    apiFetch('/fleet/reports/running-cost'),
    apiFetch('/fleet/reports/reliability'),
  ]).then(([alerts, runningCost, reliability]) => ({ alerts, runningCost, reliability }));
}
