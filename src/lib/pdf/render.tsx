import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { ProformaDocument, type PdfData, type PdfItem } from "./ProformaDocument";
import type { CompanyInfo, CustomerInfo } from "../company";
import { num } from "../money";

async function fileBuffer(publicPath: string | null | undefined): Promise<Buffer | null> {
  if (!publicPath) return null;
  try {
    const clean = publicPath.replace(/^\/+/, "");
    return await readFile(path.join(process.cwd(), "public", clean));
  } catch {
    return null;
  }
}

export type ProformaPdfInput = {
  company: CompanyInfo;
  customer: CustomerInfo;
  branding: { brandStrip: string[]; brandLogoPaths?: string[] };
  poEmail?: string | null;
  proforma: {
    refNumber: string;
    issueDate: Date | string;
    validUntil: Date | string;
    vatMode: string;
    vatRate: number | string;
    currency: string;
    subtotal: number | string;
    discountTotal: number | string;
    vatAmount: number | string;
    total: number | string;
    deliveryTerms?: string | null;
    paymentTerms?: string | null;
    notes?: string | null;
    createdByName?: string;
  };
  items: {
    lineNo: number;
    description: string;
    specsText?: string | null;
    qty: number;
    unitPrice: number | string;
    discountPct: number | string;
    lineTotal: number | string;
  }[];
};

export async function renderProformaPdf(input: ProformaPdfInput): Promise<Buffer> {
  const logoBuffer = await fileBuffer(input.company.logoPath);
  const stripPaths =
    input.branding.brandLogoPaths ??
    input.branding.brandStrip.map((slug) => `/brands/${slug}.png`);
  const brandBuffers = await Promise.all(stripPaths.map((logoPath) => fileBuffer(logoPath)));

  const items: PdfItem[] = input.items.map((item) => ({
    lineNo: item.lineNo,
    description: item.description,
    specsText: item.specsText,
    qty: item.qty,
    unitPrice: num(item.unitPrice),
    discountPct: num(item.discountPct),
    lineTotal: num(item.lineTotal),
  }));

  const data: PdfData = {
    company: input.company,
    customer: input.customer,
    proforma: {
      ...input.proforma,
      vatRate: num(input.proforma.vatRate),
      subtotal: num(input.proforma.subtotal),
      discountTotal: num(input.proforma.discountTotal),
      vatAmount: num(input.proforma.vatAmount),
      total: num(input.proforma.total),
    },
    items,
    poEmail: input.poEmail,
    logoBuffer,
    brandBuffers,
  };

  return renderToBuffer(
    createElement(ProformaDocument, { data }) as Parameters<typeof renderToBuffer>[0],
  );
}
