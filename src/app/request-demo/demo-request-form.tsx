"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button, Card, Input, Textarea } from "@/components/ui/primitives";
import { isValidPublicPhone, PUBLIC_PHONE_ERROR } from "@/lib/utils";

export function DemoRequestForm() {
  const [name, setName] = useState("");
  const [agencyName, setAgencyName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!isValidPublicPhone(phone)) {
      setError(PUBLIC_PHONE_ERROR);
      return;
    }

    setSubmitting(true);
    const res = await fetch("/api/public/demo-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        agencyName,
        email,
        phone,
        city,
        message,
        website,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSubmitting(false);

    if (!res.ok) {
      setError(data.error || "Unable to send your request. Please try again.");
      return;
    }

    setSubmitted(true);
  }

  if (submitted) {
    return (
      <Card className="p-6 text-center space-y-3">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
        <h2 className="text-lg font-semibold">Request Received</h2>
        <p className="text-sm text-slate-600 dark:text-zinc-400">
          Thank you. We will contact you soon to set up your demo.
        </p>
        <Link href="/" className="inline-block pt-1">
          <Button variant="outline" size="sm">
            Back to Home
          </Button>
        </Link>
      </Card>
    );
  }

  return (
    <Card className="p-5 sm:p-6">
      <form onSubmit={handleSubmit} className="space-y-3">
        {error && (
          <div className="rounded-md bg-red-50 p-2.5 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="hidden" aria-hidden="true">
          <Input
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Your Name *</label>
          <Input
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Agency Name *</label>
          <Input
            required
            maxLength={120}
            value={agencyName}
            onChange={(e) => setAgencyName(e.target.value)}
            placeholder="Al-Rehman Real Estate"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">Email *</label>
            <Input
              type="email"
              required
              maxLength={120}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@agency.pk"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Phone *</label>
            <Input
              required
              maxLength={25}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="03001234567"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">City (optional)</label>
          <Input
            maxLength={80}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Lahore"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">
            Message (optional)
          </label>
          <Textarea
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us about your team size or what you want to see"
          />
        </div>

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? "Sending..." : "Request a Demo"}
        </Button>
      </form>
    </Card>
  );
}
