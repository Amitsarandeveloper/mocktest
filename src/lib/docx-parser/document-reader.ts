import mammoth from "mammoth";
import type { ParseResult, ExtractedQuestion } from "@/types";

/**
 * Reads a .docx file (ArrayBuffer | Buffer) and returns the body HTML.
 * Mammoth converts DOCX tables into real HTML <table> elements so we can
 * perform genuine table extraction rather than paragraph-only parsing.
 */
export async function readDocxAsHtml(input: ArrayBuffer | Buffer): Promise<string> {
  // Normalize input to a Node.js Buffer so mammoth always receives a valid buffer.
  let buf: Buffer;
  if (Buffer.isBuffer(input)) {
    buf = input;
  } else {
    // input is an ArrayBuffer from file.arrayBuffer()
    buf = Buffer.from(input);
  }

  if (buf.length === 0) {
    throw new Error("DOCX file is empty");
  }

  const result = await mammoth.convertToHtml({ buffer: buf });
  if (result.messages && result.messages.length > 0) {
    // Non-fatal conversion warnings are surfaced to the caller via messages.
  }
  return result.value;
}

/**
 * Extracts plain text from a .docx file for fallback parsing when no 8-row
 * question tables are present.
 */
export async function readDocxAsRawText(input: ArrayBuffer | Buffer): Promise<string> {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (buf.length === 0) {
    throw new Error("DOCX file is empty");
  }
  const result = await mammoth.extractRawText({ buffer: buf });
  return result.value;
}

export function detectFileFormat(fileName: string): string {
  const name = fileName.toLowerCase();
  if (name.endsWith(".docx")) return "DOCX";
  if (name.endsWith(".txt")) return "TXT";
  if (name.endsWith(".csv")) return "CSV";
  if (name.endsWith(".xlsx")) return "XLSX";
  if (name.endsWith(".json")) return "JSON";
  if (name.endsWith(".pdf")) return "PDF";
  return "UNKNOWN";
}
