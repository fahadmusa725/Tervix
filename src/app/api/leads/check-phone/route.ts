import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Lead } from "@/models/Lead";
import {
  getTenantSession,
  isValidObjectId,
  tenantFilter,
  unauthorizedResponse,
} from "@/lib/tenant";

export async function GET(req: Request) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  const { searchParams } = new URL(req.url);
  const phone = searchParams.get("phone") || "";
  const excludeId = searchParams.get("excludeId") || "";

  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) {
    return NextResponse.json({ matches: [], hasOtherAgentMatch: false });
  }

  const last10 = digits.slice(-10);
  const pattern = new RegExp(`${last10.split("").join("\\D*")}$`);

  const filter: Record<string, unknown> = tenantFilter(session, {
    phone: pattern,
  });

  if (excludeId && isValidObjectId(excludeId)) {
    filter._id = { $ne: new Types.ObjectId(excludeId) };
  }

  await connectDB();
  const docs = await Lead.find(filter)
    .select("_id name status assignedTo")
    .limit(5)
    .lean();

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

  const hasOtherAgentMatch = docs.some(
    (d) => d.assignedTo?.toString() !== session.userId
  );

  return NextResponse.json({
    matches: ownMatches,
    hasOtherAgentMatch,
  });
}
