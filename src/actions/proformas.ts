"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin, requireStaff, getSessionUser } from "@/lib/auth";
import { logActivity, logProformaEvent } from "@/lib/activity";
import { computeTotals, createProformaRecord, isEditable, type VatMode } from "@/lib/proforma";
import { getSettings, settingNumber } from "@/lib/settings";
import { companyFromSettings, customerSnapshot } from "@/lib/company";
import { appUrl, renderTemplate, sendMail, smtpConfigured } from "@/lib/email";
import { buildPdfInput } from "@/lib/pdf/load";
import { renderProformaPdf } from "@/lib/pdf/render";

const itemSchema = z.object({
  productId: z.string().nullish(),
  brandName: z.string().nullish(),
  description: z.string().trim().min(1, "Each line needs a description"),
  specsText: z.string().nullish(),
  specsJson: z.string().nullish(),
  qty: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  unitPrice: z.coerce.number().min(0),
  discountPct: z.coerce.number().min(0).max(100),
  discountSource: z.enum(["AUTO", "MANUAL", "NONE"]).nullish(),
});

const inputSchema = z.object({
  id: z.string().optional(),
  customerId: z.string().min(1, "Choose a customer"),
  issueDate: z.string().min(1),
  validUntil: z.string().min(1),
  vatMode: z.enum(["INCLUSIVE", "EXCLUSIVE", "NONE"]),
  proformaDiscountType: z.enum(["NONE", "PERCENT", "AMOUNT"]).optional(),
  proformaDiscountValue: z.coerce.number().min(0).optional(),
  currency: z.string().default("ETB"),
  deliveryTerms: z.string().optional(),
  paymentTerms: z.string().optional(),
  notes: z.string().optional(),
  items: z.array(itemSchema).min(1, "Add at least one line item"),
});

export type ProformaInput = z.input<typeof inputSchema>;
export type SaveResult = { ok: true; id: string; refNumber: string } | { ok: false; error: string };

export async function saveProformaAction(input: ProformaInput): Promise<SaveResult> {
  const user = await getSessionUser();
  if (!user || user.role === "CLIENT") return { ok: false, error: "Not authorised." };

  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the proforma." };
  }
  const data = parsed.data;

  const customer = await prisma.customer.findUnique({ where: { id: data.customerId } });
  if (!customer) return { ok: false, error: "Customer not found." };

  const settings = await getSettings();
  const vatRate = settingNumber(settings, "vat.rate", 15);
  const totals = computeTotals(data.items, {
    vatMode: data.vatMode as VatMode,
    vatRate,
    proformaDiscountType:
      data.proformaDiscountType === "NONE" ? null : data.proformaDiscountType ?? null,
    proformaDiscountValue: data.proformaDiscountValue ?? 0,
  });

  const items = data.items.map((item, index) => ({
    productId: item.productId || null,
    brandName: item.brandName || null,
    description: item.description.trim(),
    specsText: item.specsText?.trim() || null,
    specsJson: item.specsJson || null,
    qty: item.qty,
    unitPrice: item.unitPrice,
    discountPct: item.discountPct,
    discountSource: item.discountSource || "NONE",
    lineGross: totals.lines[index].lineGross,
    lineTotal: totals.lines[index].lineTotal,
  }));

  const companySnapshot = JSON.stringify(companyFromSettings(settings));
  const customerSnapJson = JSON.stringify(customerSnapshot(customer));

  if (data.id) {
    const existing = await prisma.proforma.findUnique({ where: { id: data.id } });
    if (!existing) return { ok: false, error: "Proforma not found." };
    if (!isEditable(existing.status)) {
      return { ok: false, error: "Only draft proformas can be edited." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.proformaItem.deleteMany({ where: { proformaId: existing.id } });
      await tx.proforma.update({
        where: { id: existing.id },
        data: {
          customerId: data.customerId,
          issueDate: new Date(data.issueDate),
          validUntil: new Date(data.validUntil),
          vatMode: data.vatMode,
          vatRate,
          currency: data.currency || "ETB",
          proformaDiscountType:
            data.proformaDiscountType === "NONE" ? null : data.proformaDiscountType ?? null,
          proformaDiscountValue: data.proformaDiscountValue ?? null,
          deliveryTerms: data.deliveryTerms?.trim() || null,
          paymentTerms: data.paymentTerms?.trim() || null,
          notes: data.notes?.trim() || null,
          companySnapshot,
          customerSnapshot: customerSnapJson,
          subtotal: totals.subtotal,
          discountTotal: totals.discountTotal,
          vatAmount: totals.vatAmount,
          total: totals.total,
          items: { create: items.map((item, index) => ({ ...item, lineNo: index + 1 })) },
          events: {
            create: {
              type: "UPDATED",
              actorId: user.id,
              actorName: user.name,
              message: "Draft updated",
            },
          },
        },
      });
    });

    await logActivity({
      actorId: user.id,
      actorName: user.name,
      entityType: "PROFORMA",
      entityId: existing.id,
      action: "UPDATED",
      detail: existing.refNumber,
    });

    revalidatePath("/proformas");
    revalidatePath(`/proformas/${existing.id}`);
    return { ok: true, id: existing.id, refNumber: existing.refNumber };
  }

  const created = await createProformaRecord({
    customerId: data.customerId,
    createdById: user.id,
    issueDate: new Date(data.issueDate),
    validUntil: new Date(data.validUntil),
    vatMode: data.vatMode as VatMode,
    vatRate,
    currency: data.currency || "ETB",
    proformaDiscountType:
      data.proformaDiscountType === "NONE" ? null : data.proformaDiscountType ?? null,
    proformaDiscountValue: data.proformaDiscountValue ?? null,
    deliveryTerms: data.deliveryTerms?.trim() || null,
    paymentTerms: data.paymentTerms?.trim() || null,
    notes: data.notes?.trim() || null,
    items,
    totals,
  });

  await prisma.proforma.update({
    where: { id: created.id },
    data: { companySnapshot, customerSnapshot: customerSnapJson },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "PROFORMA",
    entityId: created.id,
    action: "CREATED",
    detail: created.refNumber,
  });

  revalidatePath("/proformas");
  revalidatePath("/dashboard");
  return { ok: true, id: created.id, refNumber: created.refNumber };
}

