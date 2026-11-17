import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role === "CLIENT") {
    return new Response("Unauthorised", { status: 401 });
  }

  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");

  const proformas = await prisma.proforma.findMany({
    where: {
      ...(from || to
        ? {
            issueDate: {
              ...(from ? { gte: new Date(`${from}T00:00:00`) } : {}),
              ...(to ? { lte: new Date(`${to}T23:59:59`) } : {}),
            },
          }
        : {}),
    },
    orderBy: { issueDate: "desc" },
    include: {
      customer: { select: { name: true } },
      createdBy: { select: { name: true } },
    },
  });

  const headers = [
    "Reference",
    "Issue date",
    "Valid until",
    "Customer",
    "Salesperson",
    "Status",
    "Subtotal",
    "Discount",
    "VAT",
    "Total",
    "PO number",
    "PO date",
    "Loss reason",
  ];

  const rows = proformas.map((proforma) => [
    proforma.refNumber,
    proforma.issueDate.toISOString().slice(0, 10),
    proforma.validUntil.toISOString().slice(0, 10),
    proforma.customer.name,
    proforma.createdBy.name,
    proforma.status,
    Number(proforma.subtotal).toFixed(2),
    Number(proforma.discountTotal).toFixed(2),
    Number(proforma.vatAmount).toFixed(2),
    Number(proforma.total).toFixed(2),
    proforma.poNumber ?? "",
    proforma.poDate ? proforma.poDate.toISOString().slice(0, 10) : "",
    proforma.lossReason ?? "",
  ]);

  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  const stamp = new Date().toISOString().slice(0, 10);

  return new Response(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="proformas-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
