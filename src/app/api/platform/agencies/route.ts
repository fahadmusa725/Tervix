import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Organization } from "@/models/Organization";
import { AgencyPayment } from "@/models/AgencyPayment";
import { User } from "@/models/User";
import { Lead } from "@/models/Lead";
import { Property } from "@/models/Property";
import {
  getPlatformSession,
  isDemoOrgSlug,
  requirePlatformAdmin,
} from "@/lib/tenant";
import { getBillingStatus, getPakistanMonthStart } from "@/lib/billing";

export async function GET() {
  const session = await getPlatformSession();
  const denied = requirePlatformAdmin(session);
  if (denied) return denied;

  await connectDB();
  const now = new Date();
  const monthStart = getPakistanMonthStart(now);

  const [orgs, userCounts, leadCounts, propertyCounts] = await Promise.all([
    Organization.find({})
      .select("name slug city isActive monthlyFee paidUntil createdAt")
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

  const nonDemoOrgIds: Types.ObjectId[] = [];
  for (const org of orgs) {
    if (!isDemoOrgSlug(org.slug)) {
      nonDemoOrgIds.push(org._id as Types.ObjectId);
    }
  }

  const [allTimeAgg, monthAgg] = await Promise.all([
    nonDemoOrgIds.length > 0
      ? AgencyPayment.aggregate([
          { $match: { orgId: { $in: nonDemoOrgIds } } },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ])
      : Promise.resolve([]),
    nonDemoOrgIds.length > 0
      ? AgencyPayment.aggregate([
          {
            $match: {
              orgId: { $in: nonDemoOrgIds },
              receivedAt: { $gte: monthStart },
            },
          },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ])
      : Promise.resolve([]),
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

  let totalAgencies = 0;
  let activeAgencies = 0;
  let overdueCount = 0;

  const agencies = orgs.map((org) => {
    const id = org._id.toString();
    const isActive = org.isActive !== false;
    const isDemo = isDemoOrgSlug(org.slug);
    const monthlyFee = org.monthlyFee ?? 0;
    const paidUntil = org.paidUntil ?? null;
    const billingStatus = getBillingStatus(monthlyFee, paidUntil, now);

    if (!isDemo) {
      totalAgencies += 1;
      if (isActive) activeAgencies += 1;
      if (billingStatus === "Overdue") overdueCount += 1;
    }

    return {
      _id: id,
      name: org.name,
      city: org.city,
      createdAt: org.createdAt,
      isActive,
      isDemo,
      monthlyFee,
      paidUntil,
      billingStatus,
      userCount: uMap.get(id) ?? 0,
      leadCount: lMap.get(id) ?? 0,
      propertyCount: pMap.get(id) ?? 0,
    };
  });

  return NextResponse.json({
    agencies,
    summary: {
      totalAgencies,
      activeAgencies,
      receivedThisMonth: Number(monthAgg[0]?.total ?? 0),
      receivedAllTime: Number(allTimeAgg[0]?.total ?? 0),
      overdueCount,
    },
  });
}
