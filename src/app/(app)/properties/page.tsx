import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getTenantSession } from "@/lib/tenant";
import { PropertiesClient } from "./properties-client";

async function PropertiesContent() {
  const session = await getTenantSession();
  if (!session) {
    redirect("/login");
  }

  return <PropertiesClient isAdmin={session.role === "admin"} />;
}

export default function PropertiesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading properties...</p>}>
      <PropertiesContent />
    </Suspense>
  );
}
