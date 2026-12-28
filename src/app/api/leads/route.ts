import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Lead } from "@/models/Lead";
import { LeadActivity } from "@/models/LeadActivity";
import { User } from "@/models/User";
import {
  badRequestResponse,
  getTenantSession,
  isValidObjectId,
  leadScopeFilter,
  tenantFilter,
  unauthorizedResponse,
} from "@/lib/tenant";
import { hasOtherAgentPhoneConflict, OTHER_AGENT_PHONE_ERROR } from "@/lib/phone";
import { createLeadSchema } from "@/lib/validations/schemas";

export async function GET(req: Request) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  await connectDB();
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";
  const source = searchParams.get("source")?.trim() || "";
  const agent = searchParams.get("agent")?.trim() || "";
  const rawPage = Number(searchParams.get("page"));
  const rawLimit = Number(searchParams.get("limit"));
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(100, Math.floor(rawLimit))
      : 20;

  const filter: Record<string, unknown> = leadScopeFilter(session);

  if (status && status !== "all") {
    filter.status = status;
  }
  if (source && source !== "all") {
    filter.source = source;
  }
  if (agent && agent !== "all" && session.role === "admin") {
    if (agent === "unassigned") {
      filter.assignedTo = null;
    } else if (isValidObjectId(agent)) {
      filter.assignedTo = new Types.ObjectId(agent);
    }
  }
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [
      { name: regex },
      { phone: regex },
      { email: regex },
      { interestedArea: regex },
      { interestedCity: regex },
    ];
  }

  const [items, total] = await Promise.all([
    Lead.find(filter)
      .populate({ path: "assignedTo", select: "name email", match: tenantFilter(session) })
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Lead.countDocuments(filter),
  ]);

  return NextResponse.json({
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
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

  const parsed = createLeadSchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse(
      parsed.error.issues[0]?.message || "Validation failed",
      parsed.error.issues
    );
  }

  await connectDB();

  if (await hasOtherAgentPhoneConflict(session, parsed.data.phone)) {
    return NextResponse.json(
      { error: OTHER_AGENT_PHONE_ERROR },
      { status: 409 }
    );
  }

  let assignedTo: Types.ObjectId | null = null;
  if (session.role === "agent") {
    assignedTo = new Types.ObjectId(session.userId);
  } else if (parsed.data.assignedTo && isValidObjectId(parsed.data.assignedTo)) {
    const assignee = await User.findOne(
      tenantFilter(session, { _id: new Types.ObjectId(parsed.data.assignedTo) })
    );
    if (!assignee) {
      return badRequestResponse("Assigned agent does not belong to your organization");
    }
    assignedTo = assignee._id as Types.ObjectId;
  }

  const lead = await Lead.create({
    ...parsed.data,
    orgId: new Types.ObjectId(session.orgId),
    assignedTo,
  });

  await LeadActivity.create({
    orgId: new Types.ObjectId(session.orgId),
    leadId: lead._id,
    userId: new Types.ObjectId(session.userId),
    type: "status_change",
    content: `Lead created with status ${lead.status}`,
    meta: { to: lead.status },
  });

  return NextResponse.json({ lead }, { status: 201 });
}
