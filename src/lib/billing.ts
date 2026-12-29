import { Types } from "mongoose";
import { AgencyPayment } from "@/models/AgencyPayment";
import { Organization } from "@/models/Organization";
import { getPakistanDayBounds } from "@/lib/utils";

export type BillingStatus = "Paid" | "Due in 7 days" | "Overdue" | "No fee set";

const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function getPakistanMonthStart(now: Date = new Date()): Date {
  const pkt = new Date(now.getTime() + PKT_OFFSET_MS);
  return new Date(Date.UTC(pkt.getUTCFullYear(), pkt.getUTCMonth(), 1, 0, 0, 0, 0) - PKT_OFFSET_MS);
}

export function getBillingStatus(
  monthlyFee: number | undefined | null,
  paidUntil: Date | string | null | undefined,
  now: Date = new Date()
): BillingStatus {
  if (!monthlyFee || monthlyFee <= 0) return "No fee set";
  if (!paidUntil) return "Overdue";

  const { startOfToday } = getPakistanDayBounds(now);
  const due = new Date(paidUntil);
  if (Number.isNaN(due.getTime())) return "Overdue";

  if (due.getTime() < startOfToday.getTime()) return "Overdue";
  if (due.getTime() <= startOfToday.getTime() + 7 * DAY_MS - 1) {
    return "Due in 7 days";
  }
  return "Paid";
}

export async function recalculateOrgPaidUntil(
  orgId: Types.ObjectId
): Promise<Date | null> {
  const latest = await AgencyPayment.findOne({ orgId })
    .sort({ paidUntil: -1 })
    .select("paidUntil")
    .lean();

  const paidUntil = latest?.paidUntil ?? null;
  await Organization.updateOne({ _id: orgId }, { $set: { paidUntil } });
  return paidUntil;
}
