import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import prisma from "@/lib/db";

interface PreviewInputQuestion {
  id: string;
  questionEn: string;
  questionHi?: string;
  sourcePageNumber?: number;
  originalQuestionNumber?: number;
  sourceSection?: string;
  sourcePosition?: string;
  sourceTextReference?: string;
  approvalStatus?: string;
  status?: string;
  options?: Array<{
    key: string;
    textEn: string;
    textHi?: string;
    isCorrect: boolean;
  }>;
  solutionEn?: string;
  solutionHi?: string;
  positiveMarks?: number;
  negativeMarks?: number;
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const { importedFileId, fileName, fileFormat, questions } = (await req.json()) as {
      importedFileId?: string;
      fileName?: string;
      fileFormat?: string;
      questions?: PreviewInputQuestion[];
    };

    if (!questions || !Array.isArray(questions)) {
      return NextResponse.json({ error: "questions array is required" }, { status: 400 });
    }

    const fileRecord = importedFileId
      ? await prisma.importedFile
          .findUnique({ where: { id: importedFileId }, select: { fileSize: true } })
          .catch(() => null)
      : null;

    const normalizedQuestions = questions.map((q) => ({
      ...q,
      sourcePageNumber: q.sourcePageNumber || 1,
      approvalStatus:
        q.approvalStatus ||
        (q.status === "approved" ? "APPROVED" : q.status === "rejected" ? "REJECTED" : "PENDING"),
    }));

    const pageNumbers = [...new Set(normalizedQuestions.map((q) => q.sourcePageNumber))].sort(
      (a, b) => a - b
    );
    const pages =
      pageNumbers.length === 0
        ? [
            {
              pageNumber: 1,
              text: `Document content from ${fileName || "document"}`,
              questionsOnPage: normalizedQuestions.map((q) => q.id),
            },
          ]
        : pageNumbers.map((pageNum) => {
            const pageQuestions = normalizedQuestions.filter((q) => q.sourcePageNumber === pageNum);
            return {
              pageNumber: pageNum,
              text: `Page ${pageNum} - ${pageQuestions.length} question(s)`,
              questionsOnPage: pageQuestions.map((q) => q.id),
            };
          });

    return NextResponse.json({
      importedFileId,
      fileName,
      fileFormat,
      fileSize: fileRecord?.fileSize ?? 0,
      sourceFileType: fileFormat,
      totalPages: pages.length,
      pages,
      questions: normalizedQuestions.map((q) => ({
        id: q.id,
        questionEn: q.questionEn,
        questionHi: q.questionHi,
        sourcePageNumber: q.sourcePageNumber,
        originalQuestionNumber: q.originalQuestionNumber,
        sourceSection: q.sourceSection,
        sourcePosition: q.sourcePosition,
        sourceTextReference: q.sourceTextReference,
        approvalStatus: q.approvalStatus,
        options:
          q.options?.map((o) => ({
            key: o.key,
            textEn: o.textEn,
            textHi: o.textHi,
            isCorrect: o.isCorrect,
          })) || [],
        solutionEn: q.solutionEn,
        solutionHi: q.solutionHi,
        positiveMarks: q.positiveMarks ?? 1,
        negativeMarks: q.negativeMarks ?? 0,
      })),
    });
  } catch (err: unknown) {
    return errorResponse(err);
  }
}
