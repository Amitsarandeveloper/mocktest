import {
  readDocxAsHtml,
  readDocxAsRawText,
  detectFileFormat,
} from "./document-reader";
import { detectTables } from "./table-detector";
import { parseQuestionsFromText } from "../parsers/text-mcq-parser";
import {
  isQuestionBlock,
  extractQuestionBlock,
  extractOptions,
  extractQuestionText,
  extractQuestionType,
  extractSolution,
  extractMarks,
} from "./question-extractor";
import { validateQuestions, ValidationResult } from "./question-validator";
import type { ParseResult, ExtractedQuestion, FileFormat } from "@/types";

/**
 * Main DOCX parser entry point.
 *
 * Reads every table in the document, identifies repeated 8-row question blocks,
 * extracts fields, validates, and returns a ParseResult.
 */

export async function parseDocx(
  input: ArrayBuffer | Buffer,
  fileName: string
): Promise<ParseResult> {
  const errors: string[] = [];
  const questions: ExtractedQuestion[] = [];

  let html: string;
  try {
    html = await readDocxAsHtml(input);
  } catch (err) {
    errors.push(`Failed to read DOCX: ${err instanceof Error ? err.message : String(err)}`);
    return { questions, errors, fileFormat: "DOCX", sourceFile: fileName };
  }

  const grids = detectTables(html);
  if (grids.length === 0) {
    const rawText = await readDocxAsRawText(input).catch(() => "");
    const textQuestions = parseQuestionsFromText(rawText, fileName);
    if (textQuestions.length > 0) {
      return { questions: textQuestions, errors, fileFormat: "DOCX", sourceFile: fileName };
    }
    errors.push("No tables found in document");
    return { questions, errors, fileFormat: "DOCX", sourceFile: fileName };
  }

  let questionIndex = 0;
  for (const grid of grids) {
    if (!isQuestionBlock(grid)) continue;
    questionIndex++;
    try {
      const q = extractQuestionBlock(grid, questionIndex - 1, fileName);
      questions.push(q);
    } catch (err) {
      errors.push(`Question block #${questionIndex}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (questions.length === 0 && grids.length > 0) {
    const rawText = await readDocxAsRawText(input).catch(() => "");
    const textQuestions = parseQuestionsFromText(rawText, fileName);
    if (textQuestions.length > 0) {
      return { questions: textQuestions, errors, fileFormat: "DOCX", sourceFile: fileName };
    }
    errors.push("No valid 8-row question tables detected");
  }

  return {
    questions,
    errors,
    fileFormat: "DOCX",
    sourceFile: fileName,
  };
}

/** Expose sub-modules for advanced usage */
export const docxParser = {
  parseDocx,
  detectTables,
  extractQuestionBlock,
  extractOptions,
  extractQuestionText,
  extractQuestionType,
  extractSolution,
  extractMarks,
};

export type { ParseResult, ExtractedQuestion, ValidationResult };
export { readDocxAsHtml, detectFileFormat, validateQuestions };
