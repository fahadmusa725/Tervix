import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Organization } from "@/models/Organization";
import {
  badRequestResponse,
  getTenantSession,
  notFoundResponse,
  rejectIfDemoOrg,
  requireAdmin,
  unauthorizedResponse,
} from "@/lib/tenant";
import { updateOrgSchema } from "@/lib/validations/schemas";

export async function GET() {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  await connectDB();
  const org = await Organization.findById(new Types.ObjectId(session.orgId)).lean();
  if (!org) return notFoundResponse("Organization not found");

  return NextResponse.json({ organization: org });
}

export async function PATCH(req: Request) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();
  const denied = requireAdmin(session);
  if (denied) return denied;
  const demoBlocked = await rejectIfDemoOrg(session);
  if (demoBlocked) return demoBlocked;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Invalid JSON body");
  }

  const parsed = updateOrgSchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse(
      parsed.error.issues[0]?.message || "Validation failed"
    );
  }

  await connectDB();
  const org = await Organization.findByIdAndUpdate(
    new Types.ObjectId(session.orgId),
    { $set: parsed.data },
    { new: true }
  ).lean();

  if (!org) return notFoundResponse("Organization not found");
  return NextResponse.json({ organization: org });
}
