import { NextResponse } from "next/server";
import { Types } from "mongoose";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { Lead } from "@/models/Lead";
import { User } from "@/models/User";
import {
  badRequestResponse,
  getTenantSession,
  isValidObjectId,
  notFoundResponse,
  rejectIfDemoOrg,
  requireAdmin,
  tenantFilter,
  unauthorizedResponse,
} from "@/lib/tenant";
import { updateTeamMemberSchema } from "@/lib/validations/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, context: RouteContext) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();
  const denied = requireAdmin(session);
  if (denied) return denied;
  const demoBlocked = await rejectIfDemoOrg(session);
  if (demoBlocked) return demoBlocked;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid member ID");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Invalid JSON body");
  }

  const parsed = updateTeamMemberSchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse(
      parsed.error.issues[0]?.message || "Validation failed"
    );
  }

  if (parsed.data.isActive === undefined && !parsed.data.newPassword) {
    return badRequestResponse("Nothing to update");
  }

  if (parsed.data.isActive === false && id === session.userId) {
    return badRequestResponse("You cannot block your own account.");
  }

  await connectDB();
  const target = await User.findOne(
    tenantFilter(session, { _id: new Types.ObjectId(id) })
  )
    .select("_id name email role isActive")
    .lean();

  if (!target) return notFoundResponse("Team member not found");

  const $set: Record<string, unknown> = {};
  const $inc: Record<string, number> = {};

  if (parsed.data.isActive !== undefined) {
    $set.isActive = parsed.data.isActive;
    if (parsed.data.isActive === false) {
      $inc.sessionVersion = 1;
    }
  }

  if (parsed.data.newPassword) {
    $set.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    $inc.sessionVersion = 1;
  }

  const updateOp: Record<string, unknown> = {};
  if (Object.keys($set).length > 0) updateOp.$set = $set;
  if (Object.keys($inc).length > 0) updateOp.$inc = $inc;

  const updated = await User.findOneAndUpdate(
    tenantFilter(session, { _id: target._id }),
    updateOp,
    { new: true }
  )
    .select("name email role isActive")
    .lean();

  const leadCount = await Lead.countDocuments(
    tenantFilter(session, { assignedTo: target._id })
  );

  return NextResponse.json({
    member: updated ? { ...updated, leadCount } : null,
  });
}
