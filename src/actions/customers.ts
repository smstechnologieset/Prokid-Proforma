"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireStaff, getSessionUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { getSettings } from "@/lib/settings";
import { appUrl, inviteEmail, sendMail, smtpConfigured } from "@/lib/email";

const customerSchema = z.object({
  name: z.string().trim().min(2, "Customer name is required"),
  city: z.string().trim().optional().default(""),
  address: z.string().trim().optional().default(""),
  phone: z.string().trim().optional().default(""),
  email: z.string().trim().email("Enter a valid email").or(z.literal("")).optional().default(""),
  tin: z.string().trim().optional().default(""),
  notes: z.string().trim().optional().default(""),
});

function readCustomer(form: FormData) {
  return customerSchema.safeParse({
    name: form.get("name"),
    city: form.get("city"),
    address: form.get("address"),
    phone: form.get("phone"),
    email: form.get("email"),
    tin: form.get("tin"),
    notes: form.get("notes"),
  });
}

export type QuickCustomerResult = { ok: true; id: string; name: string } | { ok: false; error: string };

export async function quickCreateCustomer(input: {
  name: string;
  city?: string;
  address?: string;
  phone?: string;
  email?: string;
  tin?: string;
}): Promise<QuickCustomerResult> {
  const user = await getSessionUser();
  if (!user || user.role === "CLIENT") return { ok: false, error: "Not authorised." };

  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid customer details." };
  }

  const existing = await prisma.customer.findFirst({
    where: { name: { equals: parsed.data.name } },
    select: { id: true, name: true },
  });
  if (existing) {
    return { ok: false, error: `A customer named "${existing.name}" already exists.` };
  }

  const customer = await prisma.customer.create({
    data: { ...parsed.data, createdById: user.id },
    select: { id: true, name: true },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "CUSTOMER",
    entityId: customer.id,
    action: "CREATED",
    detail: customer.name,
  });

  revalidatePath("/customers");
  return { ok: true, id: customer.id, name: customer.name };
}

export async function createCustomerAction(_prev: unknown, formData: FormData) {
  const user = await requireStaff();
  const parsed = readCustomer(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please check the customer details." };
  }

  const customer = await prisma.customer.create({
    data: { ...parsed.data, createdById: user.id },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "CUSTOMER",
    entityId: customer.id,
    action: "CREATED",
    detail: customer.name,
  });

  revalidatePath("/customers");
  redirect(`/customers/${customer.id}`);
}

export async function updateCustomerAction(_prev: unknown, formData: FormData) {
  const user = await requireStaff();
  const id = String(formData.get("id") || "");
  const parsed = readCustomer(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please check the customer details." };
  }

  await prisma.customer.update({ where: { id }, data: parsed.data });
  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "CUSTOMER",
    entityId: id,
    action: "UPDATED",
    detail: parsed.data.name,
  });

  revalidatePath(`/customers/${id}`);
  revalidatePath("/customers");
  return { success: "Customer updated." };
}

export async function toggleCustomerActiveAction(formData: FormData) {
  const user = await requireStaff();
  const id = String(formData.get("id") || "");
  const customer = await prisma.customer.findUnique({ where: { id } });
  if (!customer) return;

  await prisma.customer.update({ where: { id }, data: { active: !customer.active } });
  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "CUSTOMER",
    entityId: id,
    action: customer.active ? "ARCHIVED" : "RESTORED",
    detail: customer.name,
  });
  revalidatePath(`/customers/${id}`);
  revalidatePath("/customers");
}

