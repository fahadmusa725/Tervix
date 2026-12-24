import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Organization } from "@/models/Organization";
import { getTenantSession, isDemoOrgSlug } from "@/lib/tenant";
import { AppShell } from "@/components/app-shell";

async function AuthenticatedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getTenantSession();
  if (!session) {
    redirect("/login");
  }

  await connectDB();
  const org = await Organization.findById(new Types.ObjectId(session.orgId))
    .select("name slug")
    .lean();

  return (
    <AppShell
      orgName={org?.name || ""}
      isDemoOrg={isDemoOrgSlug(org?.slug)}
      user={{
        name: session.name,
        email: session.email,
        role: session.role,
      }}
    >
      {children}
    </AppShell>
  );
}

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500 dark:bg-zinc-950 dark:text-zinc-400">
          Loading...
        </div>
      }
    >
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
