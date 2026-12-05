import { redirect } from "next/navigation";
import { getTenantSession } from "@/lib/tenant";
import { AppShell } from "@/components/app-shell";

export const instant = false;

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getTenantSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <AppShell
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
