import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import prisma from "@/lib/db";
import type { Prisma } from "@prisma/client";

function toSafeInt(value: unknown, fallback: number, min = 0): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.round(num));
}

export async function GET(req: Request) {
  try {
    const user = await requireAuth();
    const isAdmin = user.role === "ADMIN";
    const { searchParams } = new URL(req.url);
    const includeQuestions = searchParams.get("includeQuestions") === "1";

    const [tests, approvedQuestions, totalQuestions, pendingQuestions, topics, sourceFiles, pickerQuestions] =
      await Promise.all([
        prisma.mockTest.findMany({
          where: isAdmin ? undefined : { isPublished: true },
          orderBy: { createdAt: "desc" },
          include: {
            _count: { select: { questions: true, attempts: true } },
            exam: true,
          },
        }),
        prisma.question.count({ where: { approvalStatus: "APPROVED" } }),
        isAdmin ? prisma.question.count() : Promise.resolve(0),
        isAdmin ? prisma.question.count({ where: { approvalStatus: "PENDING" } }) : Promise.resolve(0),
        prisma.topic.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
        prisma.question.findMany({
          where: { approvalStatus: "APPROVED", sourceFile: { not: null } },
          distinct: ["sourceFile"],
          select: { sourceFile: true },
        }),
        includeQuestions
          ? prisma.question.findMany({
              where: { approvalStatus: "APPROVED" },
              orderBy: { createdAt: "desc" },
              take: 200,
              select: {
                id: true,
                questionEn: true,
                questionHi: true,
                sourceFile: true,
                positiveMarks: true,
                negativeMarks: true,
                topic: { select: { name: true } },
              },
            })
          : Promise.resolve([]),
      ]);

    return NextResponse.json({
      tests,
      stats: {
        approvedQuestions,
        totalQuestions: isAdmin ? totalQuestions : approvedQuestions,
        pendingQuestions: isAdmin ? pendingQuestions : 0,
      },
      topics,
      sourceFiles: sourceFiles.map((s) => s.sourceFile).filter(Boolean),
      pickerQuestions,
    });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const body = await req.json();
    const {
      title,
      description,
      examId,
      durationMin,
      totalQuestions,
      markingPolicy,
      language,
      topicIds,
      difficulty,
      sourceFile,
      questions,
      questionIds,
      isPublished,
    } = body;

    const cleanTitle = String(title || "").trim();
    if (!cleanTitle) {
      return NextResponse.json({ error: "Test title is required" }, { status: 400 });
    }

    let selected: Array<{ id: string; positiveMarks: number; negativeMarks: number }> = [];

    if (Array.isArray(questionIds) && questionIds.length > 0) {
      selected = await prisma.question.findMany({
        where: { id: { in: questionIds }, approvalStatus: "APPROVED" },
        select: { id: true, positiveMarks: true, negativeMarks: true },
      });
    } else if (Array.isArray(questions) && questions.length > 0 && user.role === "ADMIN") {
      selected = (questions as Array<{ id: string; positiveMarks?: unknown; negativeMarks?: unknown }>).map((q) => ({
        id: q.id,
        positiveMarks: toSafeInt(q.positiveMarks, 1),
        negativeMarks: toSafeInt(q.negativeMarks, 0),
      }));
    } else {
      const requestedCount = toSafeInt(totalQuestions, 50, 1);
      const where: Prisma.QuestionWhereInput = { approvalStatus: "APPROVED" };
      if (Array.isArray(topicIds) && topicIds.length > 0) where.topicId = { in: topicIds };
      if (difficulty) where.difficulty = difficulty;
      if (sourceFile) where.sourceFile = sourceFile;

      selected = await prisma.question.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: requestedCount,
        select: { id: true, positiveMarks: true, negativeMarks: true },
      });
    }

    if (selected.length === 0) {
      const totalInBank = await prisma.question.count();
      const message =
        user.role === "ADMIN"
          ? totalInBank === 0
            ? "No questions in Question Bank yet. Import and approve questions first."
            : "No approved questions match your filter. Approve pending questions or adjust filters."
          : "No approved questions are available yet. Ask an admin to import and approve questions first.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const positiveMarks = toSafeInt(body.positiveMarks, 1);
    const negativeMarks = toSafeInt(body.negativeMarks, 0);
    const unattemptedMarks = toSafeInt(body.unattemptedMarks, 0);
    const cleanDuration = toSafeInt(durationMin, 60, 1);
    const policy = markingPolicy || "question";

    const maxMarks = selected.reduce(
      (sum, q) => sum + (policy === "test" ? positiveMarks : q.positiveMarks || positiveMarks),
      0
    );

    const mockTest = await prisma.mockTest.create({
      data: {
        title: cleanTitle,
        description: description ? String(description).trim() : undefined,
        examId: examId || undefined,
        durationMin: cleanDuration,
        totalQuestions: selected.length,
        maxMarks,
        positiveMarks,
        negativeMarks,
        unattemptedMarks,
        markingPolicy: policy,
        language: language || "both",
        isPublished: user.role === "ADMIN" && isPublished !== undefined ? Boolean(isPublished) : true,
        sourceFile: sourceFile || undefined,
      },
    });

    await prisma.mockTestQuestion.createMany({
      data: selected.map((q, index) => ({
        mockTestId: mockTest.id,
        questionId: q.id,
        position: index,
        positiveMarks: q.positiveMarks ?? positiveMarks,
        negativeMarks: q.negativeMarks ?? negativeMarks,
      })),
    });

    const created = await prisma.mockTest.findUnique({
      where: { id: mockTest.id },
      include: {
        _count: { select: { questions: true, attempts: true } },
        exam: true,
      },
    });

    return NextResponse.json({ mockTest: created ?? mockTest }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
