"use client";

import { useActionState, useTransition } from "react";
import { Loader2, Trash2, Upload } from "lucide-react";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { SPEC_FIELDS, parseSpecs } from "@/lib/specs";
import {
  createProductAction,
  deleteMockProductsAction,
  importProductsCsvAction,
  updateProductAction,
} from "@/actions/catalog";

export function ProductForm({
  product,
  brands,
  categories,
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
}) {
  const [state, formAction, pending] = useActionState<{ error?: string } | null, FormData>(
    (product?.id ? updateProductAction : createProductAction) as never,
    null,
  );
  const specs = parseSpecs(product?.specsJson);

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
        <Field label="Brand">
          <Select name="brandId" defaultValue={product?.brandId ?? ""}>
            <option value="">—</option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Category">
          <Select name="categoryId" defaultValue={product?.categoryId ?? ""}>
            <option value="">—</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
        </Field>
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
