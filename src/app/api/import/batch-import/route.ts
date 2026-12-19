import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import prisma from "@/lib/db";
import type { ExtractedQuestion } from "@/types";

interface BatchImportQuestion extends ExtractedQuestion {
  importedFileId?: string;
}

function toQuestionType(value: string | undefined): "MULTIPLE_CHOICE" | "OTHER" {
  const normalized = String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]+/g, "_");
  return normalized === "MULTIPLE_CHOICE" || normalized === "MCQ" ? "MULTIPLE_CHOICE" : "OTHER";
}

function isApprovable(q: ExtractedQuestion): boolean {
  const hasText = Boolean((q.questionEn || q.questionHi || "").trim());
  const hasOptions =
    Array.isArray(q.options) &&
    q.options.some((o) => Boolean((o.textEn || o.textHi || "").trim()));
  const hasCorrect = Array.isArray(q.options) && q.options.some((o) => Boolean(o.isCorrect));
  return hasText && hasOptions && hasCorrect;
}

function toSafeInt(value: unknown, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.round(num));
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const body = await req.json();
    const { importedFileId, batchId, questions, topicId } = body as {
      importedFileId?: string;
      batchId?: string;
      topicId?: string;
      questions?: BatchImportQuestion[];
    };

    if (!importedFileId && !batchId) {
      return NextResponse.json({ error: "importedFileId or batchId is required" }, { status: 400 });
    }

    const importFile = importedFileId
      ? await prisma.importedFile.findUnique({ where: { id: importedFileId } })
      : null;

    if (importedFileId && !importFile) {
      return NextResponse.json({ error: "Imported file not found" }, { status: 404 });
    }

    const batch = batchId
      ? await prisma.importBatch.findUnique({
          where: { id: batchId },
          include: { files: true, jobs: true },
        })
      : null;

    if (batchId && !batch) {
      return NextResponse.json({ error: "Import batch not found" }, { status: 404 });
    }

    const fileMap = new Map((batch?.files || []).map((f) => [f.id, f]));
    const qs = Array.isArray(questions) ? questions : [];
    const toSave = qs.filter((q) => isApprovable(q));
    const skipped = qs.length - toSave.length;

    if (toSave.length === 0) {
      return NextResponse.json(
        {
          error:
            "None of the selected questions can be approved. Each question needs text, options, and at least one option marked Correct.",
          saved: 0,
          skipped,
        },
        { status: 400 }
      );
    }

    const createdQuestions = await prisma.$transaction(
      toSave.map((q) => {
        const linkedFile =
          (q.importedFileId ? fileMap.get(q.importedFileId) : undefined) ??
          importFile ??
          batch?.files.find((f) => f.fileName === q.sourceFile) ??
          null;
        const resolvedSourceFile = q.sourceFile || linkedFile?.fileName || batch?.batchName || "Unknown";
        const resolvedSourceType =
          q.sourceFileType ||
          linkedFile?.sourceFileType ||
          resolvedSourceFile.split(".").pop()?.toUpperCase() ||
          undefined;

        return prisma.question.create({
          data: {
            questionEn: (q.questionEn || q.questionHi || "").trim(),
            questionHi: q.questionHi?.trim() || undefined,
            questionType: toQuestionType(q.questionType),
            solutionEn: q.solutionEn?.trim() || undefined,
            solutionHi: q.solutionHi?.trim() || undefined,
            positiveMarks: toSafeInt(q.positiveMarks, 1),
            negativeMarks: toSafeInt(q.negativeMarks, 0),
            topicId: topicId || undefined,
            sourceFile: resolvedSourceFile,
            sourceFileId: linkedFile?.id || undefined,
            sourceFileType: resolvedSourceType,
            sourcePageNumber: q.sourcePageNumber || undefined,
            originalQuestionNumber: q.originalQuestionNumber || undefined,
            sourceSection: q.sourceSection || undefined,
            sourcePosition: q.sourcePosition || undefined,
            sourceTextReference: q.sourceTextReference || undefined,
            importBatchId: batch?.id || linkedFile?.batchId || undefined,
            status: "APPROVED",
            approvalStatus: "APPROVED",
            importStatus: "COMPLETED",
            options: {
              create: (q.options || []).map((o, i) => ({
                optionKey: o.key,
                optionTextEn: (o.textEn || o.textHi || "").trim() || `Option ${o.key}`,
                optionTextHi: o.textHi?.trim() || undefined,
                isCorrect: Boolean(o.isCorrect),
                order: i,
              })),
            },
          },
          include: { options: { orderBy: { order: "asc" } } },
        });
      })
    );

    if (batch) {
      const nextImported = batch.totalQuestionsImported + createdQuestions.length;
      await prisma.importBatch.update({
        where: { id: batch.id },
        data: {
          totalQuestionsImported: nextImported,
          status:
            batch.totalQuestionsDetected > 0 && nextImported < batch.totalQuestionsDetected
              ? "PARTIAL"
              : "COMPLETED",
          processingEndAt: new Date(),
        },
      });

      const countsByFile = new Map<string, number>();
      for (const q of createdQuestions) {
        if (q.sourceFileId) {
          countsByFile.set(q.sourceFileId, (countsByFile.get(q.sourceFileId) || 0) + 1);
        }
      }
      for (const job of batch.jobs) {
        const inc = countsByFile.get(job.importedFileId) || 0;
        if (inc > 0) {
          await prisma.importJob.update({
            where: { id: job.id },
            data: {
              questionsImported: { increment: inc },
              currentStage: "completed",
              status: "COMPLETED",
              progressPct: 100,
              completedAt: new Date(),
            },
          });
        }
      }
    }

    if (importFile) {
      await prisma.importedFile.update({
        where: { id: importFile.id },
        data: { status: "COMPLETED" },
      });
    }

    return NextResponse.json({
      ok: true,
      saved: createdQuestions.length,
      skipped,
      batchId: batch?.id,
      questions: createdQuestions.map((q) => ({
        id: q.id,
        questionEn: q.questionEn,
        sourceFile: q.sourceFile,
        sourcePageNumber: q.sourcePageNumber,
      })),
    });
  } catch (err: unknown) {
    return errorResponse(err);
  }
}
