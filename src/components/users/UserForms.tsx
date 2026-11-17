"use client";

import { useActionState, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button, Field, Input, Select } from "@/components/ui";
import {
  changeUserRoleAction,
  createStaffAction,
  resetUserInviteAction,
} from "@/actions/users";

export function StaffCreateForm() {
  const [state, formAction, pending] = useActionState<
    { error?: string; success?: string; inviteUrl?: string } | null,
    FormData
  >(createStaffAction as never, null);

  return (
    <form action={formAction} className="space-y-3">
      {state?.error ? <p className="text-xs text-red-600">{state.error}</p> : null}
      {state?.success ? <p className="text-xs text-emerald-700">{state.success}</p> : null}
      {state?.inviteUrl ? (
        <input
          readOnly
          value={state.inviteUrl}
          onFocus={(e) => e.currentTarget.select()}
          className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] text-slate-600"
        />
      ) : null}
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_150px]">
        <Field label="Full name">
          <Input name="name" required placeholder="Abebe Kebede" />
        </Field>
        <Field label="Email">
          <Input name="email" type="email" required placeholder="name@prokidtek.com" />
        </Field>
        <Field label="Role">
          <Select name="role" defaultValue="SALES">
            <option value="SALES">Sales</option>
            <option value="ADMIN">Admin</option>
          </Select>
        </Field>
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Create staff account
      </Button>
      <p className="text-[11px] text-slate-500">
        They receive an invite link to set their own password. Email is used if SMTP is configured;
        otherwise copy the link.
      </p>
    </form>
  );
}

export function RoleSelectForm({ userId, role }: { userId: string; role: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <form action={changeUserRoleAction}>
      <input type="hidden" name="userId" value={userId} />
      <select
        name="role"
        defaultValue={role}
        disabled={pending}
        className="rounded border border-slate-300 px-2 py-1 text-xs disabled:opacity-60"
        onChange={(event) => {
          const form = event.currentTarget.form;
          if (form) startTransition(() => form.requestSubmit());
        }}
      >
        <option value="SALES">Sales</option>
        <option value="ADMIN">Admin</option>
      </select>
    </form>
  );
}

export function ResetInviteButton({ userId }: { userId: string }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ message: string; inviteUrl?: string } | null>(null);

  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await resetUserInviteAction(userId);
            if ("error" in res && res.error) setResult({ message: res.error });
            else
              setResult({
                message: ("success" in res && res.success) || "Invite created.",
                inviteUrl: res.inviteUrl,
              });
          })
        }
        className="text-[11px] font-medium text-brand-600 hover:underline disabled:opacity-50"
      >
        {pending ? "Working…" : "Reset invite"}
      </button>
      {result ? (
        <div className="mt-1">
          <p className="text-[11px] text-slate-500">{result.message}</p>
          {result.inviteUrl ? (
            <input
              readOnly
              value={result.inviteUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="mt-1 w-full rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-[10px] text-slate-500"
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
