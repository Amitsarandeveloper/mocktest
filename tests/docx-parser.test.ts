import { expect, test, describe, beforeAll } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { parseDocx } from "@/lib/docx-parser";
import { detectTables } from "@/lib/docx-parser/table-detector";
import { extractQuestionBlock } from "@/lib/docx-parser/question-extractor";
import { validateQuestions } from "@/lib/docx-parser/question-validator";
import type { ExtractedQuestion } from "@/types";
let fixtureBuf: Buffer;
beforeAll(() => {
  fixtureBuf = fs.readFileSync(path.join(__dirname, "fixture.docx"));
});

describe("DOCX table parser (8-row x 3-col format)", () => {
  test("parses repeated question tables from a DOCX file", async () => {
    const result = await parseDocx(fixtureBuf, "NEW TEST FORMAT 1.docx");
    expect(result.errors.length).toBe(0);
    expect(result.questions.length).toBe(3); // 2 valid + 1 malformed (flagged)
  });

  test("extracts bilingual question text", async () => {
    const result = await parseDocx(fixtureBuf, "f.docx");
    const q = result.questions[0];
    expect(q.questionEn).toContain("Who introduced the concept of the Fourth Estate?");
    expect(q.questionHi).toContain("चौथे स्तंभ की अवधारणा");
  });

  test("extracts four options in order A-D", async () => {
    const result = await parseDocx(fixtureBuf, "f.docx");
    const q = result.questions[0];
    expect(q.options.length).toBe(4);
    expect(q.options[0].key).toBe("A");
    expect(q.options[0].textEn).toContain("Edmund Burke");
    expect(q.options[1].key).toBe("B");
    expect(q.options[2].key).toBe("C");
    expect(q.options[3].key).toBe("D");
  });

  test("detects correct option from correctness status", async () => {
    const result = await parseDocx(fixtureBuf, "f.docx");
    const q = result.questions[0];
    const correct = q.options.filter((o) => o.isCorrect);
    expect(correct.length).toBe(1);
    expect(correct[0].key).toBe("A");
    expect(correct[0].status).toBe("correct");
    const incorrect = q.options.filter((o) => !o.isCorrect);
    expect(incorrect.length).toBe(3);
    incorrect.forEach((o) => expect(o.status).toBe("incorrect"));
  });

  test("extracts solution", async () => {
    const result = await parseDocx(fixtureBuf, "f.docx");
    expect(result.questions[0].solutionEn).toContain("Edmund Burke coined");
    expect(result.questions[0].solutionHi).toContain("एडमंड बर्क");
  });

  test("extracts positive and negative marks", async () => {
    const result = await parseDocx(fixtureBuf, "f.docx");
    expect(result.questions[0].positiveMarks).toBe(1);
    expect(result.questions[0].negativeMarks).toBe(0);
  });

  test("flags question with no correct option", async () => {
    const result = await parseDocx(fixtureBuf, "f.docx");
    const bad = result.questions.find((q) => !q.isValid)!;
    expect(bad).toBeDefined();
    expect(bad.validationWarnings.some((w) => w.includes("No option marked correct"))).toBe(true);
  });

  test("preserves Hindi Unicode", async () => {
    const result = await parseDocx(fixtureBuf, "f.docx");
    const hi = result.questions.map((q) => q.questionHi).join(" ");
    expect(/[\u0900-\u097F]/.test(hi)).toBe(true);
  });

  test("validation: valid/invalid/pending counts", () => {
    const qs = [
      { questionEn: "Q1", questionType: "multiple_choice", options: [{ key: "A", textEn: "a", status: "correct", isCorrect: true }, { key: "B", textEn: "b", status: "incorrect", isCorrect: false }, { key: "C", textEn: "c", status: "incorrect", isCorrect: false }, { key: "D", textEn: "d", status: "incorrect", isCorrect: false }], validationWarnings: [], isValid: true },
      { questionEn: "Q2", questionType: "multiple_choice", options: [{ key: "A", textEn: "a", status: "incorrect", isCorrect: false }, { key: "B", textEn: "b", status: "incorrect", isCorrect: false }, { key: "C", textEn: "c", status: "incorrect", isCorrect: false }, { key: "D", textEn: "d", status: "incorrect", isCorrect: false }], validationWarnings: ["No option marked correct"], isValid: false },
      { questionEn: "Q3", questionType: "multiple_choice", options: [{ key: "A", textEn: "a", status: "correct", isCorrect: true }, { key: "B", textEn: "b", status: "correct", isCorrect: true }, { key: "C", textEn: "c", status: "incorrect", isCorrect: false }, { key: "D", textEn: "d", status: "incorrect", isCorrect: false }], validationWarnings: ["Multiple options marked correct"], isValid: false },
    ];
    const { valid, invalid, pendingReview } = validateQuestions(qs as ExtractedQuestion[]);
    expect(valid).toBe(1);
    expect(invalid).toBe(0);
    expect(pendingReview).toBe(2);
  });
});
