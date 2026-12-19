"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Check, X, AlertTriangle, Edit2, Upload as UploadIcon, FileText, Clock, ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

type OptionStatus = "correct" | "incorrect" | "missing";

interface PreviewOption {
  key: string;
  textEn: string;
  textHi?: string;
  status: OptionStatus;
  isCorrect: boolean;
}

interface PreviewQuestion {
  id: string;
  questionEn: string;
  questionHi?: string;
  questionType: string;
  options: PreviewOption[];
  solutionEn?: string;
  solutionHi?: string;
  positiveMarks?: number;
  negativeMarks?: number;
  validationWarnings: string[];
  isValid: boolean;
  status: "pending" | "approved" | "rejected";
  selected: boolean;
}

interface TopicOption {
  id: string;
  name: string;
}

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

export default function ImportPage() {
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [approving, setApproving] = useState(false);
  const [approvedCount, setApprovedCount] = useState(0);
  const [preview, setPreview] = useState<PreviewQuestion[]>([]);
  const [summary, setSummary] = useState<{ total: number; valid: number; invalid: number; pending: number } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [editDraft, setEditDraft] = useState<PreviewQuestion | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [fileFormat, setFileFormat] = useState<string>("");
  const [importedFileId, setImportedFileId] = useState<string>("");
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const [topics, setTopics] = useState<TopicOption[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<string>("");

  useEffect(() => {
    fetch("/api/topics")
      .then((r) => (r.ok ? r.json() : { topics: [] }))
      .then((d) => setTopics(d.topics || []))
      .catch(() => {});
  }, []);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) handleFile(f);
  };

  const handleFile = async (f: File) => {
    if (abortController) {
      abortController.abort();
    }
    const controller = new AbortController();
    setAbortController(controller);

    setFile(f);
    setErrors([]);
    setPreview([]);
    setSummary(null);
    setApprovedCount(0);
    setImportedFileId("");
    setUploading(true);

    const formData = new FormData();
    formData.append("file", f);
    formData.append("source", "local");

    try {
      const res = await fetch("/api/import/upload", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error || `Upload failed (${res.status})`;
        setErrors([msg]);
        throw new Error(msg);
      }

      setFileFormat(data.fileFormat || "");
      setImportedFileId(data.importedFileId || "");
      setSummary(data.validation || null);
      setErrors(data.errors || []);

      const mapped: PreviewQuestion[] = (data.questions || []).map((q: PreviewQuestion) =>
        recomputeValidation({
          id: q.id,
          questionEn: q.questionEn || "",
          questionHi: q.questionHi,
          questionType: q.questionType || "multiple_choice",
          options: q.options || [],
          solutionEn: q.solutionEn,
          solutionHi: q.solutionHi,
          positiveMarks: q.positiveMarks ?? 1,
          negativeMarks: q.negativeMarks ?? 0,
          validationWarnings: q.validationWarnings || [],
          isValid: Boolean(q.isValid),
          status: "pending",
          selected: q.selected ?? true,
        })
      );
      setPreview(mapped);

      if (mapped.length > 0) {
        toast({ title: "Import parsed", description: `${mapped.length} question(s) detected`, type: "success" });
      } else {
        toast({
          title: "No questions detected",
          description: (data.errors && data.errors[0]) || "Check file format and try again.",
          type: "warning",
        });
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        toast({ title: "Import cancelled", type: "info" });
      } else {
        const message = err instanceof Error ? err.message : "Upload failed";
        toast({ title: "Import failed", description: message, type: "error" });
      }
    } finally {
      setUploading(false);
      setAbortController(null);
    }
  };

  const toggleSelect = (id: string) => {
    setPreview((p) => p.map((q) => (q.id === id ? { ...q, selected: !q.selected } : q)));
  };

  const toggleSelectAll = () => {
    const allSelected = preview.length > 0 && preview.every((q) => q.selected);
    setPreview((p) => p.map((q) => ({ ...q, selected: !allSelected })));
  };

  const updateOptionStatus = (qId: string, optKey: string, nextStatus: OptionStatus) => {
    setPreview((p) =>
      p.map((q) => {
        if (q.id !== qId) return q;
        const updatedOptions = q.options.map((o) => {
          if (o.key === optKey) {
            return { ...o, status: nextStatus, isCorrect: nextStatus === "correct" };
          }
          // When marking one option correct, mark other missing/correct options incorrect for single-choice convenience
          if (nextStatus === "correct" && (o.isCorrect || o.status === "missing")) {
            return { ...o, status: "incorrect" as const, isCorrect: false };
          }
          return o;
        });
        return recomputeValidation({ ...q, options: updatedOptions });
      })
    );
  };

  const startEdit = (q: PreviewQuestion) => {
    setEditDraft({
      ...q,
      options: q.options.map((o) => ({ ...o })),
    });
    setDialogOpen(true);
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
    setPreview((p) => p.map((q) => (q.id === updated.id ? updated : q)));
    setDialogOpen(false);
    setEditDraft(null);
    toast({ title: "Changes saved", type: "success" });
  };

  const approveSelected = async () => {
    if (!importedFileId) {
      return toast({ title: "Upload a file first", type: "warning" });
    }
    const selected = preview.filter((q) => q.selected && q.status !== "rejected" && q.status !== "approved");
    if (!selected.length) return toast({ title: "No pending questions selected", type: "warning" });

    setApproving(true);
    setErrors([]);
    try {
      const res = await fetch("/api/import/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "bulk_approve",
          importedFileId,
          topicId: selectedTopicId || undefined,
          questions: selected,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Approve failed");
      }

      const savedIds = new Set(
        selected
          .filter((q) => (q.questionEn || q.questionHi) && q.options.some((o) => o.isCorrect))
          .map((q) => q.id)
      );
      setPreview((p) => p.map((q) => (savedIds.has(q.id) ? { ...q, status: "approved" as const } : q)));
      setApprovedCount((c) => c + (data.saved || 0));

      toast({
        title: "Questions approved",
        description: `${data.saved} question(s) added to Question Bank${data.skipped ? ` (${data.skipped} skipped — missing correct answer)` : ""}`,
        type: "success",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Approve failed";
      setErrors([message]);
      toast({ title: "Approve failed", description: message, type: "error" });
    } finally {
      setApproving(false);
    }
  };

  const rejectSelected = () => {
    const selected = preview.filter((q) => q.selected);
    if (!selected.length) return toast({ title: "None selected", type: "warning" });
    setPreview((p) => p.map((q) => (q.selected ? { ...q, status: "rejected" as const } : q)));
    toast({ title: "Rejected", description: `${selected.length} question(s) marked rejected`, type: "warning" });
  };

  const validCount = preview.filter((q) => q.isValid).length;
  const invalidCount = preview.filter((q) => !q.isValid).length;
  const pendingCount = preview.filter((q) => q.status === "pending").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-end">
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Import Questions</h1>
          <p className="text-sm text-muted-foreground">Upload DOCX, TXT, CSV, XLSX, JSON, or text-based PDF question files.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={fileFormat ? "default" : "outline"}>{fileFormat || "No file"}</Badge>
          <Button onClick={() => document.getElementById("file-input")?.click()} disabled={uploading}>
            <UploadIcon className="h-4 w-4 mr-2" /> {uploading ? "Uploading..." : "Choose file"}
          </Button>
          <input
            id="file-input"
            type="file"
            accept=".docx,.txt,.csv,.xlsx,.json,.pdf"
            className="hidden"
            onChange={handleFileSelect}
          />
        </div>
      </div>

      <div
        role="button"
        tabIndex={0}
        onClick={() => document.getElementById("file-input")?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            document.getElementById("file-input")?.click();
          }
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className={`cursor-pointer border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
          file ? "border-gray-300 bg-gray-50" : "border-gray-200 hover:border-[#1e293b] bg-white"
        }`}
      >
        <div className="flex flex-col items-center gap-3">
          <FileText className="h-10 w-10 text-gray-400" />
          <p className="text-sm text-gray-600">Drag and drop a file here, or click to browse</p>
          <p className="text-xs text-gray-400">Supports DOCX (8-row MCQ table or Q/A text), TXT, CSV, XLSX, JSON, PDF</p>
        </div>
      </div>

      {file && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
          <div className="flex items-center gap-2 rounded-full border border-gray-200 bg-gray-100 px-3 py-1">
            {uploading ? (
              <div className="flex h-3 w-3 items-center justify-center">
                <div className="h-2 w-2 rounded-full border-2 border-current border-t-transparent animate-spin" />
              </div>
            ) : (
              <Clock className="h-3 w-3" />
            )}
            <span>{file.name} • {(file.size / 1024).toFixed(1)} KB</span>
          </div>
          {uploading && (
            <span className="text-xs font-medium text-[#1e293b] animate-pulse">Parsing {file.name}...</span>
          )}
          {!uploading && fileFormat && (
            <span className="text-xs font-medium">Detected format: {fileFormat}</span>
          )}
          {uploading && (
            <button
              onClick={() => {
                if (abortController) abortController.abort();
              }}
              className="ml-2 text-xs text-red-600 hover:underline"
            >
              Cancel
            </button>
          )}
        </div>
      )}

      {approvedCount > 0 && (
        <div className="p-4 rounded-lg bg-green-50 border border-green-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-green-900">
            <span className="font-semibold">{approvedCount} question(s)</span> saved to the Question Bank as Approved and ready for mock tests.
          </div>
          <Link href="/admin/mock-tests">
            <Button size="sm" className="bg-[#1e293b] text-white hover:bg-[#334155]">
              Create Mock Test <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          </Link>
        </div>
      )}

      {errors.length > 0 && (
        <div className="p-4 rounded bg-red-50 border border-red-200">
          <div className="flex gap-2">
            <AlertTriangle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-red-800">Import errors</p>
              <ul className="text-sm text-red-700 list-disc pl-4 mt-1">
                {errors.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </div>
          </div>
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[preview.length, validCount, invalidCount, pendingCount].map((v, i) => {
            const label = ["Total Detected", "Ready to Approve", "Needs Review", "Pending Action"][i];
            const color = i === 0 ? "blue" : i === 1 ? "green" : i === 2 ? "red" : "amber";
            return <Card key={i} value={v} label={label} color={color} />;
          })}
        </div>
      )}

      {preview.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
          <div className="border-b border-gray-200 bg-gray-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <span>{preview.length}</span> question(s) extracted
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {topics.length > 0 && (
                <select
                  value={selectedTopicId}
                  onChange={(e) => setSelectedTopicId(e.target.value)}
                  className="h-8 rounded-md border border-gray-300 bg-white px-2 text-xs text-gray-700"
                  aria-label="Assign topic"
                >
                  <option value="">No topic (optional)</option>
                  {topics.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              )}
              <Button
                size="sm"
                onClick={approveSelected}
                disabled={approving || !preview.some((q) => q.selected && q.status === "pending")}
              >
                <Check className="h-3 w-3 mr-1" /> {approving ? "Approving..." : "Approve Selected"}
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={rejectSelected}
                disabled={approving || !preview.some((q) => q.selected)}
              >
                <X className="h-3 w-3 mr-1" /> Reject Selected
              </Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <input
                      type="checkbox"
                      checked={preview.length > 0 && preview.every((q) => q.selected)}
                      onChange={toggleSelectAll}
                    />
                  </TableHead>
                  <TableHead>Question</TableHead>
                  <TableHead className="min-w-[240px]">Options (click icon to mark correct)</TableHead>
                  <TableHead className="w-24">Solution</TableHead>
                  <TableHead className="w-20">Marks (+/-)</TableHead>
                  <TableHead className="w-28">Status</TableHead>
                  <TableHead className="w-32">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.map((q) => (
                  <TableRow key={q.id} className={q.status === "rejected" ? "opacity-50" : ""}>
                    <TableCell>
                      <input type="checkbox" checked={q.selected} onChange={() => toggleSelect(q.id)} />
                    </TableCell>
                    <TableCell className="max-w-xs">
                      <div className="font-medium line-clamp-2">{q.questionEn}</div>
                      {q.questionHi && <div className="text-xs text-gray-500 line-clamp-2 mt-0.5">{q.questionHi}</div>}
                    </TableCell>
                    <TableCell className="text-xs space-y-1">
                      {q.options.map((o) => (
                        <div key={o.key} className="flex items-center gap-1">
                          <span className="font-bold">{o.key}.</span>
                          <span className="truncate max-w-[140px] block">{o.textEn}</span>
                          <Badge
                            variant={o.isCorrect ? "success" : o.status === "missing" ? "warning" : "default"}
                            className={
                              o.isCorrect
                                ? "bg-green-100 text-green-700 border-green-200"
                                : o.status === "missing"
                                  ? "bg-amber-100 text-amber-700 border-amber-200"
                                  : "bg-gray-100 text-gray-700 border-gray-200"
                            }
                          >
                            {o.isCorrect ? "Correct" : o.status === "missing" ? "?" : "Incorrect"}
                          </Badge>
                          <button
                            type="button"
                            title={o.isCorrect ? "Mark incorrect" : "Mark correct"}
                            onClick={(e) => {
                              e.stopPropagation();
                              updateOptionStatus(q.id, o.key, o.isCorrect ? "incorrect" : "correct");
                            }}
                            className="ml-1 p-1 text-gray-400 hover:text-[#1e293b]"
                          >
                            <Edit2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </TableCell>
                    <TableCell className="text-xs max-w-[200px] truncate">{q.solutionEn || "—"}</TableCell>
                    <TableCell className="text-xs font-mono">
                      {q.positiveMarks ?? 1} / {q.negativeMarks ?? 0}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <Badge
                          variant={q.status === "approved" ? "success" : q.isValid ? "success" : "destructive"}
                          className={
                            q.status === "approved"
                              ? "bg-blue-100 text-blue-700 border-blue-200"
                              : q.status === "rejected"
                                ? "bg-gray-100 text-gray-600 border-gray-200"
                                : q.isValid
                                  ? "bg-green-100 text-green-700 border-green-200"
                                  : "bg-red-100 text-red-700 border-red-200"
                          }
                        >
                          {q.status === "approved"
                            ? "Approved"
                            : q.status === "rejected"
                              ? "Rejected"
                              : q.isValid
                                ? "Valid"
                                : "Needs Answer"}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button size="sm" variant="ghost" onClick={() => startEdit(q)}>Edit</Button>
                      {q.validationWarnings.length > 0 && (
                        <Badge variant="outline" className="text-xs text-amber-700 border-amber-200 bg-amber-50">
                          {q.validationWarnings[0]}
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Question</DialogTitle>
            <DialogDescription>Review and correct before approving to Question Bank.</DialogDescription>
          </DialogHeader>
          {editDraft && (
            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label>Question (English)</Label>
                <Input
                  value={editDraft.questionEn || ""}
                  onChange={(e) => setEditDraft({ ...editDraft, questionEn: e.target.value })}
                />
              </div>
              <div className="space-y-2">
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
              <div className="space-y-2">
                <Label>Solution (English)</Label>
                <Input
                  value={editDraft.solutionEn || ""}
                  onChange={(e) => setEditDraft({ ...editDraft, solutionEn: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Solution (Hindi)</Label>
                <Input
                  value={editDraft.solutionHi || ""}
                  onChange={(e) => setEditDraft({ ...editDraft, solutionHi: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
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
                <div className="space-y-2">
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
            </div>
          )}
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => { setDialogOpen(false); setEditDraft(null); }}>
              Cancel
            </Button>
            <Button onClick={saveEdit}>Save Changes</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Card({ value, label, color }: { value: number | string; label: string; color: string }) {
  const colors: Record<string, string> = {
    blue: "bg-blue-50 text-blue-700 border-blue-200",
    green: "bg-green-50 text-green-700 border-green-200",
    red: "bg-red-50 text-red-700 border-red-200",
    amber: "bg-amber-50 text-amber-700 border-amber-200",
  };
  return (
    <div className={`rounded-lg p-4 border ${colors[color]}`}>
      <div className="text-2xl font-bold">{value}</div>
      <p className="text-xs text-gray-600">{label}</p>
    </div>
  );
}
