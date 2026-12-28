import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { Organization } from "@/models/Organization";
import { ThemeToggle } from "@/components/theme-toggle";
import { PublicLeadForm } from "./public-lead-form";

async function PublicFormContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ src?: string }>;
}) {
  const { slug } = await params;
  const { src } = await searchParams;

  await connection();
  await connectDB();
  const org = await Organization.findOne({
    slug: slug.toLowerCase(),
    leadFormEnabled: true,
    isActive: { $ne: false },
  })
    .select("name slug")
    .lean();

  if (!org) {
    notFound();
  }

  return (
    <div className="w-full max-w-md space-y-4">
      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight">{org.name}</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
          Property Inquiry Form
        </p>
      </div>
      <PublicLeadForm slug={org.slug} src={src} />
    </div>
  );
}

export default function PublicLeadPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ src?: string }>;
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-slate-50 p-4 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <Suspense fallback={<p className="text-sm text-slate-500">Loading form...</p>}>
        <PublicFormContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
