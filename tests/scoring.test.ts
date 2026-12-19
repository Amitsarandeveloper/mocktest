import { expect, test, describe } from "vitest";
import { computeScore } from "@/lib/scoring";

function marksMap(entries: [string, { positive: number; negative: number }][]) {
  return new Map(entries);
}

describe("Scoring engine", () => {
  test("question-level marking policy", () => {
    const qm = marksMap([
      ["q1", { positive: 1, negative: 0 }],
      ["q2", { positive: 2, negative: 1 }],
      ["q3", { positive: 1, negative: 0 }],
    ]);
    const responses = [
      { questionId: "q1", selectedOption: "A", isCorrect: true },
      { questionId: "q2", selectedOption: "B", isCorrect: false },
      { questionId: "q3", selectedOption: null, isCorrect: false },
    ];
    const r = computeScore({ responses, questionMarks: qm, policy: "question", testPositive: 1, testNegative: 0, unattemptedMarks: 0, totalQuestions: 3 });
    // q1 correct +1, q2 incorrect -1, q3 unattempted 0 => score 0
    expect(r.score).toBe(0);
    expect(r.correctCount).toBe(1);
    expect(r.incorrectCount).toBe(1);
    expect(r.unattemptedCount).toBe(1);
    expect(r.maxScore).toBe(4);
  });

  test("test-level marking policy ignores question-level", () => {
    const qm = marksMap([
      ["q1", { positive: 5, negative: 5 }],
      ["q2", { positive: 5, negative: 5 }],
    ]);
    const responses = [
      { questionId: "q1", selectedOption: "A", isCorrect: true },
      { questionId: "q2", selectedOption: "B", isCorrect: false },
    ];
    const r = computeScore({ responses, questionMarks: qm, policy: "test", testPositive: 1, testNegative: 1, unattemptedMarks: 0, totalQuestions: 2 });
    // q1 +1, q2 -1 => score 0
    expect(r.score).toBe(0);
    expect(r.maxScore).toBe(2);
  });

  test("never negative - clamps at zero", () => {
    const qm = marksMap([
      ["q1", { positive: 1, negative: 2 }],
      ["q2", { positive: 1, negative: 2 }],
    ]);
    const responses = [
      { questionId: "q1", selectedOption: "A", isCorrect: false },
      { questionId: "q2", selectedOption: "B", isCorrect: false },
    ];
    const r = computeScore({ responses, questionMarks: qm, policy: "question", testPositive: 1, testNegative: 0, unattemptedMarks: 0, totalQuestions: 2 });
    expect(r.score).toBe(0);
  });

  test("mixed policy uses question-level where available", () => {
    const qm = marksMap([
      ["q1", { positive: 3, negative: 0 }],
      ["q2", { positive: 0, negative: 0 }], // missing positive -> fallback
    ]);
    const responses = [
      { questionId: "q1", selectedOption: "A", isCorrect: true },
      { questionId: "q2", selectedOption: "B", isCorrect: true },
    ];
    const r = computeScore({ responses, questionMarks: qm, policy: "mixed", testPositive: 1, testNegative: 0, unattemptedMarks: 0, totalQuestions: 2 });
    // q1 +3 (question-level), q2 +0 (question-level 0 is explicit, not fallback)
    expect(r.score).toBe(3);
  });
});
