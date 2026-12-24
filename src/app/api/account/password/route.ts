import { NextResponse } from "next/server";
import { Types } from "mongoose";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  badRequestResponse,
  getTenantSession,
  notFoundResponse,
  rejectIfDemoOrg,
  tenantFilter,
  unauthorizedResponse,
} from "@/lib/tenant";
import { changePasswordSchema } from "@/lib/validations/schemas";

export async function POST(req: Request) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();
  const demoBlocked = await rejectIfDemoOrg(session);
  if (demoBlocked) return demoBlocked;

  const ip = getClientIp(req);
  const rl = await checkRateLimit(
    `password-change:${session.userId}:${ip}`,
    5,
    10 * 60_000
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many password change attempts. Please try again later." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Invalid JSON body");
  }

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse(
      parsed.error.issues[0]?.message || "Validation failed"
    );
  }

  await connectDB();
  const user = await User.findOne(
    tenantFilter(session, { _id: new Types.ObjectId(session.userId) })
  ).select("+passwordHash");

  if (!user) return notFoundResponse("Account not found");

  const valid = await bcrypt.compare(
    parsed.data.currentPassword,
    user.passwordHash
  );
  if (!valid) {
    return badRequestResponse("Current password is incorrect");
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
  await User.updateOne(
    tenantFilter(session, { _id: user._id }),
    {
      $set: { passwordHash },
      $inc: { sessionVersion: 1 },
    }
  );

  return NextResponse.json({ ok: true });
}
