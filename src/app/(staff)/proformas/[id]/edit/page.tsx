import { notFound, redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listBrandLogos } from "@/lib/brands";
import { getSettings, getDiscountTiers, settingNumber } from "@/lib/settings";
import { toDateInput } from "@/lib/format";
import {
  ProformaBuilder,
  type BuilderInitial,
  type BuilderLine,
} from "@/components/proforma/ProformaBuilder";
import type { VatMode } from "@/lib/totals";

export const dynamic = "force-dynamic";

export default async function EditProformaPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const settings = await getSettings();

  const proforma = await prisma.proforma.findUnique({
    where: { id },
    include: { items: { orderBy: { lineNo: "asc" } } },
  });
  if (!proforma) notFound();
  if (proforma.status !== "DRAFT") redirect(`/proformas/${id}`);

  const [customers, products, brands, categories, availableLogos] = await Promise.all([
    prisma.customer.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, city: true, email: true, phone: true },
    }),
    prisma.product.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      include: { brand: true, category: true },
    }),
    prisma.brand.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    listBrandLogos(),
  ]);

  const items: BuilderLine[] = proforma.items.map((item) => ({
    uid: item.id,
    productId: item.productId,
    brandName: item.brandName ?? "",
    description: item.description,
    specsText: item.specsText ?? "",
    specsJson: item.specsJson ?? "",
    qty: String(item.qty),
    unitPrice: String(item.unitPrice),
    discountPct: String(item.discountPct),
    discountSource: (item.discountSource as BuilderLine["discountSource"]) || "NONE",
  }));

  const initial: BuilderInitial = {
    id: proforma.id,
    customerId: proforma.customerId,
    customerName: "",
    issueDate: toDateInput(proforma.issueDate),
    validUntil: toDateInput(proforma.validUntil),
    vatMode: (["INCLUSIVE", "EXCLUSIVE", "NONE"].includes(proforma.vatMode)
      ? proforma.vatMode
      : "EXCLUSIVE") as VatMode,
    proformaDiscountType:
      (proforma.proformaDiscountType as "PERCENT" | "AMOUNT" | null) ?? "NONE",
    proformaDiscountValue: proforma.proformaDiscountValue
      ? String(proforma.proformaDiscountValue)
      : "",
    deliveryTerms: proforma.deliveryTerms ?? "",
    paymentTerms: proforma.paymentTerms ?? "",
    notes: proforma.notes ?? "",
    items,
  };

  return (
    <ProformaBuilder
      initial={initial}
      customers={customers.map((customer) => ({
        id: customer.id,
        name: customer.name,
        city: customer.city ?? "",
        email: customer.email ?? "",
        phone: customer.phone ?? "",
      }))}
      products={products.map((product) => ({
        id: product.id,
        name: product.name,
        brandName: product.brand?.name ?? "",
        categoryName: product.category?.name ?? "",
        price: Number(product.price),
        specsText: product.specsText ?? "",
      }))}
      brands={brands}
      categories={categories}
      availableLogos={availableLogos}
      tiers={getDiscountTiers(settings)}
      vatRate={settingNumber(settings, "vat.rate", 15)}
      validityDays={settingNumber(settings, "proforma.validityDays", 30)}
      defaultDelivery={settings["proforma.deliveryTerms"] || ""}
      defaultPayment={settings["proforma.paymentTerms"] || ""}
    />
  );
}
