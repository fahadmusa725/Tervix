import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getTenantSession } from "@/lib/tenant";
import { LeadDetailClient } from "./lead-detail-client";

async function LeadDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getTenantSession();
  if (!session) {
    redirect("/login");
  }
  const { id } = await params;

  return <LeadDetailClient id={id} isAdmin={session.role === "admin"} />;
}

export default function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading lead...</p>}>
      <LeadDetailContent params={params} />
    </Suspense>
  );
}
