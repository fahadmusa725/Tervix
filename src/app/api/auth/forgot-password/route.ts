import crypto from "node:crypto";
import { after, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { escapeHtml, getAppUrl, sendMail } from "@/lib/mail";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isDemoOrgId } from "@/lib/tenant";
import { forgotPasswordSchema } from "@/lib/validations/schemas";
import { PasswordResetToken } from "@/models/PasswordResetToken";
import { User } from "@/models/User";

const GENERIC_MESSAGE =
  "If an account exists with this email, we have sent a password reset link.";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid email" },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const ip = getClientIp(req);

  const [ipLimit, emailLimit] = await Promise.all([
    checkRateLimit(`forgot-ip:${ip}`, 10, 15 * 60_000),
    checkRateLimit(`forgot-email:${email}`, 5, 15 * 60_000),
  ]);

  if (!ipLimit.allowed || !emailLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429 }
    );
  }

  await connectDB();
  const user = await User.findOne({ email, isActive: true })
    .setOptions({ allowCrossTenant: true })
    .select("_id orgId name email")
    .lean();

  if (user && !(await isDemoOrgId(user.orgId))) {
    const appUrl = getAppUrl();
    if (appUrl) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");
      const expiresAt = new Date(Date.now() + 30 * 60_000);

      await PasswordResetToken.create({
        userId: user._id,
        tokenHash,
        expiresAt,
      });

      const resetLink = `${appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
      const safeName = escapeHtml(user.name);
      const safeLink = escapeHtml(resetLink);

      after(async () => {
        await sendMail({
          to: user.email,
          subject: "Reset your Tervix password",
          text: `Hello ${user.name},\n\nUse this link to reset your password (expires in 30 minutes):\n${resetLink}\n\nIf you did not request this, you can ignore this email.`,
          html: `<p>Hello ${safeName},</p><p>Use the link below to reset your password. This link expires in 30 minutes.</p><p><a href="${safeLink}">Reset Password</a></p><p>If you did not request this, you can ignore this email.</p>`,
        });
      });
    } else {
      console.error("Password reset email skipped: APP_URL is not configured.");
    }
  }

  return NextResponse.json({ message: GENERIC_MESSAGE });
}
