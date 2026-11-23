"use client";

import { useActionState } from "react";
import { Loader2, Mail } from "lucide-react";
import { Button, Field, Input, Textarea } from "@/components/ui";
import {
  saveCompanySettingsAction,
  saveProformaSettingsAction,
  sendTestEmailAction,
} from "@/actions/settings";

type ActionState = { error?: string; success?: string } | null;

function Feedback({ state }: { state: ActionState }) {
  if (!state) return null;
  if (state.error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
        {state.error}
      </div>
    );
  }
  if (state.success) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
        {state.success}
      </div>
    );
  }
  return null;
}

export function CompanySettingsForm({ settings }: { settings: Record<string, string> }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    saveCompanySettingsAction as never,
    null,
  );

  return (
    <form action={formAction} className="space-y-4">
      <Feedback state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Display name" required className="sm:col-span-2">
          <Input name="company.name" defaultValue={settings["company.name"]} required />
        </Field>
        <Field label="Legal name">
          <Input name="company.legalName" defaultValue={settings["company.legalName"]} />
        </Field>
        <Field label="Tagline">
          <Input name="company.tagline" defaultValue={settings["company.tagline"]} />
        </Field>
        <Field label="VAT number">
          <Input name="company.vatNumber" defaultValue={settings["company.vatNumber"]} />
        </Field>
        <Field label="TIN">
          <Input name="company.tin" defaultValue={settings["company.tin"]} />
        </Field>
        <Field label="Address line 1" className="sm:col-span-2">
          <Input name="company.address1" defaultValue={settings["company.address1"]} />
        </Field>
        <Field label="Address line 2" className="sm:col-span-2">
          <Input name="company.address2" defaultValue={settings["company.address2"]} />
        </Field>
        <Field label="Phone 1">
          <Input name="company.phone1" defaultValue={settings["company.phone1"]} />
        </Field>
        <Field label="Phone 2">
          <Input name="company.phone2" defaultValue={settings["company.phone2"]} />
        </Field>
        <Field label="Fax">
          <Input name="company.fax" defaultValue={settings["company.fax"]} />
        </Field>
        <Field label="Email">
          <Input name="company.email" defaultValue={settings["company.email"]} />
        </Field>
        <Field label="Website">
          <Input name="company.website" defaultValue={settings["company.website"]} />
        </Field>
        <Field label="Logo path" hint="A file inside /public, e.g. /prokidtek-logo.png">
          <Input name="company.logoPath" defaultValue={settings["company.logoPath"]} />
        </Field>
        <Field label="Bank name">
          <Input name="company.bankName" defaultValue={settings["company.bankName"]} />
        </Field>
        <Field label="Bank account name">
          <Input name="company.bankAccountName" defaultValue={settings["company.bankAccountName"]} />
        </Field>
        <Field label="Bank account number">
          <Input name="company.bankAccount" defaultValue={settings["company.bankAccount"]} />
        </Field>
        <Field label="Signature name">
          <Input name="company.signatureName" defaultValue={settings["company.signatureName"]} />
        </Field>
        <Field label="Signature title">
          <Input name="company.signatureTitle" defaultValue={settings["company.signatureTitle"]} />
        </Field>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Save company details
      </Button>
    </form>
  );
}

