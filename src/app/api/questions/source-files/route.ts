import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/db";

export async function GET() {
  try {
    await requireAuth();
    const sourceFiles = await prisma.question.findMany({
      where: {
        sourceFile: { not: null },
        approvalStatus: "APPROVED",
      },
      select: { sourceFile: true },
      distinct: ["sourceFile"],
      take: 50,
    });
    return NextResponse.json({ sourceFiles: sourceFiles.map((s) => s.sourceFile).filter(Boolean) });
  } catch (err: any) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed to fetch source files" }, { status: 500 });
  }
}
