import { after, NextResponse } from "next/server";
import mongoose, { Types } from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { deleteCloudinaryPhotosByUrls } from "@/lib/cloudinary";
import { Organization } from "@/models/Organization";
import { User } from "@/models/User";
import { Lead } from "@/models/Lead";
import { LeadActivity } from "@/models/LeadActivity";
import { FollowUp } from "@/models/FollowUp";
import { Property } from "@/models/Property";
import { PasswordResetToken } from "@/models/PasswordResetToken";
import { AgencyPayment } from "@/models/AgencyPayment";
import {
  badRequestResponse,
  forbiddenResponse,
  getPlatformSession,
  isDemoOrgSlug,
  isValidObjectId,
  notFoundResponse,
  requirePlatformAdmin,
} from "@/lib/tenant";

const updateAgencySchema = z.object({
  isActive: z.boolean().optional(),
  monthlyFee: z.coerce.number().min(0).max(100_000_000).optional(),
});

const deleteAgencySchema = z.object({
  confirmName: z.string().min(1),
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

export async function DELETE(req: Request, context: RouteContext) {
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

  const parsed = deleteAgencySchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse("Please type the exact agency name to confirm.");
  }

  await connectDB();
  const orgId = new Types.ObjectId(id);
  const org = await Organization.findById(orgId)
    .select("name slug isActive")
    .lean();

  if (!org) return notFoundResponse("Agency not found");
  if (isDemoOrgSlug(org.slug)) {
    return forbiddenResponse("The demo agency cannot be deleted.");
  }
  if (org.isActive !== false) {
    return badRequestResponse("Deactivate the agency before deleting it.");
  }
  if (parsed.data.confirmName !== org.name) {
    return badRequestResponse("Agency name does not match.");
  }

  let photoUrls: string[] = [];
  const dbSession = await mongoose.startSession();
  try {
    await dbSession.withTransaction(async () => {
      const properties = await Property.find({ orgId })
        .select("images")
        .session(dbSession)
        .lean();
      photoUrls = properties.flatMap((p) => p.images || []);

      const users = await User.find({ orgId })
        .select("_id")
        .session(dbSession)
        .lean();
      const userIds = users.map((u) => u._id);

      if (userIds.length > 0) {
        await PasswordResetToken.deleteMany(
          { userId: { $in: userIds } },
          { session: dbSession }
        );
      }

      await LeadActivity.deleteMany({ orgId }, { session: dbSession });
      await FollowUp.deleteMany({ orgId }, { session: dbSession });
      await Lead.deleteMany({ orgId }, { session: dbSession });
      await Property.deleteMany({ orgId }, { session: dbSession });
      await User.deleteMany({ orgId }, { session: dbSession });

      await AgencyPayment.updateMany(
        { orgId },
        { $set: { agencyName: org.name, agencyDeleted: true } },
        { session: dbSession }
      );

      await Organization.deleteOne({ _id: orgId }, { session: dbSession });
    });
  } finally {
    await dbSession.endSession();
  }

  if (photoUrls.length > 0) {
    after(async () => {
      await deleteCloudinaryPhotosByUrls(photoUrls, id);
    });
  }

  return NextResponse.json({ ok: true });
}
