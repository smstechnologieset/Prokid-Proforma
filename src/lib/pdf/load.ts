import { prisma } from "../db";
import { getSettings, settingJson } from "../settings";
import {
  companyFromSettings,
  customerSnapshot,
  parseCompanySnapshot,
  parseCustomerSnapshot,
  type CompanyInfo,
  type CustomerInfo,
} from "../company";
import type { ProformaPdfInput } from "./render";

export async function buildPdfInput(proformaId: string): Promise<{
  proforma: NonNullable<Awaited<ReturnType<typeof loadProforma>>>;
  input: ProformaPdfInput;
} | null> {
  const proforma = await loadProforma(proformaId);
  if (!proforma) return null;

  const settings = await getSettings();
  const brandSlugs = settingJson<string[]>(settings, "brand.strip", []);
  const brands = brandSlugs.length
    ? await prisma.brand.findMany({
        where: { slug: { in: brandSlugs } },
        select: { slug: true, logoPath: true },
      })
    : [];
  const logoBySlug = new Map(brands.map((b) => [b.slug, b.logoPath]));
  const brandLogoPaths = brandSlugs
    .map((slug) => logoBySlug.get(slug) || `/brands/${slug}.png`)
    .filter(Boolean);

  const company = parseCompanySnapshot(proforma.companySnapshot, companyFromSettings(settings));
  const customer = parseCustomerSnapshot(
    proforma.customerSnapshot,
    customerSnapshot(proforma.customer),
  );

  const input: ProformaPdfInput = {
    company: company as CompanyInfo,
    customer: customer as CustomerInfo,
    branding: { brandStrip: brandSlugs, brandLogoPaths },
    poEmail: settings["po.email"] || "prokidtek1@gmail.com",
    proforma: {
      refNumber: proforma.refNumber,
      issueDate: proforma.issueDate,
      validUntil: proforma.validUntil,
      vatMode: proforma.vatMode,
      vatRate: Number(proforma.vatRate),
      currency: proforma.currency,
      subtotal: Number(proforma.subtotal),
      discountTotal: Number(proforma.discountTotal),
      vatAmount: Number(proforma.vatAmount),
      total: Number(proforma.total),
      deliveryTerms: proforma.deliveryTerms,
      paymentTerms: proforma.paymentTerms,
      notes: proforma.notes,
      createdByName: proforma.createdBy?.name,
    },
    items: proforma.items.map((item) => ({
      lineNo: item.lineNo,
      description: item.description,
      specsText: item.specsText,
      qty: item.qty,
      unitPrice: Number(item.unitPrice),
      discountPct: Number(item.discountPct),
      lineTotal: Number(item.lineTotal),
    })),
  };

  return { proforma, input };
}

export async function loadProforma(proformaId: string) {
  return prisma.proforma.findUnique({
    where: { id: proformaId },
    include: {
      customer: true,
      createdBy: { select: { id: true, name: true, email: true } },
      items: { orderBy: { lineNo: "asc" } },
    },
  });
}
