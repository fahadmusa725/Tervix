import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Lead } from "@/models/Lead";
import { Property } from "@/models/Property";
import {
  badRequestResponse,
  getTenantSession,
  isValidObjectId,
  leadScopeFilter,
  notFoundResponse,
  tenantFilter,
  unauthorizedResponse,
} from "@/lib/tenant";

type RouteContext = { params: Promise<{ id: string }> };

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(_req: Request, context: RouteContext) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid lead ID");

  await connectDB();
  const lead = await Lead.findOne(
    leadScopeFilter(session, { _id: new Types.ObjectId(id) })
  )
    .select("interestedCity interestedArea propertyType budget linkedPropertyIds")
    .lean();

  if (!lead) return notFoundResponse("Lead not found");

  const city = lead.interestedCity?.trim() || "";
  const budget = lead.budget || 0;

  if (!city && budget <= 0) {
    return NextResponse.json({
      items: [],
      reason: "Add a city or budget to see matching properties.",
    });
  }

  const filter: Record<string, unknown> = tenantFilter(session, {
    status: "Available",
  });

  if (lead.linkedPropertyIds?.length) {
    filter._id = { $nin: lead.linkedPropertyIds };
  }

  if (city) {
    filter.city = new RegExp(`^${escapeRegex(city)}$`, "i");
  }

  if (lead.propertyType && lead.propertyType !== "other") {
    filter.type = lead.propertyType;
  }

  if (budget > 0) {
    filter.price = { $lte: budget * 1.1 };
  }

  const area = lead.interestedArea?.trim() || "";
  const areaRegex = area ? new RegExp(escapeRegex(area), "i") : null;

  const items = await Property.aggregate([
    { $match: filter },
    {
      $addFields: {
        areaMatch: areaRegex
          ? { $cond: [{ $regexMatch: { input: "$area", regex: areaRegex } }, 1, 0] }
          : 0,
        aboveBudget: budget > 0 ? { $gt: ["$price", budget] } : false,
      },
    },
    { $sort: { areaMatch: -1, price: -1 } },
    { $limit: 5 },
    {
      $project: {
        title: 1,
        type: 1,
        city: 1,
        area: 1,
        sizeValue: 1,
        sizeUnit: 1,
        price: 1,
        status: 1,
        images: 1,
        areaMatch: 1,
        aboveBudget: 1,
      },
    },
  ]);

  return NextResponse.json({ items });
}
