import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { AgencyPayment } from "@/models/AgencyPayment";
import { recalculateOrgPaidUntil } from "@/lib/billing";
import {
  badRequestResponse,
  getPlatformSession,
  isValidObjectId,
  notFoundResponse,
  requirePlatformAdmin,
} from "@/lib/tenant";

type RouteContext = { params: Promise<{ id: string; paymentId: string }> };

export async function DELETE(_req: Request, context: RouteContext) {
  const session = await getPlatformSession();
  const denied = requirePlatformAdmin(session);
  if (denied) return denied;

  const { id, paymentId } = await context.params;
  if (!isValidObjectId(id) || !isValidObjectId(paymentId)) {
    return badRequestResponse("Invalid ID");
  }

  await connectDB();
  const orgId = new Types.ObjectId(id);
  const deleted = await AgencyPayment.findOneAndDelete({
    _id: new Types.ObjectId(paymentId),
    orgId,
  });

  if (!deleted) return notFoundResponse("Payment not found");

  const paidUntil = await recalculateOrgPaidUntil(orgId);
  return NextResponse.json({ ok: true, paidUntil });
}
