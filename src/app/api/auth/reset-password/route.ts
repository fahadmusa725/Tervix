import crypto from "node:crypto";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { resetPasswordSchema } from "@/lib/validations/schemas";
import { PasswordResetToken } from "@/models/PasswordResetToken";
import { User } from "@/models/User";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const tokenHash = crypto
    .createHash("sha256")
    .update(parsed.data.token)
    .digest("hex");
  const ip = getClientIp(req);

  const [ipLimit, tokenLimit] = await Promise.all([
    checkRateLimit(`reset-ip:${ip}`, 10, 15 * 60_000),
    checkRateLimit(`reset-token:${tokenHash}`, 5, 15 * 60_000),
  ]);

  if (!ipLimit.allowed || !tokenLimit.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again later." },
      { status: 429 }
    );
  }

  await connectDB();
  const now = new Date();
  const resetDoc = await PasswordResetToken.findOneAndUpdate(
    {
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { usedAt: now } },
    { returnDocument: "after" }
  ).lean();

  if (!resetDoc) {
    return NextResponse.json(
      { error: "This reset link is invalid or has expired." },
      { status: 400 }
    );
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
  const updatedUser = await User.findOneAndUpdate(
    { _id: resetDoc.userId, isActive: true },
    {
      $set: { passwordHash },
      $inc: { sessionVersion: 1 },
    },
    { returnDocument: "after", allowCrossTenant: true }
  )
    .select("_id")
    .lean();

  if (!updatedUser) {
    return NextResponse.json(
      { error: "This reset link is invalid or has expired." },
      { status: 400 }
    );
  }

  await PasswordResetToken.updateMany(
    { userId: updatedUser._id, usedAt: null },
    { $set: { usedAt: now } }
  );

  return NextResponse.json({
    ok: true,
    message: "Your password has been reset. You can now sign in.",
  });
}
