import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { money } from "@/lib/money";
import { formatDate, formatDateTime } from "@/lib/format";
import {
  Badge,
  ButtonLink,
  Card,
  CardHeader,
  Input,
  PageHeader,
  Select,
  Stat,
} from "@/components/ui";
import { ClickableTableRow } from "@/components/ClickableRows";
import { statusMeta } from "@/lib/totals";
import { loadActivityFeed } from "@/lib/activities";
import { Download } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireStaff();
  const sp = await searchParams;
  const from = typeof sp.from === "string" ? sp.from : "";
  const to = typeof sp.to === "string" ? sp.to : "";
  const tab = sp.tab === "activities" && user.role === "ADMIN" ? "activities" : "performance";
  const activityFilters = {
    client: typeof sp.client === "string" ? sp.client.trim() : "",
    staff: typeof sp.staff === "string" ? sp.staff.trim() : "",
    proforma: typeof sp.proforma === "string" ? sp.proforma.trim() : "",
    type: typeof sp.type === "string" ? sp.type : "ALL",
    from,
    to,
  };
  const activityPage = Math.max(
    1,
    parseInt(typeof sp.activityPage === "string" ? sp.activityPage : "1", 10) || 1,
  );
  const ACTIVITY_PAGE_SIZE = 25;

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

  const activity =
    tab === "activities" ? await loadActivityFeed(activityFilters) : { rows: [], capped: false };
  const activityRows = activity.rows.slice(
    (activityPage - 1) * ACTIVITY_PAGE_SIZE,
    activityPage * ACTIVITY_PAGE_SIZE,
  );
  const activityPages = Math.max(1, Math.ceil(activity.rows.length / ACTIVITY_PAGE_SIZE));
  const activityHasFilters = Boolean(
    activityFilters.client ||
      activityFilters.staff ||
      activityFilters.proforma ||
      (activityFilters.type && activityFilters.type !== "ALL") ||
      from ||
      to,
  );

  const activityHref = (page: number) => {
    const params = new URLSearchParams();
    params.set("tab", "activities");
    if (activityFilters.client) params.set("client", activityFilters.client);
    if (activityFilters.staff) params.set("staff", activityFilters.staff);
    if (activityFilters.proforma) params.set("proforma", activityFilters.proforma);
    if (activityFilters.type && activityFilters.type !== "ALL") {
      params.set("type", activityFilters.type);
    }
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (page > 1) params.set("activityPage", String(page));
    return `/reports?${params.toString()}`;
  };

  const activityTones: Record<string, string> = {
    SENT: "blue",
    VIEWED: "indigo",
    PO: "emerald",
    NO_PO: "red",
    INVITE: "amber",
    ACCOUNT: "slate",
    CUSTOMER: "orange",
    OTHER: "slate",
  };

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Performance, win/loss reasons and activity history."
        actions={
          tab === "performance" ? (
            <ButtonLink href={`/api/reports/export?${exportQuery.toString()}`} variant="secondary">
              <Download className="h-4 w-4" /> Export CSV
            </ButtonLink>
          ) : undefined
        }
      />

      <div className="mb-5 flex gap-1 border-b border-slate-200">
        <Link
          href="/reports"
          className={
            tab === "performance"
              ? "-mb-px border-b-2 border-brand-500 px-3 py-2 text-sm font-semibold text-slate-900"
              : "px-3 py-2 text-sm font-medium text-slate-500 hover:text-slate-800"
          }
        >
          Performance
        </Link>
        {user.role === "ADMIN" ? (
          <Link
            href="/reports?tab=activities"
            className={
              tab === "activities"
                ? "-mb-px border-b-2 border-brand-500 px-3 py-2 text-sm font-semibold text-slate-900"
                : "px-3 py-2 text-sm font-medium text-slate-500 hover:text-slate-800"
            }
          >
            Activities
          </Link>
        ) : null}
      </div>

      {tab === "performance" ? (
        <>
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
                <ClickableTableRow key={proforma.id} href={`/proformas/${proforma.id}`}>
                  <td className="font-medium text-slate-900">{proforma.refNumber}</td>
                  <td className="text-slate-700">{proforma.customer.name}</td>
                  <td className="text-slate-600">{proforma.createdBy.name}</td>
                  <td className="text-slate-600">{formatDate(proforma.issueDate)}</td>
                  <td className="text-right font-semibold tabular-nums">{money(proforma.total)}</td>
                  <td className="text-slate-600">{statusMeta(proforma.status).label}</td>
                </ClickableTableRow>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
        </>
      ) : (
        <>
          <Card className="mb-5">
            <form method="get" className="flex flex-wrap items-end gap-3 p-4">
              <input type="hidden" name="tab" value="activities" />
              <div className="w-48">
                <label className="label">Client</label>
                <Input name="client" defaultValue={activityFilters.client} placeholder="Name or email" />
              </div>
              <div className="w-48">
                <label className="label">Staff</label>
                <Input name="staff" defaultValue={activityFilters.staff} placeholder="Name or email" />
              </div>
              <div className="w-40">
                <label className="label">Proforma</label>
                <Input name="proforma" defaultValue={activityFilters.proforma} placeholder="ID or reference" />
              </div>
              <div className="w-44">
                <label className="label">Activity</label>
                <Select name="type" defaultValue={activityFilters.type}>
                  <option value="ALL">All activities</option>
                  <option value="SENT">Proformas sent</option>
                  <option value="VIEWED">Client views</option>
                  <option value="PO_RECEIVED">POs received</option>
                  <option value="NO_PO">No PO</option>
                  <option value="INVITE">Invites</option>
                  <option value="ACCOUNT">Account changes</option>
                  <option value="CUSTOMER">Customers</option>
                  <option value="OTHER">Other</option>
                </Select>
              </div>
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
                Filter
              </button>
              {activityHasFilters ? (
                <Link
                  href="/reports?tab=activities"
                  className="px-2 py-2.5 text-sm text-slate-500 hover:text-slate-800"
                >
                  Reset
                </Link>
              ) : null}
            </form>
          </Card>

          <Card>
            <CardHeader
              title="Activities"
              description={`${activity.rows.length} matching ${
                activity.rows.length === 1 ? "activity" : "activities"
              }. Newest first.`}
              action={
                activity.capped ? (
                  <span className="text-[11px] text-slate-400">Showing the latest 500 per source</span>
                ) : undefined
              }
            />
            {activityRows.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <p className="text-sm font-semibold text-slate-900">No activities found</p>
                <p className="mt-1 text-sm text-slate-500">
                  Try a different client, staff member, proforma or date range.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>When</th>
                      <th>Activity</th>
                      <th>Proforma</th>
                      <th>Client</th>
                      <th>By</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activityRows.map((row) => (
                      <tr key={row.id}>
                        <td className="whitespace-nowrap text-slate-500">{formatDateTime(row.at)}</td>
                        <td>
                          <Badge tone={activityTones[row.category] ?? "slate"}>{row.title}</Badge>
                        </td>
                        <td className="whitespace-nowrap">
                          {row.proformaId ? (
                            <Link
                              href={`/proformas/${row.proformaId}`}
                              className="font-medium text-slate-900 hover:text-brand-600"
                            >
                              {row.refNumber}
                            </Link>
                          ) : (
                            <span className="text-slate-600">{row.refNumber || "—"}</span>
                          )}
                        </td>
                        <td>
                          {row.clientName ? (
                            <p className="font-medium text-slate-800">{row.clientName}</p>
                          ) : null}
                          {row.clientEmail ? (
                            <p className="text-xs text-slate-500">{row.clientEmail}</p>
                          ) : null}
                          {!row.clientName && !row.clientEmail ? (
                            <span className="text-slate-400">—</span>
                          ) : null}
                        </td>
                        <td>
                          {row.actorName ? (
                            <p className="font-medium text-slate-800">
                              {row.actorName}
                              {row.actorKind === "client" ? (
                                <span className="ml-1 text-[10px] font-normal uppercase text-slate-400">
                                  client
                                </span>
                              ) : null}
                            </p>
                          ) : null}
                          {row.actorEmail ? (
                            <p className="text-xs text-slate-500">{row.actorEmail}</p>
                          ) : null}
                          {!row.actorName && !row.actorEmail ? (
                            <span className="text-slate-400">—</span>
                          ) : null}
                        </td>
                        <td className="max-w-[280px] whitespace-normal text-slate-600">
                          {row.detail || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activityPages > 1 ? (
              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
                <span className="text-slate-500">
                  Page {activityPage} of {activityPages}
                </span>
                <div className="flex gap-2">
                  {activityPage > 1 ? (
                    <Link
                      href={activityHref(activityPage - 1)}
                      className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50"
                    >
                      Previous
                    </Link>
                  ) : null}
                  {activityPage < activityPages ? (
                    <Link
                      href={activityHref(activityPage + 1)}
                      className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50"
                    >
                      Next
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}
          </Card>
        </>
      )}
    </div>
  );
}
