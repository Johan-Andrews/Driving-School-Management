import { z } from 'zod';

export const upsertPayRateSchema = z.object({
  instructorId: z.number().int().positive(),
  ratePerHourPaise: z.number().int().nonnegative(),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const calculatePayoutSchema = z.object({
  instructorId: z.number().int().positive(),
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
