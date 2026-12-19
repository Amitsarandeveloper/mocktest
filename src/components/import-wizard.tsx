"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Upload,
  FileText,
  FileImage,
  AlertTriangle,
  Check,
  ArrowRight,
  ArrowLeft,
  Clock,
  Search,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  SplitScreenImportWorkspace,
  type PreviewOption,
  type PreviewQuestion,
} from "@/components/split-screen-import-workspace";
import { useToast } from "@/hooks/use-toast";

interface ImportFileItem {
  id: string;
  importedFileId?: string;
  name: string;
  size: number;
  type: string;
  format: string;
  file: File;
  status: "ready" | "uploading" | "uploaded" | "error";
  detectedCount?: number;
  error?: string;
}

interface TopicOption {
  id: string;
  name: string;
}

type Stage = "upload" | "analyze" | "preview" | "validate" | "import";
const STAGES: Stage[] = ["upload", "analyze", "preview", "validate", "import"];

const STAGE_LABELS: Record<Stage, string> = {
  upload: "Upload Document",
  analyze: "Document Analysis",
  preview: "Extraction Preview",
  validate: "Validation",
  import: "Import to Bank",
};

const STAGE_ICONS = {
  upload: Upload,
  analyze: Search,
  preview: FileText,
  validate: AlertTriangle,
  import: Check,
} as const;

function recomputeValidation(q: PreviewQuestion): PreviewQuestion {
  const warnings: string[] = [];
  const hasText = Boolean((q.questionEn || q.questionHi || "").trim());
  const hasOptions = q.options.some((o) => Boolean((o.textEn || o.textHi || "").trim()));
  const correctCount = q.options.filter((o) => o.isCorrect).length;
  const missingStatus = q.options.some((o) => o.status === "missing");

  if (!hasText) warnings.push("Missing question text");
  if (!hasOptions) warnings.push("No options extracted");
  if (correctCount === 0) warnings.push("No option marked correct");
  if (correctCount > 1) warnings.push("Multiple options marked correct");
  if (missingStatus) warnings.push("Missing correctness status on one or more options");

  return {
    ...q,
    validationWarnings: warnings,
    isValid: hasText && hasOptions && correctCount === 1,
  };
}

