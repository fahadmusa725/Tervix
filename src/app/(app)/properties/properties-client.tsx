"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, ImagePlus, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast-provider";
import { formatPKR } from "@/lib/utils";
import {
  PROPERTY_SIZE_UNITS,
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
  type PropertyStatus,
} from "@/lib/constants";

interface PropertyItem {
  _id: string;
  title: string;
  type: string;
  city: string;
  area: string;
  sizeValue: number;
  sizeUnit: string;
  price: number;
  status: PropertyStatus;
  images: string[];
}

const STATUS_VARIANT: Record<PropertyStatus, "success" | "warning" | "destructive"> = {
  Available: "success",
  Reserved: "warning",
  Sold: "destructive",
};

const EMPTY_FORM = {
  title: "",
  type: "house",
  city: "Lahore",
  area: "",
  sizeValue: "10",
  sizeUnit: "marla",
  price: "",
  status: "Available",
};

const MAX_PHOTOS = 5;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

interface PendingPhoto {
  file: File;
  previewUrl: string;
}

export function PropertiesClient({ isAdmin }: { isAdmin: boolean }) {
  const [items, setItems] = useState<PropertyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showModal, setShowModal] = useState(false);
  const [editingProperty, setEditingProperty] = useState<PropertyItem | null>(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const [imagesChanged, setImagesChanged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const toast = useToast();

  const loadProperties = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (typeFilter !== "all") params.set("type", typeFilter);
    if (statusFilter !== "all") params.set("status", statusFilter);

    const res = await fetch(`/api/properties?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items || []);
    }
    setLoading(false);
  }, [search, typeFilter, statusFilter]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadProperties();
    });
  }, [loadProperties]);

  function clearPendingPhotos() {
    setPendingPhotos((prev) => {
      prev.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      return [];
    });
  }

  function openCreateModal() {
    setEditingProperty(null);
    setForm(EMPTY_FORM);
    setExistingImages([]);
    clearPendingPhotos();
    setImagesChanged(false);
    setError("");
    setShowModal(true);
  }

  function openEditModal(prop: PropertyItem) {
    setEditingProperty(prop);
    setForm({
      title: prop.title,
      type: prop.type,
      city: prop.city,
      area: prop.area,
      sizeValue: String(prop.sizeValue),
      sizeUnit: prop.sizeUnit,
      price: String(prop.price),
      status: prop.status,
    });
    setExistingImages(prop.images || []);
    clearPendingPhotos();
    setImagesChanged(false);
    setError("");
    setShowModal(true);
  }

  function closeModal() {
    setShowModal(false);
    setEditingProperty(null);
    setForm(EMPTY_FORM);
    setExistingImages([]);
    clearPendingPhotos();
    setImagesChanged(false);
    setError("");
  }

  function handleSelectPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    const available = MAX_PHOTOS - existingImages.length - pendingPhotos.length;
    if (available <= 0) {
      setError("You can add up to 5 photos per property.");
      return;
    }

    const added: PendingPhoto[] = [];
    for (const file of files.slice(0, available)) {
      if (!ALLOWED_MIME.has(file.type)) {
        setError("Only JPG, PNG, or WebP images are allowed.");
        return;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        setError("Each photo must be 5 MB or smaller.");
        return;
      }
      added.push({ file, previewUrl: URL.createObjectURL(file) });
    }

    setError("");
    setPendingPhotos((prev) => [...prev, ...added]);
    setImagesChanged(true);
  }

  async function uploadPendingPhotos(): Promise<string[]> {
    const sigRes = await fetch("/api/properties/upload-signature", {
      method: "POST",
    });
    const sigData = await sigRes.json().catch(() => ({}));
    if (!sigRes.ok) {
      throw new Error(sigData.error || "Could not start photo upload.");
    }

    const uploadedUrls: string[] = [];
    for (const item of pendingPhotos) {
      const formData = new FormData();
      formData.append("file", item.file);
      formData.append("api_key", sigData.apiKey);
      formData.append("timestamp", String(sigData.timestamp));
      formData.append("signature", sigData.signature);
      formData.append("folder", sigData.folder);
      formData.append("allowed_formats", sigData.allowedFormats);

      const uploadRes = await fetch(
        `https://api.cloudinary.com/v1_1/${sigData.cloudName}/image/upload`,
        {
          method: "POST",
          body: formData,
        }
      );
      const uploadData = await uploadRes.json().catch(() => ({}));
      if (!uploadRes.ok || !uploadData.secure_url) {
        throw new Error(
          uploadData.error?.message || "Photo upload failed. Please try again."
        );
      }
      uploadedUrls.push(uploadData.secure_url);
    }

    return uploadedUrls;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);

    let nextImages: string[] | undefined;
    try {
      if (pendingPhotos.length > 0) {
        const uploadedUrls = await uploadPendingPhotos();
        nextImages = [...existingImages, ...uploadedUrls];
      } else if (!editingProperty || imagesChanged) {
        nextImages = [...existingImages];
      }
    } catch (err) {
      setSaving(false);
      setError(
        err instanceof Error
          ? `${err.message} Your property was not changed.`
          : "Photo upload failed. Your property was not changed."
      );
      return;
    }

    const payload: Record<string, unknown> = {
      title: form.title,
      type: form.type,
      city: form.city,
      area: form.area,
      sizeValue: Number(form.sizeValue),
      sizeUnit: form.sizeUnit,
      price: Number(form.price),
      status: form.status,
    };

    if (nextImages !== undefined) {
      payload.images = nextImages;
    }

    const res = await fetch(
      editingProperty ? `/api/properties/${editingProperty._id}` : "/api/properties",
      {
        method: editingProperty ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    const data = await res.json().catch(() => ({}));
    setSaving(false);

    if (!res.ok) {
      setError(
        data.error ||
          (editingProperty ? "Failed to update property" : "Failed to create property")
      );
      return;
    }

    toast.success(editingProperty ? "Property updated." : "Property added.");
    closeModal();
    loadProperties();
  }

  async function handleStatusChange(id: string, status: string) {
    const res = await fetch(`/api/properties/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      loadProperties();
    } else {
      toast.error("Failed to update status.");
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    setDeleting(true);
    const res = await fetch(`/api/properties/${deleteId}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    setDeleting(false);
    setDeleteId(null);
    if (res.ok) {
      toast.success("Property deleted.");
      loadProperties();
    } else {
      toast.error(data.error || "Failed to delete property.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Properties</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Agency inventory in PKR with marla, kanal, and sq ft units
          </p>
        </div>
        {isAdmin && (
          <Button size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Property
          </Button>
        )}
      </div>

      <Card className="space-y-3 p-3">
        <div className="relative max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            className="pl-8"
            placeholder="Search title, city, area..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-slate-500 dark:text-zinc-400">
            Type:
          </span>
          {["all", ...PROPERTY_TYPES].map((t) => {
            const active = typeFilter === t;
            return (
              <button
                key={t}
                type="button"
                aria-pressed={active}
                onClick={() => setTypeFilter(t)}
                className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                  active
                    ? "bg-emerald-600 text-white dark:bg-emerald-500"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                }`}
              >
                {t === "all" ? "All" : t}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-slate-500 dark:text-zinc-400">
            Status:
          </span>
          {["all", ...PROPERTY_STATUSES].map((s) => {
            const active = statusFilter === s;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(s)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-emerald-600 text-white dark:bg-emerald-500"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                }`}
              >
                {s === "all" ? "All" : s}
              </button>
            );
          })}
        </div>
      </Card>

      {loading ? (
        <p className="text-sm text-slate-500">Loading properties...</p>
      ) : items.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate-500">
          {isAdmin
            ? "No properties found. Click Add Property to list your first property."
            : "No properties found."}
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((prop) => (
            <Card key={prop._id} className="overflow-hidden flex flex-col justify-between">
              <div>
                <div className="flex h-36 items-center justify-center bg-slate-100 dark:bg-zinc-800">
                  {prop.images?.[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={prop.images[0]}
                      alt={prop.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Building2 className="h-10 w-10 text-slate-400" />
                  )}
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold leading-snug">{prop.title}</h3>
                    <Badge variant={STATUS_VARIANT[prop.status]}>{prop.status}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                    {prop.area}, {prop.city} • {prop.type}
                  </p>
                  <p className="mt-2 text-sm font-bold text-emerald-700 dark:text-emerald-400">
                    {formatPKR(prop.price)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Size: {prop.sizeValue} {prop.sizeUnit}
                  </p>
                </div>
              </div>

              {isAdmin && (
                <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 dark:border-zinc-800">
                  <Select
                    className="h-8 w-32 text-xs"
                    value={prop.status}
                    onChange={(e) => handleStatusChange(prop._id, e.target.value)}
                  >
                    {PROPERTY_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => openEditModal(prop)}
                      aria-label="Edit property"
                      title="Edit property"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setDeleteId(prop._id)}
                      aria-label="Delete property"
                      title="Delete property"
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {isAdmin && showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="max-h-[90vh] w-full max-w-lg overflow-y-auto p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {editingProperty ? "Edit Property" : "Add Property"}
              </h2>
              <button type="button" onClick={closeModal}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {error && (
                <div className="rounded-md bg-red-50 p-2.5 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium">Title *</label>
                <Input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="10 Marla Brand New House"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Type</label>
                  <Select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                  >
                    {PROPERTY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Status</label>
                  <Select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    {PROPERTY_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">City *</label>
                  <Input
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Area *</label>
                  <Input
                    required
                    value={form.area}
                    onChange={(e) => setForm({ ...form, area: e.target.value })}
                    placeholder="Bahria Town Phase 8"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Size *</label>
                  <Input
                    type="number"
                    required
                    min={1}
                    value={form.sizeValue}
                    onChange={(e) =>
                      setForm({ ...form, sizeValue: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Unit</label>
                  <Select
                    value={form.sizeUnit}
                    onChange={(e) => setForm({ ...form, sizeUnit: e.target.value })}
                  >
                    {PROPERTY_SIZE_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Price (PKR) *</label>
                  <Input
                    type="number"
                    required
                    min={1}
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder="35000000"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="block text-xs font-medium">
                    Photos ({existingImages.length + pendingPhotos.length}/{MAX_PHOTOS})
                  </label>
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                    JPG, PNG or WebP, max 5 MB each
                  </span>
                </div>

                {(existingImages.length > 0 || pendingPhotos.length > 0) && (
                  <div className="mb-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {existingImages.map((url) => (
                      <div key={url} className="relative h-16 overflow-hidden rounded-md border border-slate-200 dark:border-zinc-700">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt="Property" className="h-full w-full object-cover" />
                        <button
                          type="button"
                          aria-label="Remove photo"
                          title="Remove photo"
                          onClick={() => {
                            setExistingImages((prev) => prev.filter((u) => u !== url));
                            setImagesChanged(true);
                          }}
                          className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white hover:bg-black cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                    {pendingPhotos.map((p, idx) => (
                      <div key={p.previewUrl} className="relative h-16 overflow-hidden rounded-md border border-emerald-500">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.previewUrl} alt="New photo" className="h-full w-full object-cover" />
                        <button
                          type="button"
                          aria-label="Remove photo"
                          title="Remove photo"
                          onClick={() => {
                            URL.revokeObjectURL(p.previewUrl);
                            setPendingPhotos((prev) => prev.filter((_, i) => i !== idx));
                          }}
                          className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white hover:bg-black cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {existingImages.length + pendingPhotos.length < MAX_PHOTOS && (
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 px-3 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800/60">
                    <ImagePlus className="h-4 w-4" />
                    Choose photos (uploaded when you click Save)
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      className="hidden"
                      onChange={handleSelectPhotos}
                    />
                  </label>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeModal}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving
                    ? "Saving..."
                    : editingProperty
                      ? "Save Changes"
                      : "Add Property"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {isAdmin && (
        <ConfirmDialog
          open={Boolean(deleteId)}
          title="Delete Property"
          message="Are you sure you want to delete this property?"
          loading={deleting}
          onConfirm={handleDelete}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </div>
  );
}
