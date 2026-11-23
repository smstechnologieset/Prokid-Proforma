"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { getSettings, setSettings } from "@/lib/settings";
import { sendMail, smtpConfigured } from "@/lib/email";

const COMPANY_KEYS = [
  "company.name",
  "company.legalName",
  "company.tagline",
  "company.vatNumber",
  "company.tin",
  "company.address1",
  "company.address2",
  "company.phone1",
  "company.phone2",
  "company.fax",
  "company.email",
  "company.website",
  "company.bankName",
  "company.bankAccountName",
  "company.bankAccount",
  "company.signatureName",
  "company.signatureTitle",
  "company.logoPath",
];

export async function saveCompanySettingsAction(_prev: unknown, formData: FormData) {
  const admin = await requireAdmin();
  const values: Record<string, string> = {};
  for (const key of COMPANY_KEYS) {
    values[key] = String(formData.get(key) || "").trim();
  }
  if (!values["company.name"]) return { error: "Company name is required." };

  await setSettings(values);
  await logActivity({
    actorId: admin.id,
    actorName: admin.name,
    entityType: "SETTINGS",
    entityId: "company",
    action: "UPDATED",
  });

  revalidatePath("/settings");
  return { success: "Company details saved." };
}

export async function saveProformaSettingsAction(_prev: unknown, formData: FormData) {
  const admin = await requireAdmin();
  const settings = await getSettings();

  const prefix = String(formData.get("prefix") || "").trim();
  const next = parseInt(String(formData.get("next") || "1"), 10);
  const validityDays = parseInt(String(formData.get("validityDays") || "30"), 10);
  const vatRate = Number(String(formData.get("vatRate") || "15"));
  const reminderDays = parseInt(String(formData.get("reminderDays") || "7"), 10);

  if (!prefix) return { error: "Reference prefix is required." };
  if (!Number.isFinite(next) || next < 1) return { error: "Next number must be a positive integer." };
  if (!Number.isFinite(validityDays) || validityDays < 1 || validityDays > 365) {
    return { error: "Validity must be between 1 and 365 days." };
  }
  if (!Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100) {
    return { error: "VAT rate must be between 0 and 100." };
  }

  const highest = await prisma.proforma.findFirst({
    orderBy: { sequence: "desc" },
    select: { sequence: true, refNumber: true },
  });
  if (highest && next <= highest.sequence) {
    return {
      error: `Next number (${next}) must be higher than the highest issued number (${highest.sequence} — ${highest.refNumber}).`,
    };
  }

  const tiers: { min: number; max: number; pct: number }[] = [];
  for (let i = 1; i <= 3; i++) {
    const min = parseInt(String(formData.get(`tier${i}_min`) || ""), 10);
    const max = parseInt(String(formData.get(`tier${i}_max`) || ""), 10);
    const pct = Number(String(formData.get(`tier${i}_pct`) || ""));
    if (Number.isFinite(min) && Number.isFinite(max) && min > 0 && max >= min && pct > 0) {
      tiers.push({ min, max, pct });
    }
  }

  const reasons = String(formData.get("poReasons") || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const brandStrip = formData.getAll("brandStrip").map(String);
  const poEmail = String(formData.get("poEmail") || "prokidtek1@gmail.com").trim();
  const poPhones = String(formData.get("poPhones") || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
  if (poEmail && !/^\S+@\S+\.\S+$/.test(poEmail)) {
    return { error: "Enter a valid purchase order email address." };
  }

  await setSettings({
    "numbering.prefix": prefix,
    "numbering.next": String(next),
    "proforma.validityDays": String(validityDays),
    "vat.rate": String(vatRate),
    "reminder.days": String(reminderDays),
    "proforma.deliveryTerms": String(formData.get("deliveryTerms") || "").trim(),
    "proforma.paymentTerms": String(formData.get("paymentTerms") || "").trim(),
    "discount.tiers": JSON.stringify(tiers),
    "po.reasons": JSON.stringify(reasons),
    "brand.strip": JSON.stringify(brandStrip),
    "po.email": poEmail,
    "po.phones": poPhones,
    "email.subjectTemplate": String(formData.get("subjectTemplate") || "").trim(),
    "email.bodyTemplate": String(formData.get("bodyTemplate") || "").replace(/\r\n/g, "\n"),
  });

  await logActivity({
    actorId: admin.id,
    actorName: admin.name,
    entityType: "SETTINGS",
    entityId: "proforma",
    action: "UPDATED",
    detail: `next ${prefix}${next}, validity ${validityDays}d, VAT ${vatRate}%`,
  });

  revalidatePath("/settings");
  revalidatePath("/proformas/new");
  return { success: `Settings saved. Next reference will be ${prefix}${next}.` };
}

export async function sendTestEmailAction(_prev: unknown, formData: FormData) {
  await requireAdmin();
  const to = String(formData.get("to") || "").trim();
  if (!to) return { error: "Enter a recipient email." };
  if (!smtpConfigured()) {
    return { error: "SMTP is not configured. Set SMTP_HOST, SMTP_USER and SMTP_PASS first." };
  }
  try {
    await sendMail({
      to,
      subject: "ProKidTek Proforma — test email",
      text: "This is a test message from your Proforma system. If you received it, email sending works.",
    });
    return { success: `Test email sent to ${to}.` };
  } catch (error: any) {
    return { error: error?.message ?? "Could not send test email." };
  }
}
