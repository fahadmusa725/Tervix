import mongoose, { Schema, type Document, type Model } from "mongoose";

export const DEMO_REQUEST_STATUSES = ["New", "Contacted"] as const;
export type DemoRequestStatus = (typeof DEMO_REQUEST_STATUSES)[number];

export interface IDemoRequest extends Document {
  name: string;
  agencyName: string;
  email: string;
  phone: string;
  city?: string;
  message?: string;
  status: DemoRequestStatus;
  createdAt: Date;
  updatedAt: Date;
}

const DemoRequestSchema = new Schema<IDemoRequest>(
  {
    name: { type: String, required: true, trim: true },
    agencyName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    city: { type: String, trim: true, default: "" },
    message: { type: String, trim: true, default: "" },
    status: { type: String, enum: DEMO_REQUEST_STATUSES, default: "New" },
  },
  { timestamps: true }
);

DemoRequestSchema.index({ createdAt: -1 });

export const DemoRequest: Model<IDemoRequest> =
  mongoose.models.DemoRequest ||
  mongoose.model<IDemoRequest>("DemoRequest", DemoRequestSchema);
