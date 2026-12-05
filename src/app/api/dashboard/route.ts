import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Lead, LEAD_SOURCES, LEAD_STATUSES } from "@/models/Lead";
import { FollowUp } from "@/models/FollowUp";
import { Property } from "@/models/Property";
import {
  getTenantSession,
  leadScopeFilter,
  tenantFilter,
  unauthorizedResponse,
} from "@/lib/tenant";

export async function GET() {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  await connectDB();
  const scope = leadScopeFilter(session);

  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const [
    totalLeads,
    newThisWeek,
    followUpsDueToday,
    closedWon,
    statusAgg,
    sourceAgg,
    totalProperties,
    agentPerf,
  ] = await Promise.all([
    Lead.countDocuments(scope),
    Lead.countDocuments({ ...scope, createdAt: { $gte: weekAgo } }),
    FollowUp.countDocuments({
      ...scope,
      completedAt: null,
      dueAt: { $gte: startOfToday, $lte: endOfToday },
    }),
    Lead.countDocuments({ ...scope, status: "Closed Won" }),
    Lead.aggregate([
      { $match: scope },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Lead.aggregate([
      { $match: scope },
      { $group: { _id: "$source", count: { $sum: 1 } } },
    ]),
    Property.countDocuments(tenantFilter(session)),
    session.role === "admin"
      ? Lead.aggregate([
          { $match: tenantFilter(session) },
          {
            $group: {
              _id: "$assignedTo",
              total: { $sum: 1 },
              won: {
                $sum: { $cond: [{ $eq: ["$status", "Closed Won"] }, 1, 0] },
              },
            },
          },
          {
            $lookup: {
              from: "users",
              localField: "_id",
              foreignField: "_id",
              as: "agent",
            },
          },
          {
            $project: {
              agentId: "$_id",
              name: {
                $ifNull: [{ $arrayElemAt: ["$agent.name", 0] }, "Unassigned"],
              },
              total: 1,
              won: 1,
            },
          },
          { $sort: { total: -1 } },
        ])
      : Promise.resolve([]),
  ]);

  const statusMap = new Map<string, number>(
    statusAgg.map((s) => [String(s._id), Number(s.count)])
  );
  const sourceMap = new Map<string, number>(
    sourceAgg.map((s) => [String(s._id), Number(s.count)])
  );

  const leadsByStatus = LEAD_STATUSES.map((status) => ({
    status,
    count: statusMap.get(status) ?? 0,
  }));

  const leadsBySource = LEAD_SOURCES.map((source) => ({
    source,
    count: sourceMap.get(source) ?? 0,
  }));

  const conversionRate =
    totalLeads > 0 ? Math.round((closedWon / totalLeads) * 1000) / 10 : 0;

  return NextResponse.json({
    totalLeads,
    newThisWeek,
    followUpsDueToday,
    conversionRate,
    totalProperties,
    leadsByStatus,
    leadsBySource,
    agentPerformance: agentPerf,
  });
}
