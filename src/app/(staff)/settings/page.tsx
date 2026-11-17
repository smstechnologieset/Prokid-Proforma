import Link from "next/link";
import { Building2, FileText, Hash, Mail } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import {
  getSettings,
  getDiscountTiers,
  getLossReasons,
  settingJson,
} from "@/lib/settings";
import { smtpConfigured } from "@/lib/email";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import {
  CompanySettingsForm,
  ProformaSettingsForm,
  TestEmailForm,
} from "@/components/settings/SettingsForms";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireAdmin();
  const settings = await getSettings();
  const tiers = getDiscountTiers(settings);
  const reasons = getLossReasons(settings);
  const brandStrip = settingJson<string[]>(settings, "brand.strip", []);

  const [brands, latestProforma, latestEmail] = await Promise.all([
    prisma.brand.findMany({
      where: { logoPath: { not: null } },
      orderBy: { sortOrder: "asc" },
      select: { slug: true, name: true },
    }),
    prisma.proforma.findFirst({ orderBy: { sequence: "desc" }, select: { refNumber: true, sequence: true } }),
    prisma.emailLog.findFirst({ orderBy: { createdAt: "desc" } }),
  ]);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Settings"
        description="Company details, numbering, VAT, discounts and email."
        actions={
          <Link
            href="/settings/users"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Staff accounts
          </Link>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <div className="card flex items-start gap-3 p-4">
          <div className="rounded-lg bg-brand-50 p-2 text-brand-600">
            <Hash className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Next reference</p>
            <p className="mt-1 text-lg font-bold text-slate-900">
              {settings["numbering.prefix"]}
              {settings["numbering.next"]}
            </p>
            <p className="text-[11px] text-slate-500">
              Last issued: {latestProforma?.refNumber ?? "none"}
            </p>
          </div>
        </div>
        <div className="card flex items-start gap-3 p-4">
          <div className="rounded-lg bg-brand-50 p-2 text-brand-600">
            <FileText className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Defaults</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {settings["proforma.validityDays"]} days · VAT {settings["vat.rate"]}%
            </p>
            <p className="text-[11px] text-slate-500">
              {tiers.length} discount tier{tiers.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        <div className="card flex items-start gap-3 p-4">
          <div className="rounded-lg bg-brand-50 p-2 text-brand-600">
            <Mail className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Email</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {smtpConfigured() ? "Connected" : "Not configured"}
            </p>
            <p className="text-[11px] text-slate-500">
              {latestEmail ? `Last: ${formatDateTime(latestEmail.createdAt)}` : "No emails sent yet"}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-5">
        <Card>
          <CardHeader
            title="Company details"
            description="These print on every proforma header and footer."
            action={<Building2 className="h-4 w-4 text-slate-400" />}
          />
          <div className="p-4">
            <CompanySettingsForm settings={settings} />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Proforma behaviour"
            description="Numbering, VAT, bulk discounts, loss reasons and email copy."
          />
          <div className="p-4">
            <ProformaSettingsForm
              settings={settings}
              tiers={tiers}
              reasons={reasons}
              brands={brands}
              brandStrip={brandStrip}
            />
          </div>
        </Card>

        <Card>
          <CardHeader title="Email delivery" description="Send a test to confirm SMTP works." />
          <div className="p-4">
            <TestEmailForm smtpReady={smtpConfigured()} />
          </div>
        </Card>
      </div>
    </div>
  );
}
