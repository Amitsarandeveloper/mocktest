import { splitBilingual } from "../docx-parser/question-extractor";
import type { ExtractedQuestion, OptionKey } from "@/types";

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];
const PAGE_MARKER_RE = /^\[\[PAGE:(\d+)\]\]$/;

export interface PageTextInput {
  pageNumber: number;
  text: string;
}

/**
 * Parse MCQ questions from unstructured plain text (TXT, PDF text, or DOCX
 * without 8-row tables), including PDF-exported 8-row MCQ tables.
 * Supports:
 *   - Question prefixes: Q1., Q.1, Q1), Q:, Question 1:, 1., 1), standalone "Question" table header
 *   - Options: A., A), (A), A:, Option (A) ... [correct|incorrect]
 *   - Answer lines: Ans:, Answer:, Correct Answer:, Correct:, Key:, उत्तर:
 *   - Solution lines: Sol:, Solution:, Explanation:, Exp:, व्याख्या:
 *   - Marks lines: Marks 1 0
 *   - Trailing answer key blocks: "Answer Key: 1. A  2. B ..." or "1-A, 2-B"
 */
export function parseQuestionsFromText(
  rawTextOrPages: string | PageTextInput[],
  fileName: string
): ExtractedQuestion[] {
  const sourceFileType = fileName.split(".").pop()?.toUpperCase();
  const rawText = Array.isArray(rawTextOrPages)
    ? rawTextOrPages
        .map((p) => `[[PAGE:${p.pageNumber}]]\n${p.text}`)
        .join("\n")
    : rawTextOrPages;

  const normalized = rawText.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return [];

  // Extract trailing answer key map if present (e.g. "Answer Key\n1. A  2. B")
  const answerKeyMap = new Map<number, OptionKey>();
  let bodyText = normalized;
  const keyHeaderMatch = normalized.match(/\n\s*(?:answer\s*key|answers|key)\s*:?\s*\n([\s\S]+)$/i);
  if (keyHeaderMatch && keyHeaderMatch.index !== undefined) {
    const keySection = keyHeaderMatch[1];
    const pairs = [
      ...keySection.matchAll(
        /(?:^|[\s,;])(?:q\.?\s*)?(\d{1,4})\s*[.):\-–—]\s*\(?([A-Da-d])\)?(?=$|[\s,;])/gm
      ),
    ];
    if (pairs.length >= 2) {
      for (const m of pairs) {
        answerKeyMap.set(Number.parseInt(m[1], 10), m[2].toUpperCase() as OptionKey);
      }
      bodyText = normalized.slice(0, keyHeaderMatch.index).trim();
    }
  }

  // Split into lines and expand inline options like "(A) Foo (B) Bar" or "A) Foo B) Bar"
  const rawLines = bodyText.split("\n").map((l) => l.trim()).filter(Boolean);
  const lines: string[] = [];
  for (const line of rawLines) {
    if (PAGE_MARKER_RE.test(line)) {
      lines.push(line);
      continue;
    }
    const expanded = line
      .replace(/\s+(?=\(?[B-Db-d][.)]\s+)/g, "\n")
      .replace(/\b(correct|incorrect)\s+(?=(?:Solution|Ans(?:wer)?|Explanation|Marks)\b)/gi, "$1\n")
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    lines.push(...expanded);
  }

  interface DraftBlock {
    number?: number;
    pageNumber?: number;
    questionLines: string[];
    options: Partial<Record<OptionKey, string>>;
    optionStatuses: Partial<Record<OptionKey, "correct" | "incorrect">>;
    correctKey?: OptionKey;
    solutionLines: string[];
    positiveMarks?: number;
    negativeMarks?: number;
    currentTarget: "question" | OptionKey | "solution" | null;
  }

  const blocks: DraftBlock[] = [];
  let current: DraftBlock | null = null;
  let currentPage: number | undefined = Array.isArray(rawTextOrPages) ? 1 : undefined;

  const bareQuestionLabelRe = /^question$/i;
  const typeLineRe = /^type\s+(?:multiple_choice|mcq|single_choice|other)$/i;
  const bareOptionLabelRe = /^option$/i;
  const bareSolutionLabelRe = /^solution\s*:?\s*$/i;
  const solutionPrefixRe = /^solution\s+((?:ans(?:wer)?|exp(?:lanation)?)\b.*)$/i;
  const marksLineRe = /^marks\s+(\d+(?:\.\d+)?)(?:\s+(\d+(?:\.\d+)?))?$/i;

  const qStartRe =
    /^(?:(?:question|ques|q)\.?\s*(\d{1,4})\s*[.):\-]?|(?:question|ques|q)\s*[:.)\-]|(\d{1,4})\s*[.)])\s*(.*)$/i;
  const optStartRe = /^(?:option\s+)?\(?([A-Da-d])\s*[.):]\s*(.+)$/i;
  const ansRe =
    /^(?:ans(?:wer)?(?:\s*key)?|correct(?:\s*(?:answer|option))?|key|उत्तर)\s*[:.\-–]?\s*\(?([A-Da-d])\)?(?:\b.*)?$/i;
  const solRe = /^(?:sol(?:ution)?|exp(?:lanation)?|व्याख्या)\s*[:.\-–]\s*(.*)$/i;
  const optStatusSuffixRe = /\s+(correct|incorrect)(?:\s+option)?$/i;

  function ensureBlock(pageNum?: number): DraftBlock {
    return {
      pageNumber: pageNum,
      questionLines: [],
      options: {},
      optionStatuses: {},
      solutionLines: [],
      currentTarget: "question",
    };
  }

  function applyOptionText(block: DraftBlock, key: OptionKey, rawOptText: string) {
    let text = rawOptText.trim();
    const statusMatch = text.match(optStatusSuffixRe);
    if (statusMatch) {
      const tag = statusMatch[1].toLowerCase() as "correct" | "incorrect";
      block.optionStatuses[key] = tag;
      if (tag === "correct") {
        block.correctKey = key;
      }
      text = text.slice(0, statusMatch.index).trim();
    }
    block.options[key] = text;
  }

  for (const line of lines) {
    const pageMatch = line.match(PAGE_MARKER_RE);
    if (pageMatch) {
      currentPage = Number.parseInt(pageMatch[1], 10);
      continue;
    }

    // Table row label: standalone "Question" starts a new question if current already has options or doesn't exist
    if (bareQuestionLabelRe.test(line)) {
      const hasOptionsAlready = current && Object.keys(current.options).length > 0;
      if (!current || hasOptionsAlready) {
        if (current) blocks.push(current);
        current = ensureBlock(currentPage);
      }
      current.currentTarget = "question";
      continue;
    }

    if (typeLineRe.test(line)) {
      if (current) current.currentTarget = null;
      continue;
    }

    if (bareOptionLabelRe.test(line)) {
      if (current) current.currentTarget = null;
      continue;
    }

    if (bareSolutionLabelRe.test(line)) {
      if (current) current.currentTarget = "solution";
      continue;
    }

    const solPrefixMatch = line.match(solutionPrefixRe);
    const effectiveLine = solPrefixMatch && current ? (() => {
      current.currentTarget = "solution";
      return solPrefixMatch[1].trim();
    })() : line;

    const marksMatch = effectiveLine.match(marksLineRe);
    if (marksMatch && current) {
      current.positiveMarks = Number.parseFloat(marksMatch[1]);
      if (marksMatch[2] !== undefined) {
        current.negativeMarks = Number.parseFloat(marksMatch[2]);
      }
      current.currentTarget = null;
      continue;
    }

    const ansMatch = effectiveLine.match(ansRe);
    if (ansMatch && current) {
      current.correctKey = ansMatch[1].toUpperCase() as OptionKey;
      // Preserve "Answer: (A) ..." inside solutionLines only if we're already in solution
      if (current.currentTarget === "solution") {
        current.solutionLines.push(effectiveLine);
      } else {
        current.currentTarget = null;
      }
      continue;
    }

    const solMatch = effectiveLine.match(solRe);
    if (solMatch && current) {
      if (solMatch[1].trim()) current.solutionLines.push(solMatch[1].trim());
      current.currentTarget = "solution";
      continue;
    }

    const optMatch = line.match(optStartRe);
    if (optMatch && current) {
      const key = optMatch[1].toUpperCase() as OptionKey;
      applyOptionText(current, key, optMatch[2]);
      current.currentTarget = key;
      continue;
    }

    const qMatch = line.match(qStartRe);
    if (qMatch) {
      const hasOptionsAlready = current && Object.keys(current.options).length > 0;
      const isEmptyTableHeaderBlock =
        current && current.questionLines.length === 0 && !hasOptionsAlready;
      if (!current || hasOptionsAlready || (/^(?:question|ques|q)/i.test(line) && !isEmptyTableHeaderBlock)) {
        if (current && (current.questionLines.length > 0 || hasOptionsAlready)) {
          blocks.push(current);
          current = ensureBlock(currentPage);
        } else if (!current) {
          current = ensureBlock(currentPage);
        }
      }
      const numStr = qMatch[1] || qMatch[2];
      if (numStr) current.number = Number.parseInt(numStr, 10);
      if (current.pageNumber === undefined && currentPage !== undefined) {
        current.pageNumber = currentPage;
      }
      if (qMatch[3]?.trim()) current.questionLines.push(qMatch[3].trim());
      current.currentTarget = "question";
      continue;
    }

    if (current) {
      if (current.currentTarget === "question") {
        current.questionLines.push(line);
      } else if (current.currentTarget === "solution") {
        current.solutionLines.push(line);
      } else if (current.currentTarget && OPTION_KEYS.includes(current.currentTarget)) {
        const k = current.currentTarget;
        const merged = `${current.options[k] || ""} ${line}`.trim();
        applyOptionText(current, k, merged);
      }
    }
  }
  if (current) blocks.push(current);

  const questions: ExtractedQuestion[] = [];
  blocks.forEach((b, idx) => {
    const rawQuestion = b.questionLines.join(" ").trim();
    const hasAnyOption = OPTION_KEYS.some((k) => Boolean(b.options[k]));
    if (!rawQuestion || !hasAnyOption) return;

    const qSplit = splitBilingual(rawQuestion);
    const solRaw = b.solutionLines.join("\n").trim();
    const solSplit = solRaw ? splitBilingual(solRaw) : { en: undefined, hi: undefined };

    const qNum = b.number ?? idx + 1;
    const correctKey = b.correctKey ?? answerKeyMap.get(qNum);

    const options = OPTION_KEYS.map((key) => {
      const rawOpt = (b.options[key] || "").trim();
      const optSplit = rawOpt ? splitBilingual(rawOpt) : { en: "", hi: undefined };
      const explicitStatus = b.optionStatuses[key];
      const status = correctKey
        ? key === correctKey
          ? ("correct" as const)
          : ("incorrect" as const)
        : explicitStatus ?? ("missing" as const);
      return {
        key,
        textEn: optSplit.en || optSplit.hi || "",
        textHi: optSplit.en ? optSplit.hi : undefined,
        status,
        isCorrect: status === "correct",
      };
    });

    const warnings: string[] = [];
    const correctCount = options.filter((o) => o.isCorrect).length;
    if (correctCount === 0) warnings.push("No option marked correct");
    if (correctCount > 1) warnings.push("Multiple options marked correct");
    if (options.some((o) => !o.textEn && !o.textHi)) warnings.push("Missing one or more option texts");

    questions.push({
      questionEn: qSplit.en || qSplit.hi || rawQuestion,
      questionHi: qSplit.en ? qSplit.hi : undefined,
      questionType: "multiple_choice",
      options,
      solutionEn: solSplit.en || undefined,
      solutionHi: solSplit.hi || undefined,
      positiveMarks: b.positiveMarks ?? 1,
      negativeMarks: b.negativeMarks ?? 0,
      sourceFile: fileName,
      sourceFileType,
      sourcePageNumber: b.pageNumber,
      originalQuestionNumber: qNum,
      sourceTextReference: (qSplit.en || rawQuestion).slice(0, 80),
      validationWarnings: warnings,
      isValid: warnings.length === 0,
    });
  });

  return questions;
}
