import { NextResponse } from "next/server";
import { Types } from "mongoose";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { Lead } from "@/models/Lead";
import { User } from "@/models/User";
import {
  badRequestResponse,
  getTenantSession,
  rejectIfDemoOrg,
  requireAdmin,
  tenantFilter,
  unauthorizedResponse,
} from "@/lib/tenant";
import { createAgentSchema } from "@/lib/validations/schemas";

export async function GET() {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();
  const denied = requireAdmin(session);
  if (denied) return denied;

  await connectDB();
  const [members, leadCounts] = await Promise.all([
    User.find(tenantFilter(session))
      .select("name email role isActive createdAt")
      .sort({ role: 1, createdAt: 1 })
      .lean(),
    Lead.aggregate([
      { $match: tenantFilter(session, { assignedTo: { $ne: null } }) },
      { $group: { _id: "$assignedTo", count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map<string, number>(
    leadCounts.map((row) => [String(row._id), Number(row.count)])
  );

  const items = members.map((m) => ({
    ...m,
    leadCount: countMap.get(m._id.toString()) ?? 0,
  }));

  return NextResponse.json({ members: items });
}

export async function POST(req: Request) {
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

  const parsed = createAgentSchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse(
      parsed.error.issues[0]?.message || "Validation failed"
    );
  }

  await connectDB();
  const existing = await User.findOne({
    email: parsed.data.email.toLowerCase(),
  }).setOptions({ allowCrossTenant: true });
  if (existing) {
    return NextResponse.json(
      { error: "A user with this email already exists" },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const user = await User.create({
    orgId: new Types.ObjectId(session.orgId),
    name: parsed.data.name,
    email: parsed.data.email.toLowerCase(),
    passwordHash,
    role: "agent",
    isActive: true,
  });

  return NextResponse.json(
    {
      member: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      },
    },
    { status: 201 }
  );
}
