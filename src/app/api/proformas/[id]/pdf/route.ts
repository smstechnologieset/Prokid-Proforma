import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildPdfInput } from "@/lib/pdf/load";
import { renderProformaPdf } from "@/lib/pdf/render";
import { logProformaEvent } from "@/lib/activity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return new NextResponse("Unauthorised", { status: 401 });

  const { id } = await params;
  const proforma = await prisma.proforma.findUnique({
    where: { id },
    select: { id: true, refNumber: true, customerId: true, status: true, viewedAt: true },
  });
  if (!proforma) return new NextResponse("Not found", { status: 404 });

  if (user.role === "CLIENT" && user.customerId !== proforma.customerId) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const built = await buildPdfInput(id);
  if (!built) return new NextResponse("Not found", { status: 404 });

  const pdf = await renderProformaPdf(built.input);

  if (user.role === "CLIENT" && proforma.status === "SENT") {
    await prisma.proforma.update({ where: { id }, data: { status: "VIEWED", viewedAt: new Date() } });
    await logProformaEvent({
      proformaId: id,
      type: "VIEWED",
      actorId: user.id,
      actorName: user.name,
      message: "Opened the PDF in the client portal",
    });
  }

  const download = new URL(request.url).searchParams.get("download") === "1";
  const filename = `${proforma.refNumber.replace(/[^\w.-]+/g, "-")}.pdf`;

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename}"`,
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
