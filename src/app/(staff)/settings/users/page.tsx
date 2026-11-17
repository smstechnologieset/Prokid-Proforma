import Link from "next/link";
import { ArrowLeft, ShieldCheck, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import { StaffCreateForm, ResetInviteButton } from "@/components/users/UserForms";
import { changeUserRoleAction, setUserActiveAction } from "@/actions/users";

export const dynamic = "force-dynamic";

export default async function StaffUsersPage() {
  const admin = await requireAdmin();
  const users = await prisma.user.findMany({
    where: { role: { in: ["ADMIN", "SALES"] } },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        href="/settings"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Settings
      </Link>
      <PageHeader
        title="Staff accounts"
        description="Every proforma records who created it."
        actions={
          <Link href="/settings" className="text-xs font-medium text-brand-600 hover:underline">
            Company settings
          </Link>
        }
      />

      <Card className="mb-5">
        <CardHeader title="Add a staff member" description="Admins and sales staff can log in to the system." />
        <div className="p-4">
          <StaffCreateForm />
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Staff"
          description={`${users.length} account${users.length === 1 ? "" : "s"}`}
          action={<Users className="h-4 w-4 text-slate-400" />}
        />
        <div className="divide-y divide-slate-100">
          {users.map((user) => (
            <div key={user.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-slate-900">{user.name}</p>
                  {user.role === "ADMIN" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                      <ShieldCheck className="h-3 w-3" /> Admin
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      Sales
                    </span>
                  )}
                  {!user.active ? (
                    <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-600">
                      Disabled
                    </span>
                  ) : null}
                  {!user.passwordHash ? (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                      Invite pending
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-slate-500">{user.email}</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Last login: {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "never"}
                </p>
                <div className="mt-2">
                  <ResetInviteButton userId={user.id} />
                </div>
              </div>

              <div className="flex items-center gap-2">
                {user.id !== admin.id && user.role !== "CLIENT" ? (
                  <form action={changeUserRoleAction}>
                    <input type="hidden" name="userId" value={user.id} />
                    <select
                      name="role"
                      defaultValue={user.role}
                      className="rounded border border-slate-300 px-2 py-1 text-xs"
                      onChange={(event) => event.currentTarget.form?.requestSubmit()}
                    >
                      <option value="SALES">Sales</option>
                      <option value="ADMIN">Admin</option>
                    </select>
                  </form>
                ) : null}
                {user.id !== admin.id ? (
                  <form action={setUserActiveAction}>
                    <input type="hidden" name="userId" value={user.id} />
                    <button
                      type="submit"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      {user.active ? "Disable" : "Enable"}
                    </button>
                  </form>
                ) : (
                  <span className="text-[11px] text-slate-400">You</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
