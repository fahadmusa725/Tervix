"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarPlus,
  MessageCircle,
  PhoneCall,
  StickyNote,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { useToast } from "@/components/ui/toast-provider";
import { formatPKR, getWhatsAppUrl } from "@/lib/utils";
import {
  LEAD_PROPERTY_TYPES,
  LEAD_SOURCES,
  LEAD_STATUSES,
} from "@/lib/constants";

interface PropertyItem {
  _id: string;
  title: string;
  city: string;
  area: string;
  sizeValue: number;
  sizeUnit: string;
  price: number;
  status: string;
}

interface LeadDetail {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  source: string;
  budget: number;
  interestedCity?: string;
  interestedArea?: string;
  propertyType: string;
  notes?: string;
  status: string;
  assignedTo?: { _id: string; name: string } | null;
  linkedPropertyIds: PropertyItem[];
}

interface ActivityItem {
  _id: string;
  type: "note" | "call" | "status_change";
  content: string;
  userId?: { name: string };
  createdAt: string;
}

interface TeamMember {
  _id: string;
  name: string;
  role: string;
}

export default function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const toast = useToast();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [activityType, setActivityType] = useState<"note" | "call">("note");
  const [activityText, setActivityText] = useState("");
  const [followUpDue, setFollowUpDue] = useState("");
  const [followUpNote, setFollowUpNote] = useState("");
  const [selectedPropertyId, setSelectedPropertyId] = useState("");

  const loadData = useCallback(async () => {
    const [leadRes, actRes, propRes, teamRes] = await Promise.all([
      fetch(`/api/leads/${id}`),
      fetch(`/api/leads/${id}/activities`),
      fetch("/api/properties"),
      fetch("/api/team"),
    ]);

    if (leadRes.ok) {
      const d = await leadRes.json();
      setLead(d.lead);
    }
    if (actRes.ok) {
      const d = await actRes.json();
      setActivities(d.activities || []);
    }
    if (propRes.ok) {
      const d = await propRes.json();
      setProperties(d.items || []);
    }
    if (teamRes.ok) {
      const d = await teamRes.json();
      setTeam(d.members || []);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadData();
    });
  }, [loadData]);

  async function handleSaveLead(e: React.FormEvent) {
    e.preventDefault();
    if (!lead) return;
    setSaving(true);

    const res = await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: lead.name,
        phone: lead.phone,
        email: lead.email || "",
        source: lead.source,
        budget: Number(lead.budget) || 0,
        interestedCity: lead.interestedCity || "",
        interestedArea: lead.interestedArea || "",
        propertyType: lead.propertyType,
        status: lead.status,
        notes: lead.notes || "",
        assignedTo: lead.assignedTo?._id || null,
      }),
    });

    setSaving(false);
    if (res.ok) {
      toast.success("Lead saved.");
      loadData();
    } else {
      toast.error("Failed to save lead.");
    }
  }

  async function handleDeleteLead() {
    setDeleting(true);
    const res = await fetch(`/api/leads/${id}`, { method: "DELETE" });
    setDeleting(false);
    if (res.ok) {
      toast.success("Lead deleted.");
      router.push("/leads");
    } else {
      toast.error("Failed to delete lead.");
      setConfirmDeleteOpen(false);
    }
  }

  async function handleAddActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!activityText.trim()) return;

    const res = await fetch(`/api/leads/${id}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: activityType, content: activityText }),
    });
    if (res.ok) {
      setActivityText("");
      toast.success("Activity logged.");
      loadData();
    } else {
      toast.error("Failed to log activity.");
    }
  }

  async function handleAddFollowUp(e: React.FormEvent) {
    e.preventDefault();
    if (!followUpDue || !followUpNote.trim()) {
      toast.error("Select a date, time, and note.");
      return;
    }

    const res = await fetch("/api/follow-ups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leadId: id,
        dueAt: new Date(followUpDue).toISOString(),
        note: followUpNote,
      }),
    });
    if (res.ok) {
      setFollowUpDue("");
      setFollowUpNote("");
      toast.success("Follow-up scheduled.");
    } else {
      toast.error("Failed to schedule follow-up.");
    }
  }

  async function handleLinkProperty() {
    if (!lead || !selectedPropertyId) return;
    const currentIds = lead.linkedPropertyIds.map((p) => p._id);
    if (currentIds.includes(selectedPropertyId)) return;

    await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        linkedPropertyIds: [...currentIds, selectedPropertyId],
      }),
    });
    setSelectedPropertyId("");
    loadData();
  }

  async function handleUnlinkProperty(propId: string) {
    if (!lead) return;
    const nextIds = lead.linkedPropertyIds
      .map((p) => p._id)
      .filter((pid) => pid !== propId);

    await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ linkedPropertyIds: nextIds }),
    });
    loadData();
  }

  if (loading) return <p className="text-sm text-slate-500">Loading lead...</p>;
  if (!lead) return <p className="text-sm text-red-600">Lead not found.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/leads">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">{lead.name}</h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              {lead.phone} • {formatPKR(lead.budget)}
            </p>
            <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
          <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>

        <div className="flex items-center gap-2">
          <a
            href={getWhatsAppUrl(
              lead.phone,
              `Assalam-o-Alaikum ${lead.name}, regarding your property inquiry.`
            )}
            target="_blank"
            rel="noreferrer"
          >
            <Button variant="outline" size="sm">
              <MessageCircle className="h-4 w-4 text-emerald-600" />
              WhatsApp
            </Button>
          </a>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setConfirmDeleteOpen(true)}
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
          <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
        <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <h2 className="mb-4 font-semibold">Lead Details</h2>
          <form onSubmit={handleSaveLead} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Name</label>
                <Input
                  value={lead.name}
                  onChange={(e) => setLead({ ...lead, name: e.target.value })}
                />
                <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Phone</label>
                <Input
                  value={lead.phone}
                  onChange={(e) => setLead({ ...lead, phone: e.target.value })}
                />
                <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
              <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Status</label>
                <Select
                  value={lead.status}
                  onChange={(e) => setLead({ ...lead, status: e.target.value })}
                >
                  {LEAD_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
                <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Source</label>
                <Select
                  value={lead.source}
                  onChange={(e) => setLead({ ...lead, source: e.target.value })}
                >
                  {LEAD_SOURCES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
                <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Property Type</label>
                <Select
                  value={lead.propertyType}
                  onChange={(e) =>
                    setLead({ ...lead, propertyType: e.target.value })
                  }
                >
                  {LEAD_PROPERTY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>
                <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
              <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Budget (PKR)</label>
                <Input
                  type="number"
                  value={lead.budget}
                  onChange={(e) =>
                    setLead({ ...lead, budget: Number(e.target.value) })
                  }
                />
                <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
              <div>
                <label className="mb-1 block text-xs font-medium">City</label>
                <Input
                  value={lead.interestedCity || ""}
                  onChange={(e) =>
                    setLead({ ...lead, interestedCity: e.target.value })
                  }
                />
                <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Area</label>
                <Input
                  value={lead.interestedArea || ""}
                  onChange={(e) =>
                    setLead({ ...lead, interestedArea: e.target.value })
                  }
                />
                <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
              <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>

            {team.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-medium">Assigned Agent</label>
                <Select
                  value={lead.assignedTo?._id || ""}
                  onChange={(e) => {
                    const m = team.find((t) => t._id === e.target.value);
                    setLead({
                      ...lead,
                      assignedTo: m ? { _id: m._id, name: m.name } : null,
                    });
                  }}
                >
                  <option value="">Unassigned</option>
                  {team.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name} ({m.role})
                    </option>
                  ))}
                </Select>
                <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium">Notes</label>
              <Textarea
                value={lead.notes || ""}
                onChange={(e) => setLead({ ...lead, notes: e.target.value })}
              />
              <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>

            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </form>

          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-zinc-800">
            <h3 className="font-semibold">Linked Properties</h3>
            <div className="mt-2 flex gap-2">
              <Select
                value={selectedPropertyId}
                onChange={(e) => setSelectedPropertyId(e.target.value)}
              >
                <option value="">Select a property to link...</option>
                {properties.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title} ({p.city} - {formatPKR(p.price)})
                  </option>
                ))}
              </Select>
              <Button type="button" variant="outline" onClick={handleLinkProperty}>
                Link
              </Button>
              <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>

            <div className="mt-3 space-y-2">
              {lead.linkedPropertyIds.map((p) => (
                <div
                  key={p._id}
                  className="flex items-center justify-between rounded-md border border-slate-200 p-2.5 text-sm dark:border-zinc-800"
                >
                  <div>
                    <p className="font-medium">{p.title}</p>
                    <p className="text-xs text-slate-500">
                      {p.area}, {p.city} • {p.sizeValue} {p.sizeUnit} •{" "}
                      {formatPKR(p.price)}
                    </p>
                    <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleUnlinkProperty(p._id)}
                  >
                    Remove
                  </Button>
                  <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
              ))}
              <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
            <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 font-semibold">
              <CalendarPlus className="h-4 w-4 text-emerald-600" />
              Schedule Follow-up
            </h2>
            <form onSubmit={handleAddFollowUp} className="space-y-3">
              <DateTimePicker
                value={followUpDue}
                onChange={setFollowUpDue}
              />
              <Input
                required
                placeholder="Call client for site visit..."
                value={followUpNote}
                onChange={(e) => setFollowUpNote(e.target.value)}
              />
              <Button type="submit" size="sm" className="w-full">
                Schedule
              </Button>
            </form>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold">Activity Timeline</h2>
            <form onSubmit={handleAddActivity} className="space-y-2">
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={activityType === "note" ? "default" : "outline"}
                  onClick={() => setActivityType("note")}
                >
                  <StickyNote className="h-3.5 w-3.5" />
                  Note
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={activityType === "call" ? "default" : "outline"}
                  onClick={() => setActivityType("call")}
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Call
                </Button>
                <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
              <Textarea
                required
                placeholder={`Log a ${activityType}...`}
                value={activityText}
                onChange={(e) => setActivityText(e.target.value)}
              />
              <Button type="submit" size="sm" className="w-full">
                Add Activity
              </Button>
            </form>

            <div className="mt-4 space-y-3">
              {activities.map((act) => (
                <div
                  key={act._id}
                  className="border-l-2 border-emerald-500 pl-3 text-sm"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <Badge>{act.type.replace("_", " ")}</Badge>
                    <span>{new Date(act.createdAt).toLocaleString()}</span>
                    <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
                  <p className="mt-1">{act.content}</p>
                  {act.userId?.name && (
                    <p className="text-[11px] text-slate-400">
                      by {act.userId.name}
                    </p>
                  )}
                  <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
              ))}
              <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
          </Card>
          <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
        <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Lead"
        message="This will permanently delete this lead, its activity timeline, and its follow-ups."
        loading={deleting}
        onConfirm={handleDeleteLead}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
