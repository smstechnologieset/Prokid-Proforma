"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Mail, Send } from "lucide-react";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import {
  deleteDraftAction,
  markCompletedAction,
  markNoPoAction,
  markPoReceivedAction,
  markSentManuallyAction,
  renumberProformaAction,
  sendProformaAction,
} from "@/actions/proformas";

export function SendProformaButton({
  id,
  label = "Send to client",
  variant = "primary",
}: {
  id: string;
  label?: string;
  variant?: "primary" | "secondary";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function send() {
    startTransition(async () => {
      const result = await sendProformaAction(id);
      setMessage(
        result.ok ? { ok: true, text: result.message } : { ok: false, text: result.error },
      );
      if (result.ok) router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button type="button" variant={variant} onClick={send} disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
        {pending ? "Sending…" : label}
      </Button>
      {message ? (
        <p className={message.ok ? "text-xs text-emerald-700" : "text-xs text-red-600"}>
          {message.text}
        </p>
      ) : null}
    </div>
  );
}

export function MarkSentButton({ id }: { id: string }) {
  return (
    <form action={markSentManuallyAction}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="secondary">
        <Send className="h-4 w-4" />
        Mark as sent
      </Button>
    </form>
  );
}

export function DeleteDraftButton({ id }: { id: string }) {
  return (
    <form
      action={deleteDraftAction}
      onSubmit={(event) => {
        if (!confirm("Delete this draft? The reference number will not be reused.")) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="ghost" className="text-red-600 hover:bg-red-50">
        Delete draft
      </Button>
    </form>
  );
}

export function PoPanel({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const payload = new FormData(form);
        payload.set("id", id);
        startTransition(async () => {
          const result = await markPoReceivedAction(payload);
          if ("success" in result && result.success) {
            setMessage({ ok: true, text: result.success });
            form.reset();
          } else {
            setMessage({ ok: false, text: ("error" in result && result.error) || "Could not save." });
          }
        });
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="PO number" required>
          <Input name="poNumber" required placeholder="PO-2026-014" />
        </Field>
        <Field label="PO date">
          <Input name="poDate" type="date" />
        </Field>
        <Field label="PO amount (ETB)">
          <Input name="poAmount" type="number" step="0.01" placeholder="Optional" />
        </Field>
        <Field label="Note">
          <Input name="poNotes" placeholder="Optional" />
        </Field>
      </div>
      <Button type="submit" variant="success" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
        Record purchase order
      </Button>
      {message ? (
        <p className={message.ok ? "text-xs text-emerald-700" : "text-xs text-red-600"}>
          {message.text}
        </p>
      ) : null}
    </form>
  );
}

export function NoPoPanel({ id, reasons }: { id: string; reasons: string[] }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const payload = new FormData(event.currentTarget);
        payload.set("id", id);
        startTransition(async () => {
          const result = await markNoPoAction(payload);
          if ("success" in result && result.success) setMessage({ ok: true, text: result.success });
          else setMessage({ ok: false, text: ("error" in result && result.error) || "Could not save." });
        });
      }}
    >
      <Field label="Reason" required>
        <Select name="lossReason" required defaultValue="">
          <option value="" disabled>
            Select a reason
          </option>
          {reasons.map((reason) => (
            <option key={reason} value={reason}>
              {reason}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Note">
        <Textarea name="lossNote" rows={2} placeholder="What did the client say?" />
      </Field>
      <Button type="submit" variant="danger" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Record as lost
      </Button>
      {message ? (
        <p className={message.ok ? "text-xs text-emerald-700" : "text-xs text-red-600"}>
          {message.text}
        </p>
      ) : null}
    </form>
  );
}

export function RenumberForm({ id, currentRef }: { id: string; currentRef: string }) {
  const [state, formAction, pending] = useActionState(renumberProformaAction, null);

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <Field label="Reference number" hint="Admin only. Drafts only.">
        <Input name="refNumber" defaultValue={currentRef} />
      </Field>
      {state?.error ? <p className="text-xs text-red-600">{state.error}</p> : null}
      {state?.success ? <p className="text-xs text-emerald-700">{state.success}</p> : null}
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending ? "Saving…" : "Save reference"}
      </Button>
    </form>
  );
}
