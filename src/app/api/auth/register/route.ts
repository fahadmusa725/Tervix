import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { Organization } from "@/models/Organization";
import { User } from "@/models/User";
import { registerSchema } from "@/lib/validations/schemas";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`register:${ip}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 }
    );
  }

  const { orgName, city, name, email, password } = parsed.data;
  await connectDB();

  const existingUser = await User.findOne({ email: email.toLowerCase() }).setOptions({
    allowCrossTenant: true,
  });
  if (existingUser) {
    return NextResponse.json(
      { error: "An account with this email already exists" },
      { status: 409 }
    );
  }

  const baseSlug = slugify(orgName) || "agency";
  const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

  const org = await Organization.create({
    name: orgName,
    slug,
    city,
    currency: "PKR",
  });

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    orgId: org._id,
    name,
    email: email.toLowerCase(),
    passwordHash,
    role: "admin",
    isActive: true,
  });

  return NextResponse.json(
    {
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        orgId: org._id.toString(),
      },
      organization: {
        id: org._id.toString(),
        name: org.name,
        slug: org.slug,
      },
    },
    { status: 201 }
  );
}
