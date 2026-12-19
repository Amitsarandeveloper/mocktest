import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import prisma from "@/lib/db";
import { type ExtractedQuestion } from "@/types";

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

function buildQuestionCreateData(
  q: ExtractedQuestion,
  importFile: { id: string; fileName: string; batchId?: string | null },
  topicId?: string,
  importBatchId?: string | null
) {
  const questionEn = (q.questionEn || q.questionHi || "").trim();
  const pos = toSafeInt(q.positiveMarks, 1);
  const neg = toSafeInt(q.negativeMarks, 0);

  return {
    questionEn,
    questionHi: q.questionHi?.trim() || undefined,
    questionType: toQuestionType(q.questionType),
    solutionEn: q.solutionEn?.trim() || undefined,
    solutionHi: q.solutionHi?.trim() || undefined,
    positiveMarks: pos,
    negativeMarks: neg,
    topicId: topicId || undefined,
    sourceFile: importFile.fileName,
    sourceFileId: importFile.id,
    sourceFileType: q.sourceFileType || importFile.fileName.split(".").pop()?.toUpperCase() || undefined,
    sourcePageNumber: q.sourcePageNumber || undefined,
    originalQuestionNumber: q.originalQuestionNumber || undefined,
    sourceSection: q.sourceSection || undefined,
    sourcePosition: q.sourcePosition || undefined,
    sourceTextReference: q.sourceTextReference || undefined,
    importBatchId: importBatchId ?? importFile.batchId ?? undefined,
    status: "APPROVED" as const,
    approvalStatus: "APPROVED" as const,
    importStatus: "COMPLETED" as const,
    options: {
      create: (q.options || []).map((o, i) => ({
        optionKey: o.key,
        optionTextEn: (o.textEn || o.textHi || "").trim() || `Option ${o.key}`,
        optionTextHi: o.textHi?.trim() || undefined,
        isCorrect: Boolean(o.isCorrect),
        order: i,
      })),
    },
  };
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const body = await req.json();
    const { importedFileId, questions, action, topicId } = body;

    if (!importedFileId) {
      return NextResponse.json({ error: "importedFileId is required" }, { status: 400 });
    }

    const importFile = await prisma.importedFile.findUnique({ where: { id: importedFileId } });
    if (!importFile) {
      return NextResponse.json({ error: "Imported file not found" }, { status: 404 });
    }

    const qs = (questions || []) as ExtractedQuestion[];

    if (action === "bulk_approve") {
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

      let saved = 0;
      for (const q of toSave) {
        await prisma.question.create({
          data: buildQuestionCreateData(q, importFile, topicId, importFile.batchId),
        });
        saved++;
      }

      await prisma.importedFile.update({
        where: { id: importedFileId },
        data: { status: "COMPLETED" },
      });

      return NextResponse.json({ ok: true, saved, skipped, action: "bulk_approve" });
    }

    if (action === "bulk_reject") {
      await prisma.importedFile.update({
        where: { id: importedFileId },
        data: { status: "FAILED" },
      });
      return NextResponse.json({ ok: true, action: "bulk_reject" });
    }

    const q =
      qs.find((x) => `preview-${qs.indexOf(x)}` === (body as { questionId?: string }).questionId) ||
      qs[0];
    if (action === "approve" && q) {
      if (!isApprovable(q)) {
        return NextResponse.json(
          { error: "Question needs text, options, and at least one correct option" },
          { status: 400 }
        );
      }
      await prisma.question.create({
        data: buildQuestionCreateData(q, importFile, topicId, importFile.batchId),
      });
      return NextResponse.json({ ok: true, saved: 1, action: "approve" });
    }

    if (action === "reject" && q) {
      return NextResponse.json({ ok: true, action: "reject" });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Action failed" },
      { status: 500 }
    );
  }
}
