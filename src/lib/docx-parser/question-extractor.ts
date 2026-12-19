import type { TableGrid } from "./table-detector";
import {
  cellText,
  firstColText,
  secondColText,
  thirdColText,
} from "./table-detector";
import type { ExtractedQuestion, ExtractedOption } from "@/types";

const LABELS = {
  question: "question",
  type: "type",
  option: "option",
  solution: "solution",
  marks: "marks",
};

function labelOf(text: string): string | null {
  const t = text.toLowerCase().trim();
  if (t === "question") return LABELS.question;
  if (t === "type") return LABELS.type;
  if (t === "option") return LABELS.option;
  if (t === "solution") return LABELS.solution;
  if (t === "marks") return LABELS.marks;
  return null;
}

/**
 * Detect whether a table grid represents a single question block:
 * 8 rows, 3 columns, first column containing the sequence
 * Question, Type, Option, Option, Option, Option, Solution, Marks.
 */
export function isQuestionBlock(grid: TableGrid): boolean {
  if (grid.rows < 8 || grid.cols < 2) return false;
  const labels: string[] = [];
  for (let r = 0; r < Math.min(grid.rows, 12); r++) {
    const l = labelOf(firstColText(grid, r));
    if (l) labels.push(l);
  }
  const joined = labels.join("|");
  return (
    joined.includes("question") &&
    joined.includes("type") &&
    joined.includes("option") &&
    joined.includes("solution") &&
    joined.includes("marks")
  );
}

function extractOptionStatus(text: string): "correct" | "incorrect" | "missing" {
  const t = text.toLowerCase().trim();
  if (t === "correct") return "correct";
  if (t === "incorrect") return "incorrect";
  return "missing";
}

export function extractOptionRows(grid: TableGrid): { startRow: number; rows: number[] } | null {
  let startRow = -1;
  let count = 0;
  const rows: number[] = [];
  for (let r = 0; r < grid.rows; r++) {
    if (labelOf(firstColText(grid, r)) === LABELS.option) {
      if (startRow === -1) startRow = r;
      rows.push(r);
      count++;
    }
  }
  if (count === 0) return null;
  return { startRow, rows };
}

export function extractOptions(grid: TableGrid): ExtractedOption[] {
  const keys: ExtractedOption["key"][] = ["A", "B", "C", "D"];
  const optionRows = extractOptionRows(grid);
  const options: ExtractedOption[] = [];

  if (!optionRows) {
    keys.forEach((key, i) => {
      options.push({
        key,
        textEn: "",
        textHi: undefined,
        status: "missing",
        isCorrect: false,
      });
    });
    return options;
  }

  optionRows.rows.forEach((r, i) => {
    const key = keys[i] ?? ("A" as ExtractedOption["key"]);
    const rawOptionText = secondColText(grid, r);
    const cleaned = rawOptionText.replace(/^\(?[A-Da-d]\s*[.):]\s*/, "").trim();
    const split = splitBilingual(cleaned || rawOptionText);
    const status = extractOptionStatus(thirdColText(grid, r));
    options.push({
      key,
      textEn: split.en || split.hi || "",
      textHi: split.en ? split.hi : undefined,
      status,
      isCorrect: status === "correct",
    });
  });

  // Pad to 4 if fewer
  while (options.length < 4) {
    const key = keys[options.length] as ExtractedOption["key"];
    options.push({ key, textEn: "", textHi: undefined, status: "missing", isCorrect: false });
  }

  return options.slice(0, 4);
}

export function parsePositiveMarks(text: string): number | undefined {
  const n = parseFloat(text.replace(/[^0-9.-]/g, ""));
  return Number.isNaN(n) ? undefined : n;
}

export function parseNegativeMarks(text: string): number | undefined {
  const n = parseFloat(text.replace(/[^0-9.-]/g, ""));
  return Number.isNaN(n) ? undefined : n;
}

export function extractQuestionText(grid: TableGrid): { en: string; hi?: string } {
  for (let r = 0; r < grid.rows; r++) {
    if (labelOf(firstColText(grid, r)) === LABELS.question) {
      return splitBilingual(secondColText(grid, r));
    }
  }
  return { en: "", hi: undefined };
}

export function extractQuestionType(grid: TableGrid): string {
  for (let r = 0; r < grid.rows; r++) {
    if (labelOf(firstColText(grid, r)) === LABELS.type) {
      return secondColText(grid, r).toLowerCase().trim() || "multiple_choice";
    }
  }
  return "unknown";
}

