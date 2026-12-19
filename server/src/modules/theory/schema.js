import { z } from 'zod';

export const createQuestionSchema = z.object({
  category: z.enum(['road_signs', 'rules', 'safety']),
  vehicleType: z.enum(['scooter', 'car']).nullable().optional(),
  language: z.enum(['en', 'mr', 'hi']).default('en'),
  body: z.string().min(5),
  imageUrl: z.string().url().optional().or(z.literal('')).nullable(),
  explanation: z.string().optional().nullable(),
  options: z
    .array(
      z.object({
        body: z.string().min(1),
        isCorrect: z.boolean(),
      })
    )
    .length(4)
    .refine((opts) => opts.filter((o) => o.isCorrect).length === 1, {
      message: 'Exactly one option must be marked correct',
    }),
});

export const startAttemptSchema = z.object({
  language: z.enum(['en', 'mr', 'hi']).default('en'),
  questionCount: z.coerce.number().int().min(3).max(30).default(10),
  vehicleType: z.enum(['scooter', 'car']).optional(),
});

export const submitAttemptSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.coerce.number().int().positive(),
      selectedOptionId: z.coerce.number().int().positive().nullable(),
    })
  ),
});
