/**
 * Auto-detect parser for imported files.
 * Routes to the appropriate format parser based on extension/content.
 */

import path from "node:path";
import { pathToFileURL } from "node:url";
import type { ParseResult, ExtractedQuestion } from "@/types";
import { parseDocx } from "../docx-parser";
import { detectFileFormat } from "../docx-parser/document-reader";
import { parseQuestionsFromText, type PageTextInput } from "./text-mcq-parser";

interface PdfTextItem {
  str?: string;
  transform?: number[];
  hasEOL?: boolean;
}

function toPureUint8Array(input: ArrayBuffer | Buffer | Uint8Array): Uint8Array {
  if (typeof Buffer !== "undefined" && Buffer.isBuffer(input)) {
    return new Uint8Array(input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength));
  }
  if (input instanceof Uint8Array) {
    return new Uint8Array(input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength));
  }
  return new Uint8Array(input);
}

export async function parseFile(
  input: ArrayBuffer | Buffer,
  fileName: string
): Promise<ParseResult> {
  const format = detectFileFormat(fileName);

  switch (format) {
    case "DOCX":
      return parseDocx(input, fileName);
    case "TXT":
      return parseTxt(input, fileName);
    case "CSV":
      return parseCsv(input, fileName);
    case "XLSX":
      return parseXlsx(input, fileName);
    case "JSON":
      return parseJson(input, fileName);
    case "PDF":
      return parsePdf(input, fileName);
    default:
      return {
        questions: [],
        errors: [`Unsupported file format: ${fileName}`],
        fileFormat: "UNKNOWN",
        sourceFile: fileName,
      };
  }
}

/** TXT: flexible MCQ text blocks (Q1./1./Q:, A-D, Ans:, optional Answer Key) */
async function parseTxt(input: ArrayBuffer | Buffer | Uint8Array, fileName: string): Promise<ParseResult> {
  const errors: string[] = [];
  let questions: ExtractedQuestion[] = [];
  try {
    const decoder = new TextDecoder();
    const text = decoder.decode(input as unknown as BufferSource);
    questions = parseQuestionsFromText(text, fileName);
    if (questions.length === 0) {
      errors.push("No questions detected in TXT file");
    }
  } catch (err) {
    errors.push(`TXT parse error: ${err instanceof Error ? err.message : String(err)}`);
  }
  return { questions, errors, fileFormat: "TXT", sourceFile: fileName };
}

/** CSV: columns question_en,option_a,option_b,option_c,option_d,correct_answer,solution_en */
async function parseCsv(input: ArrayBuffer | Buffer, fileName: string): Promise<ParseResult> {
  const errors: string[] = [];
  const questions: ExtractedQuestion[] = [];
  try {
    const { parse } = await import("papaparse");
    const decoder = new TextDecoder();
    const text = decoder.decode(toPureUint8Array(input));
    const result = parse<Record<string, unknown>>(text, { header: true, skipEmptyLines: true });
    const rows = result.data;
    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx];
      const questionEn = String(row.question_en || row.question || "").trim();
      if (!questionEn) continue;
      const correct = String(row.correct_answer || row.correct || "A").trim().toUpperCase();
      const options: ExtractedQuestion["options"] = ["A", "B", "C", "D"].map((k) => {
        const optText = String(row[`option_${k.toLowerCase()}`] || row[`option${k}`] || "").trim();
        return {
          key: k as "A" | "B" | "C" | "D",
          textEn: optText,
          textHi: undefined,
          status: k === correct ? "correct" : "incorrect",
          isCorrect: k === correct,
        };
      });
      questions.push({
        questionEn,
        questionHi: String(row.question_hi || "").trim() || undefined,
        questionType: "multiple_choice",
        options,
        solutionEn: String(row.solution_en || "").trim() || undefined,
        solutionHi: String(row.solution_hi || "").trim() || undefined,
        positiveMarks: row.positive_marks ? Number(row.positive_marks) : 1,
        negativeMarks: row.negative_marks ? Number(row.negative_marks) : 0,
        sourceFile: fileName,
        sourceFileType: "CSV",
        originalQuestionNumber: idx + 1,
        validationWarnings: [],
        isValid: true,
      });
    }
  } catch (err) {
    errors.push(`CSV parse error: ${err instanceof Error ? err.message : String(err)}`);
  }
  return { questions, errors, fileFormat: "CSV", sourceFile: fileName };
}

/** XLSX: first sheet, same columns as CSV */
async function parseXlsx(input: ArrayBuffer | Buffer, fileName: string): Promise<ParseResult> {
  const errors: string[] = [];
  const questions: ExtractedQuestion[] = [];
  try {
    const XLSX = await import("xlsx");
    const workbook = XLSX.read(Buffer.from(toPureUint8Array(input)), { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false });
    if (rows.length < 2) return { questions, errors, fileFormat: "XLSX", sourceFile: fileName };
    const header = rows[0].map((h) => String(h || "").trim().toLowerCase());
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const get = (col: string) => {
        const idx = header.indexOf(col);
        return idx >= 0 ? String(row[idx] || "").trim() : "";
      };
      const questionEn = get("question_en") || get("question");
      if (!questionEn) continue;
      const correct = (get("correct_answer") || get("correct") || "A").toUpperCase();
      const options: ExtractedQuestion["options"] = ["A", "B", "C", "D"].map((k) => {
        const optText = get(`option_${k.toLowerCase()}`) || get(`option${k.toLowerCase()}`);
        return {
          key: k as "A" | "B" | "C" | "D",
          textEn: optText,
          textHi: undefined,
          status: k === correct ? "correct" : "incorrect",
          isCorrect: k === correct,
        };
      });
      questions.push({
        questionEn,
        questionHi: get("question_hi") || undefined,
        questionType: "multiple_choice",
        options,
        solutionEn: get("solution_en") || undefined,
        solutionHi: get("solution_hi") || undefined,
        positiveMarks: get("positive_marks") ? Number(get("positive_marks")) : 1,
        negativeMarks: get("negative_marks") ? Number(get("negative_marks")) : 0,
        sourceFile: fileName,
        sourceFileType: "XLSX",
        originalQuestionNumber: i,
        validationWarnings: [],
        isValid: true,
      });
    }
  } catch (err) {
    errors.push(`XLSX parse error: ${err instanceof Error ? err.message : String(err)}`);
  }
  return { questions, errors, fileFormat: "XLSX", sourceFile: fileName };
}

