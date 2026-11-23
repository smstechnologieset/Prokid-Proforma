import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { money } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { Card, CardHeader, EmptyState } from "@/components/ui";
import { ClickableListItem } from "@/components/ClickableRows";
import { StatusBadge } from "@/components/StatusBadge";
import { statusMeta } from "@/lib/totals";

export const dynamic = "force-dynamic";

export default async function PortalPage() {
  const user = await requireUser();

  if (!user.customerId) {
    return (
      <Card>
        <EmptyState
          title="No company linked"
          description="Your account is not linked to a customer yet. Please contact ProKidTek."
        />
      </Card>
    );
  }

  const proformas = await prisma.proforma.findMany({
    where: { customerId: user.customerId, status: { not: "DRAFT" } },
    orderBy: { issueDate: "desc" },
    select: {
      id: true,
      refNumber: true,
      issueDate: true,
      validUntil: true,
      total: true,
      currency: true,
      status: true,
      poNumber: true,
    },
  });

  const quoted = proformas.reduce((sum, p) => sum + Number(p.total), 0);
  const open = proformas.filter((p) => ["SENT", "VIEWED"].includes(p.status));

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Your proformas</h1>
        <p className="mt-1 text-sm text-slate-500">
          Proformas issued to {user.customerName}. Open one to view or download the PDF.
        </p>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Proformas</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{proformas.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total quoted</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{money(quoted)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Awaiting decision</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{open.length}</p>
        </div>
      </div>

      <Card>
        <CardHeader title="History" description="Newest first." />
        {proformas.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="No proformas yet"
            description="When ProKidTek sends you a proforma it will appear here."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {proformas.map((proforma) => (
              <ClickableListItem
                key={proforma.id}
                href={`/portal/proformas/${proforma.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-4"
              >
                <div>
                  <Link
                    href={`/portal/proformas/${proforma.id}`}
                    className="text-sm font-semibold text-slate-900 hover:text-brand-600"
                  >
                    {proforma.refNumber}
                  </Link>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Issued {formatDate(proforma.issueDate)} · valid until {formatDate(proforma.validUntil)}
                    {proforma.poNumber ? ` · PO ${proforma.poNumber}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <StatusBadge status={proforma.status} />
                  <span className="text-sm font-semibold tabular-nums text-slate-900">
                    {proforma.currency} {money(proforma.total)}
                  </span>
                  <a
                    href={`/api/proformas/${proforma.id}/pdf?download=1`}
                    className="rounded-lg border border-slate-300 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                    title="Download PDF"
                  >
                    <Download className="h-4 w-4" />
                  </a>
                </div>
              </ClickableListItem>
            ))}
          </ul>
        )}
      </Card>

      <p className="mt-4 text-center text-[11px] text-slate-400">
        Quotes are valid until the date shown on each proforma. Statuses:{" "}
        {["SENT", "VIEWED", "PO_RECEIVED", "COMPLETED", "NO_PO", "EXPIRED"].map((status, index) => (
          <span key={status}>
            {index ? " · " : ""}
            {statusMeta(status).label}
          </span>
        ))}
      </p>
    </div>
  );
}
