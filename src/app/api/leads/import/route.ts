import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Lead } from "@/models/Lead";
import { LeadActivity } from "@/models/LeadActivity";
import {
  badRequestResponse,
  getTenantSession,
  unauthorizedResponse,
} from "@/lib/tenant";
import { hasOtherAgentPhoneConflict, OTHER_AGENT_PHONE_ERROR } from "@/lib/phone";
import { createLeadSchema } from "@/lib/validations/schemas";

export async function POST(req: Request) {
  const session = await getTenantSession();
  if (!session) return unauthorizedResponse();

  let body: { rows?: unknown[] };
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Invalid JSON body");
  }

  if (!Array.isArray(body.rows) || body.rows.length === 0) {
    return badRequestResponse("No rows provided");
  }

  if (body.rows.length > 500) {
    return badRequestResponse("Maximum 500 rows allowed per import");
  }

  await connectDB();

  const validDocs: Array<Record<string, unknown>> = [];
  const errors: Array<{ row: number; message: string }> = [];

  for (let idx = 0; idx < body.rows.length; idx++) {
    const parsed = createLeadSchema.safeParse(body.rows[idx]);
    if (!parsed.success) {
      errors.push({
        row: idx + 1,
        message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", "),
      });
      continue;
    }

    if (
      session.role === "agent" &&
      (await hasOtherAgentPhoneConflict(session, parsed.data.phone))
    ) {
      errors.push({
        row: idx + 1,
        message: OTHER_AGENT_PHONE_ERROR,
      });
      continue;
    }

    validDocs.push({
      ...parsed.data,
      orgId: new Types.ObjectId(session.orgId),
      assignedTo:
        session.role === "agent" ? new Types.ObjectId(session.userId) : null,
    });
  }

  if (validDocs.length === 0) {
    return badRequestResponse("No valid rows to import", errors);
  }

  const inserted = await Lead.insertMany(validDocs);

  await LeadActivity.insertMany(
    inserted.map((lead) => ({
      orgId: new Types.ObjectId(session.orgId),
      leadId: lead._id,
      userId: new Types.ObjectId(session.userId),
      type: "status_change",
      content: `Lead imported via CSV with status ${lead.status}`,
      meta: { to: lead.status },
    }))
  );

  return NextResponse.json(
    {
      importedCount: inserted.length,
      errorCount: errors.length,
      errors,
    },
    { status: 201 }
  );
}
