import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export const PAYMENT_METHODS = [
  "Cash",
  "Bank transfer",
  "Easypaisa",
  "JazzCash",
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface IAgencyPayment extends Document {
  orgId: Types.ObjectId;
  amount: number;
  receivedAt: Date;
  method: PaymentMethod;
  paidUntil: Date;
  note?: string;
  agencyName: string;
  agencyDeleted: boolean;
  recordedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const AgencyPaymentSchema = new Schema<IAgencyPayment>(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    amount: { type: Number, required: true, min: 1 },
    receivedAt: { type: Date, required: true, index: true },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    paidUntil: { type: Date, required: true },
    note: { type: String, trim: true, default: "" },
    agencyName: { type: String, trim: true, default: "" },
    agencyDeleted: { type: Boolean, default: false, index: true },
    recordedBy: {
      type: Schema.Types.ObjectId,
      ref: "PlatformAdmin",
      required: true,
    },
  },
  { timestamps: true }
);

AgencyPaymentSchema.index({ orgId: 1, receivedAt: -1 });

export const AgencyPayment: Model<IAgencyPayment> =
  mongoose.models.AgencyPayment ||
  mongoose.model<IAgencyPayment>("AgencyPayment", AgencyPaymentSchema);
