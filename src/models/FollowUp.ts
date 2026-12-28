import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import { tenantIsolationPlugin } from "@/lib/mongoose-tenant-guard";

export interface IFollowUp extends Document {
  orgId: Types.ObjectId;
  leadId: Types.ObjectId;
  assignedTo: Types.ObjectId;
  dueAt: Date;
  note: string;
  completedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const FollowUpSchema = new Schema<IFollowUp>(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    leadId: {
      type: Schema.Types.ObjectId,
      ref: "Lead",
      required: true,
      index: true,
    },
    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    dueAt: { type: Date, required: true, index: true },
    note: { type: String, required: true, trim: true },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

FollowUpSchema.index({ orgId: 1, dueAt: 1, completedAt: 1 });
FollowUpSchema.plugin(tenantIsolationPlugin);

export const FollowUp: Model<IFollowUp> =
  mongoose.models.FollowUp ||
  mongoose.model<IFollowUp>("FollowUp", FollowUpSchema);
