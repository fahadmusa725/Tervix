"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { Building2, Inbox, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/primitives";

export function PlatformShell({
  adminName,
  adminEmail,
  children,
}: {
  adminName: string;
  adminEmail: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAgencies = pathname === "/platform";
  const isDemoRequests = pathname.startsWith("/platform/demo-requests");

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-zinc-950">
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 md:flex md:flex-col md:justify-between p-4">
        <div className="space-y-6">
          <Link href="/platform" className="flex items-center gap-2.5 px-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-emerald-600 text-white font-bold">
              T
            </div>
            <span className="text-lg font-bold tracking-tight">Tervix</span>
          </Link>

          <nav className="space-y-1">
            <Link
              href="/platform"
              className={cn(
                "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isAgencies
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "text-slate-600 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              )}
            >
              <Building2 className="h-4 w-4" />
              All Agencies
            </Link>
            <Link
              href="/platform/demo-requests"
              className={cn(
                "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isDemoRequests
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "text-slate-600 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              )}
            >
              <Inbox className="h-4 w-4" />
              Demo Requests
            </Link>
          </nav>
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-zinc-800">
          <div className="px-2">
            <p className="text-sm font-medium break-words">{adminName}</p>
            <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
              {adminEmail}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={() => signOut({ callbackUrl: "/platform/login" })}
          >
            <LogOut className="h-4 w-4" />
            Log out
          </Button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
          <span className="text-sm font-semibold">Platform Owner</span>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => signOut({ callbackUrl: "/platform/login" })}
              aria-label="Log out"
              title="Log out"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
