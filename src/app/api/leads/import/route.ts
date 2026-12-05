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

  const validDocs: Array<Record<string, unknown>> = [];
  const errors: Array<{ row: number; message: string }> = [];

  body.rows.forEach((raw, idx) => {
    const parsed = createLeadSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push({
        row: idx + 1,
        message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", "),
      });
    } else {
      validDocs.push({
        ...parsed.data,
        orgId: new Types.ObjectId(session.orgId),
        assignedTo:
          session.role === "agent" ? new Types.ObjectId(session.userId) : null,
      });
    }
  });

  if (validDocs.length === 0) {
    return badRequestResponse("No valid rows to import", errors);
  }

  await connectDB();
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
