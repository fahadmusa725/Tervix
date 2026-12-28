import { after, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { escapeHtml, getAppUrl, sendMail } from "@/lib/mail";
import { isDemoOrgSlug } from "@/lib/tenant";
import { formatPKR } from "@/lib/utils";
import { Organization } from "@/models/Organization";
import { Lead, LEAD_SOURCES, type LeadSource } from "@/models/Lead";
import { User } from "@/models/User";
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
    isActive: { $ne: false },
  })
    .select("_id name slug")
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

  const lead = await Lead.create({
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

  if (!isDemoOrgSlug(org.slug)) {
    after(async () => {
      try {
        const admins = await User.find({
          orgId: org._id,
          role: "admin",
          isActive: true,
        })
          .select("email")
          .lean();

        const recipients = admins.map((a) => a.email).filter(Boolean);
        if (recipients.length === 0) return;

        const appUrl = getAppUrl();
        const leadUrl = appUrl ? `${appUrl}/leads/${lead._id.toString()}` : "";
        const budgetText = formatPKR(budget || 0);

        const textLines = [
          `New inquiry received for ${org.name}`,
          "",
          `Name: ${name}`,
          `Phone: ${phone}`,
          `City: ${city}`,
          `Area: ${area}`,
          `Property Type: ${propertyType}`,
          `Budget: ${budgetText}`,
          `Came From: ${source}`,
        ];
        if (message) textLines.push(`Message: ${message}`);
        if (leadUrl) textLines.push("", `View lead: ${leadUrl}`);

        const htmlParts = [
          `<p>New inquiry received for <strong>${escapeHtml(org.name)}</strong>:</p>`,
          `<ul>`,
          `<li><strong>Name:</strong> ${escapeHtml(name)}</li>`,
          `<li><strong>Phone:</strong> ${escapeHtml(phone)}</li>`,
          `<li><strong>City:</strong> ${escapeHtml(city)}</li>`,
          `<li><strong>Area:</strong> ${escapeHtml(area)}</li>`,
          `<li><strong>Property Type:</strong> ${escapeHtml(propertyType)}</li>`,
          `<li><strong>Budget:</strong> ${escapeHtml(budgetText)}</li>`,
          `<li><strong>Came From:</strong> ${escapeHtml(source)}</li>`,
          message ? `<li><strong>Message:</strong> ${escapeHtml(message)}</li>` : "",
          `</ul>`,
          leadUrl
            ? `<p><a href="${escapeHtml(leadUrl)}">View Lead in Tervix</a></p>`
            : "",
        ];

        await sendMail({
          to: recipients,
          subject: `New inquiry: ${name} (${city})`,
          text: textLines.join("\n"),
          html: htmlParts.join(""),
        });
      } catch (err) {
        console.error(
          "Inquiry alert email error:",
          err instanceof Error ? err.message : "unknown error"
        );
      }
    });
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
