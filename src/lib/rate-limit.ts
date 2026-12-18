import mongoose, { Schema, type Document, type Model } from "mongoose";
import { connectDB } from "@/lib/db";

interface IRateLimit extends Document {
  key: string;
  count: number;
  expiresAt: Date;
}

const RateLimitSchema = new Schema<IRateLimit>({
  key: { type: String, required: true, unique: true },
  count: { type: Number, required: true, default: 1 },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

const RateLimit: Model<IRateLimit> =
  mongoose.models.RateLimit ||
  mongoose.model<IRateLimit>("RateLimit", RateLimitSchema);

export async function checkRateLimit(
  key: string,
  limit = 10,
  windowMs = 60_000
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  await connectDB();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + windowMs);

  const doc = await RateLimit.findOneAndUpdate(
    { key },
    [
      {
        $set: {
          count: {
            $cond: [
              { $gt: ["$expiresAt", now] },
              { $add: ["$count", 1] },
              1,
            ],
          },
          expiresAt: {
            $cond: [
              { $gt: ["$expiresAt", now] },
              "$expiresAt",
              expiresAt,
            ],
          },
        },
      },
    ],
    { upsert: true, returnDocument: "after", updatePipeline: true }
  );

  if (doc.count > limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((doc.expiresAt.getTime() - now.getTime()) / 1000)
      ),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return req.headers.get("x-real-ip") || "unknown";
}
