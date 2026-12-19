/**
 * Scoring engine (Section 12).
 *
 * Final Score = Sum of marks for correct responses
 *             - Sum of negative marks for incorrect responses.
 *             + Unattempted marks for unattempted questions (normally 0).
 *
 * Marking policy:
 *   - "question": use question-level marks (from mock_test_questions override or question).
 *   - "test": use test-level configured marks.
 *   - "mixed": question-level where available, test-level defaults otherwise.
 */

export interface ScoringInput {
  responses: Array<{
    questionId: string;
    selectedOption: string | null;
    isCorrect: boolean;
  }>;
  questionMarks: Map<string, { positive: number; negative: number }>;
  policy: "question" | "test" | "mixed";
  testPositive: number;
  testNegative: number;
  unattemptedMarks: number;
  totalQuestions: number;
}

export function computeScore(input: ScoringInput) {
  const {
    responses,
    questionMarks,
    policy,
    testPositive,
    testNegative,
    unattemptedMarks,
  } = input;

  let score = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;

  const questionIds = Array.from(questionMarks.keys());

  for (const qId of questionIds) {
    const marks = questionMarks.get(qId);
    if (!marks) continue;

    const positive =
      policy === "test" ? testPositive : marks.positive ?? testPositive;
    const negative =
      policy === "test" ? testNegative : marks.negative ?? testNegative;

    const response = responses.find((r) => r.questionId === qId);
    if (!response || response.selectedOption == null) {
      unattemptedCount++;
      score += unattemptedMarks;
      continue;
    }

    if (response.isCorrect) {
      correctCount++;
      score += positive;
    } else {
      incorrectCount++;
      score -= negative;
    }
  }

  if (score < 0) score = 0;

  const maxScore = questionIds.reduce((sum, qId) => {
    const m = questionMarks.get(qId);
    return sum + (m ? (policy === "test" ? testPositive : m.positive ?? testPositive) : testPositive);
  }, 0);

  const percentage = maxScore > 0 ? (score / maxScore) * 100 : 0;
  const attempted = correctCount + incorrectCount;
  const accuracy = attempted > 0 ? (correctCount / attempted) * 100 : 0;

  return {
    score,
    maxScore,
    correctCount,
    incorrectCount,
    unattemptedCount,
    percentage,
    accuracy,
  };
}
