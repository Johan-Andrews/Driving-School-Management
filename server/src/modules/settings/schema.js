import { z } from 'zod';

export const updateSettingSchema = z.object({
  value: z.string().trim().min(1).max(200),
  description: z.string().trim().max(300).optional(),
});

export const createCourseSchema = z.object({
  code: z.string().trim().min(2).max(24),
  name: z.string().trim().min(2).max(100),
  vehicleType: z.enum(['scooter', 'car']),
  pricing: z.enum(['package', 'per_lesson']).default('package'),
  pricePaise: z.coerce.number().int().min(0),
  priceIncludesGst: z.boolean().optional().default(true),
  gstRatePct: z.coerce.number().min(0).max(50).optional().default(18),
  sacCode: z.string().trim().max(20).optional().default('999293'),
  lessonsIncluded: z.coerce.number().int().positive().nullable().optional(),
  lessonMinutes: z.coerce.number().int().positive().max(180),
  extraLessonPricePaise: z.coerce.number().int().min(0).nullable().optional(),
  includesPickup: z.boolean().optional().default(false),
  includesTheory: z.boolean().optional().default(false),
  simulatorSessions: z.coerce.number().int().min(0).optional().default(0),
  includesLicenceHelp: z.boolean().optional().default(false),
  includesRtoBooking: z.boolean().optional().default(false),
  includesTestDayCar: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});

export const updateCourseSchema = createCourseSchema.partial();
