import { z } from 'zod';

const learnerStatuses = ['prospect', 'active', 'alumni', 'inactive'];
const docTypes = [
  'id_proof',
  'address_proof',
  'age_proof',
  'photo',
  'signature',
  'medical_form',
  'll_copy',
  'dl_copy',
  'other',
];

export const listLearnersSchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(learnerStatuses).optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(100).optional().default(25),
});

export const createLearnerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  status: z.enum(learnerStatuses).optional().default('prospect'),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')).nullable(),
  gender: z.enum(['female', 'male', 'other']).optional().or(z.literal('')).nullable(),
  phone: z.string().trim().min(8).max(20).optional().or(z.literal('')).nullable(),
  whatsappPhone: z.string().trim().max(20).optional().or(z.literal('')).nullable(),
  email: z.string().trim().email().optional().or(z.literal('')).nullable(),
  occupation: z.string().trim().max(80).optional().nullable(),
  addressLine: z.string().trim().max(200).optional().nullable(),
  area: z.string().trim().max(100).optional().nullable(),
  city: z.string().trim().max(80).optional().default('Pune'),
  pincode: z.string().trim().max(12).optional().nullable(),
  pickupAddress: z.string().trim().max(200).optional().nullable(),
  wantsVehicle: z.enum(['scooter', 'car']).optional().or(z.literal('')).nullable(),
  wantsVehicles: z.array(z.enum(['scooter', 'car'])).optional(),
  hasLearnerLicence: z.boolean().optional().default(false),
  prefersFemaleInstructor: z.boolean().optional().default(false),
  preferredSlotNote: z.string().trim().max(200).optional().nullable(),
  emergencyContactName: z.string().trim().max(120).optional().nullable(),
  emergencyContactPhone: z.string().trim().max(20).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const updateLearnerSchema = createLearnerSchema.partial();

export const uploadDocumentSchema = z.object({
  docType: z.enum(docTypes).optional().default('other'),
  docNumber: z.string().trim().max(120).optional().nullable(),
  fileName: z.string().trim().max(160).optional().nullable(),
  replaceDocId: z.coerce.number().int().positive().optional().nullable(),
  expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')).nullable(),
  fileDataUrl: z.string().min(20),
});

export const linkGuardianSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(8).max(20).optional().or(z.literal('')).nullable(),
    email: z.string().trim().email().optional().or(z.literal('')).nullable(),
    relationship: z.string().trim().max(40).optional().nullable(),
    isPayer: z.boolean().optional().default(true),
    canViewProgress: z.boolean().optional().default(true),
  })
  .refine((d) => Boolean(d.phone || d.email), {
    message: 'Provide guardian phone or email',
    path: ['phone'],
  });
