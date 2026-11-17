import Link from "next/link";
import { FileText, Plus, Search } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { money } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { ButtonLink, Card, EmptyState, Input, PageHeader, Select } from "@/components/ui";
import { StatusBadge } from "@/components/StatusBadge";
import { STATUS } from "@/lib/totals";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

const STATUS_OPTIONS = Object.entries(STATUS).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

export default async function ProformasPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const customerId = typeof sp.customerId === "string" ? sp.customerId : "";
  const page = Math.max(1, parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1);

  const where = {
    ...(status ? { status } : {}),
    ...(customerId ? { customerId } : {}),
    ...(q
      ? {
          OR: [
            { refNumber: { contains: q } },
            { customer: { name: { contains: q } } },
            { poNumber: { contains: q } },
          ],
        }
      : {}),
  };

  const [total, proformas] = await Promise.all([
    prisma.proforma.count({ where }),
    prisma.proforma.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        customer: { select: { id: true, name: true } },
        createdBy: { select: { name: true } },
      },
    }),
  ]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const buildHref = (patch: Record<string, string>) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (customerId) params.set("customerId", customerId);
    for (const [key, value] of Object.entries(patch)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    const qs = params.toString();
    return `/proformas${qs ? `?${qs}` : ""}`;
  };

  return (
    <div>
      <PageHeader
        title="Proformas"
        description={`${total} proforma${total === 1 ? "" : "s"} in the system.`}
        actions={
          <>
            <ButtonLink href="/proformas/new">
              <Plus className="h-4 w-4" /> New proforma
            </ButtonLink>
          </>
        }
      />

      <Card className="mb-4">
        <form className="flex flex-wrap items-end gap-3 p-4" method="get">
          <div className="min-w-[220px] flex-1">
            <label className="label">Search</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input name="q" defaultValue={q} placeholder="Reference, customer or PO number" className="pl-9" />
            </div>
          </div>
          <div className="w-44">
            <label className="label">Status</label>
            <Select name="status" defaultValue={status}>
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Filter
          </button>
          {q || status ? (
            <Link href="/proformas" className="px-2 py-2.5 text-sm font-medium text-slate-500 hover:text-slate-800">
              Clear
            </Link>
          ) : null}
        </form>
      </Card>

      <Card>
        {proformas.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="No proformas found"
            description={q || status ? "Try a different search or status." : "Create your first proforma to get started."}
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
                  <th>Issued</th>
                  <th>Valid until</th>
                  <th>Salesperson</th>
                  <th className="text-right">Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {proformas.map((proforma) => (
                  <tr key={proforma.id}>
                    <td>
                      <Link
                        href={`/proformas/${proforma.id}`}
                        className="font-semibold text-slate-900 hover:text-brand-600"
                      >
                        {proforma.refNumber}
                      </Link>
                    </td>
                    <td>
                      <Link href={`/customers/${proforma.customer.id}`} className="hover:text-brand-600">
                        {proforma.customer.name}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap text-slate-600">{formatDate(proforma.issueDate)}</td>
                    <td className="whitespace-nowrap text-slate-600">{formatDate(proforma.validUntil)}</td>
                    <td className="whitespace-nowrap text-slate-600">{proforma.createdBy.name}</td>
                    <td className="whitespace-nowrap text-right font-semibold tabular-nums">
                      {money(proforma.total)}
                    </td>
                    <td>
                      <StatusBadge status={proforma.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 ? (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
            <span className="text-slate-500">
              Page {page} of {pages}
            </span>
            <div className="flex gap-2">
              {page > 1 ? (
                <Link href={buildHref({ page: String(page - 1) })} className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50">
                  Previous
                </Link>
              ) : null}
              {page < pages ? (
                <Link href={buildHref({ page: String(page + 1) })} className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50">
                  Next
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
