"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2, Upload } from "lucide-react";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { SPEC_FIELDS, parseSpecs } from "@/lib/specs";
import { BrandLogoField } from "@/components/catalog/BrandLogoField";
import {
  createProductAction,
  deleteMockProductsAction,
  deleteProductAction,
  importProductsCsvAction,
  quickCreateBrand,
  quickCreateCategory,
  updateProductAction,
} from "@/actions/catalog";

export function ProductForm({
  product,
  brands,
  categories,
  availableLogos = [],
}: {
  product?: {
    id: string;
    name: string;
    sku: string;
    brandId: string;
    categoryId: string;
    price: string;
    specsJson: string;
    notes: string;
    active: boolean;
  };
  brands: { id: string; name: string }[];
  categories: { id: string; name: string }[];
  availableLogos?: string[];
}) {
  const [state, formAction, pending] = useActionState<{ error?: string } | null, FormData>(
    (product?.id ? updateProductAction : createProductAction) as never,
    null,
  );
  const specs = parseSpecs(product?.specsJson);

  const [brandList, setBrandList] = useState(brands);
  const [brandId, setBrandId] = useState(product?.brandId ?? "");
  const [addingBrand, setAddingBrand] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const [newBrandLogo, setNewBrandLogo] = useState("");
  const [brandError, setBrandError] = useState("");
  const [brandPending, startBrandTransition] = useTransition();

  const [categoryList, setCategoryList] = useState(categories);
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? "");
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [categoryPending, startCategoryTransition] = useTransition();

  function handleCreateBrand() {
    setBrandError("");
    startBrandTransition(async () => {
      const res = await quickCreateBrand({ name: newBrandName, logoPath: newBrandLogo });
      if (res.ok) {
        setBrandList((list) => [...list, { id: res.brand.id, name: res.brand.name }]);
        setBrandId(res.brand.id);
        setNewBrandName("");
        setNewBrandLogo("");
        setAddingBrand(false);
      } else {
        setBrandError(res.error);
      }
    });
  }

  function handleCreateCategory() {
    setCategoryError("");
    startCategoryTransition(async () => {
      const res = await quickCreateCategory({ name: newCategoryName });
      if (res.ok) {
        setCategoryList((list) => [...list, { id: res.category.id, name: res.category.name }]);
        setCategoryId(res.category.id);
        setNewCategoryName("");
        setAddingCategory(false);
      } else {
        setCategoryError(res.error);
      }
    });
  }

  return (
    <form action={formAction} className="space-y-6">
      {product?.id ? <input type="hidden" name="id" value={product.id} /> : null}
      {state?.error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Product name" required className="sm:col-span-2">
          <Input
            name="name"
            defaultValue={product?.name}
            required
            placeholder="Lenovo ThinkPad T14 Gen 5"
          />
        </Field>
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Brand
            </label>
            <button
              type="button"
              onClick={() => {
                setAddingBrand((v) => !v);
                setBrandError("");
              }}
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-brand-600 hover:underline"
            >
              <Plus className="h-3 w-3" /> {addingBrand ? "Close" : "New brand"}
            </button>
          </div>
          <Select name="brandId" value={brandId} onChange={(e) => setBrandId(e.target.value)}>
            <option value="">—</option>
            {brandList.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </Select>
          {addingBrand ? (
            <div className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              {brandError ? <p className="text-xs text-red-600">{brandError}</p> : null}
              <Input
                value={newBrandName}
                onChange={(e) => setNewBrandName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleCreateBrand();
                  }
                }}
                placeholder="Brand name (e.g. Samsung)"
                className="py-1.5 text-xs"
              />
              <BrandLogoField
                availableLogos={availableLogos}
                value={newBrandLogo}
                onChange={setNewBrandLogo}
                compact
              />
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCreateBrand}
                  disabled={brandPending}
                >
                  {brandPending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                  Add brand
                </Button>
                <Link
                  href="/catalog/manage"
                  className="text-[11px] text-slate-500 hover:text-slate-800 hover:underline"
                >
                  Edit all brands
                </Link>
              </div>
            </div>
          ) : null}
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Category
            </label>
            <button
              type="button"
              onClick={() => {
                setAddingCategory((v) => !v);
                setCategoryError("");
              }}
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-brand-600 hover:underline"
            >
              <Plus className="h-3 w-3" /> {addingCategory ? "Close" : "New category"}
            </button>
          </div>
          <Select
            name="categoryId"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">—</option>
            {categoryList.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          {addingCategory ? (
            <div className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              {categoryError ? <p className="text-xs text-red-600">{categoryError}</p> : null}
              <Input
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleCreateCategory();
                  }
                }}
                placeholder="Category name (e.g. Printers)"
                className="py-1.5 text-xs"
              />
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCreateCategory}
                  disabled={categoryPending}
                >
                  {categoryPending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                  Add category
                </Button>
                <Link
                  href="/catalog/manage"
                  className="text-[11px] text-slate-500 hover:text-slate-800 hover:underline"
                >
                  Edit all categories
                </Link>
              </div>
            </div>
          ) : null}
        </div>
        <Field label="Unit price (ETB)" required>
          <Input
            name="price"
            type="number"
            min={0}
            step="0.01"
            defaultValue={product?.price ?? ""}
            required
          />
        </Field>
        <Field label="SKU">
          <Input name="sku" defaultValue={product?.sku} placeholder="LEN-T14G5" />
        </Field>
      </div>

      <div>
        <h3 className="mb-1 text-sm font-semibold text-slate-900">Specifications</h3>
        <p className="mb-3 text-xs text-slate-500">
          These generate the description block printed on the proforma. Leave blank to skip.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {SPEC_FIELDS.map((field) => (
            <Field key={field.key} label={field.label}>
              <Input
                name={`spec.${field.key}`}
                defaultValue={specs[field.key] ?? ""}
                placeholder={field.placeholder}
              />
            </Field>
          ))}
          <Field label="Other technical details" className="sm:col-span-2">
            <Textarea
              name="spec.other"
              rows={3}
              defaultValue={specs.other ?? ""}
              placeholder="Anything not covered above"
            />
          </Field>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Internal notes">
          <Textarea name="notes" rows={2} defaultValue={product?.notes} />
        </Field>
        <div className="flex items-end pb-1">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              name="active"
              defaultChecked={product ? product.active : true}
              className="h-4 w-4 rounded border-slate-300"
            />
            Active in catalog
          </label>
        </div>
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {product?.id ? "Save product" : "Create product"}
      </Button>
    </form>
  );
}

