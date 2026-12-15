"use client";

import { useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { PasswordInput } from "@/components/ui/password-input";

interface Member {
  _id: string;
  name: string;
  email: string;
  role: "admin" | "agent";
  isActive: boolean;
}

export function TeamClient() {
  const [members, setMembers] = useState<Member[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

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
    loadTeam();
  }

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
            {members.map((m) => (
              <div key={m._id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium">{m.name}</p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    {m.email}
                  </p>
                </div>
                <Badge variant={m.role === "admin" ? "success" : "default"}>
                  {m.role}
                </Badge>
              </div>
            ))}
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
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
              />
            </div>
            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? "Adding..." : "Create Agent"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
