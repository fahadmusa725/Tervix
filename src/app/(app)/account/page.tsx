import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getTenantSession } from "@/lib/tenant";
import { AccountClient } from "./account-client";

async function AccountContent() {
  const session = await getTenantSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <AccountClient
      user={{
        name: session.name,
        email: session.email,
        role: session.role,
      }}
    />
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading account...</p>}>
      <AccountContent />
    </Suspense>
  );
}