export function ImportProductsForm() {
  const [state, formAction, pending] = useActionState<
    { error?: string; success?: string } | null,
    FormData
  >(importProductsCsvAction as never, null);

  return (
    <form action={formAction} className="space-y-3">
      {state?.error ? <p className="text-xs text-red-600">{state.error}</p> : null}
      {state?.success ? <p className="text-xs text-emerald-700">{state.success}</p> : null}
      <input
        type="file"
        name="file"
        accept=".csv,text/csv"
        className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
      />
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
        Import CSV
      </Button>
      <p className="text-[11px] leading-relaxed text-slate-500">
        Columns: <code>name,brand,category,price,sku,description</code>. Unknown brands and categories
        are created automatically.
      </p>
    </form>
  );
}

export function RemoveMockProductsButton() {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!confirm("Remove all 5 sample products? Real products are not affected.")) return;
        startTransition(async () => {
          await deleteMockProductsAction();
        });
      }}
      className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline disabled:opacity-50"
    >
      <Trash2 className="h-3 w-3" />
      {pending ? "Removing…" : "Remove sample products"}
    </button>
  );
}

export function DeleteProductButton({
  id,
  name,
  variant = "inline",
  redirectTo,
}: {
  id: string;
  name: string;
  variant?: "inline" | "button";
  redirectTo?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleDelete() {
    if (
      !confirm(
        `Delete "${name}" from the catalog permanently?\n\nExisting proformas will keep their saved descriptions and prices.`,
      )
    ) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await deleteProductAction(id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (redirectTo) router.push(redirectTo);
      router.refresh();
    });
  }

  return (
    <span className="inline-flex flex-col items-end">
      {variant === "button" ? (
        <Button type="button" variant="danger" size="sm" onClick={handleDelete} disabled={pending}>
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          {pending ? "Deleting…" : "Delete product"}
        </Button>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={handleDelete}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 hover:text-red-700 hover:underline disabled:opacity-50"
        >
          {pending ? "Deleting…" : "Delete"}
        </button>
      )}
      {error ? <span className="mt-1 text-[10px] text-red-600">{error}</span> : null}
    </span>
  );
}
