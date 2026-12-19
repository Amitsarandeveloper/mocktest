import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import prisma from "@/lib/db";

export async function GET() {
  try {
    await requireAdmin();
    const files = await prisma.importedFile.findMany({
      orderBy: { importedAt: "desc" },
      take: 50,
      include: { _count: { select: { questions: true } } },
    });
    return NextResponse.json({ files });
  } catch (err) {
    return errorResponse(err);
  }
}
