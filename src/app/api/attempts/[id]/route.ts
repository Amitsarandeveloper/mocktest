import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import { attemptDeadline, attemptTimeLeft, finalizeAttempt } from "@/lib/attempts";
import { buildReview, sanitizeExam } from "@/lib/exam-payload";
import prisma from "@/lib/db";

const REVIEW_INCLUDE = {
  questions: {
    orderBy: { position: "asc" as const },
    include: {
      question: {
        include: { options: { orderBy: { order: "asc" as const } } },
      },
    },
  },
};

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth();
    const { id } = await params;

    let attempt = await prisma.testAttempt.findUnique({
      where: { id },
      include: {
        mockTest: { include: REVIEW_INCLUDE },
        responses: true,
      },
    });
    if (!attempt) return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    if (attempt.userId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // A deadline that passed while the tab was closed still ends the attempt.
    if (attempt.status === "IN_PROGRESS" && attemptDeadline(attempt).getTime() <= Date.now()) {
      await finalizeAttempt(attempt.id, { autoSubmitted: true });
      attempt = await prisma.testAttempt.findUnique({
        where: { id },
        include: { mockTest: { include: REVIEW_INCLUDE }, responses: true },
      });
      if (!attempt) return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    const base = {
      id: attempt.id,
      mockTestId: attempt.mockTestId,
      status: attempt.status,
      startedAt: attempt.startedAt,
      deadlineAt: attemptDeadline(attempt),
      submittedAt: attempt.submittedAt,
      score: attempt.score,
      maxScore: attempt.maxScore,
      correctCount: attempt.correctCount,
      incorrectCount: attempt.incorrectCount,
      unattemptedCount: attempt.unattemptedCount,
      percentage: attempt.percentage,
      accuracy: attempt.accuracy,
      timeTakenSec: attempt.timeTakenSec,
      configSnapshot: attempt.configSnapshot,
      mockTest: {
        id: attempt.mockTest.id,
        title: attempt.mockTest.title,
        description: attempt.mockTest.description,
        durationMin: attempt.mockTest.durationMin,
        totalQuestions: attempt.mockTest.totalQuestions,
        maxMarks: attempt.mockTest.maxMarks,
      },
    };

    if (attempt.status === "IN_PROGRESS") {
      return NextResponse.json({
        attempt: {
          ...base,
          resumed: true,
          timeLeftSec: attemptTimeLeft(attempt),
          test: sanitizeExam(attempt.mockTest),
          responses: attempt.responses.map((response) => ({
            questionId: response.questionId,
            selectedOption: response.selectedOption,
            timeSpentSec: response.timeSpentSec,
          })),
        },
      });
    }

    return NextResponse.json({
      attempt: {
        ...base,
        review: buildReview(attempt.mockTest, attempt.responses),
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
