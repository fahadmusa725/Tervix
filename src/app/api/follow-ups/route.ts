import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { FollowUp } from "@/models/FollowUp";
import { Lead } from "@/models/Lead";
import { User } from "@/models/User";
import {
  badRequestResponse,
  getTenantSession,
  isValidObjectId,
  leadScopeFilter,
  notFoundResponse,
  tenantFilter,
  unauthorizedResponse,
} from "@/lib/tenant";
import { createFollowUpSchema } from "@/lib/validations/schemas";
import { getPakistanDayBounds } from "@/lib/utils";

export async function GET(req: Request) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  await connectDB();
  const { searchParams } = new URL(req.url);
  const view = searchParams.get("view") || "today";
  const leadId = searchParams.get("leadId");

  const { startOfToday, endOfToday } = getPakistanDayBounds();

  const baseFilter = leadScopeFilter(session);
  const filter: Record<string, unknown> = { ...baseFilter };

  if (leadId && isValidObjectId(leadId)) {
    filter.leadId = new Types.ObjectId(leadId);
  } else if (view === "today") {
    filter.completedAt = null;
    filter.dueAt = { $gte: startOfToday, $lte: endOfToday };
  } else if (view === "overdue") {
    filter.completedAt = null;
    filter.dueAt = { $lt: startOfToday };
  } else if (view === "upcoming") {
    filter.completedAt = null;
    filter.dueAt = { $gt: endOfToday };
  } else if (view === "completed") {
    filter.completedAt = { $ne: null };
  }

  const [items, todayCount, overdueCount] = await Promise.all([
    FollowUp.find(filter)
      .populate({ path: "leadId", select: "name phone status", match: tenantFilter(session) })
      .populate({ path: "assignedTo", select: "name", match: tenantFilter(session) })
      .sort({ dueAt: 1 })
      .lean(),
    FollowUp.countDocuments({
      ...baseFilter,
      completedAt: null,
      dueAt: { $gte: startOfToday, $lte: endOfToday },
    }),
    FollowUp.countDocuments({
      ...baseFilter,
      completedAt: null,
      dueAt: { $lt: startOfToday },
    }),
  ]);

  return NextResponse.json({
    items,
    counts: {
      today: todayCount,
      overdue: overdueCount,
      badge: todayCount + overdueCount,
    },
  });
}

export async function POST(req: Request) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Invalid JSON body");
  }

  const parsed = createFollowUpSchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse(
      parsed.error.issues[0]?.message || "Validation failed"
    );
  }

  if (!isValidObjectId(parsed.data.leadId)) {
    return badRequestResponse("Invalid lead ID");
  }

  const dueAt = new Date(parsed.data.dueAt);
  if (Number.isNaN(dueAt.getTime())) {
    return badRequestResponse("Invalid due date");
  }

  await connectDB();
  const lead = await Lead.findOne(
    leadScopeFilter(session, { _id: new Types.ObjectId(parsed.data.leadId) })
  );
  if (!lead) return notFoundResponse("Lead not found");

  let assignedTo = new Types.ObjectId(session.userId);
  if (
    session.role === "admin" &&
    parsed.data.assignedTo
  ) {
    if (!isValidObjectId(parsed.data.assignedTo)) {
      return badRequestResponse("Invalid assignedTo user ID");
    }
    const assignee = await User.findOne(
      tenantFilter(session, { _id: new Types.ObjectId(parsed.data.assignedTo) })
    ).select("_id");
    if (!assignee) {
      return badRequestResponse("Assigned user does not belong to your organization");
    }
    assignedTo = assignee._id as Types.ObjectId;
  } else if (lead.assignedTo) {
    assignedTo = lead.assignedTo;
  }

  const followUp = await FollowUp.create({
    orgId: new Types.ObjectId(session.orgId),
    leadId: lead._id,
    assignedTo,
    dueAt,
    note: parsed.data.note,
  });

  const populated = await FollowUp.findOne(
    tenantFilter(session, { _id: followUp._id })
  )
    .populate({ path: "leadId", select: "name phone status", match: tenantFilter(session) })
    .populate({ path: "assignedTo", select: "name", match: tenantFilter(session) })
    .lean();

  return NextResponse.json({ followUp: populated }, { status: 201 });
}
