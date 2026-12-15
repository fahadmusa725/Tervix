import { redirect } from "next/navigation";
import { getTenantSession } from "@/lib/tenant";
import { SettingsClient } from "./settings-client";

export default async function SettingsPage() {
  const session = await getTenantSession();
  if (!session || session.role !== "admin") {
    redirect("/dashboard");
  }

  return <SettingsClient />;
}
