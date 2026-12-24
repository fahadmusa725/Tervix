"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button, Card, Input, Select, Textarea } from "@/components/ui/primitives";
import { LEAD_PROPERTY_TYPES } from "@/lib/constants";
import { formatPKR, isValidPublicPhone, PUBLIC_PHONE_ERROR } from "@/lib/utils";

const PK_CITIES = [
  "Karachi",
  "Lahore",
  "Islamabad",
  "Rawalpindi",
  "Faisalabad",
  "Multan",
  "Peshawar",
  "Quetta",
  "Hyderabad",
];

export function PublicLeadForm({
  slug,
  src,
}: {
  slug: string;
  src?: string;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [area, setArea] = useState("");
  const [propertyType, setPropertyType] = useState("house");
  const [budget, setBudget] = useState("");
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

    const query = src ? `?src=${encodeURIComponent(src)}` : "";
    const res = await fetch(`/api/public/leads${query}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug,
        name,
        phone,
        city,
        area,
        propertyType,
        budget: budget ? Number(budget) : 0,
        message,
        website,
      }),
    });

    const data = await res.json().catch(() => ({}));
    setSubmitting(false);

    if (!res.ok) {
      setError(data.error || "Unable to submit inquiry.");
      return;
    }

    setSubmitted(true);
  }

  if (submitted) {
    return (
      <Card className="p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
        <h2 className="mt-3 text-lg font-semibold">Inquiry Received</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
          Thank you. Our team will contact you shortly.
        </p>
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
          <label className="mb-1 block text-xs font-medium">Name *</label>
          <Input
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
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

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">City *</label>
            <Input
              required
              list="pk-cities"
              maxLength={80}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Lahore"
            />
            <datalist id="pk-cities">
              {PK_CITIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Area *</label>
            <Input
              required
              maxLength={120}
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="DHA Phase 6"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">Property Type *</label>
            <Select
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value)}
            >
              {LEAD_PROPERTY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Budget (PKR) *</label>
            <Input
              type="number"
              required
              min={100000}
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="25000000"
            />
            {budget && Number(budget) > 0 && (
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                {formatPKR(Number(budget))}
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium">Message</label>
          <Textarea
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Any specific requirements (optional)"
          />
        </div>

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? "Submitting..." : "Submit Inquiry"}
        </Button>
      </form>
    </Card>
  );
}
