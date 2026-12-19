import { z } from 'zod';

export const createVehicleSchema = z.object({
  fleetNo: z.string().min(1),
  registrationNo: z.string().min(1),
  vehicleType: z.enum(['scooter', 'car']),
  make: z.string().optional(),
  model: z.string().optional(),
  transmission: z.enum(['manual', 'automatic']).optional(),
  fuelType: z.enum(['petrol', 'diesel', 'cng', 'electric']).optional(),
  isDualControl: z.boolean().default(false),
  odometerKm: z.number().int().nonnegative().optional(),
});

export const createIncidentSchema = z.object({
  kind: z.enum(['breakdown', 'accident', 'other']).default('breakdown'),
  description: z.string().optional(),
});

export const resolveIncidentSchema = z.object({
  resolvedAt: z.string().datetime().optional(),
});

export const createVehicleDocumentSchema = z.object({
  docType: z.enum(['rc', 'insurance', 'puc', 'fitness', 'permit', 'other']),
  docNumber: z.string().optional(),
  provider: z.string().optional(),
  issuedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  costPaise: z.number().int().nonnegative().optional(),
  fileUrl: z.string().optional(),
});

export const createMaintenanceSchema = z.object({
  kind: z.enum(['service', 'repair', 'tyres', 'inspection', 'other']),
  status: z.enum(['scheduled', 'in_progress', 'done', 'cancelled']).default('scheduled'),
  scheduledOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  performedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  odometerKm: z.number().int().nonnegative().optional(),
  vendor: z.string().optional(),
  description: z.string().optional(),
  costPaise: z.number().int().nonnegative().optional(),
  nextDueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  nextDueKm: z.number().int().nonnegative().optional(),
});

export const createFineSchema = z.object({
  challanNo: z.string().optional(),
  offence: z.string().optional(),
  location: z.string().optional(),
  offenceAt: z.string(),
  amountPaise: z.number().int().nonnegative(),
  dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  notes: z.string().optional(),
});

export const updateFineSchema = z.object({
  status: z.enum(['received', 'attributed', 'paid', 'disputed', 'waived']),
  lessonId: z.number().int().positive().optional(),
  driverUserId: z.number().int().positive().optional(),
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  paidBy: z.string().optional(),
  recoveredFromInstructor: z.boolean().optional(),
});

export const createFuelSchema = z.object({
  filledAt: z.string(),
  litres: z.number().positive(),
  costPaise: z.number().int().nonnegative(),
  odometerKm: z.number().int().nonnegative().optional(),
});
