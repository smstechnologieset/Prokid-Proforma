import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listBrandLogos } from "@/lib/brands";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import { DeleteProductButton, ProductForm } from "@/components/catalog/ProductForms";

export const dynamic = "force-dynamic";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;

  const [product, brands, categories, availableLogos] = await Promise.all([
    prisma.product.findUnique({ where: { id } }),
    prisma.brand.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    listBrandLogos(),
  ]);

  if (!product) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/catalog"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Catalog
      </Link>
      <PageHeader
        title="Edit product"
        description={product.name}
        actions={<DeleteProductButton id={product.id} name={product.name} variant="button" redirectTo="/catalog" />}
      />
      <Card>
        <CardHeader title="Product details" />
        <div className="p-4">
          <ProductForm
            product={{
              id: product.id,
              name: product.name,
              sku: product.sku ?? "",
              brandId: product.brandId ?? "",
              categoryId: product.categoryId ?? "",
              price: String(Number(product.price)),
              specsJson: product.specsJson ?? "",
              notes: product.notes ?? "",
              active: product.active,
            }}
            brands={brands}
            categories={categories}
            availableLogos={availableLogos}
          />
        </div>
      </Card>
    </div>
  );
}
