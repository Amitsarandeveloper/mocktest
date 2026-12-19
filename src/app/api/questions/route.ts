import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import prisma from "@/lib/db";
import type { Prisma, QuestionStatus, QuestionType } from "@prisma/client";

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status");
    const topicId = searchParams.get("topicId");
    const subjectId = searchParams.get("subjectId");
    const sourceFile = searchParams.get("sourceFile");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const pageSize = Math.min(200, Math.max(1, parseInt(searchParams.get("pageSize") || "50", 10) || 50));

    const where: Prisma.QuestionWhereInput = {};
    if (search) {
      where.OR = [
        { questionEn: { contains: search, mode: "insensitive" } },
        { questionHi: { contains: search, mode: "insensitive" } },
        { sourceFile: { contains: search, mode: "insensitive" } },
      ];
    }
    if (status) {
      if (status === "PENDING") {
        where.approvalStatus = "PENDING";
      } else if (status === "APPROVED" || status === "REJECTED" || status === "PENDING_REVIEW" || status === "DRAFT") {
        where.status = status as QuestionStatus;
      }
    }
    if (topicId) where.topicId = topicId;
    if (subjectId) where.topic = { subjectId };
    if (sourceFile) where.sourceFile = sourceFile;

    const [questions, total] = await Promise.all([
      prisma.question.findMany({
        where,
        include: { topic: { include: { subject: true } }, options: { orderBy: { order: "asc" } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.question.count({ where }),
    ]);

    return NextResponse.json({ questions, total, page, pageSize });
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

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const body = (await req.json()) as {
      questionEn?: string;
      questionHi?: string;
      questionType?: string;
      options?: QuestionOptionInput[];
      solutionEn?: string;
      solutionHi?: string;
      positiveMarks?: number;
      negativeMarks?: number;
      topicId?: string;
      difficulty?: string;
      sourceFile?: string;
      status?: string;
    };
    const {
      questionEn,
      questionHi,
      questionType,
      options,
      solutionEn,
      solutionHi,
      positiveMarks,
      negativeMarks,
      topicId,
      difficulty,
      sourceFile,
      status,
    } = body;

    if (!questionEn || !questionEn.trim()) {
      return NextResponse.json({ error: "questionEn is required" }, { status: 400 });
    }

    const cleanStatus = (status || "APPROVED") as QuestionStatus;
    const approvalStatus = cleanStatus === "APPROVED" ? "APPROVED" : cleanStatus === "REJECTED" ? "REJECTED" : "PENDING";

    const question = await prisma.question.create({
      data: {
        questionEn: questionEn.trim(),
        questionHi: questionHi?.trim() || undefined,
        questionType: ((questionType || "MULTIPLE_CHOICE").toUpperCase() === "OTHER"
          ? "OTHER"
          : "MULTIPLE_CHOICE") as QuestionType,
        solutionEn: solutionEn?.trim() || undefined,
        solutionHi: solutionHi?.trim() || undefined,
        positiveMarks: Number.isFinite(Number(positiveMarks)) ? Math.max(0, Math.round(Number(positiveMarks))) : 1,
        negativeMarks: Number.isFinite(Number(negativeMarks)) ? Math.max(0, Math.round(Number(negativeMarks))) : 0,
        topicId: topicId || undefined,
        difficulty: difficulty || undefined,
        sourceFile: sourceFile || "Manual Entry",
        status: cleanStatus,
        approvalStatus,
        importStatus: "COMPLETED",
        options:
          options && options.length
            ? {
                create: options.map((o, i) => ({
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

    return NextResponse.json({ question }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
