import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getTenantSession } from "@/lib/tenant";
import { SettingsClient } from "./settings-client";

async function SettingsContent() {
  const session = await getTenantSession();
  if (!session || session.role !== "admin") {
    redirect("/dashboard");
  }

  return <SettingsClient />;
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading settings...</p>}>
      <SettingsContent />
    </Suspense>
  );
}