/** JSON: array of question objects */
async function parseJson(input: ArrayBuffer | Buffer, fileName: string): Promise<ParseResult> {
  const errors: string[] = [];
  const questions: ExtractedQuestion[] = [];
  try {
    const decoder = new TextDecoder();
    const text = decoder.decode(toPureUint8Array(input));
    const data = JSON.parse(text) as Record<string, unknown> | Record<string, unknown>[];
    const arr = Array.isArray(data) ? data : (data.questions as Record<string, unknown>[]) || [];
    for (let idx = 0; idx < arr.length; idx++) {
      const item = arr[idx];
      const questionEn = String(item.question_en || item.question || "").trim();
      if (!questionEn) continue;
      const correct = String(item.correct_answer || item.correct || "A").trim().toUpperCase();
      const optsMap = (item.options && typeof item.options === "object"
        ? (item.options as Record<string, unknown>)
        : {}) as Record<string, unknown>;
      const options: ExtractedQuestion["options"] = ["A", "B", "C", "D"].map((k) => {
        const optText = String(item[`option_${k.toLowerCase()}`] || item[`option${k}`] || optsMap[k] || "").trim();
        return {
          key: k as "A" | "B" | "C" | "D",
          textEn: optText,
          textHi: undefined,
          status: k === correct ? "correct" : "incorrect",
          isCorrect: k === correct,
        };
      });
      questions.push({
        questionEn,
        questionHi: item.question_hi ? String(item.question_hi) : undefined,
        questionType: item.question_type ? String(item.question_type) : "multiple_choice",
        options,
        solutionEn: item.solution_en ? String(item.solution_en) : undefined,
        solutionHi: item.solution_hi ? String(item.solution_hi) : undefined,
        positiveMarks: item.positive_marks ? Number(item.positive_marks) : 1,
        negativeMarks: item.negative_marks ? Number(item.negative_marks) : 0,
        sourceFile: fileName,
        sourceFileType: "JSON",
        originalQuestionNumber: idx + 1,
        validationWarnings: [],
        isValid: true,
      });
    }
  } catch (err) {
    errors.push(`JSON parse error: ${err instanceof Error ? err.message : String(err)}`);
  }
  return { questions, errors, fileFormat: "JSON", sourceFile: fileName };
}

/** PDF: extract text page-by-page using pdfjs-dist legacy Node build */
async function parsePdf(input: ArrayBuffer | Buffer, fileName: string): Promise<ParseResult> {
  const errors: string[] = [];
  let questions: ExtractedQuestion[] = [];
  let totalPages = 0;
  try {
    const pdfjsPath = pathToFileURL(
      path.join(process.cwd(), "node_modules/pdfjs-dist/legacy/build/pdf.mjs")
    ).href;
    const workerPath = pathToFileURL(
      path.join(process.cwd(), "node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs")
    ).href;
    const pdfjsLib = await import(/* webpackIgnore: true */ pdfjsPath);
    if (pdfjsLib.GlobalWorkerOptions) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerPath;
    }

    const bytes = toPureUint8Array(input);
    const loadingTask = pdfjsLib.getDocument({ data: bytes, verbosity: 0 });
    const doc = await loadingTask.promise;
    totalPages = doc.numPages;

    const pages: PageTextInput[] = [];
    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      const page = await doc.getPage(pageNum);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let currentLine = "";
      let lastY: number | null = null;

      for (const item of content.items as PdfTextItem[]) {
        if (!item || typeof item.str !== "string") continue;
        const y = Array.isArray(item.transform) ? item.transform[5] : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 3) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = item.str;
        } else {
          currentLine +=
            (currentLine && item.str && !currentLine.endsWith(" ") && !item.str.startsWith(" ") ? " " : "") +
            item.str;
        }
        if (item.hasEOL) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = "";
          lastY = null;
        } else {
          lastY = y;
        }
      }
      if (currentLine.trim()) lines.push(currentLine.trim());
      pages.push({ pageNumber: pageNum, text: lines.join("\n") });
    }
    if (typeof doc.cleanup === "function") await doc.cleanup();

    const fullTextLength = pages.reduce((sum, p) => sum + p.text.trim().length, 0);
    questions = parseQuestionsFromText(pages, fileName);
    if (questions.length === 0) {
      errors.push(
        fullTextLength < 20
          ? "No selectable text found in PDF (scanned/image PDFs cannot be parsed without OCR). Please use a text-based PDF or DOCX/CSV/JSON."
          : "PDF text was extracted, but no standard MCQ blocks (Q1 / A-D / Ans) were recognized."
      );
    }
  } catch (err) {
    errors.push(`PDF parse error: ${err instanceof Error ? err.message : String(err)}`);
  }
  return { questions, errors, fileFormat: "PDF", sourceFile: fileName, totalPages };
}

export type { ParseResult, ExtractedQuestion };
