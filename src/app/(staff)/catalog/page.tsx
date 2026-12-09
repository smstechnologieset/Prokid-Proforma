import Link from "next/link";
import { Package, Plus, Search, Tags } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { money } from "@/lib/money";
import { ButtonLink, Card, EmptyState, Input, PageHeader, Select } from "@/components/ui";
import {
  DeleteProductButton,
  ImportProductsForm,
  RemoveMockProductsButton,
} from "@/components/catalog/ProductForms";
import { toggleProductActiveAction } from "@/actions/catalog";

export const dynamic = "force-dynamic";

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const categoryId = typeof sp.category === "string" ? sp.category : "";
  const brandId = typeof sp.brand === "string" ? sp.brand : "";

  const [products, categories, brands, mockCount] = await Promise.all([
    prisma.product.findMany({
      where: {
        ...(categoryId ? { categoryId } : {}),
        ...(brandId ? { brandId } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q } },
                { sku: { contains: q } },
                { specsText: { contains: q } },
              ],
            }
          : {}),
      },
      orderBy: [{ active: "desc" }, { name: "asc" }],
      include: { brand: true, category: true },
    }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.brand.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.product.count({ where: { isMock: true } }),
  ]);

  return (
    <div>
      <PageHeader
        title="Catalog"
        description={`${products.length} product${products.length === 1 ? "" : "s"}. Add devices once, reuse them on every proforma.`}
        actions={
          <>
            <ButtonLink href="/catalog/manage" variant="secondary">
              <Tags className="h-4 w-4" /> Brands &amp; categories
            </ButtonLink>
            <ButtonLink href="/catalog/new">
              <Plus className="h-4 w-4" /> New product
            </ButtonLink>
          </>
        }
      />

      {mockCount > 0 ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          <span>
            {mockCount} sample product{mockCount === 1 ? "" : "s"} from setup. Replace them with your
            real price list when ready.
          </span>
          <RemoveMockProductsButton />
        </div>
      ) : null}

      <Card className="mb-4">
        <form method="get" className="grid gap-3 p-4 sm:grid-cols-[1fr_180px_180px_auto]">
          <div>
            <label className="label">Search</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input name="q" defaultValue={q} placeholder="Name, SKU or specification" className="pl-9" />
            </div>
          </div>
          <div>
            <label className="label">Brand</label>
            <Select name="brand" defaultValue={brandId}>
              <option value="">All brands</option>
              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="label">Category</label>
            <Select name="category" defaultValue={categoryId}>
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 sm:w-auto"
            >
              Filter
            </button>
          </div>
        </form>
      </Card>

      <Card>
        {products.length === 0 ? (
          <EmptyState
            icon={<Package className="h-5 w-5" />}
            title="No products found"
            description="Add products or import your price list."
            action={
              <ButtonLink href="/catalog/new" size="sm">
                <Plus className="h-4 w-4" /> New product
              </ButtonLink>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Brand</th>
                  <th>Category</th>
                  <th className="text-right">Unit price</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id} className={product.active ? "" : "opacity-60"}>
                    <td>
                      <Link
                        href={`/catalog/${product.id}`}
                        className="font-medium text-slate-900 hover:text-brand-600"
                      >
                        {product.name}
                      </Link>
                      {product.sku ? (
                        <p className="text-[11px] text-slate-400">{product.sku}</p>
                      ) : null}
                    </td>
                    <td className="text-slate-600">{product.brand?.name || "—"}</td>
                    <td className="text-slate-600">{product.category?.name || "—"}</td>
                    <td className="text-right font-semibold tabular-nums">{money(product.price)}</td>
                    <td>
                      <span
                        className={
                          product.active
                            ? "text-xs font-medium text-emerald-700"
                            : "text-xs font-medium text-slate-400"
                        }
                      >
                        {product.active ? "Active" : "Archived"}
                      </span>
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-3">
                        <form action={toggleProductActiveAction} className="inline">
                          <input type="hidden" name="id" value={product.id} />
                          <button
                            type="submit"
                            className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
                          >
                            {product.active ? "Archive" : "Restore"}
                          </button>
                        </form>
                        <DeleteProductButton id={product.id} name={product.name} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="mt-5">
        <div className="grid gap-4 p-4 sm:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Import a price list</h3>
            <p className="mb-3 mt-1 text-xs text-slate-500">
              Upload a CSV to seed the catalog in one go.
            </p>
            <ImportProductsForm />
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xs text-slate-500">
              Tip: stay consistent with brand and category names so filters work.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
