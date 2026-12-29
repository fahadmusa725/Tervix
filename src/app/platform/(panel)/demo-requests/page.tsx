import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getPlatformSession } from "@/lib/tenant";
import { DemoRequestsClient } from "./demo-requests-client";

async function DemoRequestsContent() {
  const session = await getPlatformSession();
  if (!session) {
    redirect("/platform/login");
  }

  return <DemoRequestsClient />;
}

export default function DemoRequestsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading demo requests...</p>}>
      <DemoRequestsContent />
    </Suspense>
  );
}
