import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import prisma from "@/lib/db";

export async function GET() {
  try {
    await requireAdmin();
    const [batches, standaloneFiles] = await Promise.all([
      prisma.importBatch.findMany({
        include: {
          _count: { select: { jobs: true, questions: true } },
          jobs: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              fileName: true,
              fileFormat: true,
              status: true,
              questionsDetected: true,
              questionsValid: true,
              questionsInvalid: true,
              questionsImported: true,
              progressPct: true,
              currentStage: true,
              errorMessage: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.importedFile.findMany({
        where: { batchId: null },
        orderBy: { importedAt: "desc" },
        take: 30,
        include: { _count: { select: { questions: true } } },
      }),
    ]);

    return NextResponse.json({ batches, standaloneFiles });
  } catch (err: unknown) {
    return errorResponse(err);
  }
}
