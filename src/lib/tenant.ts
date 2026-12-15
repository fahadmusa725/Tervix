import { Types } from "mongoose";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import type { UserRole } from "@/models/User";

export interface TenantSession {
  userId: string;
  orgId: string;
  role: UserRole;
  name: string;
  email: string;
}

export async function getTenantSession(): Promise<TenantSession | null> {
  const session = await auth();
  if (!session?.user?.id || !session?.user?.orgId) {
    return null;
  }
  return {
    userId: session.user.id,
    orgId: session.user.orgId,
    role: session.user.role,
    name: session.user.name,
    email: session.user.email,
  };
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
