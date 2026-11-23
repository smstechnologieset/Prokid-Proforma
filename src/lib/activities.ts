import { Prisma } from "@prisma/client";
import { prisma } from "./db";

const MAX_PER_SOURCE = 500;

export type ActivityCategory =
  | "SENT"
  | "VIEWED"
  | "PO"
  | "NO_PO"
  | "INVITE"
  | "ACCOUNT"
  | "CUSTOMER"
  | "OTHER";

export type ActivityFeedItem = {
  id: string;
  at: Date;
  category: ActivityCategory;
  title: string;
  detail: string | null;
  proformaId: string | null;
  refNumber: string | null;
  clientName: string | null;
  clientEmail: string | null;
  actorName: string | null;
  actorEmail: string | null;
  actorKind: "staff" | "client" | "system";
};

export type ActivityFeedFilters = {
  client: string;
  staff: string;
  proforma: string;
  type: string;
  from: string;
  to: string;
};

const EVENT_LABELS: Record<string, string> = {
  CREATED: "Proforma created",
  UPDATED: "Draft updated",
  SENT: "Proforma sent",
  RESENT: "Proforma resent",
  SENT_MANUAL: "Marked as sent",
  VIEWED: "Viewed by client",
  PO_RECEIVED: "Purchase order received",
  NO_PO: "No purchase order",
  COMPLETED: "Marked completed",
  CANCELLED: "Cancelled",
  RENUMBERED: "Reference changed",
};

const LOG_LABELS: Record<string, string> = {
  CLIENT_INVITED: "Client invite sent",
  INVITE_RESENT: "Client invite resent",
  INVITE_RESET: "Staff invite reset",
  STAFF_CREATED: "Staff account created",
  ROLE_CHANGED: "Staff role changed",
  USER_DISABLED: "Staff disabled",
  USER_ENABLED: "Staff enabled",
  CLIENT_DISABLED: "Client login disabled",
  CLIENT_ENABLED: "Client login enabled",
  STAFF_DELETED: "Staff deleted",
  CLIENT_DELETED: "Client login deleted",
  DELETED_DRAFT: "Draft proforma deleted",
};

const EVENT_CATEGORY: Record<string, ActivityCategory> = {
  SENT: "SENT",
  RESENT: "SENT",
  SENT_MANUAL: "SENT",
  VIEWED: "VIEWED",
  PO_RECEIVED: "PO",
  NO_PO: "NO_PO",
};

function logCategory(log: { entityType: string; action: string }): ActivityCategory {
  if (["CLIENT_INVITED", "INVITE_RESENT", "INVITE_RESET"].includes(log.action)) return "INVITE";
  if (
    [
      "STAFF_CREATED",
      "ROLE_CHANGED",
      "USER_DISABLED",
      "USER_ENABLED",
      "CLIENT_DISABLED",
      "CLIENT_ENABLED",
      "STAFF_DELETED",
      "CLIENT_DELETED",
    ].includes(log.action)
  ) {
    return "ACCOUNT";
  }
  if (log.entityType === "CUSTOMER") return "CUSTOMER";
  return "OTHER";
}

function logTitle(log: { entityType: string; action: string }): string {
  if (log.entityType === "CUSTOMER") {
    if (log.action === "CREATED") return "Customer created";
    if (log.action === "UPDATED") return "Customer updated";
    if (log.action === "ARCHIVED") return "Customer archived";
    if (log.action === "RESTORED") return "Customer restored";
  }
  if (log.entityType === "SETTINGS") return "Settings updated";
  return LOG_LABELS[log.action] ?? log.action.replaceAll("_", " ").toLowerCase();
}

function matchesType(category: ActivityCategory, type: string) {
  if (!type || type === "ALL") return true;
  if (type === "PO_RECEIVED") return category === "PO";
  return category === type;
}

