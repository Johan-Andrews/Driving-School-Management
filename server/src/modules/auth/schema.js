import { z } from 'zod';

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter email or phone number'),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter email or phone number'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')).nullable(),
    phone: z.string().trim().min(8, 'Enter a valid phone number').max(20).optional().or(z.literal('')).nullable(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    area: z.string().trim().max(100).optional().or(z.literal('')).nullable(),
  })
  .strict()
  .refine((d) => Boolean(d.email || d.phone), {
    message: 'Either email or phone is required',
    path: ['email'],
  });

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')).nullable(),
    phone: z.string().trim().min(8, 'Enter a valid phone number').max(20).optional().or(z.literal('')).nullable(),
    area: z.string().trim().max(100).optional().or(z.literal('')).nullable(),
    pickupAddress: z.string().trim().max(200).optional().or(z.literal('')).nullable(),
  })
  .refine((d) => Boolean(d.email || d.phone), {
    message: 'Either email or phone is required',
    path: ['email'],
  });
