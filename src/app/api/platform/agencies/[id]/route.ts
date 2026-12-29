import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Organization } from "@/models/Organization";
import {
  badRequestResponse,
  getPlatformSession,
  isValidObjectId,
  notFoundResponse,
  requirePlatformAdmin,
} from "@/lib/tenant";

const updateAgencySchema = z.object({
  isActive: z.boolean().optional(),
  monthlyFee: z.coerce.number().min(0).max(100_000_000).optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, context: RouteContext) {
  const session = await getPlatformSession();
  const denied = requirePlatformAdmin(session);
  if (denied) return denied;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid agency ID");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Invalid JSON body");
  }

  const parsed = updateAgencySchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse(
      parsed.error.issues[0]?.message || "Validation failed"
    );
  }

  const updateFields: Record<string, unknown> = {};
  if (parsed.data.isActive !== undefined) {
    updateFields.isActive = parsed.data.isActive;
  }
  if (parsed.data.monthlyFee !== undefined) {
    updateFields.monthlyFee = parsed.data.monthlyFee;
  }
  if (Object.keys(updateFields).length === 0) {
    return badRequestResponse("Nothing to update");
  }

  await connectDB();
  const updated = await Organization.findByIdAndUpdate(
    new Types.ObjectId(id),
    { $set: updateFields },
    { returnDocument: "after" }
  )
    .select("name city isActive monthlyFee paidUntil createdAt")
    .lean();

  if (!updated) return notFoundResponse("Agency not found");

  return NextResponse.json({
    agency: {
      _id: updated._id.toString(),
      name: updated.name,
      city: updated.city,
      createdAt: updated.createdAt,
      isActive: updated.isActive !== false,
      monthlyFee: updated.monthlyFee ?? 0,
      paidUntil: updated.paidUntil ?? null,
    },
  });
}
