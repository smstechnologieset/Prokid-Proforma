import Link from "next/link";
import { Plus, Search, Users } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ButtonLink, Card, EmptyState, Input, PageHeader, Select } from "@/components/ui";
import { ClickableTableRow } from "@/components/ClickableRows";
import { formatDate } from "@/lib/format";
import { money } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const portal = typeof sp.portal === "string" ? sp.portal : "";
  const city = typeof sp.city === "string" ? sp.city.trim() : "";

  const customers = await prisma.customer.findMany({
    where: {
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { city: { contains: q } },
              { email: { contains: q } },
              { phone: { contains: q } },
            ],
          }
        : {}),
      ...(status === "active" ? { active: true } : status === "archived" ? { active: false } : {}),
      ...(portal === "with"
        ? { users: { some: { role: "CLIENT" } } }
        : portal === "without"
          ? { users: { none: { role: "CLIENT" } } }
          : {}),
      ...(city ? { city: { contains: city } } : {}),
    },
    orderBy: { name: "asc" },
    include: {
      _count: { select: { proformas: true, users: true } },
      proformas: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
    },
  });

  const totals = await prisma.proforma.groupBy({
    by: ["customerId"],
    _sum: { total: true },
    _count: { _all: true },
  });
  const totalByCustomer = new Map(
    totals.map((row) => [row.customerId, { sum: Number(row._sum.total ?? 0), count: row._count._all }]),
  );

  return (
    <div>
      <PageHeader
        title="Customers"
        description={`${customers.length} customer${customers.length === 1 ? "" : "s"}.`}
        actions={
          <ButtonLink href="/customers/new">
            <Plus className="h-4 w-4" /> New customer
          </ButtonLink>
        }
      />

      <Card className="mb-4">
        <form method="get" className="flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-[220px] flex-1">
            <label className="label">Search</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input name="q" defaultValue={q} placeholder="Name, city, email or phone" className="pl-9" />
            </div>
          </div>
          <div className="w-40">
            <label className="label">Status</label>
            <Select name="status" defaultValue={status}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </Select>
          </div>
          <div className="w-44">
            <label className="label">Portal access</label>
            <Select name="portal" defaultValue={portal}>
              <option value="">All customers</option>
              <option value="with">Has portal users</option>
              <option value="without">No portal users</option>
            </Select>
          </div>
          <div className="w-40">
            <label className="label">City</label>
            <Input name="city" defaultValue={city} placeholder="Any city" />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Filter
          </button>
          {q || status || portal || city ? (
            <Link href="/customers" className="px-2 py-2.5 text-sm text-slate-500 hover:text-slate-800">
              Clear
            </Link>
          ) : null}
        </form>
      </Card>

      <Card>
        {customers.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No customers yet"
            description={
              q || status || portal || city
                ? "No customer matches those filters."
                : "Add your first customer to start creating proformas."
            }
            action={
              <ButtonLink href="/customers/new" size="sm">
                <Plus className="h-4 w-4" /> New customer
              </ButtonLink>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>City</th>
                  <th>Contact</th>
                  <th className="text-center">Proformas</th>
                  <th className="text-center">Portal users</th>
                  <th className="text-right">Total quoted</th>
                  <th>Last activity</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => {
                  const stat = totalByCustomer.get(customer.id);
                  return (
                    <ClickableTableRow
                      key={customer.id}
                      href={`/customers/${customer.id}`}
                      className={customer.active ? "" : "opacity-60"}
                    >
                      <td>
                        <Link
                          href={`/customers/${customer.id}`}
                          className="font-medium text-slate-900 hover:text-brand-600"
                        >
                          {customer.name}
                        </Link>
                        {!customer.active ? (
                          <span className="ml-2 text-[10px] uppercase text-slate-400">archived</span>
                        ) : null}
                      </td>
                      <td className="text-slate-600">{customer.city || "—"}</td>
                      <td className="text-slate-600">
                        <p>{customer.phone || "—"}</p>
                        {customer.email ? <p className="text-xs text-slate-400">{customer.email}</p> : null}
                      </td>
                      <td className="text-center text-slate-700">{stat?.count ?? 0}</td>
                      <td className="text-center text-slate-700">{customer._count.users}</td>
                      <td className="text-right font-semibold tabular-nums text-slate-800">
                        {stat?.sum ? money(stat.sum) : "—"}
                      </td>
                      <td className="whitespace-nowrap text-slate-500">
                        {formatDate(customer.proformas[0]?.createdAt)}
                      </td>
                    </ClickableTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
