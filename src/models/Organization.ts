import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IOrganization extends Document {
  name: string;
  slug: string;
  city: string;
  phone?: string;
  address?: string;
  currency: string;
  leadFormEnabled: boolean;
  isActive: boolean;
  monthlyFee: number;
  paidUntil?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const OrganizationSchema = new Schema<IOrganization>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    city: { type: String, default: "Lahore", trim: true },
    phone: { type: String, trim: true },
    address: { type: String, trim: true },
    currency: { type: String, default: "PKR" },
    leadFormEnabled: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    monthlyFee: { type: Number, default: 0, min: 0 },
    paidUntil: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Organization: Model<IOrganization> =
  mongoose.models.Organization ||
  mongoose.model<IOrganization>("Organization", OrganizationSchema);
