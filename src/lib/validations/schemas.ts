import { z } from "zod";
import { isValidPublicPhone, PUBLIC_PHONE_ERROR } from "@/lib/utils";
import {
  LEAD_PROPERTY_TYPES,
  LEAD_SOURCES,
  LEAD_STATUSES,
} from "@/models/Lead";
import {
  PROPERTY_SIZE_UNITS,
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
} from "@/models/Property";

export const createAgencySchema = z.object({
  orgName: z.string().trim().min(2, "Agency name must be at least 2 characters").max(100),
  city: z.string().trim().min(2).max(60).default("Lahore"),
  name: z.string().trim().min(2, "Admin name must be at least 2 characters").max(80),
  email: z.string().trim().email("Invalid email address"),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const leadBaseSchema = z.object({
  name: z.string().min(2, "Name is required").max(100),
  phone: z.string().min(7, "Phone is required").max(25),
  email: z.string().email().optional().or(z.literal("")),
  source: z.enum(LEAD_SOURCES),
  budget: z.coerce.number().min(0),
  interestedArea: z.string().max(120).optional(),
  interestedCity: z.string().max(80).optional(),
  propertyType: z.enum(LEAD_PROPERTY_TYPES),
  notes: z.string().max(2000).optional(),
  status: z.enum(LEAD_STATUSES),
  assignedTo: z.string().optional().nullable(),
});

export const createLeadSchema = leadBaseSchema.extend({
  source: z.enum(LEAD_SOURCES).default("Other"),
  budget: z.coerce.number().min(0).default(0),
  interestedArea: z.string().max(120).optional().default(""),
  interestedCity: z.string().max(80).optional().default(""),
  propertyType: z.enum(LEAD_PROPERTY_TYPES).default("house"),
  notes: z.string().max(2000).optional().default(""),
  status: z.enum(LEAD_STATUSES).default("New"),
});

export const updateLeadSchema = leadBaseSchema.partial().extend({
  linkedPropertyIds: z.array(z.string()).optional(),
});

export const createActivitySchema = z.object({
  type: z.enum(["note", "call"]),
  content: z.string().min(1, "Content is required").max(2000),
});

export const createFollowUpSchema = z.object({
  leadId: z.string().min(1),
  dueAt: z.iso.datetime(),
  note: z.string().min(1, "Note is required").max(500),
  assignedTo: z.string().optional(),
});

export const updateFollowUpSchema = z.object({
  completed: z.boolean().optional(),
  dueAt: z.iso.datetime().optional(),
  note: z.string().min(1).max(500).optional(),
});

const propertyBaseSchema = z.object({
  title: z.string().min(3, "Title is required").max(150),
  type: z.enum(PROPERTY_TYPES),
  city: z.string().min(2, "City is required").max(80),
  area: z.string().min(2, "Area is required").max(120),
  sizeValue: z.coerce.number().positive("Size must be positive"),
  sizeUnit: z.enum(PROPERTY_SIZE_UNITS),
  price: z.coerce.number().positive("Price must be positive"),
  status: z.enum(PROPERTY_STATUSES),
  images: z
    .array(z.string().url("Must be a valid URL"))
    .max(5, "Maximum 5 photos allowed per property"),
});

export const createPropertySchema = propertyBaseSchema.extend({
  status: z.enum(PROPERTY_STATUSES).default("Available"),
  images: z
    .array(z.string().url("Must be a valid URL"))
    .max(5, "Maximum 5 photos allowed per property")
    .default([]),
});

export const updatePropertySchema = propertyBaseSchema.partial();

export const createAgentSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(100),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords do not match",
    path: ["confirmPassword"],
  });

export const updateTeamMemberSchema = z.object({
  isActive: z.boolean().optional(),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100)
    .optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Invalid email address"),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1, "Reset token is required"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(100),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords do not match",
    path: ["confirmPassword"],
  });

export const updateOrgSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  city: z.string().min(2).max(60).optional(),
  phone: z.string().max(30).optional(),
  address: z.string().max(200).optional(),
  leadFormEnabled: z.boolean().optional(),
});

export const publicLeadSchema = z.object({
  slug: z.string().min(1).max(80),
  name: z.string().trim().min(2, "Name is required").max(100),
  phone: z
    .string()
    .trim()
    .max(25)
    .refine(isValidPublicPhone, PUBLIC_PHONE_ERROR),
  city: z.string().trim().min(2, "City is required").max(80),
  area: z.string().trim().min(2, "Area is required").max(120),
  propertyType: z.enum(LEAD_PROPERTY_TYPES),
  budget: z.coerce
    .number()
    .min(100_000, "Budget must be at least PKR 100,000")
    .max(100_000_000_000),
  message: z.string().trim().max(1000).optional().default(""),
  website: z.string().max(200).optional().default(""),
});

export const demoRequestSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  agencyName: z.string().trim().min(2, "Agency name is required").max(120),
  email: z.string().trim().email("Enter a valid email address").max(120),
  phone: z
    .string()
    .trim()
    .max(25)
    .refine(isValidPublicPhone, PUBLIC_PHONE_ERROR),
  city: z.string().trim().max(80).optional().default(""),
  message: z.string().trim().max(1000).optional().default(""),
  website: z.string().max(200).optional().default(""),
});
