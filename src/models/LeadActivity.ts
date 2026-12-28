import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import { tenantIsolationPlugin } from "@/lib/mongoose-tenant-guard";

export type ActivityType = "note" | "call" | "status_change";

export interface ILeadActivity extends Document {
  orgId: Types.ObjectId;
  leadId: Types.ObjectId;
  userId: Types.ObjectId;
  type: ActivityType;
  content: string;
  meta?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const LeadActivitySchema = new Schema<ILeadActivity>(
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
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
      enum: ["note", "call", "status_change"],
      required: true,
    },
    content: { type: String, required: true, trim: true },
    meta: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

LeadActivitySchema.index({ orgId: 1, leadId: 1, createdAt: -1 });
LeadActivitySchema.plugin(tenantIsolationPlugin);

export const LeadActivity: Model<ILeadActivity> =
  mongoose.models.LeadActivity ||
  mongoose.model<ILeadActivity>("LeadActivity", LeadActivitySchema);
