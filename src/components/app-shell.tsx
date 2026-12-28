"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Building2,
  CalendarClock,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  UserCircle,
  Users,
  KanbanSquare,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, Badge } from "@/components/ui/primitives";
import type { UserRole } from "@/models/User";

interface AppShellProps {
  orgName?: string;
  isDemoOrg?: boolean;
  user: {
    name: string;
    email: string;
    role: UserRole;
  };
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

function SidebarNav({
  navItems,
  pathname,
  orgName,
  isDemoOrg,
  user,
  onNavigate,
}: {
  navItems: NavItem[];
  pathname: string;
  orgName?: string;
  isDemoOrg?: boolean;
  user: AppShellProps["user"];
  onNavigate: () => void;
}) {
  return (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <Link href="/dashboard" className="flex items-start gap-2.5 px-2">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald-600 text-white font-bold">
            T
          </div>
          <div className="min-w-0">
            <span className="block text-lg font-bold leading-tight tracking-tight">
              Tervix
            </span>
            {orgName && (
              <span className="block text-xs text-slate-500 dark:text-zinc-400 break-words">
                {orgName}
              </span>
            )}
            {isDemoOrg && (
              <Badge variant="warning" className="mt-1 px-1.5 py-0 text-[10px]">
                Demo account
              </Badge>
            )}
          </div>
        </Link>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "text-slate-600 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.badge ? (
                  <Badge variant="destructive" className="ml-2 px-1.5 py-0 text-[10px]">
                    {item.badge}
                  </Badge>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 pt-4 dark:border-zinc-800">
        <div className="space-y-1 px-2">
          <p className="text-sm font-medium break-words">{user.name}</p>
          <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
            {user.email}
          </p>
          <div>
            <Badge variant={user.role === "admin" ? "success" : "default"}>
              {user.role}
            </Badge>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AppShell({
  orgName,
  isDemoOrg,
  user,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [badgeCount, setBadgeCount] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/follow-ups?view=today")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.counts?.badge !== undefined) {
          setBadgeCount(data.counts.badge);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  const navItems = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/leads", label: "Leads", icon: KanbanSquare },
    {
      href: "/follow-ups",
      label: "Reminders",
      icon: CalendarClock,
      badge: badgeCount,
    },
    { href: "/properties", label: "Properties", icon: Building2 },
    { href: "/account", label: "My Account", icon: UserCircle },
    ...(user.role === "admin"
      ? [
          { href: "/team", label: "Team", icon: Users },
          { href: "/settings", label: "Settings", icon: Settings },
        ]
      : []),
  ];

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-zinc-950">
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 md:block">
        <SidebarNav
          navItems={navItems}
          pathname={pathname}
          orgName={orgName}
          isDemoOrg={isDemoOrg}
          user={user}
          onNavigate={() => setMobileOpen(false)}
        />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white dark:bg-zinc-900">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarNav
              navItems={navItems}
              pathname={pathname}
              orgName={orgName}
              isDemoOrg={isDemoOrg}
              user={user}
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      )}

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <span className="text-sm font-medium text-slate-600 dark:text-zinc-400 md:hidden">
              Tervix CRM
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/follow-ups" className="relative">
              <Button variant="ghost" size="icon" aria-label="Reminders" title="Reminders">
                <CalendarClock className="h-4 w-4" />
              </Button>
              {badgeCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                  {badgeCount}
                </span>
              )}
            </Link>
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => signOut({ callbackUrl: "/login" })}
              aria-label="Sign out"
              title="Sign out"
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
