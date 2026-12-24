"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Download,
  KanbanSquare,
  MessageCircle,
  Plus,
  Search,
  Table as TableIcon,
  Upload,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { formatPKR, getWhatsAppUrl } from "@/lib/utils";
import {
  LEAD_PROPERTY_TYPES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  type LeadStatus,
} from "@/lib/constants";

interface LeadItem {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  source: string;
  budget: number;
  interestedArea?: string;
  interestedCity?: string;
  propertyType: string;
  status: LeadStatus;
  assignedTo?: { _id: string; name: string } | null;
  createdAt: string;
}

interface TeamMember {
  _id: string;
  name: string;
  role: string;
}

const STATUS_BADGE: Record<
  LeadStatus,
  "default" | "secondary" | "warning" | "success" | "destructive"
> = {
  New: "secondary",
  Contacted: "default",
  "Site Visit": "warning",
  Negotiation: "warning",
  "Closed Won": "success",
  "Closed Lost": "destructive",
};

function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      if (row.some((c) => c.trim().length > 0)) rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\r") {
      if (clean[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((c) => c.trim().length > 0)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((c) => c.trim().length > 0)) rows.push(row);
  }

  return rows;
}

export default function LeadsPage() {
  const [view, setView] = useState<"kanban" | "table">("kanban");
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [agentFilter, setAgentFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const [showNewModal, setShowNewModal] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);

  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    source: "Zameen",
    budget: "",
    interestedCity: "Lahore",
    interestedArea: "",
    propertyType: "house",
    status: "New",
    assignedTo: "",
    notes: "",
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [phoneDup, setPhoneDup] = useState<{
    matches: Array<{ _id: string; name: string; status: string }>;
    hasOtherAgentMatch: boolean;
  }>({ matches: [], hasOtherAgentMatch: false });

  const [csvRows, setCsvRows] = useState<Array<Record<string, string>>>([]);
  const [csvErrors, setCsvErrors] = useState<Array<{ row: number; message: string }>>([]);
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvResult, setCsvResult] = useState("");

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (sourceFilter !== "all") params.set("source", sourceFilter);
    if (agentFilter !== "all") params.set("agent", agentFilter);
    params.set("page", String(view === "kanban" ? 1 : page));
    params.set("limit", view === "kanban" ? "100" : "15");

    const res = await fetch(`/api/leads?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setLeads(data.items || []);
      setTotalPages(data.totalPages || 1);
    }
    setLoading(false);
  }, [search, statusFilter, sourceFilter, agentFilter, page, view]);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchLeads();
    });
  }, [fetchLeads]);

  useEffect(() => {
    fetch("/api/team")
      .then((r) => {
        if (!r.ok) return null;
        setIsAdmin(true);
        return r.json();
      })
      .then((d) => {
        if (d?.members) setTeam(d.members);
      })
      .catch(() => {});
  }, []);

  async function handleStatusDrop(newStatus: LeadStatus) {
    if (!draggedId) return;
    const target = leads.find((l) => l._id === draggedId);
    setDraggedId(null);
    if (!target || target.status === newStatus) return;

    setLeads((prev) =>
      prev.map((l) => (l._id === target._id ? { ...l, status: newStatus } : l))
    );

    const res = await fetch(`/api/leads/${target._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (!res.ok) {
      fetchLeads();
    }
  }

  useEffect(() => {
    if (!showNewModal) return;
    const digits = form.phone.replace(/\D/g, "");
    if (digits.length < 10) {
      queueMicrotask(() =>
        setPhoneDup({ matches: [], hasOtherAgentMatch: false })
      );
      return;
    }

    let active = true;
    const timer = setTimeout(() => {
      fetch(`/api/leads/check-phone?phone=${encodeURIComponent(form.phone)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && d) {
            setPhoneDup({
              matches: d.matches || [],
              hasOtherAgentMatch: Boolean(d.hasOtherAgentMatch),
            });
          }
        })
        .catch(() => {});
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [form.phone, showNewModal]);

  async function handleCreateLead(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setSaving(true);

    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        budget: Number(form.budget) || 0,
        assignedTo: form.assignedTo || null,
      }),
    });

    const data = await res.json().catch(() => ({}));
    setSaving(false);

    if (!res.ok) {
      setFormError(data.error || "Failed to create lead");
      return;
    }

    setShowNewModal(false);
    setPhoneDup({ matches: [], hasOtherAgentMatch: false });
    setForm({
      name: "",
      phone: "",
      email: "",
      source: "Zameen",
      budget: "",
      interestedCity: "Lahore",
      interestedArea: "",
      propertyType: "house",
      status: "New",
      assignedTo: "",
      notes: "",
    });
    fetchLeads();
  }

  function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setCsvResult("");
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const records = parseCsv(text);

      if (records.length < 2) {
        setCsvRows([]);
        setCsvErrors([{ row: 1, message: "CSV must have header and at least one row" }]);
        return;
      }

      const headers = records[0].map((h) => h.trim());
      const parsedRows: Array<Record<string, string>> = [];
      const errs: Array<{ row: number; message: string }> = [];

      for (let i = 1; i < records.length; i++) {
        const cols = records[i].map((c) => c.trim());
        const obj: Record<string, string> = {};
        headers.forEach((h, idx) => {
          if (cols[idx] !== undefined) obj[h] = cols[idx];
        });

        if (!obj.name || obj.name.length < 2) {
          errs.push({ row: i, message: "Missing or short name" });
        } else if (!obj.phone || obj.phone.length < 7) {
          errs.push({ row: i, message: "Missing or invalid phone" });
        }
        parsedRows.push(obj);
      }

      setCsvRows(parsedRows);
      setCsvErrors(errs);
    };
    reader.readAsText(file);
  }

  async function handleCsvImport() {
    if (csvRows.length === 0) return;
    setCsvImporting(true);
    setCsvResult("");

    const res = await fetch("/api/leads/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows: csvRows }),
    });
    const data = await res.json().catch(() => ({}));
    setCsvImporting(false);

    if (!res.ok) {
      setCsvResult(data.error || "Import failed");
      return;
    }

    setCsvResult(
      `Imported ${data.importedCount} leads. ${data.errorCount || 0} rows skipped.`
    );
    fetchLeads();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Leads</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Drag cards across stages or switch to table view
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
            <Button
              size="sm"
              variant={view === "kanban" ? "default" : "ghost"}
              onClick={() => setView("kanban")}
            >
              <KanbanSquare className="h-4 w-4" />
              Board
            </Button>
            <Button
              size="sm"
              variant={view === "table" ? "default" : "ghost"}
              onClick={() => setView("table")}
            >
              <TableIcon className="h-4 w-4" />
              Table
            </Button>
          </div>

          {isAdmin && (
            <Button
              variant="outline"
              size="sm"
              type="button"
              title="Downloads all your leads as a file you can open in Excel"
              onClick={() => {
                window.location.href = "/api/leads/export";
              }}
            >
              <Download className="h-4 w-4" />
              Download Leads (Excel)
            </Button>
          )}

          <Button variant="outline" size="sm" onClick={() => setShowCsvModal(true)}>
            <Upload className="h-4 w-4" />
            Import from Excel (CSV)
          </Button>

          <Button size="sm" onClick={() => setShowNewModal(true)}>
            <Plus className="h-4 w-4" />
            New Lead
          </Button>
        </div>
      </div>

      <Card className="space-y-3 p-3">
        <div className="relative max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            className="pl-8"
            placeholder="Search name, phone, area..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        {view === "table" && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-slate-500 dark:text-zinc-400">
              Status:
            </span>
            {["all", ...LEAD_STATUSES].map((s) => {
              const active = statusFilter === s;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setStatusFilter(s);
                    setPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-emerald-600 text-white dark:bg-emerald-500"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                  }`}
                >
                  {s === "all" ? "All" : s}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-slate-500 dark:text-zinc-400">
            Came From:
          </span>
          {["all", ...LEAD_SOURCES].map((s) => {
            const active = sourceFilter === s;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSourceFilter(s);
                  setPage(1);
                }}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-emerald-600 text-white dark:bg-emerald-500"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                }`}
              >
                {s === "all" ? "All" : s}
              </button>
            );
          })}
        </div>

        {team.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-slate-500 dark:text-zinc-400">
              Agent:
            </span>
            {[
              { id: "all", label: "All" },
              { id: "unassigned", label: "Unassigned" },
              ...team.map((m) => ({ id: m._id, label: m.name })),
            ].map((a) => {
              const active = agentFilter === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setAgentFilter(a.id);
                    setPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-emerald-600 text-white dark:bg-emerald-500"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                  }`}
                >
                  {a.label}
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {loading ? (
        <p className="text-sm text-slate-500">Loading leads...</p>
      ) : view === "kanban" ? (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {LEAD_STATUSES.map((colStatus) => {
            const colLeads = leads.filter((l) => l.status === colStatus);
            return (
              <div
                key={colStatus}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleStatusDrop(colStatus)}
                className="flex w-[260px] min-w-[260px] shrink-0 flex-col rounded-lg border border-slate-200 bg-slate-100/70 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/50"
              >
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    {colStatus}
                  </span>
                  <Badge>{colLeads.length}</Badge>
                </div>

                <div className="space-y-2">
                  {colLeads.map((lead) => (
                    <Card
                      key={lead._id}
                      draggable
                      onDragStart={() => setDraggedId(lead._id)}
                      className="cursor-grab p-3 transition hover:border-emerald-500 active:cursor-grabbing"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/leads/${lead._id}`}
                          className="min-w-0 flex-1 break-words text-sm font-medium hover:text-emerald-600 hover:underline"
                        >
                          {lead.name}
                        </Link>
                        <a
                          href={getWhatsAppUrl(
                            lead.phone,
                            `Assalam-o-Alaikum ${lead.name}, following up regarding your property inquiry.`
                          )}
                          target="_blank"
                          rel="noreferrer"
                          title="Chat on WhatsApp"
                          className="shrink-0 text-emerald-600 hover:text-emerald-700"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </a>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                        {lead.phone}
                      </p>
                      <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        {formatPKR(lead.budget)}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-zinc-400">
                        <span>{lead.source}</span>
                        <span className="break-words text-right">
                          {lead.assignedTo?.name || "Unassigned"}
                        </span>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Came From</th>
                  <th className="px-4 py-3">Budget</th>
                  <th className="px-4 py-3">Area / City</th>
                  <th className="px-4 py-3">Agent</th>
                  <th className="px-4 py-3">WhatsApp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {leads.map((lead) => (
                  <tr key={lead._id} className="hover:bg-slate-50 dark:hover:bg-zinc-900/60">
                    <td className="px-4 py-3 font-medium">
                      <Link
                        href={`/leads/${lead._id}`}
                        className="hover:text-emerald-600 hover:underline"
                      >
                        {lead.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{lead.phone}</td>
                    <td className="px-4 py-3">
                      <Badge variant={STATUS_BADGE[lead.status]}>
                        {lead.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">{lead.source}</td>
                    <td className="px-4 py-3">{formatPKR(lead.budget)}</td>
                    <td className="px-4 py-3">
                      {[lead.interestedArea, lead.interestedCity]
                        .filter(Boolean)
                        .join(", ") || "-"}
                    </td>
                    <td className="px-4 py-3">
                      {lead.assignedTo?.name || "Unassigned"}
                    </td>
                    <td className="px-4 py-3">
                      <a
                        href={getWhatsAppUrl(lead.phone)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Chat
                      </a>
                    </td>
                  </tr>
                ))}
                {leads.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      No leads found. Click New Lead or Import from Excel (CSV) to add buyers.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm dark:border-zinc-800">
            <span className="text-slate-500">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="max-h-[90vh] w-full max-w-lg overflow-y-auto p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Add New Lead</h2>
              <button onClick={() => setShowNewModal(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleCreateLead} className="space-y-3">
              {formError && (
                <div className="rounded-md bg-red-50 p-2.5 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
                  {formError}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Name *</label>
                  <Input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Usman Tariq"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Phone *</label>
                  <Input
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="03001234567"
                  />
                  {(phoneDup.matches.length > 0 || phoneDup.hasOtherAgentMatch) && (
                    <div
                      className={`mt-1.5 space-y-1 rounded-md p-2 text-xs ${
                        phoneDup.hasOtherAgentMatch
                          ? "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                          : "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                      }`}
                    >
                      {phoneDup.matches.map((m) => (
                        <p key={m._id}>
                          This number is already saved as{" "}
                          <Link
                            href={`/leads/${m._id}`}
                            className="font-medium underline"
                          >
                            {m.name}
                          </Link>{" "}
                          ({m.status}).
                        </p>
                      ))}
                      {phoneDup.hasOtherAgentMatch && (
                        <p>
                          This number is already with another agent. Ask your admin.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Email</label>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Budget (PKR)</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.budget}
                    onChange={(e) => setForm({ ...form, budget: e.target.value })}
                    placeholder="25000000"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Came From</label>
                  <Select
                    value={form.source}
                    onChange={(e) => setForm({ ...form, source: e.target.value })}
                  >
                    {LEAD_SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Property Type</label>
                  <Select
                    value={form.propertyType}
                    onChange={(e) => setForm({ ...form, propertyType: e.target.value })}
                  >
                    {LEAD_PROPERTY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Status</label>
                  <Select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    {LEAD_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">City</label>
                  <Input
                    value={form.interestedCity}
                    onChange={(e) =>
                      setForm({ ...form, interestedCity: e.target.value })
                    }
                    placeholder="Lahore"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Area</label>
                  <Input
                    value={form.interestedArea}
                    onChange={(e) =>
                      setForm({ ...form, interestedArea: e.target.value })
                    }
                    placeholder="DHA Phase 6"
                  />
                </div>
              </div>

              {team.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs font-medium">Assign To</label>
                  <Select
                    value={form.assignedTo}
                    onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                  >
                    <option value="">Unassigned</option>
                    {team.map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.name} ({m.role})
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium">Notes</label>
                <Textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Looking for 10 marla corner plot..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowNewModal(false);
                    setPhoneDup({ matches: [], hasOtherAgentMatch: false });
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={saving || phoneDup.hasOtherAgentMatch}
                >
                  {saving ? "Saving..." : "Create Lead"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {showCsvModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="max-h-[90vh] w-full max-w-lg overflow-y-auto p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Import Leads from Excel (CSV)</h2>
              <button onClick={() => setShowCsvModal(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Expected columns:{" "}
              <code>
                name,phone,email,source,budget,interestedCity,interestedArea,propertyType,status,notes
              </code>
            </p>

            <Input
              type="file"
              accept=".csv,text/csv"
              className="mt-3"
              onChange={handleCsvFile}
            />

            {csvRows.length > 0 && (
              <p className="mt-3 text-sm">
                Parsed <strong>{csvRows.length}</strong> rows.
              </p>
            )}

            {csvErrors.length > 0 && (
              <div className="mt-3 max-h-32 overflow-y-auto rounded-md bg-amber-50 p-2.5 text-xs text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                {csvErrors.map((err, i) => (
                  <div key={i}>
                    Row {err.row}: {err.message}
                  </div>
                ))}
              </div>
            )}

            {csvResult && (
              <div className="mt-3 rounded-md bg-emerald-50 p-2.5 text-sm text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                {csvResult}
              </div>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCsvModal(false)}>
                Close
              </Button>
              <Button
                disabled={csvRows.length === 0 || csvImporting}
                onClick={handleCsvImport}
              >
                {csvImporting ? "Importing..." : "Import Valid Rows"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
