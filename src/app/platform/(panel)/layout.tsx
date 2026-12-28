import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getPlatformSession } from "@/lib/tenant";
import { PlatformShell } from "../platform-shell";

async function PlatformAuthGate({ children }: { children: React.ReactNode }) {
  const session = await getPlatformSession();
  if (!session) {
    redirect("/platform/login");
  }

  return (
    <PlatformShell adminName={session.name} adminEmail={session.email}>
      {children}
    </PlatformShell>
  );
}

export default function PlatformPanelLayout({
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
      <PlatformAuthGate>{children}</PlatformAuthGate>
    </Suspense>
  );
}
