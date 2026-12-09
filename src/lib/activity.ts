import { prisma } from "./db";

export async function logActivity(input: {
  actorId?: string | null;
  actorName?: string | null;
  entityType: "PROFORMA" | "CUSTOMER" | "PRODUCT" | "BRAND" | "CATEGORY" | "USER" | "SETTINGS";
  entityId: string;
  action: string;
  detail?: string | null;
}) {
  try {
    await prisma.activityLog.create({
      data: {
        actorId: input.actorId ?? null,
        actorName: input.actorName ?? null,
        entityType: input.entityType,
        entityId: input.entityId,
        action: input.action,
        detail: input.detail ?? null,
      },
    });
  } catch (error) {
    console.error("activity log failed", error);
  }
}

export async function logProformaEvent(input: {
  proformaId: string;
  type: string;
  message?: string | null;
  actorId?: string | null;
  actorName?: string | null;
}) {
  await prisma.proformaEvent.create({
    data: {
      proformaId: input.proformaId,
      type: input.type,
      message: input.message ?? null,
      actorId: input.actorId ?? null,
      actorName: input.actorName ?? null,
    },
  });
}
