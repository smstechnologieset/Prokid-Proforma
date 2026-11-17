"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { getSettings } from "@/lib/settings";
import { appUrl, inviteEmail, sendMail, smtpConfigured } from "@/lib/email";

const staffSchema = z.object({
  name: z.string().trim().min(2, "Name is required"),
  email: z.string().trim().email("Enter a valid email"),
  role: z.enum(["ADMIN", "SALES"]),
});

export async function createStaffAction(_prev: unknown, formData: FormData) {
  const admin = await requireAdmin();
  const parsed = staffSchema.safeParse({
    name: formData.get("name"),
    email: String(formData.get("email") || "").toLowerCase(),
    role: formData.get("role"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the details." };
  }

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) return { error: "A user with that email already exists." };

  const token = randomBytes(24).toString("hex");
  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      role: parsed.data.role,
      inviteToken: token,
      inviteExpiresAt: new Date(Date.now() + 14 * 86_400_000),
    },
  });

  const settings = await getSettings();
  const inviteUrl = appUrl(`/accept-invite?token=${token}`);
  let emailed = false;

  if (smtpConfigured()) {
    try {
      const template = inviteEmail({
        name: user.name,
        company: settings["company.name"] || "ProKidTek",
        inviteUrl,
        settings,
      });
      await sendMail({ to: user.email, subject: template.subject, text: template.text });
      emailed = true;
    } catch {
      /* invite link returned below */
    }
  }

  await logActivity({
    actorId: admin.id,
    actorName: admin.name,
    entityType: "USER",
    entityId: user.id,
    action: "STAFF_CREATED",
    detail: `${user.name} <${user.email}> (${user.role})`,
  });

  revalidatePath("/settings/users");
  return {
    success: emailed
      ? `Invite emailed to ${user.email}.`
      : "Staff member created. Email is not configured — share the invite link below.",
    inviteUrl,
  };
}

export async function setUserActiveAction(formData: FormData) {
  const admin = await requireAdmin();
  const userId = String(formData.get("userId") || "");
  if (userId === admin.id) return;

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;

  await prisma.user.update({ where: { id: userId }, data: { active: !user.active } });
  await logActivity({
    actorId: admin.id,
    actorName: admin.name,
    entityType: "USER",
    entityId: userId,
    action: user.active ? "USER_DISABLED" : "USER_ENABLED",
    detail: user.email,
  });
  revalidatePath("/settings/users");
}

export async function changeUserRoleAction(formData: FormData) {
  const admin = await requireAdmin();
  const userId = String(formData.get("userId") || "");
  const role = String(formData.get("role") || "");
  if (!["ADMIN", "SALES"].includes(role)) return;
  if (userId === admin.id) return;

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.role === "CLIENT") return;

  await prisma.user.update({ where: { id: userId }, data: { role } });
  await logActivity({
    actorId: admin.id,
    actorName: admin.name,
    entityType: "USER",
    entityId: userId,
    action: "ROLE_CHANGED",
    detail: `${user.email} → ${role}`,
  });
  revalidatePath("/settings/users");
}

export async function resetUserInviteAction(userId: string) {
  const admin = await requireAdmin();
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { error: "User not found." };

  const token = randomBytes(24).toString("hex");
  await prisma.user.update({
    where: { id: userId },
    data: {
      inviteToken: token,
      inviteExpiresAt: new Date(Date.now() + 14 * 86_400_000),
      passwordHash: user.role === "CLIENT" ? user.passwordHash : null,
    },
  });

  const inviteUrl = appUrl(`/accept-invite?token=${token}`);
  const settings = await getSettings();
  let emailed = false;
  if (smtpConfigured()) {
    try {
      const template = inviteEmail({
        name: user.name,
        company: settings["company.name"] || "ProKidTek",
        inviteUrl,
        settings,
      });
      await sendMail({ to: user.email, subject: template.subject, text: template.text });
      emailed = true;
    } catch {
      /* handled below */
    }
  }

  await logActivity({
    actorId: admin.id,
    actorName: admin.name,
    entityType: "USER",
    entityId: userId,
    action: "INVITE_RESET",
    detail: user.email,
  });

  revalidatePath("/settings/users");
  return {
    success: emailed ? `Invite sent to ${user.email}.` : "New invite link generated.",
    inviteUrl,
  };
}
