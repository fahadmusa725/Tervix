import { after, NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import {
  deleteCloudinaryPhotosByUrls,
  isValidAgencyPhotoUrl,
} from "@/lib/cloudinary";
import { Property } from "@/models/Property";
import { Lead } from "@/models/Lead";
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
import { updatePropertySchema } from "@/lib/validations/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: RouteContext) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid property ID");

  await connectDB();
  const property = await Property.findOne(
    tenantFilter(session, { _id: new Types.ObjectId(id) })
  ).lean();

  if (!property) return notFoundResponse("Property not found");
  return NextResponse.json({ property });
}

export async function PATCH(req: Request, context: RouteContext) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();
  const denied = requireAdmin(session);
  if (denied) return denied;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid property ID");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Invalid JSON body");
  }

  const parsed = updatePropertySchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse(
      parsed.error.issues[0]?.message || "Validation failed"
    );
  }

  if (parsed.data.images !== undefined) {
    const demoBlocked = await rejectIfDemoOrg(session);
    if (demoBlocked) return demoBlocked;
    if (
      parsed.data.images.some((url) => !isValidAgencyPhotoUrl(url, session.orgId))
    ) {
      return badRequestResponse(
        "One or more photo URLs do not belong to your agency."
      );
    }
  }

  await connectDB();
  const existing = await Property.findOne(
    tenantFilter(session, { _id: new Types.ObjectId(id) })
  )
    .select("images")
    .lean();

  if (!existing) return notFoundResponse("Property not found");

  const updated = await Property.findOneAndUpdate(
    tenantFilter(session, { _id: new Types.ObjectId(id) }),
    { $set: parsed.data },
    { returnDocument: "after" }
  ).lean();

  if (!updated) return notFoundResponse("Property not found");

  if (parsed.data.images !== undefined) {
    const nextSet = new Set(parsed.data.images);
    const removed = (existing.images || []).filter((url) => !nextSet.has(url));
    if (removed.length > 0) {
      after(async () => {
        await deleteCloudinaryPhotosByUrls(removed, session.orgId);
      });
    }
  }

  return NextResponse.json({ property: updated });
}

export async function DELETE(_req: Request, context: RouteContext) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();
  const denied = requireAdmin(session);
  if (denied) return denied;
  const demoBlocked = await rejectIfDemoOrg(session);
  if (demoBlocked) return demoBlocked;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid property ID");

  await connectDB();
  const deleted = await Property.findOneAndDelete(
    tenantFilter(session, { _id: new Types.ObjectId(id) })
  );
  if (!deleted) return notFoundResponse("Property not found");

  await Lead.updateMany(
    tenantFilter(session, { linkedPropertyIds: deleted._id }),
    { $pull: { linkedPropertyIds: deleted._id } }
  );

  if (deleted.images?.length) {
    after(async () => {
      await deleteCloudinaryPhotosByUrls(deleted.images, session.orgId);
    });
  }

  return NextResponse.json({ ok: true });
}
