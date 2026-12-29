"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast-provider";
import { formatPKR } from "@/lib/utils";
import type { BillingStatus } from "@/lib/billing";

const METHODS = ["Cash", "Bank transfer", "Easypaisa", "JazzCash"] as const;

interface AgencyRow {
  _id: string;
  name: string;
  city: string;
  createdAt: string;
  isActive: boolean;
  isDemo?: boolean;
  monthlyFee: number;
  paidUntil: string | null;
  billingStatus: BillingStatus;
  userCount: number;
  leadCount: number;
  propertyCount: number;
  paymentCount: number;
}

interface DeletedPaymentItem {
  _id: string;
  agencyName: string;
  amount: number;
  receivedAt: string;
  method: string;
  paidUntil: string;
  note?: string;
}

interface SummaryData {
  totalAgencies: number;
  activeAgencies: number;
  receivedThisMonth: number;
  receivedAllTime: number;
  overdueCount: number;
}

interface PaymentItem {
  _id: string;
  amount: number;
  receivedAt: string;
  method: string;
  paidUntil: string;
  note?: string;
}

const BILLING_VARIANT: Record<
  BillingStatus,
  "success" | "warning" | "destructive" | "default"
> = {
  Paid: "success",
  "Due in 7 days": "warning",
  Overdue: "destructive",
  "No fee set": "default",
};

function formatPKDate(value: string | null | undefined): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getTodayPKDateInput(): string {
  const pkt = new Date(Date.now() + 5 * 60 * 60 * 1000);
  return pkt.toISOString().slice(0, 10);
}

