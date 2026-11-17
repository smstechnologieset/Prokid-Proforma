import { requireUser } from "@/lib/auth";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";
import { formatDateTime, initials } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await requireUser();

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Your account" description="Profile and password." />

      <Card className="mb-5">
        <CardHeader title="Profile" />
        <div className="flex items-center gap-4 p-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-500 text-lg font-bold text-white">
            {initials(user.name)}
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">{user.name}</p>
            <p className="text-xs text-slate-500">{user.email}</p>
            <p className="mt-1 text-[11px] uppercase tracking-wide text-slate-400">
              {user.role === "ADMIN" ? "Administrator" : user.role === "SALES" ? "Sales staff" : "Client"}
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Change password" description="Use at least 8 characters." />
        <div className="p-4">
          <ChangePasswordForm />
        </div>
      </Card>
    </div>
  );
}
