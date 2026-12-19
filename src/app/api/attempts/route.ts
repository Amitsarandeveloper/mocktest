import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import { attemptDeadline, attemptTimeLeft, finalizeAttempt } from "@/lib/attempts";
import { sanitizeExam } from "@/lib/exam-payload";
import prisma from "@/lib/db";

const TEST_INCLUDE = {
  questions: {
    orderBy: { position: "asc" as const },
    include: {
      question: {
        include: { options: { orderBy: { order: "asc" as const } } },
      },
    },
  },
  exam: true,
};

async function loadAttemptPayload(attemptId: string) {
  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    include: {
      responses: {
        select: { questionId: true, selectedOption: true, timeSpentSec: true },
      },
      mockTest: { include: TEST_INCLUDE },
    },
  });
  if (!attempt) return null;

  return {
    attempt: {
      id: attempt.id,
      mockTestId: attempt.mockTestId,
      status: attempt.status,
      startedAt: attempt.startedAt,
      deadlineAt: attemptDeadline(attempt),
      timeLeftSec: attemptTimeLeft(attempt),
      configSnapshot: attempt.configSnapshot,
    },
    test: sanitizeExam(attempt.mockTest),
    responses: attempt.responses,
  };
}

export async function GET() {
  try {
    const user = await requireAuth();
    const attempts = await prisma.testAttempt.findMany({
      where: { userId: user.id },
      orderBy: { startedAt: "desc" },
      take: 50,
      include: {
        mockTest: {
          select: { id: true, title: true, durationMin: true, totalQuestions: true, maxMarks: true },
        },
      },
    });
    return NextResponse.json({ attempts });
  } catch (err) {
    return errorResponse(err);
  }
}

/**
 * POST /api/attempts
 * Start a new attempt, or resume the student's in-progress attempt for this test.
 * The timer is owned by the server through `deadlineAt`.
 */
export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const body = await req.json().catch(() => ({}));
    const mockTestId = String(body?.mockTestId || "").trim();
    if (!mockTestId) {
      return NextResponse.json({ error: "mockTestId is required" }, { status: 400 });
    }

    const test = await prisma.mockTest.findUnique({
      where: { id: mockTestId },
      include: TEST_INCLUDE,
    });
    if (!test) {
      return NextResponse.json({ error: "Mock test not found" }, { status: 404 });
    }
    if (!test.isPublished && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Mock test not found" }, { status: 404 });
    }

    // Serialize concurrent start/resume requests per user+test so StrictMode double-mounts
    // cannot spawn duplicate IN_PROGRESS attempts.
    const lockKey = `${user.id}:${mockTestId}`;
    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

      let existing = await tx.testAttempt.findFirst({
        where: { userId: user.id, mockTestId, status: "IN_PROGRESS" },
        orderBy: { startedAt: "desc" },
      });

      if (existing && attemptDeadline(existing).getTime() <= Date.now()) {
        // The student closed the tab and came back after the deadline.
        await finalizeAttempt(existing.id, { autoSubmitted: true });
        existing = null;
      }

      if (existing) {
        return { attemptId: existing.id, resumed: true };
      }

      const configSnapshot = {
        examName: test.title,
        durationMin: test.durationMin,
        totalQuestions: test.questions.length,
        maxMarks: test.maxMarks,
        positiveMarks: test.positiveMarks,
        negativeMarks: test.negativeMarks,
        unattemptedMarks: test.unattemptedMarks,
        markingPolicy: test.markingPolicy,
        language: test.language,
      };

      const now = new Date();
      const deadlineAt = new Date(now.getTime() + test.durationMin * 60 * 1000);

      const attempt = await tx.testAttempt.create({
        data: {
          userId: user.id,
          mockTestId,
          configSnapshot,
          startedAt: now,
          deadlineAt,
          status: "IN_PROGRESS",
          timeLeftSec: test.durationMin * 60,
          offline: false,
          synced: false,
        },
      });

      return { attemptId: attempt.id, resumed: false };
    });

    const payload = await loadAttemptPayload(result.attemptId);
    return NextResponse.json({ ...payload, resumed: result.resumed }, { status: result.resumed ? 200 : 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
