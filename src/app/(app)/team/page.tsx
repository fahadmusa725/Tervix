import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getTenantSession } from "@/lib/tenant";
import { TeamClient } from "./team-client";

async function TeamContent() {
  const session = await getTenantSession();
  if (!session || session.role !== "admin") {
    redirect("/dashboard");
  }

  return <TeamClient currentUserId={session.userId} />;
}

export default function TeamPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading team...</p>}>
      <TeamContent />
    </Suspense>
  );
}
