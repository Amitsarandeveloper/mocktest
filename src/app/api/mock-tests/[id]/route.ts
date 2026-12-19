import { NextResponse } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import { sanitizeExam } from "@/lib/exam-payload";
import prisma from "@/lib/db";

/**
 * GET /api/mock-tests/[id]
 * Public exam payload. Correct answers and solutions are only returned after an
 * attempt has been submitted, through /api/attempts/[id].
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth();
    const { id } = await params;

    const test = await prisma.mockTest.findUnique({
      where: { id },
      include: {
        questions: {
          orderBy: { position: "asc" },
          include: {
            question: {
              include: { options: { orderBy: { order: "asc" } } },
            },
          },
        },
      },
    });
    if (!test) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (!test.isPublished && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ test: sanitizeExam(test) });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const body = await req.json();
    const updated = await prisma.mockTest.update({
      where: { id },
      data: {
        isPublished: typeof body.isPublished === "boolean" ? body.isPublished : undefined,
        title: typeof body.title === "string" && body.title.trim() ? body.title.trim() : undefined,
      },
      include: {
        _count: { select: { questions: true, attempts: true } },
        exam: true,
      },
    });
    return NextResponse.json({ mockTest: updated });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const { searchParams } = new URL(_req.url);
    const deleteQuestions = searchParams.get("deleteQuestions") === "true";

    const operations: any[] = [
      prisma.testAttempt.deleteMany({ where: { mockTestId: id } }),
      prisma.mockTest.delete({ where: { id } }),
    ];

    if (deleteQuestions) {
      const mtqs = await prisma.mockTestQuestion.findMany({
        where: { mockTestId: id },
        select: { questionId: true },
      });
      const questionIds = mtqs.map((m) => m.questionId);

      if (questionIds.length > 0) {
        // Only delete questions not referenced by other mock tests
        const shared = await prisma.mockTestQuestion.findMany({
          where: { questionId: { in: questionIds }, mockTestId: { not: id } },
          select: { questionId: true },
        });
        const sharedIds = new Set(shared.map((s) => s.questionId));
        const safeDeleteIds = questionIds.filter((qid) => !sharedIds.has(qid));

        if (safeDeleteIds.length > 0) {
          operations.push(
            prisma.studentResponse.deleteMany({
              where: { questionId: { in: safeDeleteIds } },
            }),
            prisma.bookmark.deleteMany({
              where: { questionId: { in: safeDeleteIds } },
            }),
            prisma.questionOption.deleteMany({
              where: { questionId: { in: safeDeleteIds } },
            }),
            prisma.question.deleteMany({
              where: { id: { in: safeDeleteIds } },
            })
          );
        }
      }
    }

    await prisma.$transaction(operations);
    return NextResponse.json({ ok: true, deleteQuestions });
  } catch (err) {
    return errorResponse(err);
  }
}