export function ProformaSettingsForm({
  settings,
  tiers,
  reasons,
  brands,
  brandStrip,
}: {
  settings: Record<string, string>;
  tiers: { min: number; max: number; pct: number }[];
  reasons: string[];
  brands: { slug: string; name: string }[];
  brandStrip: string[];
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    saveProformaSettingsAction as never,
    null,
  );

  return (
    <form action={formAction} className="space-y-6">
      <Feedback state={state} />

      <div>
        <h3 className="mb-3 text-sm font-semibold text-slate-900">Reference numbering</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Prefix" hint="Printed before the number.">
            <Input name="prefix" defaultValue={settings["numbering.prefix"]} required />
          </Field>
          <Field
            label="Next number"
            hint="Must be higher than the highest number already issued."
          >
            <Input name="next" type="number" min={1} defaultValue={settings["numbering.next"]} required />
          </Field>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          The next proforma will be{" "}
          <span className="font-semibold text-slate-700">
            {settings["numbering.prefix"]}
            {settings["numbering.next"]}
          </span>
          .
        </p>
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-slate-900">Defaults</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Validity (days)">
            <Input name="validityDays" type="number" min={1} max={365} defaultValue={settings["proforma.validityDays"]} />
          </Field>
          <Field label="VAT rate (%)">
            <Input name="vatRate" type="number" min={0} max={100} step="0.01" defaultValue={settings["vat.rate"]} />
          </Field>
          <Field label="Follow-up after (days)">
            <Input name="reminderDays" type="number" min={1} defaultValue={settings["reminder.days"]} />
          </Field>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Default delivery terms">
            <Input name="deliveryTerms" defaultValue={settings["proforma.deliveryTerms"]} />
          </Field>
          <Field label="Default payment terms" hint="One bullet per line.">
            <Textarea name="paymentTerms" rows={3} defaultValue={settings["proforma.paymentTerms"]} />
          </Field>
        </div>
      </div>

      <div>
        <h3 className="mb-1 text-sm font-semibold text-slate-900">Bulk discount tiers</h3>
        <p className="mb-3 text-xs text-slate-500">
          Applied automatically by quantity; staff can override any line.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((index) => {
            const tier = tiers[index];
            return (
              <div key={index} className="rounded-lg border border-slate-200 p-3">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Tier {index + 1}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="label text-[10px]">Min qty</label>
                    <Input name={`tier${index + 1}_min`} type="number" min={1} defaultValue={tier?.min ?? ""} />
                  </div>
                  <div>
                    <label className="label text-[10px]">Max qty</label>
                    <Input name={`tier${index + 1}_max`} type="number" min={1} defaultValue={tier?.max ?? ""} />
                  </div>
                  <div>
                    <label className="label text-[10px]">Disc %</label>
                    <Input name={`tier${index + 1}_pct`} type="number" min={0} max={100} step="0.01" defaultValue={tier?.pct ?? ""} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="mb-1 text-sm font-semibold text-slate-900">Brand strip on the PDF</h3>
        <p className="mb-3 text-xs text-slate-500">
          Logos printed down the left margin. Only brands with a logo file are shown.
        </p>
        <div className="flex flex-wrap gap-3">
          {brands.map((brand) => (
            <label
              key={brand.slug}
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700"
            >
              <input
                type="checkbox"
                name="brandStrip"
                value={brand.slug}
                defaultChecked={brandStrip.includes(brand.slug)}
                className="h-4 w-4 rounded border-slate-300"
              />
              {brand.name}
            </label>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-slate-900">Loss reasons</h3>
        <Field label="One reason per line">
          <Textarea name="poReasons" rows={5} defaultValue={reasons.join("\n")} />
        </Field>
      </div>

      <div>
        <h3 className="mb-1 text-sm font-semibold text-slate-900">Purchase order contact</h3>
        <p className="mb-3 text-xs text-slate-500">
          Used in proforma emails, the client portal and the PDF footer.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="PO email">
            <Input name="poEmail" type="email" defaultValue={settings["po.email"]} />
          </Field>
          <Field label="PO phone numbers" hint="One number per line.">
            <Textarea name="poPhones" rows={3} defaultValue={settings["po.phones"]} />
          </Field>
        </div>
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-slate-900">Email template</h3>
        <div className="space-y-4">
          <Field
            label="Subject"
            hint="Variables: {{ref}}, {{date}}, {{validUntil}}, {{contact}}, {{portalUrl}}"
          >
            <Input name="subjectTemplate" defaultValue={settings["email.subjectTemplate"]} />
          </Field>
          <Field
            label="Body"
            hint="The purchase order email and phone numbers are added automatically below this message."
          >
            <Textarea name="bodyTemplate" rows={10} defaultValue={settings["email.bodyTemplate"]} />
          </Field>
        </div>
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Save proforma settings
      </Button>
    </form>
  );
}

export function TestEmailForm({ smtpReady }: { smtpReady: boolean }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    sendTestEmailAction as never,
    null,
  );

  return (
    <form action={formAction} className="space-y-3">
      <Feedback state={state} />
      <p className="text-xs text-slate-500">
        SMTP:{" "}
        {smtpReady ? (
          <span className="font-semibold text-emerald-700">configured</span>
        ) : (
          <span className="font-semibold text-red-600">not configured</span>
        )}{" "}
        — set SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS in the server environment.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[220px] flex-1">
          <Field label="Send a test message to">
            <Input name="to" type="email" placeholder="you@prokidtek.com" />
          </Field>
        </div>
        <Button type="submit" variant="secondary" disabled={pending || !smtpReady}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
          Send test
        </Button>
      </div>
    </form>
  );
}
