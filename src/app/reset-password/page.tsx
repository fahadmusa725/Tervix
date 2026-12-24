import crypto from "node:crypto";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { PasswordResetToken } from "@/models/PasswordResetToken";
import { Button, Card } from "@/components/ui/primitives";
import { ThemeToggle } from "@/components/theme-toggle";
import { ResetPasswordForm } from "./reset-password-form";

function InvalidResetLink() {
  return (
    <div className="space-y-4 text-center">
      <div className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
        This link has already been used or has expired
      </div>
      <Link href="/forgot-password">
        <Button className="w-full">Request a new link</Button>
      </Link>
    </div>
  );
}

async function ResetPasswordContent({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  await connection();
  const { token } = await searchParams;
  if (!token) {
    return <InvalidResetLink />;
  }

  const tokenHash = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  await connectDB();
  const existing = await PasswordResetToken.findOne({
    tokenHash,
    usedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .select("_id")
    .lean();

  if (!existing) {
    return <InvalidResetLink />;
  }

  return <ResetPasswordForm token={token} />;
}

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-zinc-950">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <Card className="w-full max-w-md p-6">
        <div className="mb-6 text-center">
          <Link href="/" className="inline-flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-emerald-600 text-white font-bold">
              T
            </div>
            <span className="text-xl font-bold">Tervix</span>
          </Link>
          <h1 className="mt-4 text-xl font-semibold">Set a new password</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Choose a new password for your account
          </p>
        </div>

        <Suspense fallback={<p className="text-center text-sm text-slate-500">Loading...</p>}>
          <ResetPasswordContent searchParams={searchParams} />
        </Suspense>
      </Card>
    </div>
  );
}
