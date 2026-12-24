"use client";

import { useEffect, useState } from "react";
import { Copy, Check } from "lucide-react";
import { Button, Card, Input } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast-provider";

export function SettingsClient() {
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [slug, setSlug] = useState("");
  const [leadFormEnabled, setLeadFormEnabled] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const toast = useToast();

  useEffect(() => {
    fetch("/api/org")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.organization) {
          setName(d.organization.name || "");
          setCity(d.organization.city || "");
          setPhone(d.organization.phone || "");
          setAddress(d.organization.address || "");
          setSlug(d.organization.slug || "");
          setLeadFormEnabled(Boolean(d.organization.leadFormEnabled));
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
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (res.ok) {
      setMessage("Organization settings saved.");
    } else {
      toast.error(data.error || "Failed to save settings.");
      setMessage(data.error || "Failed to save settings.");
    }
  }

  async function handleToggleLeadForm() {
    const next = !leadFormEnabled;
    setToggling(true);
    const res = await fetch("/api/org", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadFormEnabled: next }),
    });
    const data = await res.json().catch(() => ({}));
    setToggling(false);
    if (res.ok) {
      setLeadFormEnabled(next);
      toast.success(next ? "Public lead form enabled." : "Public lead form disabled.");
    } else {
      toast.error(data.error || "Failed to update lead form setting.");
    }
  }

  async function handleCopyLink() {
    if (!slug) return;
    const url = `${window.location.origin}/f/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Public form link copied.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy link.");
    }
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

      <Card className="max-w-xl space-y-4 p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold">Customer Inquiry Form</h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Share this link in Facebook ads or WhatsApp. Buyers fill it and appear in your Leads.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant={leadFormEnabled ? "default" : "outline"}
            disabled={toggling}
            onClick={handleToggleLeadForm}
            aria-pressed={leadFormEnabled}
          >
            {leadFormEnabled ? "Enabled" : "Disabled"}
          </Button>
        </div>

        {slug && (
          <div className="flex items-center gap-2">
            <Input readOnly value={`/f/${slug}`} aria-label="Public form path" />
            <Button type="button" variant="outline" size="sm" onClick={handleCopyLink}>
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
