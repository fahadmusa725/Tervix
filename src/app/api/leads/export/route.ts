import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Lead } from "@/models/Lead";
import {
  getTenantSession,
  requireAdmin,
  tenantFilter,
  unauthorizedResponse,
} from "@/lib/tenant";

const HEADERS = [
  "name",
  "phone",
  "email",
  "source",
  "budget",
  "interestedCity",
  "interestedArea",
  "propertyType",
  "status",
  "notes",
  "assignedAgent",
  "createdAt",
] as const;

const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;

function getPakistanDateString(now: Date = new Date()): string {
  const pkt = new Date(now.getTime() + PKT_OFFSET_MS);
  const y = pkt.getUTCFullYear();
  const m = String(pkt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(pkt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatExportPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) {
    return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  }
  return phone;
}

function formatPakistanDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(date)
    .replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
}

function toCsvCell(raw: unknown): string {
  let value = raw == null ? "" : String(raw);
  if (/^[=+\-@\t\r]/.test(value)) {
    value = `'${value}`;
  }
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function GET() {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();
  const denied = requireAdmin(session);
  if (denied) return denied;

  await connectDB();
  const leads = await Lead.find(tenantFilter(session))
    .populate({ path: "assignedTo", select: "name", match: tenantFilter(session) })
    .sort({ createdAt: -1 })
    .lean();

  const lines = [HEADERS.join(",")];

  for (const lead of leads) {
    const agent = lead.assignedTo as unknown as { name?: string } | null;
    const row = [
      lead.name,
      formatExportPhone(lead.phone || ""),
      lead.email || "",
      lead.source,
      lead.budget ?? 0,
      lead.interestedCity || "",
      lead.interestedArea || "",
      lead.propertyType,
      lead.status,
      lead.notes || "",
      agent?.name || "",
      lead.createdAt ? formatPakistanDateTime(new Date(lead.createdAt)) : "",
    ];
    lines.push(row.map(toCsvCell).join(","));
  }

  const csv = `\uFEFF${lines.join("\r\n")}`;
  const filename = `tervix-leads-${getPakistanDateString()}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
