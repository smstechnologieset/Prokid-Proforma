import { PrismaClient } from "@prisma/client";
import { writeFileSync, mkdirSync } from "node:fs";
import { buildPdfInput } from "../src/lib/pdf/load";
import { computeTotals } from "../src/lib/totals";
import { createProformaRecord } from "../src/lib/proforma";

const prisma = new PrismaClient();

async function main() {
  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  if (!admin) throw new Error("Run the seed first.");

  const customer = await prisma.customer.upsert({
    where: { id: "demo-jsi" },
    update: {},
    create: {
      id: "demo-jsi",
      name: "JSI",
      city: "Addis Ababa",
      address: "Bole Road, Friendship Building",
      tin: "0000123456",
      phone: "+251 911 000 000",
      email: "demo@example.com",
      createdById: admin.id,
    },
  });

  const products = await prisma.product.findMany({ where: { isMock: true }, take: 3 });
  if (!products.length) throw new Error("Run the seed first (no sample products).");

  const items = products.map((product) => ({
    productId: product.id,
    brandName: product.name.split(" ")[0],
    description: product.name,
    specsText: product.specsText,
    specsJson: product.specsJson,
    qty: 1,
    unitPrice: Number(product.price),
    discountPct: 0,
    discountSource: "NONE",
    lineGross: Number(product.price),
    lineTotal: Number(product.price),
  }));

  const totals = computeTotals(items, { vatMode: "EXCLUSIVE", vatRate: 15 });

  const existing = await prisma.proforma.findFirst({
    where: { customerId: customer.id },
    orderBy: { createdAt: "desc" },
  });
  if (existing) {
    console.log(`Proforma already exists: ${existing.id} ${existing.refNumber}`);
    return;
  }

  const created = await createProformaRecord({
    customerId: customer.id,
    createdById: admin.id,
    issueDate: new Date(),
    validUntil: new Date(Date.now() + 30 * 86_400_000),
    vatMode: "EXCLUSIVE",
    vatRate: 15,
    deliveryTerms: "Delivery:- one week after official Purchase order",
    paymentTerms:
      "For Bank Transfer : PRO KID TEK Computer Technology.\nFor CHECK:-PRO KID TEK Computer Technology.",
    items,
    totals,
  });

  console.log(`Created proforma ${created.refNumber} (${created.id})`);

  // Note: PDF rendering is exercised through the Next.js route; some Node loaders
  // cannot resolve @react-pdf's ESM subpaths directly.
  try {
    const { renderProformaPdf } = await import("../src/lib/pdf/render");
    const built = await buildPdfInput(created.id);
    if (!built) throw new Error("Could not build PDF input");
    const pdf = await renderProformaPdf(built.input);
    mkdirSync("tmp", { recursive: true });
    writeFileSync("tmp/sample-proforma.pdf", pdf);
    console.log(`PDF written: tmp/sample-proforma.pdf (${pdf.length} bytes)`);
  } catch (error) {
    console.warn("PDF render skipped:", (error as Error).message);
  }

  await prisma.proforma.update({
    where: { id: created.id },
    data: {
      companySnapshot: JSON.stringify({
        name: "ProKidTek Computer Technology",
        legalName: "PRO KID TEK Computer Technology",
        tagline: "One - Stop Solution for all your computer Needs!",
        vatNumber: "18302",
        tin: "0000277407",
        address1: "No. 1 Bole Road Aberus Complex Build Opposite to Dembel City Center",
        address2: "No. 2 Bole Road Friendship Build.",
        phone1: "251-011-554-08 57 / 58 / 59",
        phone2: "251-011-663 88 88",
        fax: "251-011-554 08 62",
        email: "prokidtek1@gmail.com",
        website: "prokidtek.com",
        bankName: "Commercial Bank of Ethiopia",
        bankAccountName: "PRO KID TEK Computer Technology",
        bankAccount: "1000007240108",
        signatureName: "Kidist Tekeste",
        signatureTitle: "Managing Director",
        logoPath: "/prokidtek-logo.png",
      }),
      customerSnapshot: JSON.stringify({
        name: "JSI",
        tin: "0000123456",
        city: "Addis Ababa",
        address: "Bole Road, Friendship Building",
        phone: "+251 911 000 000",
        email: "demo@example.com",
      }),
    },
  });
  console.log("Snapshots stored.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
