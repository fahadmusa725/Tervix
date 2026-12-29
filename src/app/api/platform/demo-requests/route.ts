import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { DemoRequest } from "@/models/DemoRequest";
import { getPlatformSession, requirePlatformAdmin } from "@/lib/tenant";

export async function GET() {
  const session = await getPlatformSession();
  const denied = requirePlatformAdmin(session);
  if (denied) return denied;

  await connectDB();
  const requests = await DemoRequest.find({})
    .sort({ createdAt: -1 })
    .lean();

  return NextResponse.json({ requests });
}
