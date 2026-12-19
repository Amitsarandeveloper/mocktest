import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import prisma from "@/lib/db";
import { parseFile, type ParseResult } from "@/lib/parsers";
import { validateQuestions } from "@/lib/docx-parser/question-validator";
import type { FileFormat, ImportBatchStatus, ImportStatus } from "@prisma/client";

class ParseTimeoutError extends Error {}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timeoutId: NodeJS.Timeout | null = null;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new ParseTimeoutError("File parsing timed out after 2 minutes")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timeoutId) clearTimeout(timeoutId);
  });
}

export async function POST(req: Request) {
  try {
    const user = await requireAdmin();
    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    const batchNameInput = String(formData.get("batchName") || "").trim();

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }

    const batchName =
      batchNameInput ||
      (files.length === 1 ? files[0].name : `Batch (${files.length} files) • ${new Date().toLocaleDateString()}`);

    const batch = await prisma.importBatch.create({
      data: {
        userId: user.id,
        batchName,
        status: "EXTRACTING",
        totalFiles: files.length,
        processingStartAt: new Date(),
      },
    });

    const jobsPayload = [];
    const allErrors: string[] = [];
    let totalDetected = 0;
    let totalValid = 0;
    let totalInvalid = 0;
    let processedFiles = 0;

    for (const file of files) {
      const startedAt = new Date();
      const arrayBuffer = await file.arrayBuffer();
      let result: ParseResult;
      let parseError: string | undefined;

      try {
        result = await withTimeout(parseFile(arrayBuffer, file.name), 120000);
      } catch (err: unknown) {
        const isTimeout = err instanceof ParseTimeoutError;
        parseError = err instanceof Error ? err.message : isTimeout ? "File parsing timed out" : "Failed to parse file";
        result = {
          questions: [],
          errors: [parseError],
          fileFormat: "UNKNOWN",
          sourceFile: file.name,
        };
      }

      const validation = validateQuestions(result.questions);
      const qValidCount = result.questions.filter((q) => q.isValid).length;
      const qInvalidCount = result.questions.length - qValidCount;
      const fileStatus: ImportStatus = result.questions.length > 0 ? "COMPLETED" : "FAILED";
      const jobStatus: ImportBatchStatus = result.questions.length > 0 ? "COMPLETED" : "FAILED";
      const errorMessage =
        parseError ||
        (result.questions.length === 0
          ? result.errors[0] || "No questions detected in file"
          : result.errors[0]);

      const importedFile = await prisma.importedFile.create({
        data: {
          userId: user.id,
          batchId: batch.id,
          fileName: file.name,
          fileFormat: result.fileFormat as FileFormat,
          sourceFileType: result.fileFormat,
          fileSize: arrayBuffer.byteLength,
          source: "local",
          totalDetected: result.questions.length,
          totalValid: qValidCount,
          totalInvalid: qInvalidCount,
          totalPending: validation.pendingReview,
          status: fileStatus,
          errorMessage: result.questions.length === 0 ? errorMessage : undefined,
        },
      });

      const job = await prisma.importJob.create({
        data: {
          batchId: batch.id,
          importedFileId: importedFile.id,
          fileName: file.name,
          fileFormat: result.fileFormat as FileFormat,
          status: jobStatus,
          pagesProcessed: result.totalPages ?? 1,
          totalPages: result.totalPages ?? 1,
          questionsDetected: result.questions.length,
          questionsValid: qValidCount,
          questionsInvalid: qInvalidCount,
          questionsImported: 0,
          progressPct: 100,
          currentStage: result.questions.length > 0 ? "validating" : "failed",
          errorMessage: result.questions.length === 0 ? errorMessage : undefined,
          startedAt,
          completedAt: new Date(),
        },
      });

      const mappedQuestions = result.questions.map((q, i) => ({
        id: `${importedFile.id}-${i}`,
        ...q,
        sourceFile: file.name,
        sourceFileType: q.sourceFileType || result.fileFormat,
        importedFileId: importedFile.id,
        approvalStatus: "PENDING" as const,
        status: "pending" as const,
        selected: true,
      }));

      totalDetected += result.questions.length;
      totalValid += qValidCount;
      totalInvalid += qInvalidCount;
      processedFiles += 1;
      allErrors.push(...result.errors);

      jobsPayload.push({
        jobId: job.id,
        importedFileId: importedFile.id,
        fileName: file.name,
        fileFormat: result.fileFormat,
        fileSize: arrayBuffer.byteLength,
        totalPages: result.totalPages ?? 1,
        status: jobStatus,
        errorMessage: result.questions.length === 0 ? errorMessage : undefined,
        questionsDetected: result.questions.length,
        questionsValid: qValidCount,
        questionsInvalid: qInvalidCount,
        questions: mappedQuestions,
        errors: result.errors,
      });
    }

    const batchStatus: ImportBatchStatus =
      totalDetected > 0 ? "VALIDATING" : "FAILED";

    await prisma.importBatch.update({
      where: { id: batch.id },
      data: {
        status: batchStatus,
        processedFiles,
        totalQuestionsDetected: totalDetected,
        totalQuestionsValid: totalValid,
        totalQuestionsInvalid: totalInvalid,
        errorMessage: totalDetected === 0 ? allErrors[0] || "No questions detected" : undefined,
        processingEndAt: new Date(),
      },
    });

    return NextResponse.json({
      batchId: batch.id,
      batchName,
      status: batchStatus,
      totalFiles: files.length,
      totalDetected,
      totalValid,
      totalInvalid,
      jobs: jobsPayload,
      questions: jobsPayload.flatMap((j) => j.questions),
      errors: allErrors,
    });
  } catch (err: unknown) {
    return errorResponse(err);
  }
}
