import { z } from 'zod';

export const LICENCE_STAGES = [
  'documents_pending',
  'documents_collected',
  'll_applied',
  'll_test_booked',
  'll_issued',
  'dl_test_booked',
  'dl_test_failed',
  'dl_test_passed',
  'dl_issued',
  'll_expired',
  'closed',
];

export const listApplicationsSchema = z.object({
  stage: z.enum(LICENCE_STAGES).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(200).optional().default(100),
});

export const createApplicationSchema = z.object({
  learnerId: z.coerce.number().int().positive(),
  enrollmentId: z.coerce.number().int().positive().optional().nullable(),
  stage: z.enum(LICENCE_STAGES).optional().default('documents_pending'),
  rtoOffice: z.string().trim().max(100).optional().default('Pune RTO'),
  applicationNo: z.string().trim().max(80).optional().nullable(),
  llNumber: z.string().trim().max(80).optional().nullable(),
  llIssuedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')).nullable(),
  dlNumber: z.string().trim().max(80).optional().nullable(),
  dlIssuedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')).nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const updateApplicationSchema = z.object({
  stage: z.enum(LICENCE_STAGES).optional(),
  stageNote: z.string().trim().max(300).optional().nullable(),
  rtoOffice: z.string().trim().max(100).optional().nullable(),
  applicationNo: z.string().trim().max(80).optional().nullable(),
  llNumber: z.string().trim().max(80).optional().nullable(),
  llIssuedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')).nullable(),
  dlNumber: z.string().trim().max(80).optional().nullable(),
  dlIssuedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')).nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const createAppointmentSchema = z.object({
  apptType: z.enum(['ll_test', 'dl_test']),
  scheduledAt: z.string().min(10),
  bookingRef: z.string().trim().max(80).optional().nullable(),
  feePaise: z.coerce.number().int().min(0).optional().nullable(),
});

export const appointmentResultSchema = z.object({
  status: z.enum(['attended', 'passed', 'failed', 'no_show', 'rescheduled', 'cancelled']),
  failReason: z.string().trim().max(300).optional().nullable(),
});
