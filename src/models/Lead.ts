import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import { tenantIsolationPlugin } from "@/lib/mongoose-tenant-guard";

export const LEAD_SOURCES = [
  "Facebook",
  "Zameen",
  "OLX",
  "WhatsApp",
  "Referral",
  "Walk-in",
  "Other",
] as const;

export const LEAD_STATUSES = [
  "New",
  "Contacted",
  "Site Visit",
  "Negotiation",
  "Closed Won",
  "Closed Lost",
] as const;

export const LEAD_PROPERTY_TYPES = [
  "house",
  "plot",
  "flat",
  "commercial",
  "other",
] as const;

export type LeadSource = (typeof LEAD_SOURCES)[number];
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type LeadPropertyType = (typeof LEAD_PROPERTY_TYPES)[number];

export interface ILead extends Document {
  orgId: Types.ObjectId;
  assignedTo?: Types.ObjectId | null;
  name: string;
  phone: string;
  email?: string;
  source: LeadSource;
  budget: number;
  interestedArea?: string;
  interestedCity?: string;
  propertyType: LeadPropertyType;
  notes?: string;
  status: LeadStatus;
  linkedPropertyIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const LeadSchema = new Schema<ILead>(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    source: { type: String, enum: LEAD_SOURCES, default: "Other" },
    budget: { type: Number, default: 0, min: 0 },
    interestedArea: { type: String, trim: true },
    interestedCity: { type: String, trim: true },
    propertyType: { type: String, enum: LEAD_PROPERTY_TYPES, default: "house" },
    notes: { type: String, trim: true },
    status: { type: String, enum: LEAD_STATUSES, default: "New", index: true },
    linkedPropertyIds: [{ type: Schema.Types.ObjectId, ref: "Property" }],
  },
  { timestamps: true }
);

LeadSchema.index({ orgId: 1, status: 1 });
LeadSchema.index({ orgId: 1, assignedTo: 1 });
LeadSchema.plugin(tenantIsolationPlugin);

export const Lead: Model<ILead> =
  mongoose.models.Lead || mongoose.model<ILead>("Lead", LeadSchema);
