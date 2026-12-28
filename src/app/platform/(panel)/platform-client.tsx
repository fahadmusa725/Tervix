"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast-provider";

interface AgencyRow {
  _id: string;
  name: string;
  city: string;
  createdAt: string;
  isActive: boolean;
  userCount: number;
  leadCount: number;
  propertyCount: number;
}

export function PlatformClient() {
  const toast = useToast();
  const [agencies, setAgencies] = useState<AgencyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState<AgencyRow | null>(null);
  const [saving, setSaving] = useState(false);

  const loadAgencies = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/platform/agencies");
    if (res.ok) {
      const data = await res.json();
      setAgencies(data.agencies || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadAgencies();
    });
  }, [loadAgencies]);

  async function handleConfirm() {
    if (!target) return;
    setSaving(true);
    const nextActive = !target.isActive;

    const res = await fetch(`/api/platform/agencies/${target._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: nextActive }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);

    if (!res.ok) {
      toast.error(data.error || "Failed to update agency status.");
      setTarget(null);
      return;
    }

    toast.success(nextActive ? "Agency activated." : "Agency deactivated.");
    setTarget(null);
    loadAgencies();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">All Agencies</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          View agency counts and activate or deactivate access
        </p>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading agencies...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Agency</th>
                  <th className="px-4 py-3">City</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3">Users</th>
                  <th className="px-4 py-3">Leads</th>
                  <th className="px-4 py-3">Properties</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {agencies.map((agency) => (
                  <tr key={agency._id}>
                    <td className="px-4 py-3 font-medium">{agency.name}</td>
                    <td className="px-4 py-3">{agency.city}</td>
                    <td className="px-4 py-3">
                      {new Date(agency.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">{agency.userCount}</td>
                    <td className="px-4 py-3">{agency.leadCount}</td>
                    <td className="px-4 py-3">{agency.propertyCount}</td>
                    <td className="px-4 py-3">
                      <Badge variant={agency.isActive ? "success" : "destructive"}>
                        {agency.isActive ? "Active" : "Deactivated"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant={agency.isActive ? "destructive" : "default"}
                        onClick={() => setTarget(agency)}
                      >
                        {agency.isActive ? "Deactivate" : "Activate"}
                      </Button>
                    </td>
                  </tr>
                ))}
                {agencies.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      No agencies found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(target)}
        title={target?.isActive ? "Deactivate Agency" : "Activate Agency"}
        message={
          target?.isActive
            ? `${target.name} users will be signed out right away, will not be able to log in, and their public inquiry form will stop working. No data will be deleted.`
            : `${target?.name || "This agency"} users will be able to log in again and their public inquiry form will work if enabled.`
        }
        confirmLabel={target?.isActive ? "Deactivate" : "Activate"}
        loading={saving}
        onConfirm={handleConfirm}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}
