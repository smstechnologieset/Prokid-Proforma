import { prisma } from "@/lib/db";
import { InviteForm } from "@/components/InviteForm";

export default async function AcceptInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;

  const user = token
    ? await prisma.user.findFirst({
        where: { inviteToken: token },
        select: { name: true, email: true },
      })
    : null;

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/prokidtek-logo.png" alt="ProKidTek" className="h-10 w-auto" />
        </div>

        {!user ? (
          <>
            <h1 className="text-2xl font-bold text-slate-900">Invite link not valid</h1>
            <p className="mt-2 text-sm text-slate-500">
              This link has already been used or has expired. Ask your ProKidTek contact to send you a
              new invite.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-slate-900">Welcome, {user.name}</h1>
            <p className="mt-1 mb-7 text-sm text-slate-500">
              Set a password for <span className="font-medium text-slate-700">{user.email}</span> to
              access your ProKidTek proforma portal.
            </p>
            <InviteForm token={token} />
          </>
        )}
      </div>
    </main>
  );
}
