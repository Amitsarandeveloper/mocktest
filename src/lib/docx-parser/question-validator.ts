/**
 * Question validator - validation rules for imported questions.
 */

import type { ExtractedQuestion } from "@/types";

export interface ValidationResult {
  isValid: boolean;
  warnings: string[];
  errors: string[];
}

export function validateQuestion(q: ExtractedQuestion): ValidationResult {
  const warnings: string[] = [...(q.validationWarnings || [])];
  const errors: string[] = [];

  if (!q.questionEn && !q.questionHi) {
    errors.push("Question text is missing in both languages");
  }
  if (q.options.length === 0 || q.options.every((o) => !o.textEn && !o.textHi)) {
    errors.push("No options extracted");
  }
  const correctCount = q.options.filter((o) => o.isCorrect).length;
  if (correctCount === 0) warnings.push("No option marked correct");
  if (correctCount > 1) warnings.push("Multiple options marked correct");
  if (q.options.some((o) => o.status === "missing")) warnings.push("Missing correctness status");

  return {
    isValid: errors.length === 0,
    warnings,
    errors,
  };
}

export function validateQuestions(questions: ExtractedQuestion[]): {
  valid: number;
  invalid: number;
  pendingReview: number;
  results: ValidationResult[];
} {
  let valid = 0;
  let invalid = 0;
  let pendingReview = 0;
  const results: ValidationResult[] = [];

  for (const q of questions) {
    const r = validateQuestion(q);
    results.push(r);
    if (r.errors.length > 0) invalid++;
    else if (r.warnings.length > 0) pendingReview++;
    else valid++;
  }

  return { valid, invalid, pendingReview, results };
}
