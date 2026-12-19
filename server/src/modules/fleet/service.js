import { badRequest, conflict, notFound } from '../../shared/errors.js';
import * as repo from './repo.js';

export function listVehicles() {
  return repo.listVehicles();
}

export function createVehicle(input) {
  const vehicle = repo.getVehicleByRegistration?.(input.registrationNo);
  if (vehicle) throw conflict('Vehicle already exists');
  return repo.createVehicle(input);
}

export function reportIncident(vehicleId, input, actor) {
  if (!repo.getVehicle(vehicleId)) throw notFound('Vehicle not found');

  const vehicle = repo.createBreakdownIncident(vehicleId, input, actor?.id);

  if (input.kind === 'breakdown') {
    // Scheduling owns reassignment and will implement this public contract.
    import('../scheduling/public.js')
      .then((module) => {
        if (typeof module.reassignLessonsForVehicle === 'function') {
          module.reassignLessonsForVehicle({
            vehicleId,
            from: new Date().toISOString(),
            to: '9999-12-31T23:59:59Z',
            reason: input.description || 'Vehicle breakdown',
            incidentId: null,
            actorId: actor?.id,
          });
        }
      })
      .catch(() => {});
  }

  return vehicle;
}

export function createVehicleDocument(vehicleId, input, actor) {
  if (!repo.getVehicle(vehicleId)) throw notFound('Vehicle not found');
  return repo.createVehicleDocument(vehicleId, input, actor?.id);
}

export function listVehicleDocuments(vehicleId) {
  if (!repo.getVehicle(vehicleId)) throw notFound('Vehicle not found');
  return repo.listVehicleDocuments(vehicleId);
}

export function createMaintenance(vehicleId, input, actor) {
  if (!repo.getVehicle(vehicleId)) throw notFound('Vehicle not found');
  return repo.createMaintenance(vehicleId, input, actor?.id);
}

export function listMaintenance(vehicleId) {
  if (!repo.getVehicle(vehicleId)) throw notFound('Vehicle not found');
  return repo.listMaintenance(vehicleId);
}

export function createFuelLog(vehicleId, input, actor) {
  if (!repo.getVehicle(vehicleId)) throw notFound('Vehicle not found');
  return repo.createFuelLog(vehicleId, input, actor?.id);
}

export function listFuelLogs(vehicleId) {
  if (!repo.getVehicle(vehicleId)) throw notFound('Vehicle not found');
  return repo.listFuelLogs(vehicleId);
}

export function createFine(vehicleId, input) {
  if (!repo.getVehicle(vehicleId)) throw notFound('Vehicle not found');
  return repo.createFine(vehicleId, input);
}

export function listFines(vehicleId) {
  if (vehicleId && !repo.getVehicle(vehicleId)) throw notFound('Vehicle not found');
  return repo.listFines(vehicleId);
}

export function listFineSuspects(fineId) {
  if (!repo.getFine(fineId)) throw notFound('Fine not found');
  return repo.listFineSuspects(fineId);
}

export function updateFine(fineId, input) {
  if (!repo.getFine(fineId)) throw notFound('Fine not found');
  return repo.updateFine(fineId, input);
}

export function listVehicleAlerts() {
  return repo.listVehicleAlerts();
}

export function listRunningCost() {
  return repo.listRunningCost();
}

export function listReliability() {
  return repo.listReliability();
}

export function resolveIncident(vehicleId, incidentId, input) {
  if (!repo.getVehicle(vehicleId)) throw notFound('Vehicle not found');
  repo.resolveIncident(vehicleId, incidentId, input.resolvedAt);
  return repo.getVehicle(vehicleId);
}
