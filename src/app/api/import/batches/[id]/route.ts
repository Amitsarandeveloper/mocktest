import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import prisma from "@/lib/db";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await params;

    const batch = await prisma.importBatch.findUnique({
      where: { id },
      include: {
        jobs: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true, fileName: true, fileFormat: true, status: true,
            pagesProcessed: true, totalPages: true, questionsDetected: true,
            questionsValid: true, questionsInvalid: true, questionsImported: true,
            progressPct: true, currentStage: true, errorMessage: true,
            startedAt: true, completedAt: true, createdAt: true,
          },
        },
        questions: {
          take: 25,
          orderBy: { createdAt: "desc" },
          select: {
            id: true, questionEn: true, questionHi: true,
            sourcePageNumber: true, originalQuestionNumber: true,
            sourceSection: true, sourcePosition: true, status: true,
            approvalStatus: true, createdAt: true,
          },
        },
      },
    });

    if (!batch) {
      return NextResponse.json({ error: "Import batch not found" }, { status: 404 });
    }

    return NextResponse.json({ batch });
  } catch (err: unknown) {
    return errorResponse(err);
  }
}
