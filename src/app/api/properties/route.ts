import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { isValidAgencyPhotoUrl } from "@/lib/cloudinary";
import { Property } from "@/models/Property";
import {
  badRequestResponse,
  getTenantSession,
  rejectIfDemoOrg,
  requireAdmin,
  tenantFilter,
  unauthorizedResponse,
} from "@/lib/tenant";
import { createPropertySchema } from "@/lib/validations/schemas";

export async function GET(req: Request) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  await connectDB();
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const type = searchParams.get("type")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";

  const filter: Record<string, unknown> = tenantFilter(session);
  if (type && type !== "all") filter.type = type;
  if (status && status !== "all") filter.status = status;
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ title: regex }, { city: regex }, { area: regex }];
  }

  const items = await Property.find(filter).sort({ createdAt: -1 }).lean();
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();
  const denied = requireAdmin(session);
  if (denied) return denied;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Invalid JSON body");
  }

  const parsed = createPropertySchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse(
      parsed.error.issues[0]?.message || "Validation failed",
      parsed.error.issues
    );
  }

  if (parsed.data.images.length > 0) {
    const demoBlocked = await rejectIfDemoOrg(session);
    if (demoBlocked) return demoBlocked;
  }

  if (parsed.data.images.some((url) => !isValidAgencyPhotoUrl(url, session.orgId))) {
    return badRequestResponse("One or more photo URLs do not belong to your agency.");
  }

  await connectDB();
  const property = await Property.create({
    ...parsed.data,
    orgId: new Types.ObjectId(session.orgId),
  });

  return NextResponse.json({ property }, { status: 201 });
}
