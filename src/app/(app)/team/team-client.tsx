"use client";

import { useEffect, useState } from "react";
import { UserPlus, X } from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PasswordInput } from "@/components/ui/password-input";
import { useToast } from "@/components/ui/toast-provider";

interface Member {
  _id: string;
  name: string;
  email: string;
  role: "admin" | "agent";
  isActive: boolean;
  leadCount?: number;
}

export function TeamClient({ currentUserId }: { currentUserId: string }) {
  const toast = useToast();
  const [members, setMembers] = useState<Member[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [toggleTarget, setToggleTarget] = useState<Member | null>(null);
  const [toggling, setToggling] = useState(false);

  const [passwordTarget, setPasswordTarget] = useState<Member | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetting, setResetting] = useState(false);

  async function loadTeam() {
    const res = await fetch("/api/team");
    if (res.ok) {
      const data = await res.json();
      setMembers(data.members || []);
    }
  }

  useEffect(() => {
    queueMicrotask(() => {
      void loadTeam();
    });
  }, []);

  async function handleAddAgent(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);

    const res = await fetch("/api/team", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);

    if (!res.ok) {
      setError(data.error || "Failed to create agent");
      return;
    }

    setName("");
    setEmail("");
    setPassword("");
    toast.success("Agent added.");
    loadTeam();
  }

  async function handleToggleActive() {
    if (!toggleTarget) return;
    setToggling(true);
    const nextActive = !toggleTarget.isActive;

    const res = await fetch(`/api/team/${toggleTarget._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: nextActive }),
    });
    const data = await res.json().catch(() => ({}));
    setToggling(false);

    if (!res.ok) {
      toast.error(data.error || "Failed to update account status.");
      setToggleTarget(null);
      return;
    }

    toast.success(
      nextActive ? "Login allowed again." : "User login blocked and signed out."
    );
    setToggleTarget(null);
    loadTeam();
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!passwordTarget) return;
    setResetError("");
    setResetting(true);

    const res = await fetch(`/api/team/${passwordTarget._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPassword }),
    });
    const data = await res.json().catch(() => ({}));
    setResetting(false);

    if (!res.ok) {
      setResetError(data.error || "Failed to set new password.");
      return;
    }

    toast.success("New password saved. User will need to sign in again.");
    setPasswordTarget(null);
    setNewPassword("");
  }

  const blockLeadCount = toggleTarget?.leadCount ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Team</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          Manage your agency admins and sales agents
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <h2 className="mb-4 font-semibold">Members ({members.length})</h2>
          <div className="divide-y divide-slate-100 dark:divide-zinc-800">
            {members.map((m) => {
              const isSelf = m._id === currentUserId;
              return (
                <div
                  key={m._id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium break-words">{m.name}</p>
                      <Badge variant={m.role === "admin" ? "success" : "default"}>
                        {m.role}
                      </Badge>
                      {!m.isActive && (
                        <Badge variant="destructive">Blocked</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      {m.email}
                      {typeof m.leadCount === "number"
                        ? ` • ${m.leadCount} assigned ${m.leadCount === 1 ? "lead" : "leads"}`
                        : ""}
                    </p>
                  </div>

                  {!isSelf && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setPasswordTarget(m);
                          setNewPassword("");
                          setResetError("");
                        }}
                      >
                        Set new password
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={m.isActive ? "destructive" : "default"}
                        onClick={() => setToggleTarget(m)}
                      >
                        {m.isActive ? "Block login" : "Allow login"}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 flex items-center gap-2 font-semibold">
            <UserPlus className="h-4 w-4 text-emerald-600" />
            Add Agent
          </h2>
          <form onSubmit={handleAddAgent} className="space-y-3" autoComplete="off">
            {error && (
              <div className="rounded-md bg-red-50 p-2.5 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
                {error}
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium">Name</label>
              <Input
                required
                autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Hamza Raza"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Email</label>
              <Input
                type="email"
                required
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="hamza@agency.pk"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Password</label>
              <PasswordInput
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
              />
            </div>
            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? "Adding..." : "Create Agent"}
            </Button>
          </form>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? "Block login" : "Allow login"}
        message={
          toggleTarget?.isActive
            ? `${toggleTarget.name} will be signed out right away and will not be able to log in. ${blockLeadCount} ${blockLeadCount === 1 ? "lead is" : "leads are"} still assigned to them so you can reassign them manually.`
            : `${toggleTarget?.name || "This user"} will be able to log in again.`
        }
        confirmLabel={toggleTarget?.isActive ? "Block login" : "Allow login"}
        loading={toggling}
        onConfirm={handleToggleActive}
        onCancel={() => setToggleTarget(null)}
      />

      {passwordTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPasswordTarget(null)}
        >
          <Card
            className="w-full max-w-sm p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">
                Set new password for {passwordTarget.name}
              </h2>
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                aria-label="Close"
              >
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleResetPassword} className="space-y-3" autoComplete="off">
              {resetError && (
                <div className="rounded-md bg-red-50 p-2.5 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
                  {resetError}
                </div>
              )}
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                They will be signed out and will need to log in with this new password.
              </p>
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
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPasswordTarget(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={resetting}>
                  {resetting ? "Saving..." : "Save Password"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
