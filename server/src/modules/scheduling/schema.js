import { z } from 'zod';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const sqlDateTimeRegex = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

export const slotSearchSchema = z.object({
  date: z.string().regex(dateRegex, 'Use YYYY-MM-DD (IST)'),
  vehicleType: z.enum(['car', 'scooter']).default('car'),
  kind: z.enum(['driving', 'refresher', 'trial', 'simulator']).default('driving'),
  durationMinutes: z.coerce.number().int().min(15).max(120).optional(),
  prefersFemale: z.enum(['true', 'false']).optional(),
  strictFemale: z.enum(['true', 'false']).optional(),
  pickupRequired: z.enum(['true', 'false']).optional(),
  instructorId: z.coerce.number().int().positive().optional(),
});

export const createLessonSchema = z
  .object({
    learnerId: z.number().int().positive().optional(),
    enrollmentId: z.number().int().positive().nullable().optional(),
    kind: z.enum(['trial', 'driving', 'refresher', 'simulator', 'test_day']).default('driving'),
    instructorId: z.number().int().positive().nullable().optional(),
    vehicleId: z.number().int().positive().nullable().optional(),
    simulatorStationId: z.number().int().positive().nullable().optional(),
    startAt: z.string().regex(sqlDateTimeRegex, 'Use UTC YYYY-MM-DD HH:MM:SS'),
    endAt: z.string().regex(sqlDateTimeRegex, 'Use UTC YYYY-MM-DD HH:MM:SS'),
    pickupRequired: z.boolean().default(false),
    pickupAddress: z.string().max(250).nullable().optional(),
    pickupLat: z.number().nullable().optional(),
    pickupLng: z.number().nullable().optional(),
  })
  .refine((v) => v.endAt > v.startAt, { message: 'endAt must be after startAt' });

export const rescheduleLessonSchema = z
  .object({
    startAt: z.string().regex(sqlDateTimeRegex, 'Use UTC YYYY-MM-DD HH:MM:SS').optional(),
    endAt: z.string().regex(sqlDateTimeRegex, 'Use UTC YYYY-MM-DD HH:MM:SS').optional(),
    instructorId: z.number().int().positive().nullable().optional(),
    vehicleId: z.number().int().positive().nullable().optional(),
    simulatorStationId: z.number().int().positive().nullable().optional(),
    pickupRequired: z.boolean().optional(),
    pickupAddress: z.string().max(250).nullable().optional(),
    reason: z.string().max(250).optional(),
  })
  .refine((v) => !v.startAt || !v.endAt || v.endAt > v.startAt, {
    message: 'endAt must be after startAt',
  });

export const cancelLessonSchema = z.object({
  reason: z.string().max(250).optional(),
});

export const updateLessonStatusSchema = z.object({
  status: z.enum(['confirmed', 'in_progress', 'completed', 'no_show']),
});

export const instructorSickSchema = z
  .object({
    from: z.string().regex(sqlDateTimeRegex, 'Use UTC YYYY-MM-DD HH:MM:SS'),
    to: z.string().regex(sqlDateTimeRegex, 'Use UTC YYYY-MM-DD HH:MM:SS'),
    reason: z.string().max(250).default('Instructor sick leave'),
    recordTimeOff: z.boolean().default(true),
  })
  .refine((v) => v.to > v.from, { message: 'to must be after from' });

export const vehicleReassignSchema = z
  .object({
    from: z.string().regex(sqlDateTimeRegex, 'Use UTC YYYY-MM-DD HH:MM:SS'),
    to: z.string().regex(sqlDateTimeRegex, 'Use UTC YYYY-MM-DD HH:MM:SS').nullable().optional(),
    reason: z.string().max(250).default('Vehicle breakdown'),
    incidentId: z.number().int().positive().nullable().optional(),
  })
  .refine((v) => !v.to || v.to > v.from, { message: 'to must be after from' });

export const createSimulatorSchema = z.object({
  name: z.string().min(2).max(80),
  isActive: z.boolean().default(true),
});

export const toggleSimulatorSchema = z.object({
  isActive: z.boolean(),
});

export const createClassSessionSchema = z
  .object({
    title: z.string().min(2).max(120),
    vehicleType: z.enum(['scooter', 'car']).nullable().optional(),
    instructorId: z.number().int().positive().nullable().optional(),
    startAt: z.string().regex(sqlDateTimeRegex, 'Use UTC YYYY-MM-DD HH:MM:SS'),
    endAt: z.string().regex(sqlDateTimeRegex, 'Use UTC YYYY-MM-DD HH:MM:SS'),
    room: z.string().max(60).nullable().optional(),
    capacity: z.number().int().min(1).max(200).default(20),
  })
  .refine((v) => v.endAt > v.startAt, { message: 'endAt must be after startAt' });

export const markAttendanceSchema = z.object({
  records: z
    .array(
      z.object({
        learnerId: z.number().int().positive(),
        enrollmentId: z.number().int().positive().nullable().optional(),
        attended: z.boolean(),
      })
    )
    .min(1),
});

