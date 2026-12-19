"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Search, Filter, Plus, Trash2, Edit2, Check, X, FileText, Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const statusColor = (s: string) => {
  switch (s) {
    case "APPROVED":
      return "bg-green-100 text-green-700 border-green-200";
    case "PENDING":
      return "bg-amber-100 text-amber-700 border-amber-200";
    case "REJECTED":
      return "bg-red-100 text-red-700 border-red-200";
    default:
      return "bg-gray-100 text-gray-700 border-gray-200";
  }
};

interface OptionRow {
  optionKey: string;
  optionTextEn: string;
  optionTextHi?: string | null;
  isCorrect: boolean;
}

interface QuestionRow {
  id: string;
  questionEn: string;
  questionHi?: string | null;
  solutionEn?: string | null;
  solutionHi?: string | null;
  questionType: string;
  topicId?: string | null;
  topic?: { id?: string; name: string } | null;
  sourceFile?: string | null;
  sourceFileType?: string | null;
  sourcePageNumber?: number | null;
  originalQuestionNumber?: number | null;
  approvalStatus: string;
  status: string;
  positiveMarks: number;
  negativeMarks: number;
  options: OptionRow[];
  createdAt: string;
}

interface TopicOption {
  id: string;
  name: string;
}

interface QuestionFormState {
  id?: string;
  questionEn: string;
  questionHi: string;
  solutionEn: string;
  solutionHi: string;
  positiveMarks: number;
  negativeMarks: number;
  topicId: string;
  status: "APPROVED" | "PENDING_REVIEW" | "REJECTED";
  options: Array<{ optionKey: string; optionTextEn: string; optionTextHi: string; isCorrect: boolean }>;
}

function emptyQuestionForm(): QuestionFormState {
  return {
    questionEn: "",
    questionHi: "",
    solutionEn: "",
    solutionHi: "",
    positiveMarks: 1,
    negativeMarks: 0,
    topicId: "",
    status: "APPROVED",
    options: ["A", "B", "C", "D"].map((k, idx) => ({
      optionKey: k,
      optionTextEn: "",
      optionTextHi: "",
      isCorrect: idx === 0,
    })),
  };
}

