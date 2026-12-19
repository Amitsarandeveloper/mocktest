import { describe, expect, test } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import { detectTables } from "@/lib/docx-parser/table-detector";
import { parseFile } from "@/lib/parsers";
import { parseQuestionsFromText } from "@/lib/parsers/text-mcq-parser";

describe("Server-safe parsers (no DOMParser)", () => {
  test("detectTables works even when global DOMParser is undefined", () => {
    const original = globalThis.DOMParser;
    // Simulate Node.js server route where DOMParser does not exist
    (globalThis as unknown as { DOMParser?: typeof DOMParser }).DOMParser = undefined;
    try {
      const html = `
        <table>
          <tr><td>Question</td><td><p>What is <strong>news</strong> &amp; media?</p></td><td></td></tr>
          <tr><td>Type</td><td>multiple_choice</td><td></td></tr>
          <tr><td rowspan="2">Option</td><td>Alpha</td><td>correct</td></tr>
          <tr><td>Beta</td><td>incorrect</td></tr>
        </table>
      `;
      const tables = detectTables(html);
      expect(tables).toHaveLength(1);
      expect(tables[0].rows).toBe(4);
      expect(tables[0].cols).toBe(3);
      expect(tables[0].grid[0][1]).toBe("What is news & media?");
      expect(tables[0].grid[2][0]).toBe("Option");
      expect(tables[0].grid[3][0]).toBe("Option");
      expect(tables[0].grid[3][1]).toBe("Beta");
    } finally {
      globalThis.DOMParser = original;
    }
  });

  test("parseFile parses DOCX fixture without DOMParser", async () => {
    const original = globalThis.DOMParser;
    (globalThis as unknown as { DOMParser?: typeof DOMParser }).DOMParser = undefined;
    try {
      const buf = fs.readFileSync(path.join(__dirname, "fixture.docx"));
      const res = await parseFile(buf, "fixture.docx");
      expect(res.fileFormat).toBe("DOCX");
      expect(res.questions).toHaveLength(3);
    } finally {
      globalThis.DOMParser = original;
    }
  });

  test("parseQuestionsFromText handles numbered MCQs and trailing answer keys", () => {
    const txt = `
1. Which Indian newspaper was started in 1780?
(A) Bengal Gazette
(B) The Hindu
(C) Times of India
(D) Indian Express

Q2. Who coined Fourth Estate?
A) Edmund Burke B) Walter Lippmann C) Wilbur Schramm D) Marshall McLuhan

Answer Key:
1. A
2. A
`;
    const qs = parseQuestionsFromText(txt, "sample.txt");
    expect(qs).toHaveLength(2);
    expect(qs[0].isValid).toBe(true);
    expect(qs[0].options.find((o) => o.isCorrect)?.key).toBe("A");
    expect(qs[1].isValid).toBe(true);
    expect(qs[1].options.find((o) => o.isCorrect)?.key).toBe("A");
  });

  test("parseFile extracts questions from text-based PDF", async () => {
    const pdfContent = `BT /F1 12 Tf 72 720 Td (1. What is a p-type semiconductor?) Tj 0 -20 Td (A. Trivalent impurity) Tj 0 -20 Td (B. Pentavalent impurity) Tj 0 -20 Td (C. Pure silicon) Tj 0 -20 Td (D. Insulator) Tj 0 -20 Td (Ans: A) Tj ET`;
    const minimalPdf = Buffer.from(`%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length ${Buffer.byteLength(pdfContent)} >> stream
${pdfContent}
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000400 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
470
%%EOF`);
    const res = await parseFile(minimalPdf, "semiconductor.pdf");
    expect(res.fileFormat).toBe("PDF");
    expect(res.errors).toHaveLength(0);
    expect(res.questions).toHaveLength(1);
    expect(res.questions[0].questionEn).toContain("p-type semiconductor");
    expect(res.questions[0].options.find((o) => o.isCorrect)?.key).toBe("A");
  });

  test("parseFile extracts all 10 valid bilingual questions from demo DOCX and PDF", async () => {
    const docxBuf = fs.readFileSync(path.join(__dirname, "../demo mock tests/SEMICONDUCTOR 02.docx"));
    const docxRes = await parseFile(docxBuf, "SEMICONDUCTOR 02.docx");
    expect(docxRes.fileFormat).toBe("DOCX");
    expect(docxRes.errors).toHaveLength(0);
    expect(docxRes.questions).toHaveLength(10);
    expect(docxRes.questions.every((q) => q.isValid)).toBe(true);
    expect(docxRes.questions[0].solutionEn).toContain("When P-type and N-type");

    const pdfBuf = fs.readFileSync(path.join(__dirname, "../demo mock tests/SEMICONDUCTOR 02.pdf"));
    const pdfRes = await parseFile(pdfBuf, "SEMICONDUCTOR 02.pdf");
    expect(pdfRes.fileFormat).toBe("PDF");
    expect(pdfRes.errors).toHaveLength(0);
    expect(pdfRes.questions).toHaveLength(10);
    expect(pdfRes.questions.every((q) => q.isValid)).toBe(true);
    expect(pdfRes.questions[7].options.find((o) => o.key === "D")?.textEn).toBe("5.0 V");
  });
});
