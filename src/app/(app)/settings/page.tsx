"use client";

import { useEffect, useState } from "react";
import { Button, Card, Input } from "@/components/ui/primitives";

export default function SettingsPage() {
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/org")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.organization) {
          setName(d.organization.name || "");
          setCity(d.organization.city || "");
          setPhone(d.organization.phone || "");
          setAddress(d.organization.address || "");
        }
      });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    const res = await fetch("/api/org", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, city, phone, address }),
    });
    setSaving(false);
    setMessage(res.ok ? "Organization settings saved." : "Failed to save settings.");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Organization Settings</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          Update your agency profile
        </p>
      </div>

      <Card className="max-w-xl p-6">
        <form onSubmit={handleSave} className="space-y-4">
          {message && (
            <div className="rounded-md bg-emerald-50 p-2.5 text-sm text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              {message}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium">Agency Name</label>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">City</label>
            <Input required value={city} onChange={(e) => setCity(e.target.value)} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Phone</label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Office Address</label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>

          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Settings"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
