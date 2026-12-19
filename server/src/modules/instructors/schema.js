import { z } from 'zod';

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const sqlDateTimeRegex = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const normalizeTime = (t) => (t.length === 5 ? `${t}:00` : t);

export const createInstructorSchema = z.object({
  // Either link an existing instructor user ID, or supply user details for Member A's createUser
  userId: z.number().int().positive().optional(),
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().min(8).max(20).optional(),
  email: z.string().email().optional(),
  password: z.string().min(6).max(100).optional(),
  employeeCode: z.string().max(40).optional(),
  gender: z.enum(['female', 'male', 'other']),
  licenceNumber: z.string().max(60).optional(),
  licenceExpiresOn: z.string().regex(dateRegex, 'Use YYYY-MM-DD').optional().nullable(),
  hiredOn: z.string().regex(dateRegex, 'Use YYYY-MM-DD').optional().nullable(),
  vehicleTypes: z.array(z.enum(['scooter', 'car'])).min(1).default(['car']),
});

export const updateInstructorSchema = z.object({
  employeeCode: z.string().max(40).optional().nullable(),
  gender: z.enum(['female', 'male', 'other']).optional(),
  licenceNumber: z.string().max(60).optional().nullable(),
  licenceExpiresOn: z.string().regex(dateRegex, 'Use YYYY-MM-DD').optional().nullable(),
  hiredOn: z.string().regex(dateRegex, 'Use YYYY-MM-DD').optional().nullable(),
  isActive: z.boolean().optional(),
  vehicleTypes: z.array(z.enum(['scooter', 'car'])).min(1).optional(),
});

export const createShiftSchema = z
  .object({
    weekday: z.number().int().min(1).max(7),
    startTime: z.string().regex(timeRegex, 'Use HH:MM or HH:MM:SS').transform(normalizeTime),
    endTime: z.string().regex(timeRegex, 'Use HH:MM or HH:MM:SS').transform(normalizeTime),
    label: z.string().max(60).optional().nullable(),
  })
  .refine((v) => v.startTime < v.endTime, { message: 'startTime must be before endTime' })
  .refine((v) => v.startTime >= '06:00:00' && v.endTime <= '20:00:00', {
    message: 'Shifts must be within 06:00–20:00 IST',
  });

export const replaceShiftsSchema = z.object({
  shifts: z.array(createShiftSchema).min(0),
});

export const createTimeOffSchema = z
  .object({
    kind: z.enum(['leave', 'sick', 'training', 'other']).default('leave'),
    startAt: z.string().regex(sqlDateTimeRegex, 'Use UTC YYYY-MM-DD HH:MM:SS'),
    endAt: z.string().regex(sqlDateTimeRegex, 'Use UTC YYYY-MM-DD HH:MM:SS'),
    status: z.enum(['pending', 'approved', 'rejected']).default('approved'),
    reason: z.string().max(250).optional().nullable(),
  })
  .refine((v) => v.endAt > v.startAt, { message: 'endAt must be after startAt' });

export const updateTimeOffStatusSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected']),
  reason: z.string().max(250).optional().nullable(),
});

