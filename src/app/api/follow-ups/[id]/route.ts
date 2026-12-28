import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { FollowUp } from "@/models/FollowUp";
import {
  badRequestResponse,
  getTenantSession,
  isValidObjectId,
  leadScopeFilter,
  notFoundResponse,
  tenantFilter,
  unauthorizedResponse,
} from "@/lib/tenant";
import { updateFollowUpSchema } from "@/lib/validations/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, context: RouteContext) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid follow-up ID");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Invalid JSON body");
  }

  const parsed = updateFollowUpSchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse(
      parsed.error.issues[0]?.message || "Validation failed"
    );
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.completed !== undefined) {
    updateData.completedAt = parsed.data.completed ? new Date() : null;
  }
  if (parsed.data.note !== undefined) {
    updateData.note = parsed.data.note;
  }
  if (parsed.data.dueAt !== undefined) {
    const due = new Date(parsed.data.dueAt);
    if (Number.isNaN(due.getTime())) {
      return badRequestResponse("Invalid due date");
    }
    updateData.dueAt = due;
  }

  await connectDB();
  const updated = await FollowUp.findOneAndUpdate(
    leadScopeFilter(session, { _id: new Types.ObjectId(id) }),
    { $set: updateData },
    { new: true }
  )
    .populate({ path: "leadId", select: "name phone status", match: tenantFilter(session) })
    .populate({ path: "assignedTo", select: "name", match: tenantFilter(session) })
    .lean();

  if (!updated) return notFoundResponse("Follow-up not found");
  return NextResponse.json({ followUp: updated });
}

export async function DELETE(_req: Request, context: RouteContext) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid follow-up ID");

  await connectDB();
  const deleted = await FollowUp.findOneAndDelete(
    leadScopeFilter(session, { _id: new Types.ObjectId(id) })
  );
  if (!deleted) return notFoundResponse("Follow-up not found");

  return NextResponse.json({ ok: true });
}