export function PlatformClient() {
  const toast = useToast();
  const [agencies, setAgencies] = useState<AgencyRow[]>([]);
  const [summary, setSummary] = useState<SummaryData>({
    totalAgencies: 0,
    activeAgencies: 0,
    receivedThisMonth: 0,
    receivedAllTime: 0,
    overdueCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState<AgencyRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [billingAgency, setBillingAgency] = useState<AgencyRow | null>(null);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [feeInput, setFeeInput] = useState("");
  const [savingFee, setSavingFee] = useState(false);

  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(getTodayPKDateInput());
  const [payMethod, setPayMethod] = useState<string>("Bank transfer");
  const [payPaidUntil, setPayPaidUntil] = useState("");
  const [payNote, setPayNote] = useState("");
  const [recording, setRecording] = useState(false);

  const [deletePaymentId, setDeletePaymentId] = useState<string | null>(null);
  const [deletingPayment, setDeletingPayment] = useState(false);

  const [deletedPayments, setDeletedPayments] = useState<DeletedPaymentItem[]>([]);
  const [deleteAgencyTarget, setDeleteAgencyTarget] = useState<AgencyRow | null>(null);
  const [confirmAgencyName, setConfirmAgencyName] = useState("");
  const [deletingAgency, setDeletingAgency] = useState(false);

  const [showAddAgency, setShowAddAgency] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [newCity, setNewCity] = useState("Lahore");
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [addError, setAddError] = useState("");
  const [addingAgency, setAddingAgency] = useState(false);

  const loadAgencies = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/platform/agencies");
    if (res.ok) {
      const data = await res.json();
      setAgencies(data.agencies || []);
      setDeletedPayments(data.deletedPayments || []);
      if (data.summary) setSummary(data.summary);
    }
    setLoading(false);
  }, []);

  const loadPayments = useCallback(async (agencyId: string) => {
    setLoadingPayments(true);
    const res = await fetch(`/api/platform/agencies/${agencyId}/payments`);
    if (res.ok) {
      const data = await res.json();
      setPayments(data.payments || []);
    }
    setLoadingPayments(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadAgencies();
    });
  }, [loadAgencies]);

  function openBilling(agency: AgencyRow) {
    setBillingAgency(agency);
    setFeeInput(agency.monthlyFee ? String(agency.monthlyFee) : "");
    setPayAmount(agency.monthlyFee ? String(agency.monthlyFee) : "");
    setPayDate(getTodayPKDateInput());
    setPayMethod("Bank transfer");
    setPayPaidUntil("");
    setPayNote("");
    setPayments([]);
    void loadPayments(agency._id);
  }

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

  async function handleSaveFee(e: React.FormEvent) {
    e.preventDefault();
    if (!billingAgency) return;
    setSavingFee(true);

    const monthlyFee = Number(feeInput) || 0;
    const res = await fetch(`/api/platform/agencies/${billingAgency._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ monthlyFee }),
    });
    const data = await res.json().catch(() => ({}));
    setSavingFee(false);

    if (!res.ok) {
      toast.error(data.error || "Failed to update monthly fee.");
      return;
    }

    toast.success("Monthly fee saved.");
    setBillingAgency({ ...billingAgency, monthlyFee });
    loadAgencies();
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!billingAgency) return;
    setRecording(true);

    const res = await fetch(
      `/api/platform/agencies/${billingAgency._id}/payments`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(payAmount),
          receivedAt: payDate,
          method: payMethod,
          paidUntil: payPaidUntil,
          note: payNote,
        }),
      }
    );
    const data = await res.json().catch(() => ({}));
    setRecording(false);

    if (!res.ok) {
      toast.error(data.error || "Failed to record payment.");
      return;
    }

    toast.success("Payment recorded.");
    setPayNote("");
    setPayPaidUntil("");
    setBillingAgency({ ...billingAgency, paidUntil: data.paidUntil ?? null });
    loadPayments(billingAgency._id);
    loadAgencies();
  }

  async function handleDeletePayment() {
    if (!billingAgency || !deletePaymentId) return;
    setDeletingPayment(true);

    const res = await fetch(
      `/api/platform/agencies/${billingAgency._id}/payments/${deletePaymentId}`,
      { method: "DELETE" }
    );
    const data = await res.json().catch(() => ({}));
    setDeletingPayment(false);
    setDeletePaymentId(null);

    if (!res.ok) {
      toast.error(data.error || "Failed to delete payment.");
      return;
    }

    toast.success("Payment deleted and Paid until updated.");
    setBillingAgency({ ...billingAgency, paidUntil: data.paidUntil ?? null });
    loadPayments(billingAgency._id);
    loadAgencies();
  }

  async function handleDeleteAgency(e: React.FormEvent) {
    e.preventDefault();
    if (!deleteAgencyTarget || confirmAgencyName !== deleteAgencyTarget.name) return;
    setDeletingAgency(true);

    const res = await fetch(`/api/platform/agencies/${deleteAgencyTarget._id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmName: confirmAgencyName }),
    });
    const data = await res.json().catch(() => ({}));
    setDeletingAgency(false);

    if (!res.ok) {
      toast.error(data.error || "Failed to delete agency.");
      return;
    }

    toast.success("Agency permanently deleted. Payment records were kept.");
    setDeleteAgencyTarget(null);
    setConfirmAgencyName("");
    loadAgencies();
  }

  async function handleAddAgency(e: React.FormEvent) {
    e.preventDefault();
    setAddError("");
    setAddingAgency(true);

    const res = await fetch("/api/platform/agencies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orgName: newOrgName,
        city: newCity,
        name: newAdminName,
        email: newAdminEmail,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setAddingAgency(false);

    if (!res.ok) {
      setAddError(data.error || "Failed to create agency.");
      return;
    }

    if (data.emailSent) {
      toast.success("Agency created and set-password link emailed to the admin.");
    } else {
      toast.error(
        "Agency created, but the email could not be sent. Ask the admin to use Forgot password."
      );
    }

    setShowAddAgency(false);
    setNewOrgName("");
    setNewCity("Lahore");
    setNewAdminName("");
    setNewAdminEmail("");
    loadAgencies();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">All Agencies</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Track agency status and payments received manually. Demo agency is excluded from all totals.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            setAddError("");
            setShowAddAgency(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Agency
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="p-4">
          <p className="text-xs font-medium uppercase text-slate-500 dark:text-zinc-400">
            Total Agencies
          </p>
          <p className="mt-2 text-2xl font-bold">{summary.totalAgencies}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase text-slate-500 dark:text-zinc-400">
            Active Agencies
          </p>
          <p className="mt-2 text-2xl font-bold">{summary.activeAgencies}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase text-slate-500 dark:text-zinc-400">
            Received This Month
          </p>
          <p className="mt-2 text-xl font-bold">
            {formatPKR(summary.receivedThisMonth)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase text-slate-500 dark:text-zinc-400">
            Received All Time
          </p>
          <p className="mt-2 text-xl font-bold">
            {formatPKR(summary.receivedAllTime)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase text-slate-500 dark:text-zinc-400">
            Overdue
          </p>
          <p className="mt-2 text-2xl font-bold text-red-600 dark:text-red-400">
            {summary.overdueCount}
          </p>
        </Card>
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
                  <th className="px-4 py-3">Users / Leads / Props</th>
                  <th className="px-4 py-3">Monthly Fee</th>
                  <th className="px-4 py-3">Paid Until</th>
                  <th className="px-4 py-3">Billing</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {agencies.map((agency) => (
                  <tr key={agency._id}>
                    <td className="px-4 py-3 font-medium">
                      <span>{agency.name}</span>
                      {agency.isDemo && (
                        <Badge variant="warning" className="ml-2 px-1.5 py-0 text-[10px]">
                          Demo
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">{agency.city}</td>
                    <td className="px-4 py-3">{formatPKDate(agency.createdAt)}</td>
                    <td className="px-4 py-3">
                      {agency.userCount} / {agency.leadCount} / {agency.propertyCount}
                    </td>
                    <td className="px-4 py-3">
                      {agency.monthlyFee > 0 ? formatPKR(agency.monthlyFee) : "-"}
                    </td>
                    <td className="px-4 py-3">{formatPKDate(agency.paidUntil)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={BILLING_VARIANT[agency.billingStatus]}>
                        {agency.billingStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={agency.isActive ? "success" : "destructive"}>
                        {agency.isActive ? "Active" : "Deactivated"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openBilling(agency)}
                        >
                          Billing
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={agency.isActive ? "destructive" : "default"}
                          onClick={() => setTarget(agency)}
                        >
                          {agency.isActive ? "Deactivate" : "Activate"}
                        </Button>
                        {!agency.isActive && !agency.isDemo && (
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                              setDeleteAgencyTarget(agency);
                              setConfirmAgencyName("");
                            }}
                          >
                            Delete
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {agencies.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                      No agencies found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {showAddAgency && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowAddAgency(false)}
        >
          <Card
            className="w-full max-w-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold">Add Agency</h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  We will email the admin a link to set their own password (valid for 24 hours).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddAgency(false)}
                aria-label="Close"
              >
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleAddAgency} className="space-y-3" autoComplete="off">
              {addError && (
                <div className="rounded-md bg-red-50 p-2.5 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
                  {addError}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium">Agency Name *</label>
                <Input
                  required
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                  placeholder="Al-Rehman Real Estate"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">City *</label>
                <Input
                  required
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="Lahore"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Admin Name *</label>
                <Input
                  required
                  autoComplete="off"
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Bilal Ahmed"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">Admin Email *</label>
                <Input
                  type="email"
                  required
                  autoComplete="off"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="bilal@alrehman.pk"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAddAgency(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={addingAgency}>
                  {addingAgency ? "Creating..." : "Create Agency"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {billingAgency && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setBillingAgency(null)}
        >
          <Card
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold">
                  Billing: {billingAgency.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Paid until: {formatPKDate(billingAgency.paidUntil)} (Pakistan time). Agencies are never deactivated automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBillingAgency(null)}
                aria-label="Close"
              >
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <form
              onSubmit={handleSaveFee}
              className="flex flex-wrap items-end gap-2 border-b border-slate-200 pb-5 dark:border-zinc-800"
            >
              <div className="flex-1 min-w-[180px]">
                <label className="mb-1 block text-xs font-medium">
                  Monthly Fee (PKR)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={feeInput}
                  onChange={(e) => setFeeInput(e.target.value)}
                  placeholder="5000"
                />
              </div>
              <Button type="submit" size="sm" disabled={savingFee}>
                {savingFee ? "Saving..." : "Save Fee"}
              </Button>
            </form>

            <form
              onSubmit={handleRecordPayment}
              className="space-y-3 border-b border-slate-200 pb-5 dark:border-zinc-800"
            >
              <h3 className="font-semibold text-sm">Record payment</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Amount (PKR) *
                  </label>
                  <Input
                    type="number"
                    required
                    min={1}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="5000"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Method *
                  </label>
                  <Select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                  >
                    {METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Date Received *
                  </label>
                  <Input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Paid Until *
                  </label>
                  <Input
                    type="date"
                    required
                    value={payPaidUntil}
                    onChange={(e) => setPayPaidUntil(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Note (optional)
                </label>
                <Input
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Bank reference or cash receipt note"
                />
              </div>
              <Button type="submit" size="sm" disabled={recording}>
                {recording ? "Saving..." : "Record payment"}
              </Button>
            </form>

            <div className="space-y-2">
              <h3 className="font-semibold text-sm">Payment history</h3>
              {loadingPayments ? (
                <p className="text-xs text-slate-500">Loading payments...</p>
              ) : payments.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No payments recorded yet for this agency.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {payments.map((p) => (
                    <div
                      key={p._id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium">
                          {formatPKR(p.amount)} via {p.method}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-zinc-400">
                          Received: {formatPKDate(p.receivedAt)} • Paid until:{" "}
                          {formatPKDate(p.paidUntil)}
                          {p.note ? ` • ${p.note}` : ""}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Delete payment"
                        title="Delete payment"
                        onClick={() => setDeletePaymentId(p._id)}
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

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

      <ConfirmDialog
        open={Boolean(deletePaymentId)}
        title="Delete payment"
        message="This will remove the payment record and recalculate Paid until from the remaining payments."
        confirmLabel="Delete"
        loading={deletingPayment}
        onConfirm={handleDeletePayment}
        onCancel={() => setDeletePaymentId(null)}
      />

      {deletedPayments.length > 0 && (
        <Card className="p-5 space-y-3">
          <div>
            <h2 className="text-base font-semibold">Deleted agencies</h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Payment records kept for accounting after agency deletion.
            </p>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-zinc-800">
            {deletedPayments.map((p) => (
              <div
                key={p._id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {p.agencyName || "Deleted agency"} • {formatPKR(p.amount)} ({p.method})
                  </p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Received: {formatPKDate(p.receivedAt)} • Paid until: {formatPKDate(p.paidUntil)}
                    {p.note ? ` • ${p.note}` : ""}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {deleteAgencyTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setDeleteAgencyTarget(null)}
        >
          <Card
            className="w-full max-w-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h2 className="text-lg font-semibold text-red-600 dark:text-red-400">
                Permanently delete {deleteAgencyTarget.name}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
                This cannot be undone. The following records will be deleted:
              </p>
              <ul className="mt-2 list-disc pl-5 text-sm space-y-0.5">
                <li>{deleteAgencyTarget.userCount} users</li>
                <li>{deleteAgencyTarget.leadCount} leads (plus call notes and reminders)</li>
                <li>{deleteAgencyTarget.propertyCount} properties</li>
              </ul>
              <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400">
                {deleteAgencyTarget.paymentCount} payment records will be kept for accounting under Deleted agencies.
              </p>
            </div>

            <form onSubmit={handleDeleteAgency} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Type <strong>{deleteAgencyTarget.name}</strong> to confirm
                </label>
                <Input
                  required
                  value={confirmAgencyName}
                  onChange={(e) => setConfirmAgencyName(e.target.value)}
                  placeholder={deleteAgencyTarget.name}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDeleteAgencyTarget(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  size="sm"
                  disabled={
                    deletingAgency || confirmAgencyName !== deleteAgencyTarget.name
                  }
                >
                  {deletingAgency ? "Deleting..." : "Delete permanently"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
