import { NextResponse } from "next/server";
import { createSignedUploadPayload } from "@/lib/cloudinary";
import {
  getTenantSession,
  rejectIfDemoOrg,
  requireAdmin,
  unauthorizedResponse,
} from "@/lib/tenant";

export async function POST() {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();
  const denied = requireAdmin(session);
  if (denied) return denied;
  const demoBlocked = await rejectIfDemoOrg(session);
  if (demoBlocked) return demoBlocked;

  const payload = createSignedUploadPayload(session.orgId);
  if (!payload) {
    return NextResponse.json(
      { error: "Photo uploads are not configured right now." },
      { status: 500 }
    );
  }

  return NextResponse.json(payload);
}
