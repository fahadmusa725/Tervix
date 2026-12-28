import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Lead } from "@/models/Lead";
import { LeadActivity } from "@/models/LeadActivity";
import { FollowUp } from "@/models/FollowUp";
import { Property } from "@/models/Property";
import { User } from "@/models/User";
import {
  badRequestResponse,
  getTenantSession,
  isValidObjectId,
  leadScopeFilter,
  notFoundResponse,
  rejectIfDemoOrg,
  requireAdmin,
  tenantFilter,
  unauthorizedResponse,
} from "@/lib/tenant";
import {
  getPhoneLast10,
  hasOtherAgentPhoneConflict,
  OTHER_AGENT_PHONE_ERROR,
} from "@/lib/phone";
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
    .populate({ path: "assignedTo", select: "name email", match: tenantFilter(session) })
    .populate({
      path: "linkedPropertyIds",
      select: "title type city area sizeValue sizeUnit price status",
      match: tenantFilter(session),
    })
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

  if (
    session.role === "agent" &&
    parsed.data.phone !== undefined &&
    getPhoneLast10(parsed.data.phone) !== getPhoneLast10(existing.phone)
  ) {
    if (await hasOtherAgentPhoneConflict(session, parsed.data.phone, id)) {
      return NextResponse.json(
        { error: OTHER_AGENT_PHONE_ERROR },
        { status: 409 }
      );
    }
  }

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
    const uniqueIds = Array.from(new Set(parsed.data.linkedPropertyIds));
    if (uniqueIds.some((pid) => !isValidObjectId(pid))) {
      return badRequestResponse("Invalid property ID in linkedPropertyIds");
    }
    const objectIds = uniqueIds.map((pid) => new Types.ObjectId(pid));
    if (objectIds.length > 0) {
      const count = await Property.countDocuments(
        tenantFilter(session, { _id: { $in: objectIds } })
      );
      if (count !== objectIds.length) {
        return badRequestResponse(
          "One or more linked properties do not belong to your organization"
        );
      }
    }
    updateData.linkedPropertyIds = objectIds;
  }

  const prevStatus = existing.status;
  const updated = await Lead.findOneAndUpdate(
    leadScopeFilter(session, { _id: new Types.ObjectId(id) }),
    { $set: updateData },
    { new: true }
  )
    .populate({ path: "assignedTo", select: "name email", match: tenantFilter(session) })
    .populate({
      path: "linkedPropertyIds",
      select: "title type city area sizeValue sizeUnit price status",
      match: tenantFilter(session),
    });

  if (updated && session.role === "admin" && parsed.data.assignedTo !== undefined) {
    const nextFollowUpAssignee =
      (updateData.assignedTo as Types.ObjectId | null) ??
      new Types.ObjectId(session.userId);
    await FollowUp.updateMany(
      tenantFilter(session, { leadId: updated._id, completedAt: null }),
      { $set: { assignedTo: nextFollowUpAssignee } }
    );
  }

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
  const denied = requireAdmin(session);
  if (denied) return denied;
  const demoBlocked = await rejectIfDemoOrg(session);
  if (demoBlocked) return demoBlocked;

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
