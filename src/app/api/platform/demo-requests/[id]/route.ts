import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { DemoRequest, DEMO_REQUEST_STATUSES } from "@/models/DemoRequest";
import {
  badRequestResponse,
  getPlatformSession,
  isValidObjectId,
  notFoundResponse,
  requirePlatformAdmin,
} from "@/lib/tenant";

const updateStatusSchema = z.object({
  status: z.enum(DEMO_REQUEST_STATUSES),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, context: RouteContext) {
  const session = await getPlatformSession();
  const denied = requirePlatformAdmin(session);
  if (denied) return denied;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid request ID");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Invalid JSON body");
  }

  const parsed = updateStatusSchema.safeParse(body);
  if (!parsed.success) {
    return badRequestResponse(
      parsed.error.issues[0]?.message || "Validation failed"
    );
  }

  await connectDB();
  const updated = await DemoRequest.findByIdAndUpdate(
    new Types.ObjectId(id),
    { $set: { status: parsed.data.status } },
    { returnDocument: "after" }
  ).lean();

  if (!updated) return notFoundResponse("Demo request not found");
  return NextResponse.json({ request: updated });
}

export async function DELETE(_req: Request, context: RouteContext) {
  const session = await getPlatformSession();
  const denied = requirePlatformAdmin(session);
  if (denied) return denied;

  const { id } = await context.params;
  if (!isValidObjectId(id)) return badRequestResponse("Invalid request ID");

  await connectDB();
  const deleted = await DemoRequest.findByIdAndDelete(new Types.ObjectId(id));
  if (!deleted) return notFoundResponse("Demo request not found");

  return NextResponse.json({ ok: true });
}
