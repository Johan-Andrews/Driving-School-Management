import { z } from 'zod';

const roles = ['owner', 'office_staff', 'instructor', 'learner', 'guardian'];

export const listUsersSchema = z.object({
  role: z.enum(roles).optional(),
  q: z.string().trim().max(100).optional(),
  isActive: z
    .enum(['true', 'false', '1', '0'])
    .transform((v) => v === 'true' || v === '1')
    .optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(100).optional().default(25),
});

export const createUserSchema = z
  .object({
    role: z.enum(roles),
    fullName: z.string().trim().min(2).max(120),
    idNumber: z.string().trim().max(50).optional().or(z.literal('')).nullable(),
    email: z.string().trim().email().optional().or(z.literal('')).nullable(),
    phone: z.string().trim().min(8).max(20).optional().or(z.literal('')).nullable(),
    password: z.string().min(8).max(128),
  })
  .refine((d) => Boolean(d.email || d.phone), {
    message: 'Either email or phone is required',
    path: ['email'],
  });

export const updateUserSchema = z.object({
  role: z.enum(roles).optional(),
  fullName: z.string().trim().min(2).max(120).optional(),
  idNumber: z.string().trim().max(50).optional().or(z.literal('')).nullable(),
  email: z.string().trim().email().optional().or(z.literal('')).nullable(),
  phone: z.string().trim().min(8).max(20).optional().or(z.literal('')).nullable(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).max(128).optional(),
});

export const createInstructorSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().optional().or(z.literal('')).nullable(),
    phone: z.string().trim().min(8).max(20).optional().or(z.literal('')).nullable(),
    password: z.string().min(8).max(128),
  })
  .refine((d) => Boolean(d.email || d.phone), {
    message: 'Either email or phone is required',
    path: ['email'],
  });

export const listInstructorsSchema = z.object({
  q: z.string().trim().max(100).optional(),
  isActive: z
    .enum(['true', 'false', '1', '0'])
    .transform((v) => v === 'true' || v === '1')
    .optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(100).optional().default(50),
});
