import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import { finalizeAttempt } from "@/lib/attempts";
import prisma from "@/lib/db";

function summary(attempt: {
  id: string;
  status: string;
  score: number | null;
  maxScore: number | null;
  correctCount: number | null;
  incorrectCount: number | null;
  unattemptedCount: number | null;
  percentage: number | null;
  accuracy: number | null;
  timeTakenSec: number | null;
  submittedAt: Date | null;
}) {
  return {
    attemptId: attempt.id,
    status: attempt.status,
    score: attempt.score ?? 0,
    maxScore: attempt.maxScore ?? 0,
    correctCount: attempt.correctCount ?? 0,
    incorrectCount: attempt.incorrectCount ?? 0,
    unattemptedCount: attempt.unattemptedCount ?? 0,
    percentage: attempt.percentage ?? 0,
    accuracy: attempt.accuracy ?? 0,
    timeTakenSec: attempt.timeTakenSec ?? 0,
    submittedAt: attempt.submittedAt,
    redirectTo: `/student/results/${attempt.id}`,
  };
}

/**
 * POST /api/attempts/[id]/submit
 * Idempotent: submitting an already-submitted attempt returns its final result.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth();
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const autoSubmitted = Boolean(body?.autoSubmitted);

    const attempt = await prisma.testAttempt.findUnique({
      where: { id },
      select: { id: true, userId: true, status: true },
    });
    if (!attempt) return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    if (attempt.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (attempt.status === "IN_PROGRESS") {
      await finalizeAttempt(attempt.id, { autoSubmitted });
    }

    const finalized = await prisma.testAttempt.findUnique({ where: { id: attempt.id } });
    if (!finalized) return NextResponse.json({ error: "Attempt not found" }, { status: 404 });

    return NextResponse.json(summary(finalized));
  } catch (err) {
    return errorResponse(err);
  }
}
