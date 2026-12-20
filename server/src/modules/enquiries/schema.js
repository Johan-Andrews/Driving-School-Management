import { z } from 'zod';

const sources = ['call', 'walk_in', 'whatsapp', 'website', 'referral', 'other'];
const statuses = ['new', 'contacted', 'trial_booked', 'trial_done', 'converted', 'lost'];

export const publicEnquirySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(20),
  email: z.string().trim().email().optional().or(z.literal('')),
  interestedCourseId: z.coerce.number().int().positive().optional(),
  vehicleType: z.enum(['scooter', 'car']).optional(),
  hasLl: z.boolean().optional().default(false),
  pickupArea: z.string().trim().max(120).optional(),
  pickupAddress: z.string().trim().max(200).optional(),
  preferredSlotNote: z.string().trim().max(200).optional().nullable(),
  prefersFemaleInstructor: z.boolean().optional().default(false),
  notes: z.string().trim().max(500).optional(),
  source: z.enum(sources).optional().default('website'),
  enquiryDate: z.string().max(32).optional().nullable(),
  nextFollowUpAt: z.string().max(32).optional().nullable(),
  assignedTo: z.coerce.number().int().positive().optional().nullable(),
});

export const listEnquiriesSchema = z.object({
  status: z.enum(statuses).optional(),
  source: z.enum(sources).optional(),
  q: z.string().trim().max(100).optional(),
  followUpDue: z.enum(['true', 'false', '1', '0']).optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(100).optional().default(25),
});

export const updateEnquirySchema = z.object({
  status: z.enum(statuses).optional(),
  interestedCourseId: z.coerce.number().int().positive().optional().nullable(),
  assignedTo: z.coerce.number().int().positive().optional().nullable(),
  nextFollowUpAt: z.string().max(32).optional().or(z.literal('')).nullable(),
  lostReason: z.string().trim().max(300).optional().or(z.literal('')).nullable(),
});

export const addNoteSchema = z.object({
  note: z.string().trim().min(1).max(1000),
});

export const convertEnquirySchema = z.object({
  courseId: z.coerce.number().int().positive().optional(),
  discountPaise: z.coerce.number().int().min(0).optional().default(0),
  pickupRequired: z.boolean().optional(),
  pickupAddress: z.string().trim().max(200).optional().nullable(),
  signatureDataUrl: z.string().min(20).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  schedule: z.array(z.any()).optional(),
});
