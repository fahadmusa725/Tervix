import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { AgencyPayment, PAYMENT_METHODS } from "@/models/AgencyPayment";
import { Organization } from "@/models/Organization";
import { recalculateOrgPaidUntil } from "@/lib/billing";
import {
  badRequestResponse,
  getPlatformSession,
  isValidObjectId,
  notFoundResponse,
  requirePlatformAdmin,
} from "@/lib/tenant";

const createPaymentSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0").max(100_000_000),
  receivedAt: z.string().min(1, "Date received is required"),
  method: z.enum(PAYMENT_METHODS),
  paidUntil: z.string().min(1, "Paid until date is required"),
  note: z.string().trim().max(500).optional().default(""),
});

function parseDateInput(value: string, endOfDay = false): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (match) {
    const [, y, m, d] = match;
    const offset = "+05:00";
    const time = endOfDay ? "23:59:59.999" : "12:00:00.000";
    const parsed = new Date(`${y}-${m}-${d}T${time}${offset}`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: RouteContext) {
  const session = await getPlatformSession();
  const denied = requirePlatformAdmin(session);
  if (denied) return denied;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid agency ID");

  await connectDB();
  const orgId = new Types.ObjectId(id);
  const org = await Organization.findById(orgId).select("_id").lean();
  if (!org) return notFoundResponse("Agency not found");

  const payments = await AgencyPayment.find({ orgId })
    .sort({ receivedAt: -1, createdAt: -1 })
    .lean();

  return NextResponse.json({ payments });
}

export async function POST(req: Request, context: RouteContext) {
  const session = await getPlatformSession();
  const denied = requirePlatformAdmin(session);
  if (denied) return denied;
  if (!session) return notFoundResponse("Not found");

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid agency ID");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Invalid JSON body");
  }

  const parsed = createPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse(
      parsed.error.issues[0]?.message || "Validation failed"
    );
  }

  const receivedAt = parseDateInput(parsed.data.receivedAt, false);
  const paidUntil = parseDateInput(parsed.data.paidUntil, true);
  if (!receivedAt || !paidUntil) {
    return badRequestResponse("Invalid date format");
  }

  await connectDB();
  const orgId = new Types.ObjectId(id);
  const org = await Organization.findById(orgId).select("_id name").lean();
  if (!org) return notFoundResponse("Agency not found");

  const payment = await AgencyPayment.create({
    orgId,
    amount: parsed.data.amount,
    receivedAt,
    method: parsed.data.method,
    paidUntil,
    note: parsed.data.note,
    agencyName: org.name,
    agencyDeleted: false,
    recordedBy: new Types.ObjectId(session.adminId),
  });

  const nextPaidUntil = await recalculateOrgPaidUntil(orgId);

  return NextResponse.json(
    { payment, paidUntil: nextPaidUntil },
    { status: 201 }
  );
}
