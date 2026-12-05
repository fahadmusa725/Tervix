import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Lead } from "@/models/Lead";
import { LeadActivity } from "@/models/LeadActivity";
import { FollowUp } from "@/models/FollowUp";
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
import { updateLeadSchema } from "@/lib/validations/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: RouteContext) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid lead ID");

  await connectDB();
  const lead = await Lead.findOne(
    leadScopeFilter(session, { _id: new Types.ObjectId(id) })
  )
    .populate("assignedTo", "name email")
    .populate("linkedPropertyIds", "title type city area sizeValue sizeUnit price status")
    .lean();

  if (!lead) return notFoundResponse("Lead not found");
  return NextResponse.json({ lead });
}

export async function PATCH(req: Request, context: RouteContext) {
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

  const parsed = updateLeadSchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse(
      parsed.error.issues[0]?.message || "Validation failed",
      parsed.error.issues
    );
  }

  await connectDB();
  const existing = await Lead.findOne(
    leadScopeFilter(session, { _id: new Types.ObjectId(id) })
  );
  if (!existing) return notFoundResponse("Lead not found");

  const updateData: Record<string, unknown> = { ...parsed.data };

  if (session.role === "agent") {
    delete updateData.assignedTo;
  } else if (parsed.data.assignedTo !== undefined) {
    if (parsed.data.assignedTo === null || parsed.data.assignedTo === "") {
      updateData.assignedTo = null;
    } else if (isValidObjectId(parsed.data.assignedTo)) {
      const assignee = await User.findOne(
        tenantFilter(session, { _id: new Types.ObjectId(parsed.data.assignedTo) })
      );
      if (!assignee) {
        return badRequestResponse("Assigned agent does not belong to your organization");
      }
      updateData.assignedTo = assignee._id;
    } else {
      return badRequestResponse("Invalid assignedTo user ID");
    }
  }

  if (parsed.data.linkedPropertyIds) {
    updateData.linkedPropertyIds = parsed.data.linkedPropertyIds
      .filter((pid) => isValidObjectId(pid))
      .map((pid) => new Types.ObjectId(pid));
  }

  const prevStatus = existing.status;
  const updated = await Lead.findOneAndUpdate(
    leadScopeFilter(session, { _id: new Types.ObjectId(id) }),
    { $set: updateData },
    { new: true }
  )
    .populate("assignedTo", "name email")
    .populate("linkedPropertyIds", "title type city area sizeValue sizeUnit price status");

  if (updated && parsed.data.status && parsed.data.status !== prevStatus) {
    await LeadActivity.create({
      orgId: new Types.ObjectId(session.orgId),
      leadId: updated._id,
      userId: new Types.ObjectId(session.userId),
      type: "status_change",
      content: `Status changed from ${prevStatus} to ${parsed.data.status}`,
      meta: { from: prevStatus, to: parsed.data.status },
    });
  }

  return NextResponse.json({ lead: updated });
}

export async function DELETE(_req: Request, context: RouteContext) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid lead ID");

  await connectDB();
  const deleted = await Lead.findOneAndDelete(
    leadScopeFilter(session, { _id: new Types.ObjectId(id) })
  );
  if (!deleted) return notFoundResponse("Lead not found");

  await Promise.all([
    LeadActivity.deleteMany(tenantFilter(session, { leadId: deleted._id })),
    FollowUp.deleteMany(tenantFilter(session, { leadId: deleted._id })),
  ]);

  return NextResponse.json({ ok: true });
}
