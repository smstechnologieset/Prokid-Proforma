export type VatMode = "INCLUSIVE" | "EXCLUSIVE" | "NONE";

export type TotalsItemInput = {
  qty: number;
  unitPrice: number;
  discountPct: number;
};

export type TotalsOptions = {
  vatMode: VatMode;
  vatRate: number;
  proformaDiscountType?: "PERCENT" | "AMOUNT" | null;
  proformaDiscountValue?: number | null;
};

export type TotalsLine = {
  lineGross: number;
  lineDiscount: number;
  lineTotal: number;
};

export type TotalsResult = {
  lines: TotalsLine[];
  itemsNet: number;
  lineDiscounts: number;
  proformaDiscount: number;
  subtotal: number;
  discountTotal: number;
  vatAmount: number;
  total: number;
};

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function computeTotals(items: TotalsItemInput[], options: TotalsOptions): TotalsResult {
  const rate = Number(options.vatRate) || 0;

  const lines: TotalsLine[] = items.map((item) => {
    const gross = round2((Number(item.qty) || 0) * (Number(item.unitPrice) || 0));
    const discount = round2((gross * (Number(item.discountPct) || 0)) / 100);
    return { lineGross: gross, lineDiscount: discount, lineTotal: round2(gross - discount) };
  });

  const itemsNet = round2(lines.reduce((sum, line) => sum + line.lineTotal, 0));
  const lineDiscounts = round2(lines.reduce((sum, line) => sum + line.lineDiscount, 0));

  let proformaDiscount = 0;
  if (options.proformaDiscountType === "PERCENT" && options.proformaDiscountValue) {
    proformaDiscount = round2((itemsNet * Number(options.proformaDiscountValue)) / 100);
  } else if (options.proformaDiscountType === "AMOUNT" && options.proformaDiscountValue) {
    proformaDiscount = Math.min(round2(Number(options.proformaDiscountValue)), itemsNet);
  }

  let subtotal: number;
  let vatAmount: number;
  let total: number;

  if (options.vatMode === "INCLUSIVE") {
    total = round2(itemsNet - proformaDiscount);
    vatAmount = round2((total * rate) / (100 + rate));
    subtotal = round2(total - vatAmount);
  } else if (options.vatMode === "NONE") {
    subtotal = round2(itemsNet - proformaDiscount);
    vatAmount = 0;
    total = subtotal;
  } else {
    subtotal = round2(itemsNet - proformaDiscount);
    vatAmount = round2((subtotal * rate) / 100);
    total = round2(subtotal + vatAmount);
  }

  return {
    lines,
    itemsNet,
    lineDiscounts,
    proformaDiscount,
    subtotal,
    discountTotal: round2(lineDiscounts + proformaDiscount),
    vatAmount,
    total,
  };
}

export const STATUS = {
  DRAFT: { label: "Draft", tone: "slate" as const },
  SENT: { label: "Sent", tone: "blue" as const },
  VIEWED: { label: "Viewed", tone: "indigo" as const },
  PO_RECEIVED: { label: "PO received", tone: "green" as const },
  COMPLETED: { label: "Completed", tone: "emerald" as const },
  NO_PO: { label: "No PO", tone: "red" as const },
  CANCELLED: { label: "Cancelled", tone: "slate" as const },
  EXPIRED: { label: "Expired", tone: "orange" as const },
};

export type StatusKey = keyof typeof STATUS;

export function statusMeta(status: string) {
  return STATUS[status as StatusKey] ?? { label: status, tone: "slate" as const };
}

export function isEditable(status: string) {
  return status === "DRAFT";
}

export function isOpen(status: string) {
  return ["SENT", "VIEWED"].includes(status);
}
