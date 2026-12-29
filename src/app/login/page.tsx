"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button, Card, Input } from "@/components/ui/primitives";
import { PasswordInput } from "@/components/ui/password-input";
import { ThemeToggle } from "@/components/theme-toggle";

function PasswordChangedNotice() {
  const searchParams = useSearchParams();
  if (searchParams.get("passwordChanged") !== "1") return null;

  return (
    <div className="mb-4 rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
      Your password was changed. Please sign in again with your new password.
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (res?.error) {
        setError(
          res.code === "rate_limit"
            ? "Too many login attempts. Please try again in a minute."
            : res.code === "agency_deactivated"
              ? "This agency account is turned off. Contact support."
              : "Invalid email or password"
        );
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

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
          <h1 className="mt-4 text-xl font-semibold">Sign in to your agency</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Enter your credentials to access your CRM
          </p>
        </div>

        <Suspense fallback={null}>
          <PasswordChangedNotice />
        </Suspense>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium">Email</label>
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@zameenassociates.pk"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-sm font-medium">Password</label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-emerald-600 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-500 dark:text-zinc-400">
          New agency?{" "}
          <Link href="/register" className="font-medium text-emerald-600 hover:underline">
            Create an account
          </Link>
        </p>
        <p className="mt-2 text-center text-sm text-slate-500 dark:text-zinc-400">
          Want to see how it works?{" "}
          <Link href="/request-demo" className="font-medium text-emerald-600 hover:underline">
            Request a Demo
          </Link>
        </p>
      </Card>
    </div>
  );
}
