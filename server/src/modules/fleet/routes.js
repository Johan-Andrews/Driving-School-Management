import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import { created, ok } from '../../shared/respond.js';
import {
  createVehicleSchema,
  createIncidentSchema,
  resolveIncidentSchema,
  createVehicleDocumentSchema,
  createMaintenanceSchema,
  createFuelSchema,
  createFineSchema,
  updateFineSchema,
} from './schema.js';
import * as service from './service.js';

export const router = Router();

router.get('/vehicles', requireAuth, requireRole('owner', 'office_staff', 'instructor'), (req, res) => {
  return ok(res, service.listVehicles());
});

router.patch('/vehicles/:id/unretire', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  return ok(res, service.unretireVehicle(Number(req.params.id)));
});

router.delete('/vehicles/:id', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  if (req.query.hard === 'true') {
    return ok(res, service.deleteVehicle(Number(req.params.id)));
  }
  return ok(res, service.retireVehicle(Number(req.params.id)));
});

router.post('/vehicles', requireAuth, requireRole('owner', 'office_staff'), validate(createVehicleSchema), (req, res) => {
  return created(res, service.createVehicle(req.body));
});

router.post('/vehicles/:id/incidents', requireAuth, requireRole('owner', 'office_staff', 'instructor'), validate(createIncidentSchema), async (req, res, next) => {
  try {
    return created(res, await service.reportIncident(Number(req.params.id), req.body, req.user));
  } catch (error) {
    return next(error);
  }
});

router.post('/vehicles/:vehicleId/incidents/:incidentId/resolve', requireAuth, requireRole('owner', 'office_staff'), validate(resolveIncidentSchema), (req, res) => {
  return ok(res, service.resolveIncident(Number(req.params.vehicleId), Number(req.params.incidentId), req.body));
});

router.get('/vehicles/:vehicleId/documents', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  return ok(res, service.listVehicleDocuments(Number(req.params.vehicleId)));
});

router.post('/vehicles/:vehicleId/documents', requireAuth, requireRole('owner', 'office_staff'), validate(createVehicleDocumentSchema), (req, res) => {
  return created(res, service.createVehicleDocument(Number(req.params.vehicleId), req.body, req.user));
});

router.get('/vehicles/:vehicleId/maintenance', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  return ok(res, service.listMaintenance(Number(req.params.vehicleId)));
});

router.post('/vehicles/:vehicleId/maintenance', requireAuth, requireRole('owner', 'office_staff'), validate(createMaintenanceSchema), (req, res) => {
  return created(res, service.createMaintenance(Number(req.params.vehicleId), req.body, req.user));
});

router.get('/vehicles/:vehicleId/fuel', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  return ok(res, service.listFuelLogs(Number(req.params.vehicleId)));
});

router.post('/vehicles/:vehicleId/fuel', requireAuth, requireRole('owner', 'office_staff'), validate(createFuelSchema), (req, res) => {
  return created(res, service.createFuelLog(Number(req.params.vehicleId), req.body, req.user));
});

router.get('/fines', requireAuth, requireRole('owner', 'office_staff'), (_req, res) => {
  return ok(res, service.listFines());
});

router.post('/vehicles/:vehicleId/fines', requireAuth, requireRole('owner', 'office_staff'), validate(createFineSchema), (req, res) => {
  return created(res, service.createFine(Number(req.params.vehicleId), req.body));
});

router.get('/vehicles/:vehicleId/fines', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  return ok(res, service.listFines(Number(req.params.vehicleId)));
});

router.get('/fines/:fineId/suspects', requireAuth, requireRole('owner', 'office_staff'), (req, res) => {
  return ok(res, service.listFineSuspects(Number(req.params.fineId)));
});

router.patch('/fines/:fineId/status', requireAuth, requireRole('owner', 'office_staff'), validate(updateFineSchema), (req, res) => {
  return ok(res, service.updateFine(Number(req.params.fineId), req.body));
});

router.get('/alerts', requireAuth, requireRole('owner', 'office_staff'), (_req, res) => {
  return ok(res, service.listVehicleAlerts());
});

router.get('/reports/running-cost', requireAuth, requireRole('owner', 'office_staff'), (_req, res) => {
  return ok(res, service.listRunningCost());
});

router.get('/reports/reliability', requireAuth, requireRole('owner', 'office_staff'), (_req, res) => {
  return ok(res, service.listReliability());
});
