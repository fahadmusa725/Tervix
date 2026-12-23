"use client";

import { useState } from "react";
import { signIn, signOut } from "next-auth/react";
import { KeyRound } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { PasswordInput } from "@/components/ui/password-input";
import { useToast } from "@/components/ui/toast-provider";

export function AccountClient({
  user,
}: {
  user: {
    name: string;
    email: string;
    role: string;
  };
}) {
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match");
      return;
    }

    setSaving(true);
    const res = await fetch("/api/account/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword,
        newPassword,
        confirmPassword,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      setSaving(false);
      setError(data.error || "Failed to change password");
      return;
    }

    const reLogin = await signIn("credentials", {
      email: user.email,
      password: newPassword,
      redirect: false,
    });

    setSaving(false);

    if (reLogin?.error) {
      toast.success("Password changed. Please sign in again.");
      await signOut({ callbackUrl: "/login?passwordChanged=1" });
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    toast.success("Password changed. Other devices have been signed out.");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Account</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          View your account details and change your password
        </p>
      </div>

      <Card className="max-w-xl space-y-2 p-6">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-semibold">{user.name}</p>
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              {user.email}
            </p>
          </div>
          <Badge variant={user.role === "admin" ? "success" : "default"}>
            {user.role}
          </Badge>
        </div>
      </Card>

      <Card className="max-w-xl p-6">
        <h2 className="mb-1 flex items-center gap-2 font-semibold">
          <KeyRound className="h-4 w-4 text-emerald-600" />
          Change Password
        </h2>
        <p className="mb-4 text-xs text-slate-500 dark:text-zinc-400">
          Changing your password will keep you signed in here and sign out your other devices.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md bg-red-50 p-2.5 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium">Current Password</label>
            <PasswordInput
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">New Password</label>
            <PasswordInput
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">
              Confirm New Password
            </label>
            <PasswordInput
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
            />
          </div>

          <Button type="submit" disabled={saving}>
            {saving ? "Changing..." : "Change Password"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
