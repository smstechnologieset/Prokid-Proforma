"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { createSession, destroySession, requireUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity";

export type AuthState = { error?: string; success?: string } | null;

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  if (!email || !password) return { error: "Email and password are required." };

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.active || !user.passwordHash) {
    return { error: "Invalid email or password." };
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return { error: "Invalid email or password." };

  await createSession(user.id);
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

  redirect(user.role === "CLIENT" ? "/portal" : "/dashboard");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

export async function changePasswordAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const user = await requireUser();
  const current = String(formData.get("currentPassword") || "");
  const next = String(formData.get("newPassword") || "");
  const confirm = String(formData.get("confirmPassword") || "");

  if (next.length < 8) return { error: "New password must be at least 8 characters." };
  if (next !== confirm) return { error: "The two new passwords do not match." };

  const record = await prisma.user.findUnique({ where: { id: user.id } });
  if (!record?.passwordHash) return { error: "Password change is not available for this account." };

  const valid = await bcrypt.compare(current, record.passwordHash);
  if (!valid) return { error: "Current password is incorrect." };

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(next, 10) },
  });
  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "USER",
    entityId: user.id,
    action: "PASSWORD_CHANGED",
  });

  return { success: "Password updated." };
}

export async function acceptInviteAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const token = String(formData.get("token") || "");
  const password = String(formData.get("password") || "");
  const confirm = String(formData.get("confirmPassword") || "");

  if (!token) return { error: "Invite link is invalid." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (password !== confirm) return { error: "The two passwords do not match." };

  const user = await prisma.user.findFirst({ where: { inviteToken: token } });
  if (!user) return { error: "This invite link is invalid or has already been used." };
  if (user.inviteExpiresAt && user.inviteExpiresAt < new Date()) {
    return { error: "This invite link has expired. Ask us to send a new one." };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await bcrypt.hash(password, 10),
      inviteToken: null,
      inviteExpiresAt: null,
      active: true,
      lastLoginAt: new Date(),
    },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "USER",
    entityId: user.id,
    action: "INVITE_ACCEPTED",
  });

  await createSession(user.id);
  redirect(user.role === "CLIENT" ? "/portal" : "/dashboard");
}
