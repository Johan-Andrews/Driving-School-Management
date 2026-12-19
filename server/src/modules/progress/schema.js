import { z } from 'zod';

export const createSkillSchema = z.object({
  code: z.string().min(2).max(40).regex(/^[A-Z0-9_]+$/, 'Use UPPER_SNAKE_CASE'),
  name: z.string().min(2).max(100),
  category: z.string().max(40).optional().nullable(),
  vehicleType: z.enum(['scooter', 'car']).nullable().optional(),
  sortOrder: z.number().int().min(0).default(0),
});

export const saveLessonNoteSchema = z.object({
  summary: z.string().max(1000).optional().nullable(),
  overallRating: z.number().int().min(1).max(5).optional().nullable(),
  homework: z.string().max(500).optional().nullable(),
  privateNote: z.string().max(1000).optional().nullable(),
  markCompleted: z.boolean().default(false),
  skillScores: z
    .array(
      z.object({
        skillId: z.number().int().positive(),
        rating: z.number().int().min(1).max(5),
        comment: z.string().max(300).optional().nullable(),
      })
    )
    .default([]),
});