export function extractSolution(grid: TableGrid): { en?: string; hi?: string } {
  for (let r = 0; r < grid.rows; r++) {
    if (labelOf(firstColText(grid, r)) === LABELS.solution) {
      return splitBilingual(secondColText(grid, r));
    }
  }
  return { en: undefined, hi: undefined };
}

export function extractMarks(grid: TableGrid): { positive?: number; negative?: number } {
  for (let r = 0; r < grid.rows; r++) {
    if (labelOf(firstColText(grid, r)) === LABELS.marks) {
      const pos = parsePositiveMarks(secondColText(grid, r));
      const neg = parseNegativeMarks(thirdColText(grid, r));
      return { positive: pos, negative: neg };
    }
  }
  return { positive: undefined, negative: undefined };
}

/** Split bilingual text into English and Hindi parts by script detection. */
export function splitBilingual(text: string): { en: string; hi?: string } {
  const t = text.trim();
  if (!t) return { en: "", hi: undefined };
  const hasDevanagari = /[\u0900-\u097F]/.test(t);
  const hasLatin = /[A-Za-z]/.test(t);

  if (hasDevanagari && hasLatin) {
    // Prefer explicit separators (never split inside hyphenated words like P-type or cut-in).
    const sepParts = t
      .split(/\s*\/\s*|\s*\|\s*|\s+[–—-]\s+|\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (sepParts.length > 1) {
      const enParts: string[] = [];
      const hiParts: string[] = [];
      for (const p of sepParts) {
        if (/[\u0900-\u097F]/.test(p)) hiParts.push(p);
        else enParts.push(p);
      }
      if (enParts.length > 0 && hiParts.length > 0) {
        return {
          en: enParts.join(" ").trim(),
          hi: hiParts.join(" ").trim() || undefined,
        };
      }
    }
    // Fallback: split at the first Devanagari character (English first, then Hindi).
    const hiIdx = t.search(/[\u0900-\u097F]/);
    if (hiIdx > 0) {
      return {
        en: t.slice(0, hiIdx).trim(),
        hi: t.slice(hiIdx).trim(),
      };
    }
    // Hindi first, then English.
    const latIdx = t.search(/[A-Za-z]/);
    if (latIdx > 0) {
      return {
        en: t.slice(latIdx).trim(),
        hi: t.slice(0, latIdx).trim(),
      };
    }
  }

  if (hasDevanagari && !hasLatin) {
    return { en: "", hi: t };
  }
  return { en: t, hi: undefined };
}

export function extractQuestionBlock(grid: TableGrid, tableIndex: number, sourceFile?: string): ExtractedQuestion & { sourcePosition?: string; originalQuestionNumber?: number } {
  const q = extractQuestionText(grid);
  const type = extractQuestionType(grid);
  const options = extractOptions(grid);
  const solution = extractSolution(grid);
  const marks = extractMarks(grid);

  const correctCount = options.filter((o) => o.isCorrect).length;
  const missingStatus = options.some((o) => o.status === "missing");

  const warnings: string[] = [];
  if (correctCount === 0) warnings.push("No option marked correct");
  if (correctCount > 1) warnings.push("Multiple options marked correct");
  if (missingStatus) warnings.push("Missing correctness status on one or more options");
  if (!q.en) warnings.push("Missing question text");
  if (!solution.en) warnings.push("Missing solution");
  if (marks.positive === undefined) warnings.push("Missing positive marks");
  if (marks.negative === undefined) warnings.push("Missing negative marks");
  if (type !== "multiple_choice") warnings.push(`Unsupported question type: ${type}`);

  // Extract original question number from question text if present (e.g. "Q1.", "1.", "Q 1:")
  const questionNumberMatch = q.en.match(/^(?:Q\s*)?(\d+)[\.\:\)]/);
  const originalQuestionNumber = questionNumberMatch ? parseInt(questionNumberMatch[1], 10) : tableIndex + 1;

  return {
    questionEn: q.en,
    questionHi: q.hi,
    questionType: type,
    options,
    solutionEn: solution.en,
    solutionHi: solution.hi,
    positiveMarks: marks.positive,
    negativeMarks: marks.negative,
    sourceFile,
    sourceFileType: sourceFile ? sourceFile.split(".").pop()?.toUpperCase() : undefined,
    sourcePageNumber: undefined, // DOCX doesn't have page numbers; set by PDF parser
    originalQuestionNumber,
    sourceSection: undefined,
    sourcePosition: `Table ${tableIndex + 1}`,
    sourceTextReference: q.en?.slice(0, 80),
    validationWarnings: warnings,
    isValid: warnings.length === 0,
    difficulty: undefined,
    topic: undefined,
  };
}