async function loadForStaff(id: string) {
  const user = await getSessionUser();
  if (!user || user.role === "CLIENT") return { user: null, proforma: null };
  const proforma = await prisma.proforma.findUnique({
    where: { id },
    include: { customer: true, items: true },
  });
  return { user, proforma };
}

export async function sendProformaAction(
  proformaId: string,
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const user = await getSessionUser();
  if (!user || user.role === "CLIENT") return { ok: false, error: "Not authorised." };

  const built = await buildPdfInput(proformaId);
  if (!built) return { ok: false, error: "Proforma not found." };
  const { proforma, input } = built;

  if (!["DRAFT", "SENT", "VIEWED"].includes(proforma.status)) {
    return { ok: false, error: `This proforma is ${proforma.status.toLowerCase()} and cannot be sent.` };
  }
  if (!smtpConfigured()) {
    return {
      ok: false,
      error:
        "Email is not configured. Add SMTP details on the server, or download the PDF and send it manually.",
    };
  }

  const contact = await prisma.user.findFirst({
    where: { customerId: proforma.customerId, role: "CLIENT", active: true },
    orderBy: { createdAt: "asc" },
  });
  const toEmail = proforma.customer.email || contact?.email;
  if (!toEmail) {
    return { ok: false, error: "This customer has no email address. Add one on the customer page." };
  }

  const settings = await getSettings();
  const vars = {
    ref: proforma.refNumber,
    date: proforma.issueDate.toLocaleDateString("en-GB"),
    validUntil: proforma.validUntil.toLocaleDateString("en-GB"),
    contact: contact?.name || proforma.customer.name,
    portalUrl: appUrl("/portal"),
    signatureName: settings["company.signatureName"] || "",
    signatureTitle: settings["company.signatureTitle"] || "",
  };

  const subject = renderTemplate(
    settings["email.subjectTemplate"] || "Proforma {{ref}} from ProKidTek",
    vars,
  );
  const bodyTemplate = (settings["email.bodyTemplate"] || "").replace(
    /\s+for\s+\{\{total\}\}/gi,
    "",
  );
  let body = renderTemplate(bodyTemplate, vars);

  if (contact?.inviteToken) {
    body += `\n\nSet up your client portal password: ${appUrl(`/accept-invite?token=${contact.inviteToken}`)}`;
  }

  const poEmail = settings["po.email"] || "prokidtek1@gmail.com";
  const poPhones = (settings["po.phones"] || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  body += `\n\nTo send your purchase order, reply to this email or email ${poEmail}.`;
  if (poPhones.length) {
    body += `\nOr call:\n${poPhones.join("\n")}`;
  }

  try {
    const pdf = await renderProformaPdf(input);
    await sendMail({
      to: toEmail,
      subject,
      text: body,
      replyTo: poEmail,
      attachments: [
        { filename: `${proforma.refNumber.replace(/[^\w.-]+/g, "-")}.pdf`, content: pdf, contentType: "application/pdf" },
      ],
    });
  } catch (error: any) {
    await prisma.emailLog.create({
      data: {
        proformaId,
        toEmail,
        subject,
        status: "FAILED",
        error: String(error?.message ?? error),
        sentById: user.id,
      },
    });
    return { ok: false, error: `Could not send email: ${error?.message ?? error}` };
  }

  await prisma.emailLog.create({
    data: { proformaId, toEmail, subject, status: "SENT", sentById: user.id },
  });

  await prisma.proforma.update({
    where: { id: proformaId },
    data: {
      status: proforma.status === "DRAFT" ? "SENT" : proforma.status,
      sentAt: proforma.sentAt ?? new Date(),
      locked: true,
    },
  });

  await logProformaEvent({
    proformaId,
    type: proforma.status === "DRAFT" ? "SENT" : "RESENT",
    actorId: user.id,
    actorName: user.name,
    message: `Emailed to ${toEmail}`,
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "PROFORMA",
    entityId: proformaId,
    action: "EMAILED",
    detail: `${proforma.refNumber} → ${toEmail}`,
  });

  revalidatePath(`/proformas/${proformaId}`);
  revalidatePath("/proformas");
  return { ok: true, message: `Sent to ${toEmail}.` };
}

export async function markSentManuallyAction(formData: FormData) {
  const user = await requireStaff();
  const id = String(formData.get("id") || "");
  const proforma = await prisma.proforma.findUnique({ where: { id } });
  if (!proforma || !["DRAFT", "SENT", "VIEWED"].includes(proforma.status)) return;

  await prisma.proforma.update({
    where: { id },
    data: {
      status: proforma.status === "DRAFT" ? "SENT" : proforma.status,
      sentAt: proforma.sentAt ?? new Date(),
      locked: true,
    },
  });
  await logProformaEvent({
    proformaId: id,
    type: "SENT_MANUAL",
    actorId: user.id,
    actorName: user.name,
    message: "Marked as sent manually",
  });
  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "PROFORMA",
    entityId: id,
    action: "MARKED_SENT",
    detail: proforma.refNumber,
  });

  revalidatePath(`/proformas/${id}`);
  revalidatePath("/proformas");
}

