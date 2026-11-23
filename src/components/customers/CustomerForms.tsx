"use client";

import { useActionState, useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Button, Field, Input, Textarea } from "@/components/ui";
import {
  createCustomerAction,
  deleteClientUserAction,
  inviteClientUserAction,
  resendInviteAction,
  updateCustomerAction,
} from "@/actions/customers";

type CustomerFields = {
  id?: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  tin: string;
  notes: string;
};

export function CustomerForm({ customer }: { customer?: CustomerFields }) {
  const action = customer?.id ? updateCustomerAction : createCustomerAction;
  const [state, formAction, pending] = useActionState<{ error?: string; success?: string } | null, FormData>(
    action as never,
    null,
  );

  return (
    <form action={formAction} className="space-y-4">
      {customer?.id ? <input type="hidden" name="id" value={customer.id} /> : null}
      {state?.error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </div>
      ) : null}
      {state?.success ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {state.success}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Customer / company name" required className="sm:col-span-2">
          <Input name="name" defaultValue={customer?.name} required placeholder="JSI" />
        </Field>
        <Field label="City">
          <Input name="city" defaultValue={customer?.city} placeholder="Addis Ababa" />
        </Field>
        <Field label="TIN">
          <Input name="tin" defaultValue={customer?.tin} />
        </Field>
        <Field label="Phone">
          <Input name="phone" defaultValue={customer?.phone} placeholder="+251 …" />
        </Field>
        <Field label="Email" hint="Used to send proformas and portal invites.">
          <Input name="email" type="email" defaultValue={customer?.email} />
        </Field>
        <Field label="Address" className="sm:col-span-2">
          <Input name="address" defaultValue={customer?.address} />
        </Field>
        <Field label="Internal notes" className="sm:col-span-2">
          <Textarea name="notes" rows={2} defaultValue={customer?.notes} />
        </Field>
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {customer?.id ? "Save changes" : "Create customer"}
      </Button>
    </form>
  );
}

export function ResendInviteButton({ userId }: { userId: string }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ message: string; inviteUrl?: string } | null>(null);

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await resendInviteAction(userId);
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
        {pending ? "Working…" : "Resend invite"}
      </button>
      {result ? (
        <div>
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

export function DeleteClientButton({
  userId,
  name,
  email,
}: {
  userId: string;
  name: string;
  email: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="text-right">
      <button
        type="button"
        disabled={pending}
        title="Delete portal login"
        onClick={() => {
          if (
            !confirm(
              `Delete the portal login for ${name} (${email}) permanently?\n\nThis cannot be undone. The customer record and proformas are not affected.`,
            )
          ) {
            return;
          }
          setError(null);
          startTransition(async () => {
            const result = await deleteClientUserAction(userId);
            if (result.error) setError(result.error);
          });
        }}
        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
      {error ? <p className="mt-1 max-w-[180px] text-[10px] text-red-600">{error}</p> : null}
    </div>
  );
}

export function InviteContactForm({ customerId }: { customerId: string }) {
  const [state, formAction, pending] = useActionState<
    { error?: string; success?: string; inviteUrl?: string } | null,
    FormData
  >(inviteClientUserAction as never, null);
  const [copied, setCopied] = useState(false);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="customerId" value={customerId} />
      {state?.error ? <p className="text-xs text-red-600">{state.error}</p> : null}
      {state?.success ? <p className="text-xs text-emerald-700">{state.success}</p> : null}
      {state?.inviteUrl ? (
        <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-2">
          <input
            readOnly
            value={state.inviteUrl}
            className="w-full truncate bg-transparent text-[11px] text-slate-600 outline-none"
          />
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(state.inviteUrl as string);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="shrink-0 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Contact name">
          <Input name="name" placeholder="Alemayehu Bekele" required />
        </Field>
        <Field label="Email">
          <Input name="email" type="email" placeholder="name@company.com" required />
        </Field>
      </div>

      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Add portal contact
      </Button>
    </form>
  );
}
