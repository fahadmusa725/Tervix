import { redirect } from "next/navigation";
import { getTenantSession } from "@/lib/tenant";
import { TeamClient } from "./team-client";

export default async function TeamPage() {
  const session = await getTenantSession();
  if (!session || session.role !== "admin") {
    redirect("/dashboard");
  }

  return <TeamClient />;
}
