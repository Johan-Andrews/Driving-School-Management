import { conflict, notFound } from '../../shared/errors.js';
import * as repo from './repo.js';

export function listVehicles() {
  return repo.listVehicles();
}

export function createVehicle(input) {
  const vehicle = repo.getVehicleByRegistration?.(input.registrationNo);
  if (vehicle) throw conflict('Vehicle already exists');
  return repo.createVehicle(input);
}

export function deleteVehicle(vehicleId) {
  if (!repo.getVehicle(vehicleId)) throw notFound('Vehicle not found');
  return repo.deleteVehicle(vehicleId);
}

export function unretireVehicle(vehicleId) {
  if (!repo.getVehicle(vehicleId)) throw notFound('Vehicle not found');
  return repo.unretireVehicle(vehicleId);
}

export function retireVehicle(vehicleId) {
  if (!repo.getVehicle(vehicleId)) throw notFound('Vehicle not found');
  return repo.retireVehicle(vehicleId);
}

export async function reportIncident(vehicleId, input, actor) {
  if (!repo.getVehicle(vehicleId)) throw notFound('Vehicle not found');

  const vehicle = repo.createBreakdownIncident(vehicleId, input, actor?.id);

  if (input.kind === 'breakdown') {
    const scheduling = await import('../scheduling/public.js');
    if (typeof scheduling.reassignLessonsForVehicle !== 'function') {
      throw new Error('Scheduling reassignment contract is unavailable');
    }
    scheduling.reassignLessonsForVehicle({
      vehicleId,
      from: vehicle.incidentStartedAt,
      to: null,
      reason: input.description || 'Vehicle breakdown',
      incidentId: vehicle.incidentId,
      actorId: actor?.id,
    });
  }

  const { incidentId, incidentStartedAt, ...vehicleStatus } = vehicle;
  return vehicleStatus;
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