export async function markPoReceivedAction(formData: FormData) {
  const user = await requireStaff();
  const id = String(formData.get("id") || "");
  const poNumber = String(formData.get("poNumber") || "").trim();
  const poDate = String(formData.get("poDate") || "");
  const poAmount = String(formData.get("poAmount") || "");
  const poNotes = String(formData.get("poNotes") || "").trim();

  if (!poNumber) return { error: "Enter the purchase order number." };

  const proforma = await prisma.proforma.findUnique({ where: { id } });
  if (!proforma) return { error: "Proforma not found." };

  await prisma.proforma.update({
    where: { id },
    data: {
      status: "PO_RECEIVED",
      poNumber,
      poDate: poDate ? new Date(poDate) : new Date(),
      poAmount: poAmount ? Number(poAmount.replace(/[^\d.-]/g, "")) : null,
      poNotes: poNotes || null,
      closedAt: new Date(),
      lossReason: null,
      lossNote: null,
    },
  });

  await logProformaEvent({
    proformaId: id,
    type: "PO_RECEIVED",
    actorId: user.id,
    actorName: user.name,
    message: `PO ${poNumber}${poNotes ? ` — ${poNotes}` : ""}`,
  });
  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "PROFORMA",
    entityId: id,
    action: "PO_RECEIVED",
    detail: proforma.refNumber,
  });

  revalidatePath(`/proformas/${id}`);
  revalidatePath("/proformas");
  revalidatePath("/dashboard");
  return { success: "Purchase order recorded." };
}

