"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast-provider";

interface DemoRequestItem {
  _id: string;
  name: string;
  agencyName: string;
  email: string;
  phone: string;
  city?: string;
  message?: string;
  status: "New" | "Contacted";
  createdAt: string;
}

function formatPKDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(date)
    .replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
}

export function DemoRequestsClient() {
  const toast = useToast();
  const [requests, setRequests] = useState<DemoRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/platform/demo-requests");
    if (res.ok) {
      const data = await res.json();
      setRequests(data.requests || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadRequests();
    });
  }, [loadRequests]);

  async function handleToggleStatus(item: DemoRequestItem) {
    const nextStatus = item.status === "New" ? "Contacted" : "New";
    const res = await fetch(`/api/platform/demo-requests/${item._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      toast.success(`Marked as ${nextStatus}.`);
      loadRequests();
    } else {
      toast.error("Failed to update status.");
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    setDeleting(true);
    const res = await fetch(`/api/platform/demo-requests/${deleteId}`, {
      method: "DELETE",
    });
    setDeleting(false);
    setDeleteId(null);
    if (res.ok) {
      toast.success("Demo request deleted.");
      loadRequests();
    } else {
      toast.error("Failed to delete demo request.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Demo Requests</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          People who asked to see a demo of Tervix
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading demo requests...</p>
      ) : requests.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate-500">
          No demo requests yet.
        </Card>
      ) : (
        <div className="space-y-3">
          {requests.map((item) => (
            <Card key={item._id} className="p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold">{item.agencyName}</h2>
                    <Badge variant={item.status === "New" ? "warning" : "success"}>
                      {item.status}
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-zinc-300">
                    {item.name} • {item.phone} • {item.email}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    {item.city ? `${item.city} • ` : ""}
                    {formatPKDateTime(item.createdAt)}
                  </p>
                  {item.message && (
                    <p className="pt-1 text-sm text-slate-600 dark:text-zinc-300">
                      {item.message}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleToggleStatus(item)}
                  >
                    {item.status === "New" ? "Mark Contacted" : "Mark New"}
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Delete demo request"
                    title="Delete demo request"
                    onClick={() => setDeleteId(item._id)}
                  >
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Demo Request"
        message="Are you sure you want to delete this demo request?"
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
