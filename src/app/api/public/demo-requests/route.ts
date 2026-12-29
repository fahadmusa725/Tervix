import { after, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { escapeHtml, getAppUrl, sendMail } from "@/lib/mail";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { demoRequestSchema } from "@/lib/validations/schemas";
import { DemoRequest } from "@/models/DemoRequest";
import { PlatformAdmin } from "@/models/PlatformAdmin";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const parsed = demoRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const { name, agencyName, email, phone, city, message, website } = parsed.data;

  if (website.trim().length > 0) {
    return NextResponse.json({ ok: true });
  }

  const ip = getClientIp(req);
  const ipLimit = await checkRateLimit(`demo-request:${ip}`, 5, 10 * 60_000);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429 }
    );
  }

  await connectDB();
  await DemoRequest.create({
    name,
    agencyName,
    email,
    phone,
    city,
    message,
    status: "New",
  });

  after(async () => {
    try {
      const admins = await PlatformAdmin.find({}).select("email").lean();
      const recipients = admins.map((a) => a.email).filter(Boolean);
      if (recipients.length === 0) return;

      const appUrl = getAppUrl();
      const panelUrl = appUrl ? `${appUrl}/platform/demo-requests` : "";

      const textLines = [
        "New demo request received on Tervix",
        "",
        `Name: ${name}`,
        `Agency: ${agencyName}`,
        `Email: ${email}`,
        `Phone: ${phone}`,
      ];
      if (city) textLines.push(`City: ${city}`);
      if (message) textLines.push(`Message: ${message}`);
      if (panelUrl) textLines.push("", `Open Demo Requests: ${panelUrl}`);

      const htmlParts = [
        "<p>New demo request received on <strong>Tervix</strong>:</p>",
        "<ul>",
        `<li><strong>Name:</strong> ${escapeHtml(name)}</li>`,
        `<li><strong>Agency:</strong> ${escapeHtml(agencyName)}</li>`,
        `<li><strong>Email:</strong> ${escapeHtml(email)}</li>`,
        `<li><strong>Phone:</strong> ${escapeHtml(phone)}</li>`,
        city ? `<li><strong>City:</strong> ${escapeHtml(city)}</li>` : "",
        message ? `<li><strong>Message:</strong> ${escapeHtml(message)}</li>` : "",
        "</ul>",
        panelUrl
          ? `<p><a href="${escapeHtml(panelUrl)}">View Demo Requests</a></p>`
          : "",
      ];

      await sendMail({
        to: recipients,
        subject: `New demo request: ${agencyName}`,
        text: textLines.join("\n"),
        html: htmlParts.join(""),
      });
    } catch (err) {
      console.error(
        "Demo request email error:",
        err instanceof Error ? err.message : "unknown error"
      );
    }
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
