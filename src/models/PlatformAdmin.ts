import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IPlatformAdmin extends Document {
  name: string;
  email: string;
  passwordHash: string;
  sessionVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

const PlatformAdminSchema = new Schema<IPlatformAdmin>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    sessionVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const PlatformAdmin: Model<IPlatformAdmin> =
  mongoose.models.PlatformAdmin ||
  mongoose.model<IPlatformAdmin>("PlatformAdmin", PlatformAdminSchema);
