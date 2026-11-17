import { prisma } from "./db";
import { getSettings } from "./settings";
import type { TotalsResult, VatMode } from "./totals";

export type { TotalsResult, VatMode } from "./totals";
export { computeTotals, isEditable, isOpen, statusMeta, STATUS } from "./totals";

/** Allocates the next reference inside a transaction. Retries on collisions. */
export async function createProformaRecord(input: {
  customerId: string;
  createdById: string;
  issueDate: Date;
  validUntil: Date;
  vatMode: VatMode;
  vatRate: number;
  currency?: string;
  proformaDiscountType?: "PERCENT" | "AMOUNT" | null;
  proformaDiscountValue?: number | null;
  deliveryTerms?: string | null;
  paymentTerms?: string | null;
  notes?: string | null;
  items: {
    productId?: string | null;
    brandName?: string | null;
    description: string;
    specsText?: string | null;
    specsJson?: string | null;
    qty: number;
    unitPrice: number;
    discountPct: number;
    discountSource?: string | null;
    lineGross: number;
    lineTotal: number;
  }[];
  totals: TotalsResult;
}) {
  const settings = await getSettings();
  const prefix = settings["numbering.prefix"] ?? "PRO-KID/";
  const start = Math.max(1, parseInt(settings["numbering.next"] ?? "1", 10) || 1);

  for (let attempt = 0; attempt < 25; attempt++) {
    const sequence = start + attempt;
    const refNumber = `${prefix}${sequence}`;
    try {
      const created = await prisma.$transaction(async (tx) => {
        const proforma = await tx.proforma.create({
          data: {
            refNumber,
            sequence,
            customerId: input.customerId,
            createdById: input.createdById,
            issueDate: input.issueDate,
            validUntil: input.validUntil,
            vatMode: input.vatMode,
            vatRate: input.vatRate,
            currency: input.currency ?? "ETB",
            proformaDiscountType: input.proformaDiscountType ?? null,
            proformaDiscountValue: input.proformaDiscountValue ?? null,
            deliveryTerms: input.deliveryTerms ?? null,
            paymentTerms: input.paymentTerms ?? null,
            notes: input.notes ?? null,
            subtotal: input.totals.subtotal,
            discountTotal: input.totals.discountTotal,
            vatAmount: input.totals.vatAmount,
            total: input.totals.total,
            items: {
              create: input.items.map((item, index) => ({
                lineNo: index + 1,
                productId: item.productId || null,
                brandName: item.brandName || null,
                description: item.description,
                specsText: item.specsText || null,
                specsJson: item.specsJson || null,
                qty: item.qty,
                unitPrice: item.unitPrice,
                discountPct: item.discountPct,
                discountSource: item.discountSource || "NONE",
                lineGross: item.lineGross,
                lineTotal: item.lineTotal,
              })),
            },
            events: {
              create: {
                type: "CREATED",
                actorId: input.createdById,
                message: `Proforma ${refNumber} created`,
              },
            },
          },
          select: { id: true, refNumber: true },
        });

        await tx.setting.update({
          where: { key: "numbering.next" },
          data: { value: String(sequence + 1) },
        });

        return proforma;
      });

      return created;
    } catch (error: any) {
      if (error?.code === "P2002") continue; // ref number already used
      throw error;
    }
  }

  throw new Error("Could not allocate a unique proforma reference number.");
}

export const proformaInclude = {
  customer: true,
  createdBy: { select: { id: true, name: true, email: true } },
  items: { orderBy: { lineNo: "asc" as const } },
  events: { orderBy: { createdAt: "desc" as const } },
} as const;
