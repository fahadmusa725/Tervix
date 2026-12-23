"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CalendarClock,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/primitives";

interface DashboardData {
  totalLeads: number;
  newThisWeek: number;
  followUpsDueToday: number;
  conversionRate: number;
  totalProperties: number;
  leadsByStatus: Array<{ status: string; count: number }>;
  leadsBySource: Array<{ source: string; count: number }>;
  agentPerformance: Array<{
    agentId: string | null;
    name: string;
    total: number;
    won: number;
  }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-slate-500">Loading analytics...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-red-600">Failed to load dashboard data.</p>
      </div>
    );
  }

  const maxStatusCount = Math.max(1, ...data.leadsByStatus.map((s) => s.count));
  const maxSourceCount = Math.max(1, ...data.leadsBySource.map((s) => s.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Overview of your agency pipeline and daily reminders
          </p>
        </div>
        <Link
          href="/leads"
          className="text-sm font-medium text-emerald-600 hover:underline"
        >
          View Pipeline
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400">
            <span className="text-xs font-medium uppercase">Total Leads</span>
            <Users className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold">{data.totalLeads}</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400">
            <span className="text-xs font-medium uppercase">New This Week</span>
            <UserPlus className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold">{data.newThisWeek}</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400">
            <span className="text-xs font-medium uppercase">Reminders Today</span>
            <CalendarClock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold">{data.followUpsDueToday}</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400">
            <span className="text-xs font-medium uppercase">Deals Won</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold">{data.conversionRate}%</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Share of total leads marked Closed Won
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-semibold">Leads by Status</h2>
          <div className="mt-4 space-y-3">
            {data.leadsByStatus.map((item) => (
              <div key={item.status} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span>{item.status}</span>
                  <span className="font-medium">{item.count}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-zinc-800">
                  <div
                    className="h-2 rounded-full bg-emerald-600 dark:bg-emerald-500"
                    style={{ width: `${(item.count / maxStatusCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold">Where Leads Came From</h2>
          <div className="mt-4 space-y-3">
            {data.leadsBySource.map((item) => (
              <div key={item.source} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span>{item.source}</span>
                  <span className="font-medium">{item.count}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-zinc-800">
                  <div
                    className="h-2 rounded-full bg-blue-600 dark:bg-blue-500"
                    style={{ width: `${(item.count / maxSourceCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {data.agentPerformance.length > 0 && (
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Agent Performance</h2>
            <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-zinc-400">
              <Building2 className="h-3.5 w-3.5" />
              {data.totalProperties} properties in inventory
            </span>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
                  <th className="pb-2 font-medium">Agent</th>
                  <th className="pb-2 font-medium">Assigned Leads</th>
                  <th className="pb-2 font-medium">Closed Won</th>
                  <th className="pb-2 font-medium">Deals Won %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {data.agentPerformance.map((row, i) => {
                  const rate =
                    row.total > 0 ? Math.round((row.won / row.total) * 100) : 0;
                  return (
                    <tr key={row.agentId || `unassigned-${i}`}>
                      <td className="py-2.5 font-medium">{row.name}</td>
                      <td className="py-2.5">{row.total}</td>
                      <td className="py-2.5">{row.won}</td>
                      <td className="py-2.5">{rate}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
