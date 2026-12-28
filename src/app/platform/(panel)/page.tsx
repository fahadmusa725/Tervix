import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getPlatformSession } from "@/lib/tenant";
import { PlatformClient } from "./platform-client";

async function PlatformContent() {
  const session = await getPlatformSession();
  if (!session) {
    redirect("/platform/login");
  }

  return <PlatformClient />;
}

export default function PlatformPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading agencies...</p>}>
      <PlatformContent />
    </Suspense>
  );
}
