import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { findLeadsByPhone, hasOtherAgentPhoneConflict } from "@/lib/phone";
import { getTenantSession, unauthorizedResponse } from "@/lib/tenant";

export async function GET(req: Request) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  const { searchParams } = new URL(req.url);
  const phone = searchParams.get("phone") || "";
  const excludeId = searchParams.get("excludeId") || undefined;

  await connectDB();
  const [docs, hasOtherAgentMatch] = await Promise.all([
    findLeadsByPhone(session, phone, excludeId),
    hasOtherAgentPhoneConflict(session, phone, excludeId),
  ]);

  if (session.role === "admin") {
    return NextResponse.json({
      matches: docs.map((d) => ({
        _id: d._id.toString(),
        name: d.name,
        status: d.status,
      })),
      hasOtherAgentMatch: false,
    });
  }

  const ownMatches = docs
    .filter((d) => d.assignedTo?.toString() === session.userId)
    .map((d) => ({
      _id: d._id.toString(),
      name: d.name,
      status: d.status,
    }));

  return NextResponse.json({
    matches: ownMatches,
    hasOtherAgentMatch,
  });
}