export async function markNoPoAction(formData: FormData) {
  const user = await requireStaff();
  const id = String(formData.get("id") || "");
  const reason = String(formData.get("lossReason") || "").trim();
  const note = String(formData.get("lossNote") || "").trim();

  if (!reason) return { error: "Select a reason." };

  const proforma = await prisma.proforma.findUnique({ where: { id } });
  if (!proforma) return { error: "Proforma not found." };

  await prisma.proforma.update({
    where: { id },
    data: {
      status: "NO_PO",
      lossReason: reason,
      lossNote: note || null,
      closedAt: new Date(),
    },
  });

  await logProformaEvent({
    proformaId: id,
    type: "NO_PO",
    actorId: user.id,
    actorName: user.name,
    message: reason + (note ? ` — ${note}` : ""),
  });
  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "PROFORMA",
    entityId: id,
    action: "NO_PO",
    detail: `${proforma.refNumber}: ${reason}`,
  });

  revalidatePath(`/proformas/${id}`);
  revalidatePath("/proformas");
  revalidatePath("/dashboard");
  return { success: "Outcome recorded." };
}

export async function markCompletedAction(formData: FormData) {
  const user = await requireStaff();
  const id = String(formData.get("id") || "");
  const proforma = await prisma.proforma.findUnique({ where: { id } });
  if (!proforma || proforma.status !== "PO_RECEIVED") return;

  await prisma.proforma.update({ where: { id }, data: { status: "COMPLETED" } });
  await logProformaEvent({
    proformaId: id,
    type: "COMPLETED",
    actorId: user.id,
    actorName: user.name,
    message: "Marked as completed",
  });
  revalidatePath(`/proformas/${id}`);
  revalidatePath("/proformas");
}

export async function cancelProformaAction(formData: FormData) {
  const user = await requireStaff();
  const id = String(formData.get("id") || "");
  const proforma = await prisma.proforma.findUnique({ where: { id } });
  if (!proforma || ["COMPLETED", "CANCELLED"].includes(proforma.status)) return;

  await prisma.proforma.update({
    where: { id },
    data: { status: "CANCELLED", closedAt: new Date() },
  });
  await logProformaEvent({
    proformaId: id,
    type: "CANCELLED",
    actorId: user.id,
    actorName: user.name,
  });
  revalidatePath(`/proformas/${id}`);
  revalidatePath("/proformas");
}

export async function deleteDraftAction(formData: FormData) {
  const user = await requireStaff();
  const id = String(formData.get("id") || "");
  const proforma = await prisma.proforma.findUnique({ where: { id } });
  if (!proforma || proforma.status !== "DRAFT") return;

  await prisma.proforma.delete({ where: { id } });
  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "PROFORMA",
    entityId: id,
    action: "DELETED_DRAFT",
    detail: proforma.refNumber,
  });

  revalidatePath("/proformas");
  redirect("/proformas");
}

export async function renumberProformaAction(
  _prev: unknown,
  formData: FormData,
): Promise<{ error?: string; success?: string }> {
  const admin = await requireAdmin();
  const id = String(formData.get("id") || "");
  const newRef = String(formData.get("refNumber") || "").trim();

  if (!newRef) return { error: "Enter a reference number." };

  const proforma = await prisma.proforma.findUnique({ where: { id } });
  if (!proforma) return { error: "Proforma not found." };
  if (proforma.status !== "DRAFT") {
    return { error: "Only draft proformas can be renumbered. Sent proformas are locked." };
  }

  const existing = await prisma.proforma.findUnique({ where: { refNumber: newRef } });
  if (existing && existing.id !== id) return { error: "That reference number is already in use." };

  const settings = await getSettings();
  const prefix = settings["numbering.prefix"] ?? "";
  const digits = newRef.replace(prefix, "");
  const sequence = parseInt(digits.replace(/\D/g, ""), 10);
  if (!Number.isFinite(sequence) || sequence < 1) {
    return { error: "The reference must contain a number, e.g. PRO-KID/91981." };
  }

  await prisma.proforma.update({
    where: { id },
    data: { refNumber: newRef, sequence },
  });

  const nextSetting = parseInt(settings["numbering.next"] ?? "1", 10) || 1;
  if (sequence >= nextSetting) {
    await prisma.setting.update({
      where: { key: "numbering.next" },
      data: { value: String(sequence + 1) },
    });
  }

  await logProformaEvent({
    proformaId: id,
    type: "RENUMBERED",
    actorId: admin.id,
    actorName: admin.name,
    message: `Renumbered from ${proforma.refNumber} to ${newRef}`,
  });
  await logActivity({
    actorId: admin.id,
    actorName: admin.name,
    entityType: "PROFORMA",
    entityId: id,
    action: "RENUMBERED",
    detail: `${proforma.refNumber} → ${newRef}`,
  });

  revalidatePath(`/proformas/${id}`);
  revalidatePath("/proformas");
  return { success: `Reference changed to ${newRef}.` };
}
