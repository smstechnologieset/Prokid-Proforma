import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listBrandLogos } from "@/lib/brands";
import { getSettings, getDiscountTiers, settingNumber } from "@/lib/settings";
import { toDateInput } from "@/lib/format";
import { ProformaBuilder, type BuilderInitial, type BuilderLine } from "@/components/proforma/ProformaBuilder";

export const dynamic = "force-dynamic";

export default async function NewProformaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff();
  const settings = await getSettings();
  const sp = await searchParams;
  const presetCustomerId = typeof sp.customerId === "string" ? sp.customerId : "";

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

  const validityDays = settingNumber(settings, "proforma.validityDays", 30);
  const issue = new Date();
  const valid = new Date();
  valid.setDate(valid.getDate() + validityDays);

  const initial: BuilderInitial = {
    customerId: presetCustomerId,
    customerName: "",
    issueDate: toDateInput(issue),
    validUntil: toDateInput(valid),
    vatMode: "EXCLUSIVE",
    proformaDiscountType: "NONE",
    proformaDiscountValue: "",
    deliveryTerms: settings["proforma.deliveryTerms"] || "",
    paymentTerms: settings["proforma.paymentTerms"] || "",
    notes: "",
    items: [],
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
      validityDays={validityDays}
      defaultDelivery={settings["proforma.deliveryTerms"] || ""}
      defaultPayment={settings["proforma.paymentTerms"] || ""}
    />
  );
}

export type { BuilderLine };
