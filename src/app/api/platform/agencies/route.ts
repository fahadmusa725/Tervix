import crypto from "node:crypto";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { escapeHtml, getAppUrl, sendMail } from "@/lib/mail";
import { Organization } from "@/models/Organization";
import { AgencyPayment } from "@/models/AgencyPayment";
import { PasswordResetToken } from "@/models/PasswordResetToken";
import { User } from "@/models/User";
import { Lead } from "@/models/Lead";
import { Property } from "@/models/Property";
import {
  badRequestResponse,
  getPlatformSession,
  isDemoOrgSlug,
  requirePlatformAdmin,
} from "@/lib/tenant";
import { getBillingStatus, getPakistanMonthStart } from "@/lib/billing";
import { createAgencySchema } from "@/lib/validations/schemas";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export async function GET() {
  const session = await getPlatformSession();
  const denied = requirePlatformAdmin(session);
  if (denied) return denied;

  await connectDB();
  const now = new Date();
  const monthStart = getPakistanMonthStart(now);

  const [
    orgs,
    userCounts,
    leadCounts,
    propertyCounts,
    paymentCounts,
    deletedPayments,
  ] = await Promise.all([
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
    AgencyPayment.aggregate([
      { $group: { _id: "$orgId", count: { $sum: 1 } } },
    ]),
    AgencyPayment.find({ agencyDeleted: true })
      .select("orgId agencyName amount receivedAt method paidUntil note")
      .sort({ receivedAt: -1, createdAt: -1 })
      .lean(),
  ]);

  const demoOrgIds = new Set<string>();
  for (const org of orgs) {
    if (isDemoOrgSlug(org.slug)) {
      demoOrgIds.add(org._id.toString());
    }
  }

  const nonDemoIds = orgs
    .filter((o) => !isDemoOrgSlug(o.slug))
    .map((o) => o._id as Types.ObjectId);

  const deletedOrgIds = Array.from(
    new Set(deletedPayments.map((p) => p.orgId.toString()))
  ).map((id) => new Types.ObjectId(id));

  const summaryOrgIds = [...nonDemoIds, ...deletedOrgIds];

  const [allTimeAgg, monthAgg] = await Promise.all([
    summaryOrgIds.length > 0
      ? AgencyPayment.aggregate([
          { $match: { orgId: { $in: summaryOrgIds } } },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ])
      : Promise.resolve([]),
    summaryOrgIds.length > 0
      ? AgencyPayment.aggregate([
          {
            $match: {
              orgId: { $in: summaryOrgIds },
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
  const payMap = new Map<string, number>(
    paymentCounts.map((r) => [String(r._id), Number(r.count)])
  );

  let totalAgencies = 0;
  let activeAgencies = 0;
  let overdueCount = 0;

  const agencies = orgs.map((org) => {
    const id = org._id.toString();
    const isActive = org.isActive !== false;
    const isDemo = demoOrgIds.has(id);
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
      paymentCount: payMap.get(id) ?? 0,
    };
  });

  return NextResponse.json({
    agencies,
    deletedPayments,
    summary: {
      totalAgencies,
      activeAgencies,
      receivedThisMonth: Number(monthAgg[0]?.total ?? 0),
      receivedAllTime: Number(allTimeAgg[0]?.total ?? 0),
      overdueCount,
    },
  });
}

export async function POST(req: Request) {
  const session = await getPlatformSession();
  const denied = requirePlatformAdmin(session);
  if (denied) return denied;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Invalid JSON body");
  }

  const parsed = createAgencySchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse(
      parsed.error.issues[0]?.message || "Validation failed"
    );
  }

  const { orgName, city, name } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  await connectDB();
  const existingUser = await User.findOne({ email }).setOptions({
    allowCrossTenant: true,
  });
  if (existingUser) {
    return NextResponse.json(
      { error: "An account with this email already exists" },
      { status: 409 }
    );
  }

  const baseSlug = slugify(orgName) || "agency";
  const slug = `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`;

  const org = await Organization.create({
    name: orgName,
    slug,
    city,
    currency: "PKR",
    isActive: true,
  });

  const unusablePassword = crypto.randomBytes(32).toString("hex");
  const passwordHash = await bcrypt.hash(unusablePassword, 10);

  const user = await User.create({
    orgId: org._id,
    name,
    email,
    passwordHash,
    role: "admin",
    isActive: true,
  });

  let emailSent = false;
  const appUrl = getAppUrl();
  if (appUrl) {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60_000);

    await PasswordResetToken.create({
      userId: user._id,
      tokenHash,
      expiresAt,
    });

    const resetLink = `${appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
    const safeName = escapeHtml(name);
    const safeOrg = escapeHtml(orgName);
    const safeLink = escapeHtml(resetLink);

    emailSent = await sendMail({
      to: email,
      subject: `Set your password for ${orgName} on Tervix`,
      text: `Hello ${name},\n\nYour agency account (${orgName}) has been created on Tervix.\nSet your password using this link (expires in 24 hours):\n${resetLink}\n`,
      html: `<p>Hello ${safeName},</p><p>Your agency account (<strong>${safeOrg}</strong>) has been created on Tervix.</p><p>Use the link below to set your password. This link expires in 24 hours.</p><p><a href="${safeLink}">Set Password</a></p>`,
    });
  } else {
    console.error("New agency welcome email skipped: APP_URL is not configured.");
  }

  return NextResponse.json(
    {
      agency: {
        _id: org._id.toString(),
        name: org.name,
        slug: org.slug,
        city: org.city,
      },
      emailSent,
    },
    { status: 201 }
  );
}
