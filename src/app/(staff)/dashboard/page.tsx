import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Plus,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { getSettings, settingNumber } from "@/lib/settings";
import { money } from "@/lib/money";
import { formatDate, formatDateTime } from "@/lib/format";
import { ButtonLink, Card, CardHeader, EmptyState, Stat } from "@/components/ui";
import { ClickableListItem, ClickableTableRow } from "@/components/ClickableRows";
import { StatusBadge } from "@/components/StatusBadge";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireStaff();
  const settings = await getSettings();
  const reminderDays = settingNumber(settings, "reminder.days", 7);

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const staleBefore = new Date(now.getTime() - reminderDays * 86_400_000);

  const [monthProformas, statusGroups, recent, stale, recentActivity, totals] = await Promise.all([
    prisma.proforma.findMany({
      where: { createdAt: { gte: monthStart } },
      select: { total: true, status: true },
    }),
    prisma.proforma.groupBy({ by: ["status"], _count: { _all: true }, _sum: { total: true } }),
    prisma.proforma.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { customer: { select: { name: true } }, createdBy: { select: { name: true } } },
    }),
    prisma.proforma.findMany({
      where: { status: { in: ["SENT", "VIEWED"] }, sentAt: { lt: staleBefore } },
      orderBy: { sentAt: "asc" },
      take: 6,
      include: { customer: { select: { name: true } } },
    }),
    prisma.activityLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
    prisma.proforma.aggregate({ _count: { _all: true }, _sum: { total: true } }),
  ]);

  const monthValue = monthProformas.reduce((sum, p) => sum + Number(p.total), 0);
  const monthCount = monthProformas.length;
  const wonStatuses = ["PO_RECEIVED", "COMPLETED"];
  const won = statusGroups
    .filter((group) => wonStatuses.includes(group.status))
    .reduce((sum, group) => sum + group._count._all, 0);
  const wonValue = statusGroups
    .filter((group) => wonStatuses.includes(group.status))
    .reduce((sum, group) => sum + Number(group._sum.total ?? 0), 0);
  const sent = statusGroups
    .filter((group) => group.status !== "DRAFT")
    .reduce((sum, group) => sum + group._count._all, 0);
  const conversion = sent ? Math.round((won / sent) * 100) : 0;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Good {now.getHours() < 12 ? "morning" : now.getHours() < 17 ? "afternoon" : "evening"},{" "}
            {user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Here is where things stand with your proformas.
          </p>
        </div>
        <ButtonLink href="/proformas/new">
          <Plus className="h-4 w-4" /> New proforma
        </ButtonLink>
      </div>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Quoted this month"
          value={money(monthValue)}
          hint={`${monthCount} proforma${monthCount === 1 ? "" : "s"} · ETB`}
          icon={<Wallet className="h-4 w-4" />}
        />
        <Stat
          label="POs received"
          value={String(won)}
          hint={`${money(wonValue)} won value`}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <Stat
          label="Conversion"
          value={`${conversion}%`}
          hint={`${won} of ${sent} sent proformas`}
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <Stat
          label="All-time quoted"
          value={money(totals._sum.total ?? 0)}
          hint={`${totals._count._all} proformas total`}
          icon={<FileText className="h-4 w-4" />}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Needs follow-up"
              description={`Sent more than ${reminderDays} days ago with no purchase order.`}
            />
            {stale.length === 0 ? (
              <EmptyState title="Nothing overdue" description="Every open proforma is recent." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {stale.map((proforma) => (
                  <ClickableListItem
                    key={proforma.id}
                    href={`/proformas/${proforma.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                  >
                    <div>
                      <Link
                        href={`/proformas/${proforma.id}`}
                        className="text-sm font-semibold text-slate-900 hover:text-brand-600"
                      >
                        {proforma.refNumber}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {proforma.customer.name} · sent {formatDate(proforma.sentAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold tabular-nums">{money(proforma.total)}</span>
                      <StatusBadge status={proforma.status} />
                    </div>
                  </ClickableListItem>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Recent proformas"
              action={
                <Link href="/proformas" className="text-xs font-medium text-brand-600 hover:underline">
                  View all
                </Link>
              }
            />
            {recent.length === 0 ? (
              <EmptyState
                title="No proformas yet"
                description="Create your first one and it will show up here."
                action={
                  <ButtonLink href="/proformas/new" size="sm">
                    <Plus className="h-4 w-4" /> New proforma
                  </ButtonLink>
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Reference</th>
                      <th>Customer</th>
                      <th>Salesperson</th>
                      <th className="text-right">Total</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((proforma) => (
                      <ClickableTableRow key={proforma.id} href={`/proformas/${proforma.id}`}>
                        <td>
                          <Link
                            href={`/proformas/${proforma.id}`}
                            className="font-semibold text-slate-900 hover:text-brand-600"
                          >
                            {proforma.refNumber}
                          </Link>
                          <p className="text-[11px] text-slate-400">{formatDate(proforma.issueDate)}</p>
                        </td>
                        <td className="text-slate-700">{proforma.customer.name}</td>
                        <td className="text-slate-600">{proforma.createdBy.name}</td>
                        <td className="text-right font-semibold tabular-nums">{money(proforma.total)}</td>
                        <td>
                          <StatusBadge status={proforma.status} />
                        </td>
                      </ClickableTableRow>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Pipeline by status" />
            <div className="space-y-2 p-4">
              {statusGroups.length === 0 ? (
                <p className="text-xs text-slate-500">No proformas yet.</p>
              ) : (
                statusGroups
                  .sort((a, b) => b._count._all - a._count._all)
                  .map((group) => (
                    <div key={group.status} className="flex items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={group.status} />
                      </div>
                      <div className="text-right">
                        <span className="font-semibold tabular-nums text-slate-800">
                          {group._count._all}
                        </span>
                        <span className="ml-2 text-xs text-slate-500">
                          {money(group._sum.total ?? 0)}
                        </span>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Latest activity" />
            <ul className="space-y-3 p-4">
              {recentActivity.map((entry) => (
                <li key={entry.id} className="flex gap-2 text-xs">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                  <div>
                    <p className="text-slate-700">
                      <span className="font-medium">{entry.actorName ?? "System"}</span>{" "}
                      {entry.action.toLowerCase().replace(/_/g, " ")}
                      {entry.detail ? ` · ${entry.detail}` : ""}
                    </p>
                    <p className="text-slate-400">{formatDateTime(entry.createdAt)}</p>
                  </div>
                </li>
              ))}
              {recentActivity.length === 0 ? (
                <li className="text-xs text-slate-500">No activity yet.</li>
              ) : null}
            </ul>
          </Card>

          {stale.length > 0 ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                {stale.length} proforma{stale.length === 1 ? "" : "s"} need a nudge. Open them and record
                the outcome so reports stay accurate.
              </p>
            </div>
          ) : null}

          <Link
            href="/reports"
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-sm font-semibold text-slate-700 shadow-sm hover:border-brand-300"
          >
            View reports
            <ArrowUpRight className="h-4 w-4 text-brand-500" />
          </Link>
        </div>
      </div>
    </div>
  );
}
