import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listBrandLogos } from "@/lib/brands";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import { ProductForm } from "@/components/catalog/ProductForms";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  await requireStaff();
  const [brands, categories, availableLogos] = await Promise.all([
    prisma.brand.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    listBrandLogos(),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/catalog"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Catalog
      </Link>
      <PageHeader title="New product" description="Saved products can be added to any proforma in one click." />
      <Card>
        <CardHeader title="Product details" />
        <div className="p-4">
          <ProductForm brands={brands} categories={categories} availableLogos={availableLogos} />
        </div>
      </Card>
    </div>
  );
}
