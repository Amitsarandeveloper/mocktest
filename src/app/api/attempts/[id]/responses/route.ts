import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import { attemptDeadline, attemptTimeLeft, finalizeAttempt } from "@/lib/attempts";
import prisma from "@/lib/db";

/**
 * POST /api/attempts/[id]/responses
 * Save or clear one answer. The response deliberately never includes the
 * correct option or the marks awarded, so answers cannot be probed mid-exam.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth();
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const questionId = String(body?.questionId || "").trim();
    const rawSelected = body?.selectedOption;
    const selectedOption =
      rawSelected === null || rawSelected === undefined || rawSelected === ""
        ? null
        : String(rawSelected).trim();
    const timeSpentSec = Math.max(0, Math.min(86_400, Number(body?.timeSpentSec) || 0));

    if (!questionId) {
      return NextResponse.json({ error: "questionId is required" }, { status: 400 });
    }

    const attempt = await prisma.testAttempt.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        mockTestId: true,
        status: true,
        startedAt: true,
        deadlineAt: true,
        configSnapshot: true,
      },
    });
    if (!attempt) return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    if (attempt.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (attempt.status !== "IN_PROGRESS") {
      return NextResponse.json(
        { error: "This attempt is already submitted", submitted: true, attemptId: attempt.id },
        { status: 409 }
      );
    }
    if (attemptDeadline(attempt).getTime() <= Date.now()) {
      await finalizeAttempt(attempt.id, { autoSubmitted: true });
      return NextResponse.json(
        {
          error: "Time is up. Your exam has been submitted.",
          submitted: true,
          attemptId: attempt.id,
        },
        { status: 409 }
      );
    }

    const mtq = await prisma.mockTestQuestion.findFirst({
      where: { mockTestId: attempt.mockTestId, questionId },
      select: {
        question: { select: { options: { select: { optionKey: true } } } },
      },
    });
    if (!mtq) {
      return NextResponse.json({ error: "Question is not part of this test" }, { status: 404 });
    }

    if (
      selectedOption != null &&
      !mtq.question.options.some((option) => option.optionKey === selectedOption)
    ) {
      return NextResponse.json({ error: "Unknown option for this question" }, { status: 400 });
    }

    const response = await prisma.studentResponse.upsert({
      where: { attemptId_questionId: { attemptId: attempt.id, questionId } },
      update: { selectedOption, timeSpentSec },
      create: { attemptId: attempt.id, questionId, selectedOption, timeSpentSec },
      select: { questionId: true, selectedOption: true, timeSpentSec: true, updatedAt: true },
    });

    return NextResponse.json({
      response,
      timeLeftSec: attemptTimeLeft(attempt),
    });
  } catch (err) {
    return errorResponse(err);
  }
}