export async function loadActivityFeed(filters: ActivityFeedFilters): Promise<{
  rows: ActivityFeedItem[];
  capped: boolean;
}> {
  const client = filters.client.trim();
  const staff = filters.staff.trim();
  const proforma = filters.proforma.trim();

  const createdAt =
    filters.from || filters.to
      ? {
          ...(filters.from ? { gte: new Date(`${filters.from}T00:00:00`) } : {}),
          ...(filters.to ? { lte: new Date(`${filters.to}T23:59:59`) } : {}),
        }
      : null;

  const customerIds = client
    ? (
        await prisma.customer.findMany({
          where: {
            OR: [
              { name: { contains: client } },
              { email: { contains: client } },
              {
                users: {
                  some: {
                    OR: [{ name: { contains: client } }, { email: { contains: client } }],
                  },
                },
              },
            ],
          },
          select: { id: true },
        })
      ).map((row) => row.id)
    : null;

  const clientUserIds = client
    ? (
        await prisma.user.findMany({
          where: {
            role: "CLIENT",
            OR: [
              { name: { contains: client } },
              { email: { contains: client } },
              { customer: { name: { contains: client } } },
              { customer: { email: { contains: client } } },
            ],
          },
          select: { id: true },
        })
      ).map((row) => row.id)
    : null;

  const deletedClientMatch = client
    ? await prisma.activityLog.findFirst({
        where: {
          entityType: "USER",
          action: "CLIENT_DELETED",
          detail: { contains: client },
        },
        select: { id: true },
      })
    : null;

  const noClientMatch =
    client &&
    (customerIds?.length ?? 0) === 0 &&
    (clientUserIds?.length ?? 0) === 0 &&
    !deletedClientMatch;
  if (noClientMatch) return { rows: [], capped: false };

  const eventAnd: Prisma.ProformaEventWhereInput[] = [];
  if (createdAt) eventAnd.push({ createdAt });
  if (client) eventAnd.push({ proforma: { customerId: { in: customerIds ?? [] } } });
  if (proforma) {
    eventAnd.push({
      proforma: {
        OR: [{ refNumber: { contains: proforma } }, { id: { contains: proforma } }],
      },
    });
  }
  if (staff) {
    eventAnd.push({
      OR: [
        { actorName: { contains: staff } },
        { actor: { OR: [{ name: { contains: staff } }, { email: { contains: staff } }] } },
        {
          proforma: {
            createdBy: {
              OR: [{ name: { contains: staff } }, { email: { contains: staff } }],
            },
          },
        },
      ],
    });
  }

  const logAnd: Prisma.ActivityLogWhereInput[] = [];
  if (createdAt) logAnd.push({ createdAt });
  if (staff) {
    logAnd.push({
      OR: [
        { actorName: { contains: staff } },
        { actor: { OR: [{ name: { contains: staff } }, { email: { contains: staff } }] } },
      ],
    });
  }
  if (proforma) {
    logAnd.push({
      OR: [
        { entityType: "PROFORMA", entityId: { contains: proforma } },
        { detail: { contains: proforma } },
      ],
    });
  }
  if (client) {
    const clientMatch: Prisma.ActivityLogWhereInput[] = [];
    if ((customerIds?.length ?? 0) > 0) {
      clientMatch.push({ entityType: "CUSTOMER", entityId: { in: customerIds ?? [] } });
    }
    if ((clientUserIds?.length ?? 0) > 0) {
      clientMatch.push({ entityType: "USER", entityId: { in: clientUserIds ?? [] } });
    }
    if (deletedClientMatch) {
      clientMatch.push({
        entityType: "USER",
        action: "CLIENT_DELETED",
        detail: { contains: client },
      });
    }
    logAnd.push(clientMatch.length ? { OR: clientMatch } : { id: { in: [] } });
  }

  const entityScope: Prisma.ActivityLogWhereInput = {
    OR: [
      {
        entityType: "USER",
        action: {
          in: [
            "CLIENT_INVITED",
            "INVITE_RESENT",
            "INVITE_RESET",
            "STAFF_CREATED",
            "ROLE_CHANGED",
            "USER_DISABLED",
            "USER_ENABLED",
            "CLIENT_DISABLED",
            "CLIENT_ENABLED",
            "STAFF_DELETED",
            "CLIENT_DELETED",
          ],
        },
      },
      {
        entityType: "CUSTOMER",
        action: { in: ["CREATED", "UPDATED", "ARCHIVED", "RESTORED"] },
      },
      { entityType: "PROFORMA", action: "DELETED_DRAFT" },
      { entityType: "SETTINGS", action: "UPDATED" },
    ],
  };

  const [events, logs] = await Promise.all([
    client && (customerIds?.length ?? 0) === 0
      ? Promise.resolve([])
      : prisma.proformaEvent.findMany({
          where: eventAnd.length ? { AND: eventAnd } : {},
          orderBy: { createdAt: "desc" },
          take: MAX_PER_SOURCE,
          include: {
            proforma: {
              include: {
                customer: { select: { name: true, email: true } },
                createdBy: { select: { name: true, email: true } },
              },
            },
            actor: { select: { name: true, email: true } },
          },
        }),
    prisma.activityLog.findMany({
      where: { AND: [entityScope, ...logAnd] },
      orderBy: { createdAt: "desc" },
      take: MAX_PER_SOURCE,
      include: { actor: { select: { name: true, email: true } } },
    }),
  ]);

  const userIds = [...new Set(logs.filter((log) => log.entityType === "USER").map((log) => log.entityId))];
  const customerLogIds = [
    ...new Set(logs.filter((log) => log.entityType === "CUSTOMER").map((log) => log.entityId)),
  ];

  const [users, customerRecords] = await Promise.all([
    userIds.length
      ? prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, name: true, email: true, customer: { select: { name: true, email: true } } },
        })
      : Promise.resolve([]),
    customerLogIds.length
      ? prisma.customer.findMany({
          where: { id: { in: customerLogIds } },
          select: { id: true, name: true, email: true },
        })
      : Promise.resolve([]),
  ]);

  const userMap = new Map(users.map((user) => [user.id, user]));
  const customerMap = new Map(customerRecords.map((customer) => [customer.id, customer]));

  const eventRows: ActivityFeedItem[] = events.map((event) => {
    const isClientView = event.type === "VIEWED";
    return {
      id: `event-${event.id}`,
      at: event.createdAt,
      category: EVENT_CATEGORY[event.type] ?? "OTHER",
      title: EVENT_LABELS[event.type] ?? event.type.replaceAll("_", " ").toLowerCase(),
      detail: event.message,
      proformaId: event.proforma.id,
      refNumber: event.proforma.refNumber,
      clientName: event.proforma.customer.name,
      clientEmail: event.proforma.customer.email,
      actorName: event.actorName ?? event.actor?.name ?? event.proforma.createdBy?.name ?? null,
      actorEmail: event.actor?.email ?? event.proforma.createdBy?.email ?? null,
      actorKind: isClientView ? "client" : "staff",
    };
  });

  const logRows: ActivityFeedItem[] = logs.map((log) => {
    let clientName: string | null = null;
    let clientEmail: string | null = null;
    let refNumber: string | null = null;
    let proformaId: string | null = null;

    if (log.entityType === "USER") {
      const user = userMap.get(log.entityId);
      if (user?.customer) {
        clientName = user.customer.name;
        clientEmail = user.customer.email ?? user.email;
      } else if (log.action === "CLIENT_DELETED" && log.detail) {
        const deleted = log.detail.match(/^(.*?)\s*<([^>]+)>$/);
        if (deleted) {
          clientName = deleted[1].trim();
          clientEmail = deleted[2].trim();
        }
      }
    } else if (log.entityType === "CUSTOMER") {
      const customer = customerMap.get(log.entityId);
      clientName = customer?.name ?? log.detail ?? null;
      clientEmail = customer?.email ?? null;
    } else if (log.entityType === "PROFORMA") {
      refNumber = log.detail;
    }

    return {
      id: `log-${log.id}`,
      at: log.createdAt,
      category: logCategory(log),
      title: logTitle(log),
      detail: log.detail,
      proformaId,
      refNumber,
      clientName,
      clientEmail,
      actorName: log.actorName ?? log.actor?.name ?? null,
      actorEmail: log.actor?.email ?? null,
      actorKind: "staff",
    };
  });

  const rows = [...eventRows, ...logRows]
    .filter((row) => matchesType(row.category, filters.type))
    .sort((a, b) => b.at.getTime() - a.at.getTime());

  return {
    rows,
    capped: events.length === MAX_PER_SOURCE || logs.length === MAX_PER_SOURCE,
  };
}
