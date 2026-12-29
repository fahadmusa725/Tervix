import { Suspense } from "react";
import Link from "next/link";
import { Building2, KanbanSquare, CalendarClock, ShieldCheck } from "lucide-react";
import { Button, Card } from "@/components/ui/primitives";
import { ThemeToggle } from "@/components/theme-toggle";
import { getTenantSession } from "@/lib/tenant";

async function HeaderAuthActions() {
  const session = await getTenantSession();
  if (session) {
    return (
      <Link href="/dashboard">
        <Button>Go to Dashboard</Button>
      </Link>
    );
  }
  return (
    <>
      <Link href="/login">
        <Button variant="ghost">Sign in</Button>
      </Link>
      <Link href="/register">
        <Button>Start Free</Button>
      </Link>
    </>
  );
}

async function HeroCtaActions() {
  const session = await getTenantSession();
  return (
    <>
      <Link href={session ? "/dashboard" : "/register"}>
        <Button size="lg">
          {session ? "Open CRM" : "Create Agency Account"}
        </Button>
      </Link>
      {!session && (
        <>
          <Link href="/request-demo">
            <Button size="lg" variant="outline">
              Request a Demo
            </Button>
          </Link>
          <Link href="/login">
            <Button size="lg" variant="outline">
              Sign in to Demo
            </Button>
          </Link>
        </>
      )}
    </>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-emerald-600 text-white font-bold">
              T
            </div>
            <span className="text-lg font-bold">Tervix</span>
          </div>
          <div className="flex items-center gap-2">
            <Suspense
              fallback={
                <Link href="/login">
                  <Button variant="ghost">Sign in</Button>
                </Link>
              }
            >
              <HeaderAuthActions />
            </Suspense>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-16">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            Built for Pakistani Real Estate Agencies
          </span>
          <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
            Manage Leads, Properties and Deals in One Place
          </h1>
          <p className="mt-4 text-base text-slate-600 dark:text-zinc-400 sm:text-lg">
            Tervix is a multi-tenant CRM tailored for real estate teams in Lahore,
            Karachi, Islamabad and Rawalpindi. Track PKR budgets, marla/kanal
            inventory, WhatsApp reminders and agent performance.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Suspense
              fallback={
                <Link href="/register">
                  <Button size="lg">Create Agency Account</Button>
                </Link>
              }
            >
              <HeroCtaActions />
            </Suspense>
          </div>
        </div>

        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-5">
            <KanbanSquare className="h-6 w-6 text-emerald-600" />
            <h3 className="mt-3 font-semibold">Visual Pipeline</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
              Drag-and-drop Kanban board from New Lead to Closed Won, plus
              searchable table view.
            </p>
          </Card>
          <Card className="p-5">
            <CalendarClock className="h-6 w-6 text-emerald-600" />
            <h3 className="mt-3 font-semibold">Reminders</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
              Today and Overdue views with live notification badges so no client
              is forgotten.
            </p>
          </Card>
          <Card className="p-5">
            <Building2 className="h-6 w-6 text-emerald-600" />
            <h3 className="mt-3 font-semibold">PKR & Marla Inventory</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
              Manage houses, plots, flats and commercial units in marla, kanal
              or sq ft.
            </p>
          </Card>
          <Card className="p-5">
            <ShieldCheck className="h-6 w-6 text-emerald-600" />
            <h3 className="mt-3 font-semibold">Multi-Tenant & Role Safe</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
              Strict organization isolation with Admin and Agent roles out of the
              box.
            </p>
          </Card>
        </div>
      </main>
    </div>
  );
}
