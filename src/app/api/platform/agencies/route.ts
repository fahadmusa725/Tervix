import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Organization } from "@/models/Organization";
import { User } from "@/models/User";
import { Lead } from "@/models/Lead";
import { Property } from "@/models/Property";
import { getPlatformSession, requirePlatformAdmin } from "@/lib/tenant";

export async function GET() {
  const session = await getPlatformSession();
  const denied = requirePlatformAdmin(session);
  if (denied) return denied;

  await connectDB();
  const [orgs, userCounts, leadCounts, propertyCounts] = await Promise.all([
    Organization.find({})
      .select("name city isActive createdAt")
      .sort({ createdAt: -1 })
      .lean(),
    User.aggregate(
      [{ $group: { _id: "$orgId", count: { $sum: 1 } } }],
      { allowCrossTenant: true }
    ),
    Lead.aggregate(
      [{ $group: { _id: "$orgId", count: { $sum: 1 } } }],
      { allowCrossTenant: true }
    ),
    Property.aggregate(
      [{ $group: { _id: "$orgId", count: { $sum: 1 } } }],
      { allowCrossTenant: true }
    ),
  ]);

  const uMap = new Map<string, number>(
    userCounts.map((r) => [String(r._id), Number(r.count)])
  );
  const lMap = new Map<string, number>(
    leadCounts.map((r) => [String(r._id), Number(r.count)])
  );
  const pMap = new Map<string, number>(
    propertyCounts.map((r) => [String(r._id), Number(r.count)])
  );

  const agencies = orgs.map((org) => {
    const id = org._id.toString();
    return {
      _id: id,
      name: org.name,
      city: org.city,
      createdAt: org.createdAt,
      isActive: org.isActive !== false,
      userCount: uMap.get(id) ?? 0,
      leadCount: lMap.get(id) ?? 0,
      propertyCount: pMap.get(id) ?? 0,
    };
  });

  return NextResponse.json({ agencies });
}