export default function ImportWizard() {
  const { toast } = useToast();
  const [stage, setStage] = useState<Stage>("upload");
  const [files, setFiles] = useState<ImportFileItem[]>([]);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<PreviewQuestion[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [importedSavedCount, setImportedSavedCount] = useState<number | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [topics, setTopics] = useState<TopicOption[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [editDraft, setEditDraft] = useState<PreviewQuestion | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  useEffect(() => {
    fetch("/api/topics")
      .then((r) => (r.ok ? r.json() : { topics: [] }))
      .then((d: { topics?: TopicOption[] }) => setTopics(d.topics || []))
      .catch(() => {});
  }, []);

  const handleFilesSelected = (selectedFiles: FileList | null) => {
    if (!selectedFiles || selectedFiles.length === 0) return;
    const newFiles: ImportFileItem[] = Array.from(selectedFiles).map((f) => {
      const ext = f.name.split(".").pop()?.toLowerCase() || "";
      const format =
        ext === "docx"
          ? "DOCX"
          : ext === "pdf"
            ? "PDF"
            : ext === "csv"
              ? "CSV"
              : ext === "xlsx"
                ? "XLSX"
                : ext === "txt"
                  ? "TXT"
                  : ext === "json"
                    ? "JSON"
                    : "UNKNOWN";
      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name: f.name,
        size: f.size,
        type: f.type,
        format,
        file: f,
        status: "ready",
      };
    });
    setFiles((prev) => [...prev, ...newFiles]);
    if (!activeFileId) setActiveFileId(newFiles[0].id);
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    if (activeFileId === id) setActiveFileId(null);
  };

  const handleUpload = async () => {
    const targetFiles = files.filter((f) => f.status === "ready" || f.status === "error");
    if (targetFiles.length === 0) {
      if (questions.length > 0) {
        setStage("analyze");
      }
      return;
    }

    setAnalyzing(true);
    setErrors([]);
    setImportedSavedCount(null);
    setFiles((prev) =>
      prev.map((f) => (targetFiles.some((t) => t.id === f.id) ? { ...f, status: "uploading", error: undefined } : f))
    );

    try {
      const formData = new FormData();
      for (const f of files) {
        formData.append("files", f.file);
      }
      const batchLabel =
        files.length === 1 ? files[0].name : `${files[0].name} (+${files.length - 1} more)`;
      formData.append("batchName", batchLabel);

      const res = await fetch("/api/import/wizard/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Upload failed");
      }

      setBatchId(data.batchId || null);

      const jobs: Array<{
        importedFileId: string;
        fileName: string;
        status: string;
        errorMessage?: string;
        questionsDetected: number;
        questions: PreviewQuestion[];
      }> = data.jobs || [];

      const updatedFiles = files.map((f, idx) => {
        const job = jobs[idx] || jobs.find((j) => j.fileName === f.name);
        const ok = job && job.status === "COMPLETED";
        return {
          ...f,
          importedFileId: job?.importedFileId,
          status: ok ? ("uploaded" as const) : ("error" as const),
          detectedCount: job?.questionsDetected ?? 0,
          error: ok ? undefined : job?.errorMessage || "No questions detected",
        };
      });
      setFiles(updatedFiles);

      const firstWithQuestions = updatedFiles.find((f) => (f.detectedCount ?? 0) > 0) || updatedFiles[0];
      if (firstWithQuestions) setActiveFileId(firstWithQuestions.id);

      const allQuestions: PreviewQuestion[] = jobs.flatMap((j) =>
        (j.questions || []).map((q) =>
          recomputeValidation({
            ...q,
            sourceFile: q.sourceFile || j.fileName,
            importedFileId: q.importedFileId || j.importedFileId,
            status: q.status || "pending",
            selected: q.selected ?? true,
          })
        )
      );

      setQuestions(allQuestions);
      setErrors(data.errors || []);
      setStage("analyze");

      toast({
        title: allQuestions.length > 0 ? "Import parsed" : "No questions detected",
        description:
          allQuestions.length > 0
            ? `${allQuestions.length} question(s) detected across ${data.totalFiles || files.length} file(s)`
            : (data.errors && data.errors[0]) || "Check file format and try again.",
        type: allQuestions.length > 0 ? "success" : "warning",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setFiles((prev) => prev.map((x) => ({ ...x, status: "error", error: msg })));
      setErrors([msg]);
      toast({ title: "Upload failed", description: msg, type: "error" });
    } finally {
      setAnalyzing(false);
    }
  };

  const nextStage = () => {
    const idx = STAGES.indexOf(stage);
    if (idx < STAGES.length - 1) setStage(STAGES[idx + 1]);
  };

  const prevStage = () => {
    const idx = STAGES.indexOf(stage);
    if (idx > 0) setStage(STAGES[idx - 1]);
  };

  const startEdit = (q: PreviewQuestion) => {
    setEditDraft({
      ...q,
      options: q.options.map((o) => ({ ...o })),
    });
    setEditDialogOpen(true);
  };

  const updateDraftOption = (key: string, patch: Partial<PreviewOption>) => {
    setEditDraft((prev) => {
      if (!prev) return prev;
      const options = prev.options.map((o) => {
        if (o.key === key) return { ...o, ...patch };
        if (patch.isCorrect === true) {
          return { ...o, isCorrect: false, status: "incorrect" as const };
        }
        return o;
      });
      return { ...prev, options };
    });
  };

  const saveEdit = () => {
    if (!editDraft) return;
    const updated = recomputeValidation(editDraft);
    setQuestions((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
    setEditDialogOpen(false);
    setEditDraft(null);
    toast({ title: "Question updated", type: "success" });
  };

  const handleImport = async () => {
    const selectedQuestions = questions.filter((q) => q.selected && q.status !== "rejected");
    if (selectedQuestions.length === 0) {
      return toast({ title: "No questions selected", type: "warning" });
    }

    setImporting(true);
    try {
      const res = await fetch("/api/import/batch-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batchId: batchId || undefined,
          importedFileId: !batchId ? files.find((f) => f.importedFileId)?.importedFileId : undefined,
          topicId: selectedTopicId || undefined,
          questions: selectedQuestions,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Import failed");

      setImportedSavedCount(data.saved || selectedQuestions.length);
      setQuestions((prev) =>
        prev.map((q) =>
          selectedQuestions.some((s) => s.id === q.id)
            ? { ...q, status: "approved", approvalStatus: "APPROVED" }
            : q
        )
      );
      toast({
        title: "Import complete",
        description: `${data.saved} question(s) saved to Question Bank${data.skipped ? ` (${data.skipped} skipped)` : ""}`,
        type: "success",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Import failed";
      toast({ title: "Import failed", description: msg, type: "error" });
    } finally {
      setImporting(false);
    }
  };

  const resetWizard = () => {
    setStage("upload");
    setFiles([]);
    setBatchId(null);
    setActiveFileId(null);
    setQuestions([]);
    setErrors([]);
    setImportedSavedCount(null);
    setSelectedTopicId("");
  };

  const activeFile = files.find((f) => f.id === activeFileId) || files[0] || null;
  const activeFileQuestions = activeFile
    ? questions.filter(
        (q) =>
          (activeFile.importedFileId && q.importedFileId === activeFile.importedFileId) ||
          q.sourceFile === activeFile.name
      )
    : questions;

  const validQuestions = questions.filter((q) => q.isValid);
  const invalidQuestions = questions.filter((q) => !q.isValid);
  const pendingImportQuestions = questions.filter((q) => q.selected && q.status !== "rejected" && q.isValid);
  const currentStageIndex = STAGES.indexOf(stage);
  const progressPct = ((currentStageIndex + 1) / STAGES.length) * 100;

  return (
    <div className="space-y-6">
      {/* Wizard header */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {STAGES.map((s, i) => {
            const Icon = STAGE_ICONS[s];
            const isCompleted = i < currentStageIndex || (s === "import" && importedSavedCount !== null);
            return (
              <div key={s} className="flex flex-wrap items-center gap-2">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all border ${
                    stage === s
                      ? "bg-[#1e293b] text-white border-[#1e293b]"
                      : isCompleted
                        ? "bg-green-100 text-green-700 border-green-200"
                        : "bg-gray-100 text-gray-500 border-gray-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <span className={`text-sm font-medium ${stage === s ? "text-[#1e293b]" : "text-gray-600"}`}>
                  {STAGE_LABELS[s]}
                </span>
                {i < 4 && <ArrowRight className="h-3 w-3 text-gray-400" />}
              </div>
            );
          })}
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div className="bg-[#1e293b] h-2 rounded-full transition-all duration-500" style={{ width: `${progressPct}%` }} />
        </div>
        <p className="text-sm text-gray-500 mt-2 text-center">{STAGE_LABELS[stage]}</p>
      </div>

      {/* Stage content */}
      <div className="space-y-4">
        {stage === "upload" && (
          <div className="rounded-xl border-2 border-dashed border-gray-200 bg-white p-8 text-center">
            <div className="flex flex-col items-center gap-2 mb-4">
              <Upload className="h-10 w-10 text-[#1e293b]" />
              <p className="text-lg font-semibold text-gray-900">Upload Document Files</p>
              <p className="text-sm text-gray-600">Supports DOCX (8-row table or Q/A text), PDF, TXT, CSV, XLSX, JSON</p>
            </div>
            <div
              className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center cursor-pointer hover:border-[#1e293b] transition-colors"
              role="button"
              tabIndex={0}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFilesSelected(e.dataTransfer.files);
              }}
              onClick={() => document.getElementById("wizard-file-input")?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  document.getElementById("wizard-file-input")?.click();
                }
              }}
            >
              <input
                id="wizard-file-input"
                type="file"
                multiple
                accept=".docx,.pdf,.txt,.csv,.xlsx,.json"
                className="hidden"
                onChange={(e) => {
                  handleFilesSelected(e.target.files);
                  e.target.value = "";
                }}
              />
              <span className="text-sm text-gray-500">Click to browse or drag and drop files</span>
            </div>
            {files.length > 0 && (
              <div className="mt-4 max-h-64 overflow-y-auto border rounded-lg p-3 bg-gray-50 space-y-2 text-left">
                {files.map((f) => (
                  <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded bg-white border border-gray-200">
                    <div className="flex items-center gap-2 min-w-0">
                      {f.format === "PDF" ? (
                        <FileImage className="h-4 w-4 text-blue-500 shrink-0" />
                      ) : (
                        <FileText className="h-4 w-4 text-blue-500 shrink-0" />
                      )}
                      <span className="text-sm text-gray-800 truncate max-w-[260px]">{f.name}</span>
                      <Badge variant="outline" className="text-[10px]">{f.format}</Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={f.status === "uploaded" ? "success" : f.status === "error" ? "destructive" : "default"}
                        className="text-[10px]"
                      >
                        {f.status}
                      </Badge>
                      {f.error && (
                        <span className="text-[11px] text-red-600 max-w-[220px] truncate" title={f.error}>
                          {f.error}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeFile(f.id)}
                        className="p-1 text-gray-400 hover:text-red-600"
                        aria-label={`Remove ${f.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-5 flex justify-center gap-2">
              <Button onClick={handleUpload} disabled={files.length === 0 || analyzing}>
                {analyzing ? (
                  <>
                    <Clock className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Analyzing...
                  </>
                ) : (
                  <>
                    Continue to Analysis <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {stage === "analyze" && (
          <div className="rounded-xl border border-gray-200 bg-white p-6 space-y-4">
            <h3 className="text-lg font-semibold text-gray-900">Document Analysis</h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {files.map((f) => (
                <div key={f.id} className="p-4 rounded-lg border border-gray-200 bg-gray-50">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-sm font-medium text-gray-800 truncate">{f.name}</span>
                    <Badge variant="outline" className="text-[10px]">{f.format}</Badge>
                  </div>
                  <div className="text-xs text-gray-600 space-y-1">
                    <div>Size: {(f.size / 1024).toFixed(1)} KB</div>
                    <div>Detected: {f.detectedCount ?? 0} question(s)</div>
                    <div>
                      Status:{" "}
                      <span className={f.status === "uploaded" ? "text-green-700 font-semibold" : "text-red-600 font-semibold"}>
                        {f.status === "uploaded" ? "Parsed" : f.status}
                      </span>
                    </div>
                    {f.error && <div className="text-red-600">{f.error}</div>}
                  </div>
                </div>
              ))}
            </div>
            {errors.length > 0 && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                <ul className="list-disc pl-4 space-y-1">
                  {errors.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="pt-2 flex flex-col sm:flex-row justify-between gap-2">
              <Button variant="outline" onClick={prevStage}>
                <ArrowLeft className="h-3.5 w-3.5 mr-1" /> Back
              </Button>
              <Button onClick={nextStage} disabled={questions.length === 0}>
                Continue to Preview <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {stage === "preview" && (
          <div className="space-y-4">
            {files.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {files.map((f) => (
                  <Button
                    key={f.id}
                    size="sm"
                    variant={activeFile?.id === f.id ? "default" : "outline"}
                    onClick={() => setActiveFileId(f.id)}
                  >
                    {f.name} ({f.detectedCount ?? 0})
                  </Button>
                ))}
              </div>
            )}
            <SplitScreenImportWorkspace
              key={activeFile?.importedFileId || activeFile?.id || "default"}
              importedFileId={activeFile?.importedFileId || ""}
              fileName={activeFile?.name || ""}
              fileFormat={activeFile?.format || ""}
              questions={activeFileQuestions}
              onApprove={(ids) => {
                setQuestions((prev) =>
                  prev.map((q) => (ids.includes(q.id) ? { ...q, status: "approved", selected: true } : q))
                );
                toast({ title: "Marked approved", description: `${ids.length} question(s) ready`, type: "success" });
              }}
              onReject={(ids) => {
                setQuestions((prev) =>
                  prev.map((q) => (ids.includes(q.id) ? { ...q, status: "rejected", selected: false } : q))
                );
                toast({ title: "Rejected", description: `${ids.length} question(s) excluded`, type: "warning" });
              }}
              onEdit={startEdit}
            />
            <div className="flex flex-col sm:flex-row justify-between gap-2">
              <Button variant="outline" onClick={prevStage}>
                <ArrowLeft className="h-3.5 w-3.5 mr-1" /> Back to Analysis
              </Button>
              <Button onClick={nextStage} disabled={questions.length === 0}>
                Continue to Validation <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {stage === "validate" && (
          <div className="rounded-xl border border-gray-200 bg-white p-6 space-y-5">
            <h3 className="text-lg font-semibold text-gray-900">Validation Results</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Total Detected", val: questions.length, cls: "bg-blue-50 text-blue-700 border-blue-200" },
                { label: "Valid", val: validQuestions.length, cls: "bg-green-50 text-green-700 border-green-200" },
                { label: "Needs Review", val: invalidQuestions.length, cls: "bg-red-50 text-red-700 border-red-200" },
                { label: "Selected to Import", val: pendingImportQuestions.length, cls: "bg-amber-50 text-amber-700 border-amber-200" },
              ].map((card) => (
                <div key={card.label} className={`rounded-lg p-4 border ${card.cls}`}>
                  <div className="text-2xl font-bold">{card.val}</div>
                  <p className="text-xs text-gray-600">{card.label}</p>
                </div>
              ))}
            </div>

            {invalidQuestions.length > 0 && (
              <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 space-y-2">
                <p className="font-medium text-amber-900 text-sm">
                  {invalidQuestions.length} question(s) need attention before importing:
                </p>
                <div className="space-y-2">
                  {invalidQuestions.map((q) => (
                    <div key={q.id} className="flex items-center justify-between gap-2 rounded bg-white p-2 border border-amber-100 text-xs">
                      <span className="truncate flex-1 font-medium text-gray-800">{q.questionEn}</span>
                      <span className="text-red-600">{q.validationWarnings[0]}</span>
                      <Button size="sm" variant="outline" onClick={() => startEdit(q)}>
                        Fix
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row justify-between gap-2">
              <Button variant="outline" onClick={prevStage}>
                <ArrowLeft className="h-3.5 w-3.5 mr-1" /> Back to Preview
              </Button>
              <Button onClick={nextStage}>
                Continue to Import <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {stage === "import" && (
          <div className="rounded-xl border border-gray-200 bg-white p-6 space-y-5">
            <h3 className="text-lg font-semibold text-gray-900">Import to Question Bank</h3>
            <p className="text-sm text-gray-600">
              {pendingImportQuestions.length} valid question(s) will be saved to the Question Bank as Approved and immediately available for Mock Tests.
            </p>

            {topics.length > 0 && importedSavedCount === null && (
              <div className="max-w-sm space-y-1.5">
                <Label htmlFor="import-topic-select">Assign Topic (optional)</Label>
                <select
                  id="import-topic-select"
                  value={selectedTopicId}
                  onChange={(e) => setSelectedTopicId(e.target.value)}
                  className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-700"
                >
                  <option value="">No topic (optional)</option>
                  {topics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {importedSavedCount !== null ? (
              <div className="rounded-xl border border-green-200 bg-green-50 p-5 space-y-4">
                <div className="text-sm text-green-900">
                  Successfully imported <span className="font-bold">{importedSavedCount}</span> question(s) into the Question Bank.
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href="/admin/mock-tests">
                    <Button className="bg-[#1e293b] text-white hover:bg-[#334155]">
                      Create Mock Test <ArrowRight className="h-4 w-4 ml-1.5" />
                    </Button>
                  </Link>
                  <Link href="/admin/questions">
                    <Button variant="outline" className="bg-white">
                      View Question Bank
                    </Button>
                  </Link>
                  <Button variant="outline" className="bg-white" onClick={resetWizard}>
                    <RotateCcw className="h-4 w-4 mr-1.5" /> Import Another File
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row justify-between gap-2">
                <Button variant="outline" onClick={prevStage}>
                  <ArrowLeft className="h-3.5 w-3.5 mr-1" /> Back to Validation
                </Button>
                <Button
                  onClick={handleImport}
                  disabled={importing || pendingImportQuestions.length === 0}
                >
                  {importing ? (
                    <>
                      <Clock className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Importing...
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5 mr-1.5" /> Import Selected Questions
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Question Modal */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Question</DialogTitle>
            <DialogDescription>Review and fix extracted text or correct answer before importing.</DialogDescription>
          </DialogHeader>
          {editDraft && (
            <div className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <Label>Question (English)</Label>
                <Input
                  value={editDraft.questionEn || ""}
                  onChange={(e) => setEditDraft({ ...editDraft, questionEn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Question (Hindi)</Label>
                <Input
                  value={editDraft.questionHi || ""}
                  onChange={(e) => setEditDraft({ ...editDraft, questionHi: e.target.value })}
                />
              </div>
              {editDraft.options.map((o) => (
                <div key={o.key} className="space-y-2 border-b pb-3">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-sm">Option {o.key}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateDraftOption(o.key, {
                          isCorrect: !o.isCorrect,
                          status: !o.isCorrect ? "correct" : "incorrect",
                        })
                      }
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                        o.isCorrect
                          ? "bg-green-100 text-green-700 border-green-300"
                          : "bg-gray-100 text-gray-700 border-gray-300 hover:bg-green-50"
                      }`}
                    >
                      {o.isCorrect ? "Correct (click to unset)" : "Mark Correct"}
                    </button>
                  </div>
                  <Input
                    placeholder="Option text (English)"
                    value={o.textEn}
                    onChange={(e) => updateDraftOption(o.key, { textEn: e.target.value })}
                  />
                  <Input
                    placeholder="Option text (Hindi, optional)"
                    value={o.textHi || ""}
                    onChange={(e) => updateDraftOption(o.key, { textHi: e.target.value || undefined })}
                  />
                </div>
              ))}
              <div className="space-y-1.5">
                <Label>Solution (English)</Label>
                <Input
                  value={editDraft.solutionEn || ""}
                  onChange={(e) => setEditDraft({ ...editDraft, solutionEn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Solution (Hindi)</Label>
                <Input
                  value={editDraft.solutionHi || ""}
                  onChange={(e) => setEditDraft({ ...editDraft, solutionHi: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Positive Marks</Label>
                  <Input
                    type="number"
                    min={0}
                    value={editDraft.positiveMarks ?? 1}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        positiveMarks: e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Negative Marks</Label>
                  <Input
                    type="number"
                    min={0}
                    value={editDraft.negativeMarks ?? 0}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        negativeMarks: e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditDialogOpen(false);
                    setEditDraft(null);
                  }}
                >
                  Cancel
                </Button>
                <Button onClick={saveEdit}>Save Changes</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
