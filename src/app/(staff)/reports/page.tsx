import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { money } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { ButtonLink, Card, CardHeader, PageHeader, Stat } from "@/components/ui";
import { statusMeta } from "@/lib/totals";
import { Download } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff();
  const sp = await searchParams;
  const from = typeof sp.from === "string" ? sp.from : "";
  const to = typeof sp.to === "string" ? sp.to : "";

  const where = {
    ...(from || to
      ? {
          issueDate: {
            ...(from ? { gte: new Date(`${from}T00:00:00`) } : {}),
            ...(to ? { lte: new Date(`${to}T23:59:59`) } : {}),
          },
        }
      : {}),
  };

  const proformas = await prisma.proforma.findMany({
    where,
    orderBy: { issueDate: "desc" },
    include: {
      customer: { select: { id: true, name: true } },
      createdBy: { select: { id: true, name: true } },
    },
  });

  const totalValue = proformas.reduce((sum, p) => sum + Number(p.total), 0);
  const won = proformas.filter((p) => ["PO_RECEIVED", "COMPLETED"].includes(p.status));
  const lost = proformas.filter((p) => p.status === "NO_PO");
  const sent = proformas.filter((p) => p.status !== "DRAFT");
  const wonValue = won.reduce((sum, p) => sum + Number(p.total), 0);
  const lostValue = lost.reduce((sum, p) => sum + Number(p.total), 0);
  const conversion = sent.length ? Math.round((won.length / sent.length) * 100) : 0;
  const average = proformas.length ? totalValue / proformas.length : 0;

  const bySales = new Map<
    string,
    { name: string; count: number; value: number; won: number; lost: number }
  >();
  for (const proforma of proformas) {
    const key = proforma.createdBy.id;
    const entry = bySales.get(key) ?? {
      name: proforma.createdBy.name,
      count: 0,
      value: 0,
      won: 0,
      lost: 0,
    };
    entry.count++;
    entry.value += Number(proforma.total);
    if (["PO_RECEIVED", "COMPLETED"].includes(proforma.status)) entry.won++;
    if (proforma.status === "NO_PO") entry.lost++;
    bySales.set(key, entry);
  }

  const reasons = new Map<string, { count: number; value: number }>();
  for (const proforma of lost) {
    const key = proforma.lossReason || "Unspecified";
    const entry = reasons.get(key) ?? { count: 0, value: 0 };
    entry.count++;
    entry.value += Number(proforma.total);
    reasons.set(key, entry);
  }

  const byCustomer = new Map<string, { name: string; count: number; value: number }>();
  for (const proforma of proformas) {
    const key = proforma.customer.id;
    const entry = byCustomer.get(key) ?? { name: proforma.customer.name, count: 0, value: 0 };
    entry.count++;
    entry.value += Number(proforma.total);
    byCustomer.set(key, entry);
  }
  const topCustomers = [...byCustomer.values()].sort((a, b) => b.value - a.value).slice(0, 10);

  const exportQuery = new URLSearchParams();
  if (from) exportQuery.set("from", from);
  if (to) exportQuery.set("to", to);

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Performance, win/loss reasons and top customers."
        actions={
          <ButtonLink href={`/api/reports/export?${exportQuery.toString()}`} variant="secondary">
            <Download className="h-4 w-4" /> Export CSV
          </ButtonLink>
        }
      />

      <Card className="mb-5">
        <form method="get" className="flex flex-wrap items-end gap-3 p-4">
          <div>
            <label className="label">From</label>
            <input type="date" name="from" defaultValue={from} className="input" />
          </div>
          <div>
            <label className="label">To</label>
            <input type="date" name="to" defaultValue={to} className="input" />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Apply
          </button>
          {from || to ? (
            <a href="/reports" className="px-2 py-2.5 text-sm text-slate-500 hover:text-slate-800">
              Reset
            </a>
          ) : null}
        </form>
      </Card>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Quoted" value={money(totalValue)} hint={`${proformas.length} proformas`} />
        <Stat label="Won" value={money(wonValue)} hint={`${won.length} purchase orders`} />
        <Stat label="Lost" value={money(lostValue)} hint={`${lost.length} without PO`} />
        <Stat label="Conversion" value={`${conversion}%`} hint={`Average proforma ${money(average)}`} />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="By salesperson" />
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Salesperson</th>
                  <th className="text-center">Proformas</th>
                  <th className="text-center">Won</th>
                  <th className="text-center">Lost</th>
                  <th className="text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {[...bySales.values()].map((row) => (
                  <tr key={row.name}>
                    <td className="font-medium text-slate-800">{row.name}</td>
                    <td className="text-center">{row.count}</td>
                    <td className="text-center text-emerald-700">{row.won}</td>
                    <td className="text-center text-red-600">{row.lost}</td>
                    <td className="text-right font-semibold tabular-nums">{money(row.value)}</td>
                  </tr>
                ))}
                {bySales.size === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-sm text-slate-500">
                      No data for this period.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader title="Why proformas were lost" />
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Reason</th>
                  <th className="text-center">Count</th>
                  <th className="text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {[...reasons.entries()].map(([reason, row]) => (
                  <tr key={reason}>
                    <td className="text-slate-800">{reason}</td>
                    <td className="text-center">{row.count}</td>
                    <td className="text-right font-semibold tabular-nums">{money(row.value)}</td>
                  </tr>
                ))}
                {reasons.size === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-sm text-slate-500">
                      No lost proformas recorded.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader title="Top customers" description="By quoted value in the selected period." />
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th className="text-center">Proformas</th>
                  <th className="text-right">Quoted value</th>
                </tr>
              </thead>
              <tbody>
                {topCustomers.map((row) => (
                  <tr key={row.name}>
                    <td className="text-slate-800">{row.name}</td>
                    <td className="text-center">{row.count}</td>
                    <td className="text-right font-semibold tabular-nums">{money(row.value)}</td>
                  </tr>
                ))}
                {topCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-sm text-slate-500">
                      No data.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader title="All proformas in range" description={`${proformas.length} records.`} />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Customer</th>
                <th>Salesperson</th>
                <th>Issued</th>
                <th className="text-right">Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {proformas.map((proforma) => (
                <tr key={proforma.id}>
                  <td className="font-medium text-slate-900">{proforma.refNumber}</td>
                  <td className="text-slate-700">{proforma.customer.name}</td>
                  <td className="text-slate-600">{proforma.createdBy.name}</td>
                  <td className="text-slate-600">{formatDate(proforma.issueDate)}</td>
                  <td className="text-right font-semibold tabular-nums">{money(proforma.total)}</td>
                  <td className="text-slate-600">{statusMeta(proforma.status).label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
