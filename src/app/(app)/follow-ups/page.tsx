"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Trash2 } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast-provider";

interface FollowUpItem {
  _id: string;
  dueAt: string;
  note: string;
  completedAt?: string | null;
  leadId?: { _id: string; name: string; phone: string; status: string };
  assignedTo?: { name: string };
}

export default function FollowUpsPage() {
  const [view, setView] = useState<"today" | "overdue" | "upcoming" | "completed">("today");
  const [items, setItems] = useState<FollowUpItem[]>([]);
  const [counts, setCounts] = useState({ today: 0, overdue: 0 });
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const toast = useToast();

  const loadFollowUps = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/follow-ups?view=${view}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items || []);
      if (data.counts) setCounts(data.counts);
    }
    setLoading(false);
  }, [view]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadFollowUps();
    });
  }, [loadFollowUps]);

  async function toggleComplete(item: FollowUpItem) {
    await fetch(`/api/follow-ups/${item._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: !item.completedAt }),
    });
    loadFollowUps();
  }

  async function handleDelete() {
    if (!deleteId) return;
    setDeleting(true);
    const res = await fetch(`/api/follow-ups/${deleteId}`, { method: "DELETE" });
    setDeleting(false);
    setDeleteId(null);
    if (res.ok) {
      toast.success("Follow-up deleted.");
      loadFollowUps();
    } else {
      toast.error("Failed to delete follow-up.");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Follow-ups</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400">
          Stay on top of scheduled client calls and site visits
        </p>
        <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Follow-up"
        message="Are you sure you want to delete this follow-up?"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={view === "today" ? "default" : "outline"}
          onClick={() => setView("today")}
        >
          Today ({counts.today})
        </Button>
        <Button
          size="sm"
          variant={view === "overdue" ? "destructive" : "outline"}
          onClick={() => setView("overdue")}
        >
          Overdue ({counts.overdue})
        </Button>
        <Button
          size="sm"
          variant={view === "upcoming" ? "default" : "outline"}
          onClick={() => setView("upcoming")}
        >
          Upcoming
        </Button>
        <Button
          size="sm"
          variant={view === "completed" ? "default" : "outline"}
          onClick={() => setView("completed")}
        >
          Completed
        </Button>
        <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Follow-up"
        message="Are you sure you want to delete this follow-up?"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading follow-ups...</p>
      ) : items.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate-500">
          No follow-ups in this view.
        </Card>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <Card
              key={item._id}
              className="flex flex-wrap items-center justify-between gap-3 p-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {item.leadId ? (
                    <Link
                      href={`/leads/${item.leadId._id}`}
                      className="font-semibold hover:text-emerald-600 hover:underline"
                    >
                      {item.leadId.name}
                    </Link>
                  ) : (
                    <span className="font-semibold">Unknown Lead</span>
                  )}
                  <Badge>{item.leadId?.status || "Lead"}</Badge>
                  <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Follow-up"
        message="Are you sure you want to delete this follow-up?"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
                <p className="text-sm">{item.note}</p>
                <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                  <Clock className="h-3.5 w-3.5" />
                  {new Date(item.dueAt).toLocaleString()}
                  {item.assignedTo?.name ? ` • ${item.assignedTo.name}` : ""}
                </p>
                <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Follow-up"
        message="Are you sure you want to delete this follow-up?"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={item.completedAt ? "outline" : "default"}
                  onClick={() => toggleComplete(item)}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {item.completedAt ? "Reopen" : "Complete"}
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => setDeleteId(item._id)}
                  aria-label="Delete follow-up"
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
                <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Follow-up"
        message="Are you sure you want to delete this follow-up?"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
            </Card>
          ))}
          <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Follow-up"
        message="Are you sure you want to delete this follow-up?"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
      )}
      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Follow-up"
        message="Are you sure you want to delete this follow-up?"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
