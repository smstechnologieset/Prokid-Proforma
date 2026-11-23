import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, KeyRound, Mail, Plus, Printer, UserX } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { money } from "@/lib/money";
import { formatDate, formatDateTime } from "@/lib/format";
import { ButtonLink, Card, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { ClickableTableRow } from "@/components/ClickableRows";
import { StatusBadge } from "@/components/StatusBadge";
import {
  CustomerForm,
  DeleteClientButton,
  InviteContactForm,
  ResendInviteButton,
} from "@/components/customers/CustomerForms";
import { setClientUserActiveAction, toggleCustomerActiveAction } from "@/actions/customers";

export const dynamic = "force-dynamic";

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;

  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      users: { orderBy: { createdAt: "asc" } },
      proformas: {
        orderBy: { createdAt: "desc" },
        include: { createdBy: { select: { name: true } } },
      },
    },
  });

  if (!customer) notFound();

  const quoted = customer.proformas.reduce((sum, p) => sum + Number(p.total), 0);
  const won = customer.proformas.filter((p) => ["PO_RECEIVED", "COMPLETED"].includes(p.status));
  const wonValue = won.reduce((sum, p) => sum + Number(p.total), 0);
  const clients = customer.users.filter((u) => u.role === "CLIENT");

  return (
    <div>
      <Link
        href="/customers"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All customers
      </Link>

      <PageHeader
        title={customer.name}
        description={[customer.city, customer.address, customer.tin ? `TIN ${customer.tin}` : ""]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <form action={toggleCustomerActiveAction}>
              <input type="hidden" name="id" value={customer.id} />
              <button
                type="submit"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                {customer.active ? "Archive" : "Restore"}
              </button>
            </form>
            <ButtonLink href={`/proformas/new?customerId=${customer.id}`}>
              <Plus className="h-4 w-4" /> New proforma
            </ButtonLink>
          </>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total quoted</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{money(quoted)}</p>
          <p className="text-xs text-slate-500">{customer.proformas.length} proformas</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">POs received</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">{won.length}</p>
          <p className="text-xs text-slate-500">{money(wonValue)} won value</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Portal contacts</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{clients.length}</p>
          <p className="text-xs text-slate-500">
            {clients.filter((c) => c.passwordHash).length} with active logins
          </p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Proformas" description="Every proforma issued to this customer." />
            {customer.proformas.length === 0 ? (
              <EmptyState title="No proformas yet" description="Create one to get started." />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Reference</th>
                      <th>Issued</th>
                      <th>Salesperson</th>
                      <th className="text-right">Total</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customer.proformas.map((proforma) => (
                      <ClickableTableRow key={proforma.id} href={`/proformas/${proforma.id}`}>
                        <td>
                          <Link
                            href={`/proformas/${proforma.id}`}
                            className="font-semibold text-slate-900 hover:text-brand-600"
                          >
                            {proforma.refNumber}
                          </Link>
                        </td>
                        <td className="text-slate-600">{formatDate(proforma.issueDate)}</td>
                        <td className="text-slate-600">{proforma.createdBy.name}</td>
                        <td className="text-right font-semibold tabular-nums">
                          {money(proforma.total)}
                        </td>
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

          <Card>
            <CardHeader title="Customer details" />
            <div className="p-4">
              <details>
                <summary className="cursor-pointer text-sm font-medium text-slate-700">
                  Edit details
                </summary>
                <div className="mt-4">
                  <CustomerForm
                    customer={{
                      id: customer.id,
                      name: customer.name,
                      city: customer.city ?? "",
                      address: customer.address ?? "",
                      phone: customer.phone ?? "",
                      email: customer.email ?? "",
                      tin: customer.tin ?? "",
                      notes: customer.notes ?? "",
                    }}
                  />
                </div>
              </details>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Phone</dt>
                  <dd className="text-slate-800">{customer.phone || "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Email</dt>
                  <dd className="truncate text-slate-800">{customer.email || "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Created</dt>
                  <dd className="text-slate-800">{formatDateTime(customer.createdAt)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Notes</dt>
                  <dd className="text-slate-800">{customer.notes || "—"}</dd>
                </div>
              </dl>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Portal contacts"
              description="Clients can log in and view this customer's proformas."
            />
            <div className="space-y-4 p-4">
              {clients.length === 0 ? (
                <p className="text-xs text-slate-500">No portal contacts yet.</p>
              ) : (
                <ul className="space-y-3">
                  {clients.map((client) => (
                    <li key={client.id} className="rounded-lg border border-slate-200 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">{client.name}</p>
                          <p className="truncate text-xs text-slate-500">{client.email}</p>
                          <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
                            {client.passwordHash ? (
                              <>
                                <KeyRound className="h-3 w-3" /> Active login
                              </>
                            ) : (
                              <>
                                <Mail className="h-3 w-3" /> Invite pending
                              </>
                            )}
                            {!client.active ? " · disabled" : ""}
                          </p>
                        </div>
                        <div className="flex items-start gap-1">
                          <form action={setClientUserActiveAction}>
                            <input type="hidden" name="userId" value={client.id} />
                            <button
                              type="submit"
                              title={client.active ? "Disable access" : "Enable access"}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                              <UserX className="h-3.5 w-3.5" />
                            </button>
                          </form>
                          <DeleteClientButton
                            userId={client.id}
                            name={client.name}
                            email={client.email}
                          />
                        </div>
                      </div>
                      <div className="mt-2">
                        <ResendInviteButton userId={client.id} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="border-t border-slate-200 pt-4">
                <InviteContactForm customerId={customer.id} />
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Print / send" />
            <div className="space-y-2 p-4 text-xs text-slate-600">
              <p className="flex items-center gap-2">
                <Printer className="h-3.5 w-3.5 text-slate-400" /> Open any proforma and use Download PDF
                for printing.
              </p>
              <p>
                Proformas are emailed from the company address once email delivery has been
                configured by your administrator.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
