"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button, Field, Input } from "@/components/ui";
import { BrandLogoField } from "@/components/catalog/BrandLogoField";
import {
  createBrandAction,
  createCategoryAction,
  deleteBrandAction,
  deleteCategoryAction,
  updateBrandAction,
  updateCategoryAction,
} from "@/actions/catalog";

type ActionState = { error?: string; success?: string } | null;

export type ManagedBrand = {
  id: string;
  name: string;
  slug: string;
  logoPath: string | null;
  sortOrder: number;
  productCount: number;
};

export type ManagedCategory = {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  productCount: number;
};

function Feedback({ state }: { state: ActionState }) {
  if (!state) return null;
  if (state.error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
        {state.error}
      </div>
    );
  }
  if (state.success) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
        {state.success}
      </div>
    );
  }
  return null;
}

export function BrandCreateForm({ availableLogos }: { availableLogos: string[] }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    createBrandAction as never,
    null,
  );

  return (
    <form action={formAction} className="space-y-3">
      <Feedback state={state} />
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_90px]">
        <Field label="Brand name" required>
          <Input name="name" required placeholder="Samsung" />
        </Field>
        <Field label="PDF logo path" hint="Optional. Files in /public/brands/">
          <BrandLogoField name="logoPath" availableLogos={availableLogos} />
        </Field>
        <Field label="Order">
          <Input name="sortOrder" type="number" placeholder="Auto" />
        </Field>
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
        Add brand
      </Button>
    </form>
  );
}

export function BrandList({
  brands,
  availableLogos,
}: {
  brands: ManagedBrand[];
  availableLogos: string[];
}) {
  return (
    <div className="divide-y divide-slate-100">
      {brands.length === 0 ? (
        <p className="p-4 text-xs text-slate-500">No brands yet.</p>
      ) : (
        brands.map((brand) => (
          <BrandRow key={brand.id} brand={brand} availableLogos={availableLogos} />
        ))
      )}
    </div>
  );
}

function BrandRow({
  brand,
  availableLogos,
}: {
  brand: ManagedBrand;
  availableLogos: string[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [deleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [state, formAction, saving] = useActionState<ActionState, FormData>(
    async (prev: ActionState, fd: FormData) => {
      const res = await updateBrandAction(prev, fd);
      if ("success" in res && res.success) {
        setEditing(false);
        router.refresh();
      }
      return res;
    },
    null,
  );

  if (editing) {
    return (
      <form action={formAction} className="space-y-3 bg-slate-50/70 p-4">
        <input type="hidden" name="id" value={brand.id} />
        <Feedback state={state} />
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_90px]">
          <Field label="Name" required>
            <Input name="name" defaultValue={brand.name} required />
          </Field>
          <Field label="PDF logo path">
            <BrandLogoField
              name="logoPath"
              availableLogos={availableLogos}
              defaultValue={brand.logoPath ?? ""}
            />
          </Field>
          <Field label="Order">
            <Input name="sortOrder" type="number" defaultValue={brand.sortOrder} />
          </Field>
        </div>
        <div className="flex items-center gap-2">
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Save
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={() => setEditing(false)}>
            <X className="h-3.5 w-3.5" /> Cancel
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        {brand.logoPath ? (
          <span className="flex h-8 w-12 shrink-0 items-center justify-center rounded border border-slate-200 bg-white p-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={brand.logoPath} alt={brand.name} className="max-h-full max-w-full object-contain" />
          </span>
        ) : (
          <span className="flex h-8 w-12 shrink-0 items-center justify-center rounded border border-dashed border-slate-200 text-[10px] text-slate-400">
            No logo
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{brand.name}</p>
          <p className="text-[11px] text-slate-500">
            {brand.productCount} product{brand.productCount === 1 ? "" : "s"}
            {brand.logoPath ? ` · ${brand.logoPath}` : ""}
            {` · order ${brand.sortOrder}`}
          </p>
          {deleteError ? <p className="text-[11px] text-red-600">{deleteError}</p> : null}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
        >
          <Pencil className="h-3 w-3" /> Edit
        </button>
        <button
          type="button"
          disabled={deleting}
          onClick={() => {
            const warning = brand.productCount
              ? `Delete brand "${brand.name}"?\n\n${brand.productCount} product(s) using it will keep their details but become unbranded.`
              : `Delete brand "${brand.name}"?`;
            if (!confirm(warning)) return;
            setDeleteError(null);
            startDelete(async () => {
              const res = await deleteBrandAction(brand.id);
              if (!res.ok) setDeleteError(res.error);
              else router.refresh();
            });
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          <Trash2 className="h-3 w-3" /> {deleting ? "Deleting…" : "Delete"}
        </button>
      </div>
    </div>
  );
}

export function CategoryCreateForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    createCategoryAction as never,
    null,
  );

  return (
    <form action={formAction} className="space-y-3">
      <Feedback state={state} />
      <div className="grid gap-3 sm:grid-cols-[1fr_90px]">
        <Field label="Category name" required>
          <Input name="name" required placeholder="Printers & Scanners" />
        </Field>
        <Field label="Order">
          <Input name="sortOrder" type="number" placeholder="Auto" />
        </Field>
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
        Add category
      </Button>
    </form>
  );
}

export function CategoryList({ categories }: { categories: ManagedCategory[] }) {
  return (
    <div className="divide-y divide-slate-100">
      {categories.length === 0 ? (
        <p className="p-4 text-xs text-slate-500">No categories yet.</p>
      ) : (
        categories.map((category) => <CategoryRow key={category.id} category={category} />)
      )}
    </div>
  );
}

function CategoryRow({ category }: { category: ManagedCategory }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [deleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [state, formAction, saving] = useActionState<ActionState, FormData>(
    async (prev: ActionState, fd: FormData) => {
      const res = await updateCategoryAction(prev, fd);
      if ("success" in res && res.success) {
        setEditing(false);
        router.refresh();
      }
      return res;
    },
    null,
  );

  if (editing) {
    return (
      <form action={formAction} className="space-y-3 bg-slate-50/70 p-4">
        <input type="hidden" name="id" value={category.id} />
        <Feedback state={state} />
        <div className="grid gap-3 sm:grid-cols-[1fr_90px]">
          <Field label="Name" required>
            <Input name="name" defaultValue={category.name} required />
          </Field>
          <Field label="Order">
            <Input name="sortOrder" type="number" defaultValue={category.sortOrder} />
          </Field>
        </div>
        <div className="flex items-center gap-2">
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Save
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={() => setEditing(false)}>
            <X className="h-3.5 w-3.5" /> Cancel
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-slate-900">{category.name}</p>
        <p className="text-[11px] text-slate-500">
          {category.productCount} product{category.productCount === 1 ? "" : "s"} · order{" "}
          {category.sortOrder}
        </p>
        {deleteError ? <p className="text-[11px] text-red-600">{deleteError}</p> : null}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
        >
          <Pencil className="h-3 w-3" /> Edit
        </button>
        <button
          type="button"
          disabled={deleting}
          onClick={() => {
            const warning = category.productCount
              ? `Delete category "${category.name}"?\n\n${category.productCount} product(s) in it will keep their details with no category.`
              : `Delete category "${category.name}"?`;
            if (!confirm(warning)) return;
            setDeleteError(null);
            startDelete(async () => {
              const res = await deleteCategoryAction(category.id);
              if (!res.ok) setDeleteError(res.error);
              else router.refresh();
            });
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          <Trash2 className="h-3 w-3" /> {deleting ? "Deleting…" : "Delete"}
        </button>
      </div>
    </div>
  );
}
