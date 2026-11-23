import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Download, ExternalLink } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { logProformaEvent } from "@/lib/activity";
import { money } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui";
import { StatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default async function PortalProformaPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (user.role !== "CLIENT") redirect("/dashboard");
  if (!user.customerId) notFound();

  const { id } = await params;
  const proforma = await prisma.proforma.findUnique({
    where: { id },
    include: { items: { orderBy: { lineNo: "asc" } } },
  });

  if (!proforma || proforma.customerId !== user.customerId || proforma.status === "DRAFT") {
    notFound();
  }

  if (proforma.status === "SENT") {
    await prisma.proforma.update({
      where: { id: proforma.id },
      data: { status: "VIEWED", viewedAt: new Date() },
    });
    await logProformaEvent({
      proformaId: proforma.id,
      type: "VIEWED",
      actorId: user.id,
      actorName: user.name,
      message: "Opened in the client portal",
    });
  }

  const settings = await getSettings();
  const poEmail = settings["po.email"] || "prokidtek1@gmail.com";
  const poPhones = (settings["po.phones"] || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const pdfUrl = `/api/proformas/${proforma.id}/pdf`;

  return (
    <div>
      <Link
        href="/portal"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All proformas
      </Link>

      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{proforma.refNumber}</h1>
            <StatusBadge status={proforma.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Issued {formatDate(proforma.issueDate)} · valid until {formatDate(proforma.validUntil)}
          </p>
        </div>
        <a
          href={`${pdfUrl}?download=1`}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-600"
        >
          <Download className="h-4 w-4" /> Download PDF
        </a>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="overflow-hidden">
          <CardHeader
            title="Proforma document"
            action={
              <a
                href={pdfUrl}
                target="_blank"
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
              >
                Full screen <ExternalLink className="h-3.5 w-3.5" />
              </a>
            }
          />
          <iframe src={pdfUrl} title={proforma.refNumber} className="h-[900px] w-full bg-slate-100" />
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Summary" />
            <div className="space-y-2 p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-medium tabular-nums">{money(proforma.subtotal)}</span>
              </div>
              {Number(proforma.discountTotal) > 0 ? (
                <div className="flex justify-between">
                  <span className="text-slate-500">Discount</span>
                  <span className="font-medium tabular-nums">- {money(proforma.discountTotal)}</span>
                </div>
              ) : null}
              {proforma.vatMode === "NONE" ? (
                <div className="flex justify-between">
                  <span className="text-slate-500">VAT</span>
                  <span className="font-medium">Not included</span>
                </div>
              ) : (
                <div className="flex justify-between">
                  <span className="text-slate-500">VAT ({Number(proforma.vatRate)}%)</span>
                  <span className="font-medium tabular-nums">{money(proforma.vatAmount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                <span className="font-semibold text-slate-800">Total</span>
                <span className="text-lg font-bold tabular-nums text-slate-900">
                  {proforma.currency} {money(proforma.total)}
                </span>
              </div>
              <p className="pt-1 text-[11px] text-slate-500">
                {proforma.vatMode === "INCLUSIVE"
                  ? "Prices include VAT."
                  : proforma.vatMode === "NONE"
                    ? "VAT is not included in this proforma."
                    : "VAT added on top."}
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Items" />
            <ul className="divide-y divide-slate-100 p-4 text-sm">
              {proforma.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block text-slate-800">{item.description}</span>
                    <span className="text-xs text-slate-500">
                      {item.qty} × {money(item.unitPrice)}
                    </span>
                  </span>
                  <span className="shrink-0 font-medium tabular-nums">{money(item.lineTotal)}</span>
                </li>
              ))}
            </ul>
          </Card>

          {["PO_RECEIVED", "COMPLETED"].includes(proforma.status) && proforma.poNumber ? (
            <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
              Purchase order {proforma.poNumber} received
              {proforma.poDate ? ` on ${formatDate(proforma.poDate)}` : ""}.
            </div>
          ) : null}

          <p className="text-[11px] leading-relaxed text-slate-500">
            {proforma.status === "SENT" || proforma.status === "VIEWED"
              ? "To accept this proforma, send your purchase order to "
              : "Questions about this proforma? Email "}
            <a href={`mailto:${poEmail}`} className="font-medium text-slate-700 hover:underline">
              {poEmail}
            </a>
            {poPhones.length ? ` or call ${poPhones.join(" / ")}.` : "."}
          </p>
        </div>
      </div>
    </div>
  );
}
