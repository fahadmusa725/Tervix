import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Organization } from "@/models/Organization";
import { Lead, LEAD_SOURCES, type LeadSource } from "@/models/Lead";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { publicLeadSchema } from "@/lib/validations/schemas";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const parsed = publicLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const { slug, name, phone, city, area, propertyType, budget, message, website } =
    parsed.data;

  if (website.trim().length > 0) {
    return NextResponse.json({ ok: true });
  }

  const ip = getClientIp(req);
  const ipLimit = await checkRateLimit(
    `public-lead:${ip}:${slug.toLowerCase()}`,
    5,
    10 * 60_000
  );
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many submissions. Please try again later." },
      { status: 429 }
    );
  }

  await connectDB();
  const org = await Organization.findOne({
    slug: slug.toLowerCase(),
    leadFormEnabled: true,
  })
    .select("_id")
    .lean();

  if (!org) {
    return NextResponse.json({ error: "Form not available" }, { status: 404 });
  }

  const orgLimit = await checkRateLimit(
    `public-lead-org:${org._id.toString()}`,
    200,
    24 * 60 * 60_000
  );
  if (!orgLimit.allowed) {
    return NextResponse.json(
      { error: "Form submission limit reached. Please try again tomorrow." },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(req.url);
  const srcParam = searchParams.get("src") || "";
  const source: LeadSource = (LEAD_SOURCES as readonly string[]).includes(srcParam)
    ? (srcParam as LeadSource)
    : "Other";

  await Lead.create({
    orgId: org._id,
    assignedTo: null,
    name,
    phone,
    source,
    budget: budget || 0,
    interestedCity: city,
    interestedArea: area,
    propertyType,
    notes: message,
    status: "New",
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
