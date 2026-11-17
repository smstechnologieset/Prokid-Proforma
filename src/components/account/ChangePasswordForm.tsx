"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button, Field, Input } from "@/components/ui";
import { changePasswordAction, type AuthState } from "@/actions/auth";

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    changePasswordAction,
    null,
  );

  return (
    <form action={formAction} className="space-y-4">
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
      <Field label="Current password" required>
        <Input name="currentPassword" type="password" required autoComplete="current-password" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="New password" required hint="At least 8 characters.">
          <Input name="newPassword" type="password" required minLength={8} autoComplete="new-password" />
        </Field>
        <Field label="Confirm new password" required>
          <Input name="confirmPassword" type="password" required minLength={8} autoComplete="new-password" />
        </Field>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Update password
      </Button>
    </form>
  );
}
