import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Mail,
  Pencil,
  XCircle,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { getSettings, getLossReasons } from "@/lib/settings";
import { money, num } from "@/lib/money";
import { formatDate, formatDateTime } from "@/lib/format";
import { ButtonLink, Card, CardHeader, Field } from "@/components/ui";
import { StatusBadge } from "@/components/StatusBadge";
import {
  DeleteDraftButton,
  MarkSentButton,
  NoPoPanel,
  PoPanel,
  RenumberForm,
  SendProformaButton,
} from "@/components/proforma/ProformaActions";
import { markCompletedAction } from "@/actions/proformas";

export const dynamic = "force-dynamic";

const EVENT_LABELS: Record<string, string> = {
  CREATED: "Created",
  UPDATED: "Draft updated",
  SENT: "Emailed to client",
  RESENT: "Emailed again",
  SENT_MANUAL: "Marked as sent manually",
  VIEWED: "Viewed by client",
  PO_RECEIVED: "Purchase order received",
  NO_PO: "Closed without PO",
  COMPLETED: "Marked completed",
  CANCELLED: "Cancelled",
  RENUMBERED: "Reference renumbered",
  EXPIRED: "Expired",
};

export default async function ProformaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  const { id } = await params;
  const settings = await getSettings();

  const proforma = await prisma.proforma.findUnique({
    where: { id },
    include: {
      customer: true,
      createdBy: { select: { name: true, email: true } },
      items: { orderBy: { lineNo: "asc" } },
      events: { orderBy: { createdAt: "desc" }, include: { actor: { select: { name: true } } } },
      emails: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!proforma) notFound();

  const reasons = getLossReasons(settings);
  const isDraft = proforma.status === "DRAFT";
  const canResend = ["SENT", "VIEWED"].includes(proforma.status);
  const pdfUrl = `/api/proformas/${proforma.id}/pdf`;

  return (
    <div>
      <div className="mb-4">
        <Link
          href="/proformas"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> All proformas
        </Link>
      </div>

      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {proforma.refNumber}
            </h1>
            <StatusBadge status={proforma.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {proforma.customer.name} · Issued {formatDate(proforma.issueDate)} · Valid until{" "}
            {formatDate(proforma.validUntil)} · by {proforma.createdBy.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDraft ? (
            <>
              <ButtonLink href={`/proformas/${proforma.id}/edit`} variant="secondary">
                <Pencil className="h-4 w-4" /> Edit draft
              </ButtonLink>
              <SendProformaButton id={proforma.id} />
              <MarkSentButton id={proforma.id} />
            </>
          ) : (
            <>
              <ButtonLink href={`${pdfUrl}?download=1`} variant="secondary">
                <Download className="h-4 w-4" /> Download PDF
              </ButtonLink>
              {canResend ? <SendProformaButton id={proforma.id} label="Send again" /> : null}
            </>
          )}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="overflow-hidden">
          <CardHeader
            title="Document preview"
            description="This is the exact PDF the client receives."
            action={
              <Link
                href={pdfUrl}
                target="_blank"
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
              >
                Open in new tab <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <iframe
            src={pdfUrl}
            title={`Proforma ${proforma.refNumber}`}
            className="h-[1000px] w-full bg-slate-100"
          />
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Customer"
              action={
                <Link
                  href={`/customers/${proforma.customer.id}`}
                  className="text-xs font-medium text-brand-600 hover:underline"
                >
                  Open
                </Link>
              }
            />
            <div className="space-y-1.5 p-4 text-sm">
              <p className="font-semibold text-slate-900">{proforma.customer.name}</p>
              {proforma.customer.city ? (
                <p className="text-slate-600">{proforma.customer.city}</p>
              ) : null}
              {proforma.customer.address ? (
                <p className="text-slate-600">{proforma.customer.address}</p>
              ) : null}
              {proforma.customer.phone ? (
                <p className="text-slate-600">{proforma.customer.phone}</p>
              ) : null}
              {proforma.customer.email ? (
                <p className="text-slate-600">{proforma.customer.email}</p>
              ) : null}
              {proforma.customer.tin ? (
                <p className="text-xs text-slate-500">TIN {proforma.customer.tin}</p>
              ) : null}
            </div>
          </Card>

          <Card>
            <CardHeader title="Amounts" />
            <div className="space-y-2 p-4 text-sm">
              <AmountRow label="Subtotal" value={money(proforma.subtotal)} />
              {num(proforma.discountTotal) > 0 ? (
                <AmountRow label="Discount" value={`- ${money(proforma.discountTotal)}`} />
              ) : null}
              {proforma.vatMode === "NONE" ? (
                <AmountRow label="VAT" value="Not included" />
              ) : (
                <AmountRow label={`VAT (${num(proforma.vatRate)}%)`} value={money(proforma.vatAmount)} />
              )}
              <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                <span className="font-semibold text-slate-800">Total</span>
                <span className="text-base font-bold tabular-nums text-slate-900">
                  {proforma.currency} {money(proforma.total)}
                </span>
              </div>
              <p className="pt-1 text-[11px] text-slate-500">
                {proforma.vatMode === "INCLUSIVE"
                  ? "Prices include VAT"
                  : proforma.vatMode === "NONE"
                    ? "VAT not included"
                    : "VAT added on top"}{" "}
                · {proforma.items.length} line{proforma.items.length === 1 ? "" : "s"}
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Outcome" description="Track whether a purchase order arrived." />
            <div className="space-y-4 p-4">
              {isDraft ? (
                <p className="text-sm text-slate-600">
                  This is still a draft. Send it, then record the outcome here.
                </p>
              ) : null}

              {["SENT", "VIEWED"].includes(proforma.status) ? (
                <>
                  <details className="rounded-lg border border-slate-200">
                    <summary className="cursor-pointer px-3 py-2.5 text-sm font-medium text-slate-700">
                      Purchase order received
                    </summary>
                    <div className="border-t border-slate-200 p-3">
                      <PoPanel id={proforma.id} />
                    </div>
                  </details>
                  <details className="rounded-lg border border-slate-200">
                    <summary className="cursor-pointer px-3 py-2.5 text-sm font-medium text-slate-700">
                      No purchase order
                    </summary>
                    <div className="border-t border-slate-200 p-3">
                      <NoPoPanel id={proforma.id} reasons={reasons} />
                    </div>
                  </details>
                </>
              ) : null}

              {proforma.status === "PO_RECEIVED" ? (
                <div className="space-y-3">
                  <div className="flex items-start gap-2 rounded-lg bg-green-50 p-3 text-sm text-green-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-semibold">PO {proforma.poNumber}</p>
                      <p className="text-xs">
                        {formatDate(proforma.poDate)}
                        {proforma.poAmount
                          ? ` · ${proforma.currency} ${money(proforma.poAmount)}`
                          : ""}
                      </p>
                      {proforma.poNotes ? (
                        <p className="mt-1 text-xs text-green-700">{proforma.poNotes}</p>
                      ) : null}
                    </div>
                  </div>
                  <form action={markCompletedAction}>
                    <input type="hidden" name="id" value={proforma.id} />
                    <button
                      type="submit"
                      className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                    >
                      Mark as completed
                    </button>
                  </form>
                </div>
              ) : null}

              {proforma.status === "NO_PO" ? (
                <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">{proforma.lossReason}</p>
                    {proforma.lossNote ? (
                      <p className="mt-1 text-xs text-red-700">{proforma.lossNote}</p>
                    ) : null}
                    <p className="mt-1 text-[11px] text-red-600">Closed {formatDate(proforma.closedAt)}</p>
                  </div>
                </div>
              ) : null}

              {["COMPLETED", "CANCELLED", "EXPIRED"].includes(proforma.status) ? (
                <p className="text-sm text-slate-600">
                  This proforma is closed ({proforma.status.toLowerCase()}).
                </p>
              ) : null}
            </div>
          </Card>

          <Card>
            <CardHeader title="Email log" />
            <div className="p-4">
              {proforma.emails.length ? (
                <ul className="space-y-2.5">
                  {proforma.emails.map((email) => (
                    <li key={email.id} className="flex items-start gap-2 text-xs">
                      <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-800">{email.toEmail}</p>
                        <p className="text-slate-500">
                          {formatDateTime(email.createdAt)} ·{" "}
                          <span className={email.status === "SENT" ? "text-emerald-600" : "text-red-600"}>
                            {email.status.toLowerCase()}
                          </span>
                        </p>
                        {email.error ? <p className="mt-0.5 text-red-500">{email.error}</p> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">No emails sent yet.</p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Activity" />
            <div className="p-4">
              <ol className="space-y-3">
                {proforma.events.map((event) => (
                  <li key={event.id} className="flex gap-3 text-xs">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300" />
                    <div>
                      <p className="font-medium text-slate-800">
                        {EVENT_LABELS[event.type] ?? event.type}
                      </p>
                      {event.message ? <p className="text-slate-500">{event.message}</p> : null}
                      <p className="text-slate-400">
                        {formatDateTime(event.createdAt)}
                        {event.actor?.name || event.actorName ? ` · ${event.actor?.name ?? event.actorName}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </Card>

          {user.role === "ADMIN" && isDraft ? (
            <Card>
              <CardHeader title="Admin" description="Renumber this draft if needed." />
              <div className="space-y-4 p-4">
                <RenumberForm id={proforma.id} currentRef={proforma.refNumber} />
                <div className="border-t border-slate-200 pt-3">
                  <DeleteDraftButton id={proforma.id} />
                </div>
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function AmountRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium tabular-nums text-slate-800">{value}</span>
    </div>
  );
}
