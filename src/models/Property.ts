import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import { tenantIsolationPlugin } from "@/lib/mongoose-tenant-guard";

export const PROPERTY_TYPES = ["house", "plot", "flat", "commercial"] as const;
export const PROPERTY_SIZE_UNITS = ["marla", "kanal", "sq ft"] as const;
export const PROPERTY_STATUSES = ["Available", "Reserved", "Sold"] as const;

export type PropertyType = (typeof PROPERTY_TYPES)[number];
export type PropertySizeUnit = (typeof PROPERTY_SIZE_UNITS)[number];
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];

export interface IProperty extends Document {
  orgId: Types.ObjectId;
  title: string;
  type: PropertyType;
  city: string;
  area: string;
  sizeValue: number;
  sizeUnit: PropertySizeUnit;
  price: number;
  status: PropertyStatus;
  images: string[];
  createdAt: Date;
  updatedAt: Date;
}

const PropertySchema = new Schema<IProperty>(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    type: { type: String, enum: PROPERTY_TYPES, required: true },
    city: { type: String, required: true, trim: true },
    area: { type: String, required: true, trim: true },
    sizeValue: { type: Number, required: true, min: 0 },
    sizeUnit: { type: String, enum: PROPERTY_SIZE_UNITS, required: true },
    price: { type: Number, required: true, min: 0 },
    status: { type: String, enum: PROPERTY_STATUSES, default: "Available", index: true },
    images: [{ type: String, trim: true }],
  },
  { timestamps: true }
);

PropertySchema.index({ orgId: 1, status: 1 });
PropertySchema.plugin(tenantIsolationPlugin);

export const Property: Model<IProperty> =
  mongoose.models.Property ||
  mongoose.model<IProperty>("Property", PropertySchema);
