import { Types } from "mongoose";
import { Lead } from "@/models/Lead";
import { tenantFilter, type TenantSession } from "@/lib/tenant";

export const OTHER_AGENT_PHONE_ERROR =
  "This number is already with another agent. Ask your admin.";

export function getPhoneLast10(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : null;
}

export function buildPhoneRegex(last10: string): RegExp {
  return new RegExp(`${last10.split("").join("\\D*")}$`);
}

export async function findLeadsByPhone(
  session: TenantSession,
  phone: string,
  excludeId?: string
) {
  const last10 = getPhoneLast10(phone);
  if (!last10) return [];

  const filter: Record<string, unknown> = tenantFilter(session, {
    phone: buildPhoneRegex(last10),
  });
  if (excludeId && Types.ObjectId.isValid(excludeId)) {
    filter._id = { $ne: new Types.ObjectId(excludeId) };
  }

  return Lead.find(filter)
    .select("_id name status assignedTo")
    .limit(5)
    .lean();
}

export async function hasOtherAgentPhoneConflict(
  session: TenantSession,
  phone: string,
  excludeId?: string
): Promise<boolean> {
  if (session.role !== "agent") return false;
  const last10 = getPhoneLast10(phone);
  if (!last10) return false;

  const filter: Record<string, unknown> = tenantFilter(session, {
    phone: buildPhoneRegex(last10),
    assignedTo: { $ne: new Types.ObjectId(session.userId) },
  });
  if (excludeId && Types.ObjectId.isValid(excludeId)) {
    filter._id = { $ne: new Types.ObjectId(excludeId) };
  }

  const conflict = await Lead.exists(filter);
  return Boolean(conflict);
}