export default function QuestionsPage() {
  const { toast } = useToast();
  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(() => {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("status");
      if (q) return q.toUpperCase();
    }
    return "";
  });
  const [sourceFilter, setSourceFilter] = useState("");
  const [sourceFiles, setSourceFiles] = useState<string[]>([]);
  const [topics, setTopics] = useState<TopicOption[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkAction, setBulkAction] = useState<"none" | "approve" | "reject" | "delete">("none");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<QuestionFormState>(emptyQuestionForm);

  const loadQuestions = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("pageSize", "200");
      const res = await fetch(`/api/questions?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to load questions");
      setQuestions(data.questions || []);
    } catch (err: unknown) {
      toast({
        title: "Failed to load questions",
        description: err instanceof Error ? err.message : "Error loading bank",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadMeta = useCallback(async () => {
    const [sfRes, topRes] = await Promise.all([
      fetch("/api/questions/source-files").catch(() => null),
      fetch("/api/topics").catch(() => null),
    ]);
    if (sfRes && sfRes.ok) {
      const data = await sfRes.json().catch(() => ({}));
      setSourceFiles(data.sourceFiles || []);
    }
    if (topRes && topRes.ok) {
      const data = await topRes.json().catch(() => ({}));
      setTopics(data.topics || []);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/questions?pageSize=200")
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Failed to load questions");
        return data;
      })
      .then((data) => {
        if (active) setQuestions(data.questions || []);
      })
      .catch((err: unknown) => {
        if (active) {
          toast({
            title: "Failed to load questions",
            description: err instanceof Error ? err.message : "Error loading bank",
            type: "error",
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    fetch("/api/questions/source-files")
      .then((r) => (r.ok ? r.json() : { sourceFiles: [] }))
      .then((d) => {
        if (active) setSourceFiles(d.sourceFiles || []);
      })
      .catch(() => {});

    fetch("/api/topics")
      .then((r) => (r.ok ? r.json() : { topics: [] }))
      .then((d) => {
        if (active) setTopics(d.topics || []);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [toast]);

  async function toggleStatus(id: string, current: string) {
    const next = current === "APPROVED" ? "REJECTED" : "APPROVED";
    const res = await fetch(`/api/questions/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next, approvalStatus: next }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return toast({ title: "Update failed", description: data.error, type: "error" });
    }
    void loadQuestions();
    void loadMeta();
  }

  async function deleteQuestion(id: string) {
    if (!window.confirm("Are you sure you want to delete this question? This cannot be undone.")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/questions/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return toast({ title: "Delete failed", description: data.error, type: "error" });
      }
      setQuestions((prev) => prev.filter((q) => q.id !== id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      toast({ title: "Question deleted", type: "success" });
    } catch (err: unknown) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Failed to delete question",
        type: "error",
      });
    } finally {
      setDeletingId(null);
    }
  }

  async function bulkProcess() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0 || bulkAction === "none") {
      toast({ title: "Select questions and an action", type: "warning" });
      return;
    }
    try {
      const res = await fetch("/api/questions/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, action: bulkAction }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Bulk action failed");
      toast({ title: "Bulk action complete", description: `${ids.length} question(s) updated`, type: "success" });
      setSelectedIds(new Set());
      setBulkAction("none");
      void loadQuestions();
      void loadMeta();
    } catch (err: unknown) {
      toast({
        title: "Bulk action failed",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    }
  }

  function openAddModal() {
    setForm(emptyQuestionForm());
    setModalOpen(true);
  }

  function openEditModal(q: QuestionRow) {
    const byKey = new Map(q.options.map((o) => [o.optionKey, o]));
    setForm({
      id: q.id,
      questionEn: q.questionEn,
      questionHi: q.questionHi || "",
      solutionEn: q.solutionEn || "",
      solutionHi: q.solutionHi || "",
      positiveMarks: q.positiveMarks,
      negativeMarks: q.negativeMarks,
      topicId: q.topicId || "",
      status:
        q.approvalStatus === "APPROVED"
          ? "APPROVED"
          : q.approvalStatus === "REJECTED"
            ? "REJECTED"
            : "PENDING_REVIEW",
      options: ["A", "B", "C", "D"].map((k) => {
        const opt = byKey.get(k);
        return {
          optionKey: k,
          optionTextEn: opt?.optionTextEn || "",
          optionTextHi: opt?.optionTextHi || "",
          isCorrect: Boolean(opt?.isCorrect),
        };
      }),
    });
    setModalOpen(true);
  }

  async function saveQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!form.questionEn.trim()) {
      return toast({ title: "Question text is required", type: "error" });
    }
    if (!form.options.some((o) => o.isCorrect)) {
      return toast({ title: "Mark at least one option as correct", type: "error" });
    }
    setSaving(true);
    try {
      const approvalStatus =
        form.status === "APPROVED" ? "APPROVED" : form.status === "REJECTED" ? "REJECTED" : "PENDING";
      const payload = {
        questionEn: form.questionEn.trim(),
        questionHi: form.questionHi.trim() || null,
        solutionEn: form.solutionEn.trim() || null,
        solutionHi: form.solutionHi.trim() || null,
        positiveMarks: Number(form.positiveMarks) || 1,
        negativeMarks: Number(form.negativeMarks) || 0,
        topicId: form.topicId || null,
        status: form.status,
        approvalStatus,
        options: form.options,
      };
      const res = await fetch(form.id ? `/api/questions/${form.id}` : "/api/questions", {
        method: form.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to save question");
      toast({ title: form.id ? "Question updated" : "Question created", type: "success" });
      setModalOpen(false);
      void loadQuestions();
      void loadMeta();
    } catch (err: unknown) {
      toast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Error saving question",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  function exportQuestions() {
    const payload = filtered.map((q) => ({
      question_en: q.questionEn,
      question_hi: q.questionHi || "",
      option_a: q.options.find((o) => o.optionKey === "A")?.optionTextEn || "",
      option_b: q.options.find((o) => o.optionKey === "B")?.optionTextEn || "",
      option_c: q.options.find((o) => o.optionKey === "C")?.optionTextEn || "",
      option_d: q.options.find((o) => o.optionKey === "D")?.optionTextEn || "",
      correct_answer: q.options.find((o) => o.isCorrect)?.optionKey || "A",
      solution_en: q.solutionEn || "",
      solution_hi: q.solutionHi || "",
      positive_marks: q.positiveMarks,
      negative_marks: q.negativeMarks,
      source_file: q.sourceFile || "",
    }));
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `question-bank-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Exported", description: `${payload.length} question(s) exported as JSON`, type: "success" });
  }

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const allSelected = filtered.length > 0 && filtered.every((q) => selectedIds.has(q.id));
    if (allSelected) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map((q) => q.id)));
  };

  const filtered = questions.filter((q) => {
    const qLower = search.toLowerCase();
    const matchSearch =
      !search ||
      q.questionEn.toLowerCase().includes(qLower) ||
      (q.questionHi && q.questionHi.toLowerCase().includes(qLower)) ||
      (q.sourceFile && q.sourceFile.toLowerCase().includes(qLower));
    const matchStatus =
      !statusFilter ||
      q.approvalStatus === statusFilter ||
      (statusFilter === "PENDING_REVIEW" && q.approvalStatus === "PENDING");
    const matchSource = !sourceFilter || q.sourceFile === sourceFilter;
    return matchSearch && matchStatus && matchSource;
  });

  const approvedCount = questions.filter((q) => q.approvalStatus === "APPROVED").length;
  const pendingCount = questions.filter((q) => q.approvalStatus === "PENDING").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-end">
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Question Bank</h1>
          <p className="text-sm text-muted-foreground">{questions.length} questions in bank</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/import">
            <Button variant="outline">
              <FileText className="h-3.5 w-3.5 mr-1.5" /> Import
            </Button>
          </Link>
          <Button onClick={openAddModal}>
            <Plus className="h-3.5 w-3.5 mr-1.5" /> Add Question
          </Button>
          <Button variant="outline" onClick={exportQuestions} disabled={filtered.length === 0}>
            <Download className="h-3.5 w-3.5 mr-1.5" /> Export
          </Button>
        </div>
      </div>

      {selectedIds.size > 0 && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-gray-600 font-semibold">{selectedIds.size} selected</div>
          <div className="flex items-center gap-2">
            <select
              value={bulkAction}
              onChange={(e) => setBulkAction(e.target.value as "none" | "approve" | "reject" | "delete")}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm min-w-[140px]"
            >
              <option value="none">Select action</option>
              <option value="approve">Approve Selected</option>
              <option value="reject">Reject Selected</option>
              <option value="delete">Delete Selected</option>
            </select>
            <Button onClick={bulkProcess} disabled={bulkAction === "none"}>
              {bulkAction === "none"
                ? "Execute"
                : `${bulkAction.charAt(0).toUpperCase() + bulkAction.slice(1)} Selected`}
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search questions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="relative">
          <FileText className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="pl-9 pr-3 h-9 rounded-md border border-gray-300 bg-white text-xs text-gray-700"
          >
            <option value="">All Source Files</option>
            {sourceFiles.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            setSearch("");
            setStatusFilter("");
            setSourceFilter("");
          }}
        >
          Clear
        </Button>
        <Button
          variant={statusFilter === "PENDING" ? "default" : "outline"}
          onClick={() => setStatusFilter(statusFilter === "PENDING" ? "" : "PENDING")}
        >
          <Filter className="h-3.5 w-3.5 mr-1.5" /> Pending
        </Button>
        <Button
          variant={statusFilter === "APPROVED" ? "default" : "outline"}
          onClick={() => setStatusFilter(statusFilter === "APPROVED" ? "" : "APPROVED")}
        >
          <Check className="h-3.5 w-3.5 mr-1.5" /> Approved
        </Button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <Table className="min-w-[760px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-8">
                <input
                  type="checkbox"
                  checked={filtered.length > 0 && filtered.every((q) => selectedIds.has(q.id))}
                  onChange={toggleSelectAll}
                />
              </TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Question</TableHead>
              <TableHead className="w-16">Q#</TableHead>
              <TableHead className="w-16">Page</TableHead>
              <TableHead className="w-24">Topic</TableHead>
              <TableHead className="w-20">Marks</TableHead>
              <TableHead className="w-24">Status</TableHead>
              <TableHead className="w-28">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((q) => (
              <TableRow
                key={q.id}
                className={`hover:bg-gray-50 transition-all ${selectedIds.has(q.id) ? "bg-[#1e293b]/5" : ""}`}
              >
                <TableCell>
                  <input
                    type="checkbox"
                    checked={selectedIds.has(q.id)}
                    onChange={() => toggleSelect(q.id)}
                    className="h-4 w-4 rounded border-gray-300 text-[#1e293b] focus:ring-[#1e293b]"
                  />
                </TableCell>
                <TableCell className="text-xs">
                  {q.sourceFileType && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 border ${
                        q.sourceFileType === "PDF"
                          ? "bg-blue-50 text-blue-600 border-blue-100"
                          : q.sourceFileType === "DOCX"
                            ? "bg-green-50 text-green-600 border-green-100"
                            : "bg-gray-100 text-gray-600 border-gray-200"
                      }`}
                    >
                      {q.sourceFileType}
                    </span>
                  )}
                  <div className="text-xs text-gray-600 truncate max-w-[150px] mt-0.5">{q.sourceFile || "—"}</div>
                </TableCell>
                <TableCell className="max-w-xs">
                  <div className="font-medium text-gray-900 line-clamp-2 text-sm">{q.questionEn}</div>
                  {q.questionHi && <div className="text-xs text-gray-600 line-clamp-1 mt-0.5">{q.questionHi}</div>}
                </TableCell>
                <TableCell className="text-xs font-mono text-gray-600">{q.originalQuestionNumber || "—"}</TableCell>
                <TableCell className="text-xs font-mono text-gray-600">{q.sourcePageNumber || "—"}</TableCell>
                <TableCell className="text-xs text-gray-600">{q.topic?.name || "—"}</TableCell>
                <TableCell className="text-xs font-mono text-gray-600">
                  +{q.positiveMarks} / -{q.negativeMarks}
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className={statusColor(q.approvalStatus)}>
                    {q.approvalStatus}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Edit question"
                      onClick={() => openEditModal(q)}
                      className="h-7 px-2"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Toggle approval"
                      onClick={() => toggleStatus(q.id, q.approvalStatus)}
                      className="h-7 px-2"
                    >
                      {q.approvalStatus === "APPROVED" ? (
                        <X className="h-3.5 w-3.5 text-red-500" />
                      ) : (
                        <Check className="h-3.5 w-3.5 text-green-500" />
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Delete question"
                      onClick={() => deleteQuestion(q.id)}
                      disabled={deletingId === q.id}
                      className="h-7 px-2 text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-8 text-gray-500">
                  {loading ? "Loading questions..." : "No questions found"}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
        <span>
          {approvedCount} approved • {pendingCount} pending
        </span>
        <span>
          Showing {filtered.length} of {questions.length}
        </span>
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? "Edit Question" : "Add Question"}</DialogTitle>
            <DialogDescription>
              {form.id ? "Update question text, options, and approval status." : "Create a new bilingual question in the bank."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveQuestion} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="q-en">Question (English)</Label>
              <Input
                id="q-en"
                value={form.questionEn}
                onChange={(e) => setForm({ ...form, questionEn: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="q-hi">Question (Hindi, optional)</Label>
              <Input
                id="q-hi"
                value={form.questionHi}
                onChange={(e) => setForm({ ...form, questionHi: e.target.value })}
              />
            </div>
            {form.options.map((o, idx) => (
              <div key={o.optionKey} className="space-y-2 border-b pb-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">Option {o.optionKey}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        options: form.options.map((opt, j) => ({
                          ...opt,
                          isCorrect: j === idx,
                        })),
                      })
                    }
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                      o.isCorrect
                        ? "bg-green-100 text-green-700 border-green-300"
                        : "bg-gray-100 text-gray-700 border-gray-300 hover:bg-green-50"
                    }`}
                  >
                    {o.isCorrect ? "Correct" : "Mark Correct"}
                  </button>
                </div>
                <Input
                  placeholder={`Option ${o.optionKey} (English)`}
                  value={o.optionTextEn}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      options: form.options.map((opt, j) =>
                        j === idx ? { ...opt, optionTextEn: e.target.value } : opt
                      ),
                    })
                  }
                  required
                />
                <Input
                  placeholder={`Option ${o.optionKey} (Hindi, optional)`}
                  value={o.optionTextHi}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      options: form.options.map((opt, j) =>
                        j === idx ? { ...opt, optionTextHi: e.target.value } : opt
                      ),
                    })
                  }
                />
              </div>
            ))}
            <div className="space-y-1.5">
              <Label htmlFor="sol-en">Solution (English, optional)</Label>
              <Input
                id="sol-en"
                value={form.solutionEn}
                onChange={(e) => setForm({ ...form, solutionEn: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sol-hi">Solution (Hindi, optional)</Label>
              <Input
                id="sol-hi"
                value={form.solutionHi}
                onChange={(e) => setForm({ ...form, solutionHi: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label>Positive (+)</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.positiveMarks}
                  onChange={(e) => setForm({ ...form, positiveMarks: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="space-y-1">
                <Label>Negative (-)</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.negativeMarks}
                  onChange={(e) => setForm({ ...form, negativeMarks: Number(e.target.value) || 0 })}
                />
              </div>
              <div className="space-y-1">
                <Label>Topic</Label>
                <select
                  value={form.topicId}
                  onChange={(e) => setForm({ ...form, topicId: e.target.value })}
                  className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="">None</option>
                  {topics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as "APPROVED" | "PENDING_REVIEW" | "REJECTED" })
                  }
                  className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="APPROVED">Approved</option>
                  <option value="PENDING_REVIEW">Pending</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Question"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
