import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { logProformaEvent } from "@/lib/activity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Daily job: expire open proformas whose validity date has passed.
 * Call from cPanel cron:
 *   curl -s "https://proforma.prokidtek.com/api/cron/expire?token=YOUR_CRON_SECRET"
 */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (!process.env.CRON_SECRET || token !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  const now = new Date();
  const expired = await prisma.proforma.findMany({
    where: { status: { in: ["SENT", "VIEWED"] }, validUntil: { lt: now } },
    select: { id: true, refNumber: true },
  });

  for (const proforma of expired) {
    await prisma.proforma.update({
      where: { id: proforma.id },
      data: { status: "EXPIRED", closedAt: now },
    });
    await logProformaEvent({
      proformaId: proforma.id,
      type: "EXPIRED",
      message: "Validity date passed",
    });
  }

  return NextResponse.json({ expired: expired.length, at: now.toISOString() });
}
