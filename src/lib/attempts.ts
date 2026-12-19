import prisma from "@/lib/db";
import { computeScore } from "@/lib/scoring";
import type { MarkingPolicy } from "@/types";

interface Snapshot {
  durationMin?: number;
  markingPolicy?: MarkingPolicy;
  positiveMarks?: number;
  negativeMarks?: number;
  unattemptedMarks?: number;
  totalQuestions?: number;
}

function snapshotOf(value: unknown): Snapshot {
  if (!value || typeof value !== "object") return {};
  return value as Snapshot;
}

export function attemptDeadline(attempt: {
  startedAt: Date;
  deadlineAt: Date | null;
  configSnapshot: unknown;
}): Date {
  if (attempt.deadlineAt) return attempt.deadlineAt;
  const durationMin = snapshotOf(attempt.configSnapshot).durationMin ?? 120;
  return new Date(attempt.startedAt.getTime() + durationMin * 60 * 1000);
}

export function attemptTimeLeft(attempt: {
  startedAt: Date;
  deadlineAt: Date | null;
  configSnapshot: unknown;
}): number {
  return Math.max(0, Math.floor((attemptDeadline(attempt).getTime() - Date.now()) / 1000));
}

/**
 * Score and close an in-progress attempt. Idempotent: calling it again after
 * submission simply returns the already-scored attempt.
 */
export async function finalizeAttempt(
  attemptId: string,
  options: { autoSubmitted?: boolean } = {}
) {
  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    include: {
      responses: true,
      mockTest: {
        include: {
          questions: {
            include: {
              question: { include: { options: true } },
            },
          },
        },
      },
    },
  });

  if (!attempt) throw new Error("Attempt not found");

  if (attempt.status !== "IN_PROGRESS") {
    return attempt;
  }

  const snapshot = snapshotOf(attempt.configSnapshot);
  const mockTest = attempt.mockTest;
  const policy: MarkingPolicy =
    snapshot.markingPolicy || (mockTest.markingPolicy as MarkingPolicy) || "question";
  const testPositive = snapshot.positiveMarks ?? mockTest.positiveMarks;
  const testNegative = snapshot.negativeMarks ?? mockTest.negativeMarks;
  const unattemptedMarks = snapshot.unattemptedMarks ?? mockTest.unattemptedMarks ?? 0;

  const questionMarks = new Map<string, { positive: number; negative: number }>();
  for (const mtq of mockTest.questions) {
    const question = mtq.question;
    questionMarks.set(question.id, {
      positive:
        policy === "test"
          ? testPositive
          : mtq.positiveMarks ?? question.positiveMarks ?? testPositive,
      negative:
        policy === "test"
          ? testNegative
          : mtq.negativeMarks ?? question.negativeMarks ?? testNegative,
    });
  }

  const correctKeys = new Map<string, string | null>();
  for (const mtq of mockTest.questions) {
    const correct = mtq.question.options.find((option) => option.isCorrect);
    correctKeys.set(mtq.question.id, correct?.optionKey ?? null);
  }

  const scoredResponses = attempt.responses.map((response) => {
    const correctKey = correctKeys.get(response.questionId) ?? null;
    const isCorrect =
      response.selectedOption != null && correctKey != null && response.selectedOption === correctKey;
    const marks = questionMarks.get(response.questionId);
    const marksAwarded =
      response.selectedOption == null
        ? unattemptedMarks
        : isCorrect
          ? marks?.positive ?? testPositive
          : -(marks?.negative ?? testNegative);
    return { id: response.id, isCorrect, marksAwarded };
  });

  const result = computeScore({
    responses: attempt.responses.map((response) => {
      const correctKey = correctKeys.get(response.questionId) ?? null;
      return {
        questionId: response.questionId,
        selectedOption: response.selectedOption,
        isCorrect:
          response.selectedOption != null &&
          correctKey != null &&
          response.selectedOption === correctKey,
      };
    }),
    questionMarks,
    policy,
    testPositive,
    testNegative,
    unattemptedMarks,
    totalQuestions: mockTest.questions.length,
  });

  const endedAt = new Date();
  const deadline = attemptDeadline(attempt);
  const endForTiming = endedAt < deadline ? endedAt : deadline;
  const timeTakenSec = Math.max(
    0,
    Math.floor((endForTiming.getTime() - attempt.startedAt.getTime()) / 1000)
  );

  await prisma.$transaction([
    ...scoredResponses.map((response) =>
      prisma.studentResponse.update({
        where: { id: response.id },
        data: { isCorrect: response.isCorrect, marksAwarded: response.marksAwarded },
      })
    ),
    prisma.testAttempt.update({
      where: { id: attempt.id },
      data: {
        submittedAt: endedAt,
        status: options.autoSubmitted || endedAt >= deadline ? "AUTO_SUBMITTED" : "SUBMITTED",
        score: result.score,
        maxScore: result.maxScore,
        correctCount: result.correctCount,
        incorrectCount: result.incorrectCount,
        unattemptedCount: result.unattemptedCount,
        percentage: result.percentage,
        accuracy: result.accuracy,
        timeTakenSec,
        timeLeftSec: 0,
        synced: true,
      },
    }),
  ]);

  return prisma.testAttempt.findUnique({ where: { id: attempt.id } });
}
