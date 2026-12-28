import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Lead } from "@/models/Lead";
import { LeadActivity } from "@/models/LeadActivity";
import {
  badRequestResponse,
  getTenantSession,
  isValidObjectId,
  leadScopeFilter,
  notFoundResponse,
  tenantFilter,
  unauthorizedResponse,
} from "@/lib/tenant";
import { createActivitySchema } from "@/lib/validations/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: RouteContext) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid lead ID");

  await connectDB();
  const lead = await Lead.findOne(
    leadScopeFilter(session, { _id: new Types.ObjectId(id) })
  ).select("_id");
  if (!lead) return notFoundResponse("Lead not found");

  const activities = await LeadActivity.find(
    tenantFilter(session, { leadId: lead._id })
  )
    .populate({ path: "userId", select: "name role", match: tenantFilter(session) })
    .sort({ createdAt: -1 })
    .lean();

  return NextResponse.json({ activities });
}

export async function POST(req: Request, context: RouteContext) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid lead ID");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Invalid JSON body");
  }

  const parsed = createActivitySchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse(
      parsed.error.issues[0]?.message || "Validation failed"
    );
  }

  await connectDB();
  const lead = await Lead.findOne(
    leadScopeFilter(session, { _id: new Types.ObjectId(id) })
  ).select("_id");
  if (!lead) return notFoundResponse("Lead not found");

  const activity = await LeadActivity.create({
    orgId: new Types.ObjectId(session.orgId),
    leadId: lead._id,
    userId: new Types.ObjectId(session.userId),
    type: parsed.data.type,
    content: parsed.data.content,
  });

  const populated = await LeadActivity.findOne(
    tenantFilter(session, { _id: activity._id })
  )
    .populate({ path: "userId", select: "name role", match: tenantFilter(session) })
    .lean();

  return NextResponse.json({ activity: populated }, { status: 201 });
}
