import { Types } from "mongoose";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Organization } from "@/models/Organization";
import { PlatformAdmin } from "@/models/PlatformAdmin";
import { User, type UserRole } from "@/models/User";

export const DEMO_DISABLED_MESSAGE = "This is turned off in the demo account.";

export function isDemoOrgSlug(slug: string | undefined | null): boolean {
  const demoSlug = process.env.DEMO_ORG_SLUG?.trim().toLowerCase();
  if (!demoSlug || !slug) return false;
  return slug.trim().toLowerCase() === demoSlug;
}

export async function isDemoOrgId(orgId: string | Types.ObjectId): Promise<boolean> {
  const demoSlug = process.env.DEMO_ORG_SLUG?.trim().toLowerCase();
  if (!demoSlug) return false;
  await connectDB();
  const org = await Organization.findById(orgId).select("slug").lean();
  return Boolean(org && org.slug?.toLowerCase() === demoSlug);
}

export async function rejectIfDemoOrg(session: TenantSession) {
  if (await isDemoOrgId(session.orgId)) {
    return forbiddenResponse(DEMO_DISABLED_MESSAGE);
  }
  return null;
}

export interface TenantSession {
  userId: string;
  orgId: string;
  role: UserRole;
  name: string;
  email: string;
}

export interface PlatformSession {
  adminId: string;
  name: string;
  email: string;
}

export async function getTenantSession(): Promise<TenantSession | null> {
  const session = await auth();
  if (session?.user?.kind === "platform") {
    return null;
  }
  if (!session?.user?.id || !session?.user?.orgId) {
    return null;
  }
  if (
    !Types.ObjectId.isValid(session.user.id) ||
    !Types.ObjectId.isValid(session.user.orgId)
  ) {
    return null;
  }

  await connectDB();
  const [user, org] = await Promise.all([
    User.findOne({
      _id: new Types.ObjectId(session.user.id),
      orgId: new Types.ObjectId(session.user.orgId),
    })
      .select("orgId name email role isActive sessionVersion")
      .lean(),
    Organization.findById(new Types.ObjectId(session.user.orgId))
      .select("isActive")
      .lean(),
  ]);

  if (!user || !user.isActive || !org || org.isActive === false) {
    return null;
  }

  const tokenVersion = Number(session.user.sessionVersion ?? 0);
  const currentVersion = Number(user.sessionVersion ?? 0);
  if (tokenVersion !== currentVersion) {
    return null;
  }

  return {
    userId: user._id.toString(),
    orgId: user.orgId.toString(),
    role: user.role,
    name: user.name,
    email: user.email,
  };
}

export async function getPlatformSession(): Promise<PlatformSession | null> {
  const session = await auth();
  if (session?.user?.kind !== "platform" || !session?.user?.id) {
    return null;
  }
  if (!Types.ObjectId.isValid(session.user.id)) {
    return null;
  }

  await connectDB();
  const admin = await PlatformAdmin.findById(new Types.ObjectId(session.user.id))
    .select("name email sessionVersion")
    .lean();

  if (!admin) return null;

  const tokenVersion = Number(session.user.sessionVersion ?? 0);
  const currentVersion = Number(admin.sessionVersion ?? 0);
  if (tokenVersion !== currentVersion) {
    return null;
  }

  return {
    adminId: admin._id.toString(),
    name: admin.name,
    email: admin.email,
  };
}

export function requirePlatformAdmin(session: PlatformSession | null) {
  if (!session) {
    return notFoundResponse("Not found");
  }
  return null;
}

export function unauthorizedResponse() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export function forbiddenResponse(message = "Forbidden") {
  return NextResponse.json({ error: message }, { status: 403 });
}

export function requireAdmin(session: TenantSession) {
  if (session.role !== "admin") {
    return forbiddenResponse("Admin access required");
  }
  return null;
}

export function badRequestResponse(message: string, details?: unknown) {
  return NextResponse.json({ error: message, details }, { status: 400 });
}

export function notFoundResponse(message = "Not found") {
  return NextResponse.json({ error: message }, { status: 404 });
}

export function isValidObjectId(id: string): boolean {
  return Types.ObjectId.isValid(id);
}

export function tenantFilter<T extends Record<string, unknown>>(
  session: TenantSession,
  extra?: T
): { orgId: Types.ObjectId } & T {
  return {
    orgId: new Types.ObjectId(session.orgId),
    ...(extra ?? ({} as T)),
  };
}

export function leadScopeFilter<T extends Record<string, unknown>>(
  session: TenantSession,
  extra?: T
): { orgId: Types.ObjectId; assignedTo?: Types.ObjectId } & T {
  if (session.role === "agent") {
    return {
      orgId: new Types.ObjectId(session.orgId),
      assignedTo: new Types.ObjectId(session.userId),
      ...(extra ?? ({} as T)),
    };
  }
  return {
    orgId: new Types.ObjectId(session.orgId),
    ...(extra ?? ({} as T)),
  };
}
