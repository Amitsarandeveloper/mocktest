/**
 * Answer detector - determines the correct option from correctness status.
 * Never guesses. Flags if exactly one correct option is not present.
 */

import type { ExtractedOption } from "@/types";

export function detectCorrectOption(options: ExtractedOption[]): {
  correctKey: "A" | "B" | "C" | "D" | null;
  correctCount: number;
  flagged: boolean;
  reason?: string;
} {
  const correct = options.filter((o) => o.isCorrect);
  const correctCount = correct.length;
  let flagged = false;
  let reason: string | undefined;

  if (correctCount === 0) {
    flagged = true;
    reason = "No option marked correct";
  } else if (correctCount > 1) {
    flagged = true;
    reason = `Multiple options marked correct (${correctCount})`;
  }

  return {
    correctKey: correctCount === 1 ? (correct[0].key as "A" | "B" | "C" | "D") : null,
    correctCount,
    flagged,
    reason,
  };
}

export function optionStatusLabel(status: "correct" | "incorrect" | "missing"): string {
  switch (status) {
    case "correct": return "Correct";
    case "incorrect": return "Incorrect";
    default: return "Not marked";
  }
}
