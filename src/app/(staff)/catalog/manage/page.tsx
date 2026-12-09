import Link from "next/link";
import { ArrowLeft, Layers, Tags } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listBrandLogos } from "@/lib/brands";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import {
  BrandCreateForm,
  BrandList,
  CategoryCreateForm,
  CategoryList,
} from "@/components/catalog/TaxonomyManager";

export const dynamic = "force-dynamic";

export default async function ManageCatalogTaxonomyPage() {
  await requireStaff();

  const [brands, categories, availableLogos] = await Promise.all([
    prisma.brand.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { products: true } } },
    }),
    prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { products: true } } },
    }),
    listBrandLogos(),
  ]);

  return (
    <div>
      <Link
        href="/catalog"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Catalog
      </Link>

      <PageHeader
        title="Brands & categories"
        description="Create, edit or delete brands and categories used across the catalog and proformas."
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Brands"
            description={`${brands.length} brand${brands.length === 1 ? "" : "s"}. Set a logo path to make a brand selectable in Settings → Brand strip.`}
            action={<Tags className="h-4 w-4 text-slate-400" />}
          />
          <div className="border-b border-slate-200 bg-slate-50/70 p-4">
            <BrandCreateForm availableLogos={availableLogos} />
          </div>
          <BrandList
            brands={brands.map((brand) => ({
              id: brand.id,
              name: brand.name,
              slug: brand.slug,
              logoPath: brand.logoPath,
              sortOrder: brand.sortOrder,
              productCount: brand._count.products,
            }))}
            availableLogos={availableLogos}
          />
        </Card>

        <Card>
          <CardHeader
            title="Categories"
            description={`${categories.length} categor${categories.length === 1 ? "y" : "ies"}.`}
            action={<Layers className="h-4 w-4 text-slate-400" />}
          />
          <div className="border-b border-slate-200 bg-slate-50/70 p-4">
            <CategoryCreateForm />
          </div>
          <CategoryList
            categories={categories.map((category) => ({
              id: category.id,
              name: category.name,
              slug: category.slug,
              sortOrder: category.sortOrder,
              productCount: category._count.products,
            }))}
          />
        </Card>
      </div>
    </div>
  );
}
