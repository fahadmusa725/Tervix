import { redirect } from "next/navigation";
import { getTenantSession } from "@/lib/tenant";
import { PropertiesClient } from "./properties-client";

export default async function PropertiesPage() {
  const session = await getTenantSession();
  if (!session) {
    redirect("/login");
  }

  return <PropertiesClient isAdmin={session.role === "admin"} />;
}
