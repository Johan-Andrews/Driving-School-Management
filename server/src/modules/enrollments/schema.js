import { z } from 'zod';

const statuses = ['pending', 'active', 'paused', 'completed', 'cancelled', 'expired'];

export const listEnrollmentsSchema = z.object({
  learnerId: z.coerce.number().int().positive().optional(),
  status: z.enum(statuses).optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(100).optional().default(25),
});

export const createEnrollmentSchema = z.object({
  learnerId: z.coerce.number().int().positive(),
  courseId: z.coerce.number().int().positive(),
  status: z.enum(['pending', 'active']).optional().default('active'),
  discountPaise: z.coerce.number().int().min(0).optional().default(0),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')).nullable(),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')).nullable(),
  primaryInstructorId: z.coerce.number().int().positive().optional().nullable(),
  pickupRequired: z.boolean().optional().default(false),
  pickupAddress: z.string().trim().max(200).optional().nullable(),
  termsVersion: z.string().trim().max(20).optional().default('v1'),
  signatureDataUrl: z.string().min(20).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  // Optional payment schedule passed to Member C's createInvoiceForEnrollment
  schedule: z.array(z.any()).optional(),
});

export const updateEnrollmentSchema = z.object({
  status: z.enum(statuses).optional(),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')).nullable(),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')).nullable(),
  primaryInstructorId: z.coerce.number().int().positive().optional().nullable(),
  pickupRequired: z.boolean().optional(),
  pickupAddress: z.string().trim().max(200).optional().nullable(),
  signatureDataUrl: z.string().min(20).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});
