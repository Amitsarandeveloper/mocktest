import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import prisma from "@/lib/db";
import type { ApprovalStatus, QuestionStatus, QuestionType } from "@prisma/client";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const question = await prisma.question.findUnique({
      where: { id },
      include: { topic: { include: { subject: true } }, options: { orderBy: { order: "asc" } } },
    });
    if (!question) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ question });
  } catch (err) {
    return errorResponse(err);
  }
}

interface QuestionOptionInput {
  optionKey?: string;
  key?: string;
  optionTextEn?: string;
  textEn?: string;
  optionTextHi?: string;
  textHi?: string;
  isCorrect?: boolean;
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const body = (await req.json()) as {
      questionEn?: string;
      questionHi?: string | null;
      questionType?: string;
      options?: QuestionOptionInput[];
      solutionEn?: string | null;
      solutionHi?: string | null;
      positiveMarks?: number;
      negativeMarks?: number;
      topicId?: string | null;
      difficulty?: string | null;
      sourceFile?: string | null;
      status?: string;
      approvalStatus?: string;
    };

    const mappedStatus =
      body.status === "PENDING"
        ? "PENDING_REVIEW"
        : body.status
          ? (body.status as QuestionStatus)
          : undefined;

    const question = await prisma.question.update({
      where: { id },
      data: {
        questionEn: body.questionEn,
        questionHi: body.questionHi,
        questionType: body.questionType ? (body.questionType as QuestionType) : undefined,
        solutionEn: body.solutionEn,
        solutionHi: body.solutionHi,
        positiveMarks: body.positiveMarks,
        negativeMarks: body.negativeMarks,
        topicId: body.topicId === "" ? null : body.topicId,
        difficulty: body.difficulty,
        sourceFile: body.sourceFile,
        status: mappedStatus,
        approvalStatus: body.approvalStatus ? (body.approvalStatus as ApprovalStatus) : undefined,
        options: body.options
          ? {
              deleteMany: {},
              create: body.options.map((o, i) => ({
                optionKey: String(o.optionKey || o.key || ["A", "B", "C", "D"][i] || "A"),
                optionTextEn: String(o.optionTextEn || o.textEn || "").trim() || `Option ${i + 1}`,
                optionTextHi: (o.optionTextHi || o.textHi)?.trim() || undefined,
                isCorrect: Boolean(o.isCorrect),
                order: i,
              })),
            }
          : undefined,
      },
      include: { topic: { include: { subject: true } }, options: { orderBy: { order: "asc" } } },
    });

    return NextResponse.json({ question });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await params;

    await prisma.$transaction([
      prisma.mockTestQuestion.deleteMany({ where: { questionId: id } }),
      prisma.studentResponse.deleteMany({ where: { questionId: id } }),
      prisma.bookmark.deleteMany({ where: { questionId: id } }),
      prisma.questionOption.deleteMany({ where: { questionId: id } }),
      prisma.question.delete({ where: { id } }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