export async function inviteClientUserAction(_prev: unknown, formData: FormData) {
  const staff = await requireStaff();
  const customerId = String(formData.get("customerId") || "");
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();

  if (!name) return { error: "Contact name is required." };
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter a valid email address." };

  const customer = await prisma.customer.findUnique({ where: { id: customerId } });
  if (!customer) return { error: "Customer not found." };

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && existing.role !== "CLIENT") {
    return { error: "That email belongs to a staff account." };
  }
  if (existing && existing.customerId !== customerId) {
    return { error: "That email is already linked to another customer." };
  }

  const token = existing?.inviteToken ?? randomBytes(24).toString("hex");
  const expires = new Date(Date.now() + 14 * 86_400_000);

  const user = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: { name, inviteToken: token, inviteExpiresAt: expires, active: true },
      })
    : await prisma.user.create({
        data: {
          name,
          email,
          role: "CLIENT",
          customerId,
          inviteToken: token,
          inviteExpiresAt: expires,
          active: true,
        },
      });

  const settings = await getSettings();
  const inviteUrl = appUrl(`/accept-invite?token=${token}`);
  let emailed = false;
  let emailError = "";

  if (smtpConfigured()) {
    try {
      const template = inviteEmail({ name, company: customer.name, inviteUrl, settings });
      await sendMail({ to: email, subject: template.subject, text: template.text });
      emailed = true;
    } catch (error: any) {
      emailError = error?.message ?? "Could not send the invite email.";
    }
  }

  if (!customer.email) {
    await prisma.customer.update({ where: { id: customerId }, data: { email } });
  }

  await logActivity({
    actorId: staff.id,
    actorName: staff.name,
    entityType: "USER",
    entityId: user.id,
    action: "CLIENT_INVITED",
    detail: `${name} <${email}>`,
  });

  revalidatePath(`/customers/${customerId}`);
  return {
    success: emailed
      ? `Invite emailed to ${email}.`
      : "Contact added. Email is not configured, so share the invite link manually.",
    inviteUrl,
    emailError,
  };
}

export async function resendInviteAction(userId: string) {
  const staff = await requireStaff();
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { customer: true } });
  if (!user || user.role !== "CLIENT") return { error: "Contact not found." };

  const token = randomBytes(24).toString("hex");
  await prisma.user.update({
    where: { id: userId },
    data: { inviteToken: token, inviteExpiresAt: new Date(Date.now() + 14 * 86_400_000) },
  });

  const inviteUrl = appUrl(`/accept-invite?token=${token}`);
  const settings = await getSettings();
  let emailed = false;
  if (smtpConfigured()) {
    try {
      const template = inviteEmail({
        name: user.name,
        company: user.customer?.name ?? "your organisation",
        inviteUrl,
        settings,
      });
      await sendMail({ to: user.email, subject: template.subject, text: template.text });
      emailed = true;
    } catch {
      /* surfaced through inviteUrl below */
    }
  }

  await logActivity({
    actorId: staff.id,
    actorName: staff.name,
    entityType: "USER",
    entityId: user.id,
    action: "INVITE_RESENT",
    detail: user.email,
  });

  revalidatePath(`/customers/${user.customerId}`);
  return { success: emailed ? "Invite email resent." : "New invite link generated.", inviteUrl };
}

export async function deleteClientUserAction(userId: string): Promise<{
  error?: string;
  success?: string;
}> {
  const staff = await requireStaff();
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.role !== "CLIENT") return { error: "Portal contact not found." };

  await prisma.user.delete({ where: { id: userId } });
  await logActivity({
    actorId: staff.id,
    actorName: staff.name,
    entityType: "USER",
    entityId: userId,
    action: "CLIENT_DELETED",
    detail: `${user.name} <${user.email}>`,
  });

  if (user.customerId) revalidatePath(`/customers/${user.customerId}`);
  return { success: `${user.name} was deleted.` };
}

export async function setClientUserActiveAction(formData: FormData) {
  const staff = await requireStaff();
  const userId = String(formData.get("userId") || "");
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.role !== "CLIENT") return;

  await prisma.user.update({ where: { id: userId }, data: { active: !user.active } });
  await logActivity({
    actorId: staff.id,
    actorName: staff.name,
    entityType: "USER",
    entityId: userId,
    action: user.active ? "CLIENT_DISABLED" : "CLIENT_ENABLED",
    detail: user.email,
  });
  revalidatePath(`/customers/${user.customerId}`);
}
