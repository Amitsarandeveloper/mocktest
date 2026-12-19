import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import prisma from "@/lib/db";
import { parseFile, type ParseResult } from "@/lib/parsers";
import { validateQuestions } from "@/lib/docx-parser/question-validator";
import type { FileFormat, ImportStatus } from "@prisma/client";

class ParseTimeoutError extends Error {}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timeoutId: NodeJS.Timeout | null = null;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new ParseTimeoutError("Import timed out after 2 minutes")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timeoutId) clearTimeout(timeoutId);
  });
}

export async function POST(req: Request) {
  try {
    const user = await requireAdmin();
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const source = (formData.get("source") || "local") as string;
    const driveFileId = formData.get("driveFileId");
    const driveFileIdStr = driveFileId == null ? undefined : String(driveFileId);

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();

    // Real 2-minute timeout using Promise.race
    let result: ParseResult;
    try {
      result = await withTimeout(parseFile(arrayBuffer, file.name), 120000);
    } catch (err: unknown) {
      const isTimeout = err instanceof ParseTimeoutError;
      const msg = err instanceof Error ? err.message : undefined;
      return NextResponse.json(
        { error: msg || (isTimeout ? "File parsing timed out" : "Failed to parse file") },
        { status: isTimeout ? 504 : 400 }
      );
    }

    // Validate all questions
    const validation = validateQuestions(result.questions);

    const status: ImportStatus = result.questions.length > 0 ? "COMPLETED" : "FAILED";

    // Store imported file record
    const importedFile = await prisma.importedFile.create({
      data: {
        userId: user.id,
        fileName: file.name,
        fileFormat: result.fileFormat as FileFormat,
        fileSize: arrayBuffer.byteLength,
        source: String(source),
        driveFileId: driveFileIdStr,
        totalDetected: result.questions.length,
        totalValid: validation.valid,
        totalInvalid: validation.invalid,
        totalPending: validation.pendingReview,
        status,
        errorMessage: result.questions.length === 0 ? "No questions detected in file" : undefined,
      },
    });

    return NextResponse.json({
      importedFileId: importedFile.id,
      fileFormat: result.fileFormat,
      totalDetected: result.questions.length,
      totalValid: validation.valid,
      totalInvalid: validation.invalid,
      totalPending: validation.pendingReview,
      errors: result.errors,
      questions: result.questions.map((q, i) => ({
        id: `preview-${i}`,
        ...q,
        status: "pending" as const,
        selected: true,
      })),
      validation,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Import failed" }, { status: 500 });
  }
}
