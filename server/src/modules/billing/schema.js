import { z } from 'zod';

export const createPaymentScheduleSchema = z.object({
  label: z.string().min(1),
  amountPaise: z.number().int().positive(),
  dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dueMilestone: z.string().optional(),
});

export const createRefundSchema = z.object({
  amountPaise: z.number().int().positive(),
  reason: z.string().optional(),
});

export const createInvoiceFeeSchema = z.object({
  itemType: z.enum(['government_fee', 'licence_service_fee', 'other']),
  description: z.string().min(1),
  amountPaise: z.number().int().nonnegative(),
});

export const createSelfPaymentSchema = z.object({
  amountPaise: z.number().int().positive(),
  referenceNo: z.string().optional(),
  notes: z.string().optional(),
});

export const createPaymentSchema = z.object({
  amountPaise: z.number().int().positive(),
  method: z.enum(['cash', 'card', 'upi', 'bank_transfer', 'cheque']),
  referenceNo: z.string().optional(),
  notes: z.string().optional(),
});
