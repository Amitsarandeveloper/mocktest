"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Play, AlertTriangle, Upload, Trash2, CheckSquare, ArrowRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface BankStats {
  approvedQuestions: number;
  totalQuestions: number;
  pendingQuestions: number;
}

interface TopicOption {
  id: string;
  name: string;
}

interface QuestionSummary {
  id: string;
  questionEn: string;
  questionHi?: string | null;
  sourceFile?: string | null;
  positiveMarks: number;
  negativeMarks: number;
  topic?: { name: string } | null;
}

interface MockTestRow {
  id: string;
  title: string;
  totalQuestions: number;
  maxMarks: number;
  durationMin: number;
  isPublished: boolean;
  _count?: { questions: number; attempts: number };
}

export default function MockTestsManager({ mode }: { mode: "admin" | "student" }) {
  const isAdmin = mode === "admin";
  const { toast } = useToast();
  const [tests, setTests] = useState<MockTestRow[]>([]);
  const [stats, setStats] = useState<BankStats | null>(null);
  const [topics, setTopics] = useState<TopicOption[]>([]);
  const [sourceFiles, setSourceFiles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string>("");
  const [createdTest, setCreatedTest] = useState<MockTestRow | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [totalQuestions, setTotalQuestions] = useState("50");
  const [durationMin, setDurationMin] = useState("60");
  const [positiveMarks, setPositiveMarks] = useState("4");
  const [negativeMarks, setNegativeMarks] = useState("1");
  const [markingPolicy, setMarkingPolicy] = useState<"question" | "test" | "mixed">("test");
  const [language, setLanguage] = useState<"both" | "en" | "hi">("both");
  const [topicId, setTopicId] = useState("");
  const [sourceFile, setSourceFile] = useState("");
  const [selectionMode, setSelectionMode] = useState<"auto" | "manual">("auto");
  const [bankQuestions, setBankQuestions] = useState<QuestionSummary[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/mock-tests")
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Failed to load mock tests");
        return data;
      })
      .then((data) => {
        if (!active) return;
        setTests(data.tests || []);
        if (data.stats) {
          setStats(data.stats);
          if (data.stats.approvedQuestions > 0 && data.stats.approvedQuestions < 50) {
            setTotalQuestions(String(data.stats.approvedQuestions));
          }
        }
        setTopics(data.topics || []);
        setSourceFiles(data.sourceFiles || []);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const message = err instanceof Error ? err.message : "Failed to load mock tests";
        setError(message);
        toast({ title: "Failed to load mock tests", description: message, type: "error" });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  async function loadBankQuestions() {
    setLoadingQuestions(true);
    try {
      const res = await fetch("/api/mock-tests?includeQuestions=1");
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setBankQuestions(data.pickerQuestions || []);
      }
    } finally {
      setLoadingQuestions(false);
    }
  }

  function switchSelectionMode(nextMode: "auto" | "manual") {
    setSelectionMode(nextMode);
    if (nextMode === "manual" && bankQuestions.length === 0) {
      loadBankQuestions();
    }
  }

  function toggleQuestionId(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function createTest(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setError("");
    setCreatedTest(null);
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Test title is required.");
      return toast({ title: "Title required", type: "error" });
    }

    if (selectionMode === "manual" && selectedIds.size === 0) {
      setError("Select at least one question from the list.");
      return toast({ title: "No questions selected", type: "error" });
    }

    setCreating(true);
    try {
      const payload: Record<string, unknown> = {
        title: cleanTitle,
        durationMin: Number(durationMin) || 60,
        positiveMarks: Number(positiveMarks) || 1,
        negativeMarks: Number(negativeMarks) || 0,
        markingPolicy,
        language,
        isPublished: true,
      };

      if (selectionMode === "manual") {
        payload.questionIds = Array.from(selectedIds);
      } else {
        payload.totalQuestions = Math.max(1, Number(totalQuestions) || 1);
        if (topicId) payload.topicIds = [topicId];
        if (sourceFile) payload.sourceFile = sourceFile;
      }

      const res = await fetch("/api/mock-tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error || "Failed to create test";
        setError(msg);
        return toast({ title: "Failed to create test", description: msg, type: "error" });
      }

      setTests((prev) => [data.mockTest, ...prev]);
      setCreatedTest(data.mockTest);
      setTitle("");
      setSelectedIds(new Set());
      toast({
        title: "Mock test created",
        description: `${data.mockTest.title} (${data.mockTest.totalQuestions} questions)`,
        type: "success",
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to create test";
      setError(message);
      toast({ title: "Failed to create test", description: message, type: "error" });
    } finally {
      setCreating(false);
    }
  }

  async function togglePublished(test: MockTestRow) {
    if (!isAdmin) return;
    const res = await fetch(`/api/mock-tests/${test.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !test.isPublished }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return toast({ title: "Update failed", description: data.error, type: "error" });
    }
    setTests((prev) => prev.map((t) => (t.id === test.id ? data.mockTest : t)));
    toast({
      title: data.mockTest.isPublished ? "Test published" : "Test moved to draft",
      type: "success",
    });
  }

  async function deleteTest(id: string, deleteQuestions = false) {
    if (!isAdmin) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/mock-tests/${id}?deleteQuestions=${deleteQuestions}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setDeletingId(null);
        return toast({ title: "Delete failed", description: data.error, type: "error" });
      }
      setTests((prev) => prev.filter((t) => t.id !== id));
      setDeleteConfirmId(null);
      setDeletingId(null);
      toast({ title: "Mock test deleted", type: "success" });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to delete test";
      setDeletingId(null);
      toast({ title: "Delete failed", description: message, type: "error" });
    }
  }

  const [deleteQuestions, setDeleteQuestions] = useState(false);

  const noApproved = stats !== null && stats.approvedQuestions === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-end">
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">
            {isAdmin ? "Mock Test Management" : "Create Practice Mock Test"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isAdmin
              ? "Generate and manage mock tests from approved questions in your Question Bank."
              : "Build your own custom mock test from approved questions and start practicing immediately."}
          </p>
        </div>
        {stats && (
          <div className="flex flex-wrap gap-2 text-xs">
            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
              {stats.approvedQuestions} Approved Questions
            </Badge>
            {isAdmin && stats.pendingQuestions > 0 && (
              <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                {stats.pendingQuestions} Pending Review
              </Badge>
            )}
          </div>
        )}
      </div>

      {noApproved && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-amber-900">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">No approved questions available yet</div>
              <p className="text-xs text-amber-800 mt-0.5">
                {isAdmin
                  ? stats.totalQuestions === 0
                    ? "Import a question file (DOCX, PDF, CSV, JSON, XLSX, TXT) and approve questions first before generating a mock test."
                    : `You have ${stats.totalQuestions} question(s) in the bank, but none are approved yet.`
                  : "No approved questions are in the question bank yet. Please ask your admin to import and approve questions."}
              </p>
            </div>
          </div>
          {isAdmin && (
            <div className="flex gap-2 shrink-0">
              <Link href="/admin/import">
                <Button size="sm" variant="outline" className="bg-white">
                  <Upload className="h-4 w-4 mr-1.5" /> Import Questions
                </Button>
              </Link>
              {stats.totalQuestions > 0 && (
                <Link href="/admin/questions">
                  <Button size="sm" className="bg-[#1e293b] text-white">Review Bank</Button>
                </Link>
              )}
            </div>
          )}
        </div>
      )}

      {createdTest && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-green-900">
            <span className="font-semibold">{createdTest.title}</span> created with{" "}
            <span className="font-semibold">{createdTest.totalQuestions}</span> question(s).
          </div>
          <Link href={`/student/exam/${createdTest.id}`}>
            <Button size="sm" className="bg-[#1e293b] text-white hover:bg-[#334155]">
              Start Test Now <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          </Link>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={createTest} className="rounded-xl border border-gray-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-gray-900">Create New Mock Test</h2>
          <div className="flex rounded-lg border border-gray-200 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => switchSelectionMode("auto")}
              className={`px-3 py-1.5 rounded-md font-medium transition ${
                selectionMode === "auto" ? "bg-[#1e293b] text-white" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Auto-Select
            </button>
            <button
              type="button"
              onClick={() => switchSelectionMode("manual")}
              className={`px-3 py-1.5 rounded-md font-medium transition ${
                selectionMode === "manual" ? "bg-[#1e293b] text-white" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Pick Questions ({selectedIds.size})
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-medium text-gray-600 uppercase">Test Title</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. CUET PG Practice Set 01"
            />
          </div>

          {selectionMode === "auto" && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-600 uppercase">
                Questions {stats ? `(max ${stats.approvedQuestions})` : ""}
              </label>
              <Input
                type="number"
                min={1}
                value={totalQuestions}
                onChange={(e) => setTotalQuestions(e.target.value)}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-600 uppercase">Duration (min)</label>
            <Input
              type="number"
              min={1}
              value={durationMin}
              onChange={(e) => setDurationMin(e.target.value)}
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-600 uppercase">Correct Marks (+)</label>
            <Input
              type="number"
              min={1}
              value={positiveMarks}
              onChange={(e) => setPositiveMarks(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-600 uppercase">Negative Marks (-)</label>
            <Input
              type="number"
              min={0}
              value={negativeMarks}
              onChange={(e) => setNegativeMarks(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-600 uppercase">Marking Policy</label>
            <select
              value={markingPolicy}
              onChange={(e) => setMarkingPolicy(e.target.value as "question" | "test" | "mixed")}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="test">Test-level (+{positiveMarks} / -{negativeMarks})</option>
              <option value="question">Question-level (from bank)</option>
              <option value="mixed">Mixed (question, fallback test)</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-600 uppercase">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as "both" | "en" | "hi")}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="both">Bilingual (EN + HI)</option>
              <option value="en">English only</option>
              <option value="hi">Hindi only</option>
            </select>
          </div>

          {selectionMode === "auto" && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-gray-600 uppercase">Source / Topic Filter</label>
              <select
                value={topicId ? `topic:${topicId}` : sourceFile ? `file:${sourceFile}` : ""}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.startsWith("topic:")) {
                    setTopicId(val.slice(6));
                    setSourceFile("");
                  } else if (val.startsWith("file:")) {
                    setSourceFile(val.slice(5));
                    setTopicId("");
                  } else {
                    setTopicId("");
                    setSourceFile("");
                  }
                }}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">All Approved Questions</option>
                {topics.map((t) => (
                  <option key={t.id} value={`topic:${t.id}`}>Topic: {t.name}</option>
                ))}
                {sourceFiles.map((f) => (
                  <option key={f} value={`file:${f}`}>File: {f}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {selectionMode === "manual" && (
          <div className="rounded-lg border border-gray-200 max-h-64 overflow-y-auto divide-y">
            {loadingQuestions ? (
              <div className="p-4 text-sm text-gray-500">Loading approved questions...</div>
            ) : bankQuestions.length === 0 ? (
              <div className="p-4 text-sm text-gray-500">No approved questions available.</div>
            ) : (
              bankQuestions.map((q) => (
                <label
                  key={q.id}
                  className="flex items-start gap-3 p-3 text-sm hover:bg-gray-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.has(q.id)}
                    onChange={() => toggleQuestionId(q.id)}
                    className="mt-1"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-gray-900 line-clamp-1">{q.questionEn}</div>
                    <div className="text-xs text-gray-500 flex gap-2 mt-0.5">
                      {q.topic?.name && <span>{q.topic.name}</span>}
                      {q.sourceFile && <span>• {q.sourceFile}</span>}
                      <span>• +{q.positiveMarks} / -{q.negativeMarks}</span>
                    </div>
                  </div>
                </label>
              ))
            )}
          </div>
        )}

        <div className="flex justify-end">
          <Button type="submit" disabled={loading || creating || noApproved}>
            <Play className="h-4 w-4 mr-2" /> {creating ? "Creating..." : "Generate Test"}
          </Button>
        </div>
      </form>

      <div className="rounded-xl border border-gray-200 bg-white overflow-x-auto">
        <Table className="min-w-[760px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-20">ID</TableHead>
              <TableHead>Title</TableHead>
              <TableHead className="w-24">Questions</TableHead>
              <TableHead className="w-24">Max Marks</TableHead>
              <TableHead className="w-24">Duration</TableHead>
              <TableHead className="w-28">Status</TableHead>
              <TableHead className="w-44">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tests.map((t) => (
              <TableRow key={t.id} className="hover:bg-gray-50">
                <TableCell className="font-mono text-xs text-muted-foreground">{t.id.slice(0, 8)}</TableCell>
                <TableCell className="font-medium">{t.title}</TableCell>
                <TableCell className="text-sm">{t._count?.questions ?? t.totalQuestions}</TableCell>
                <TableCell className="text-sm">{t.maxMarks}</TableCell>
                <TableCell className="text-sm">{t.durationMin} min</TableCell>
                <TableCell>
                  {isAdmin ? (
                    <button type="button" onClick={() => togglePublished(t)}>
                      <Badge
                        variant={t.isPublished ? "success" : "outline"}
                        className={
                          t.isPublished
                            ? "bg-green-100 text-green-700 border-green-200"
                            : "bg-gray-100 text-gray-700 border-gray-200"
                        }
                      >
                        {t.isPublished ? "Published" : "Draft"}
                      </Badge>
                    </button>
                  ) : (
                    <Badge variant="success" className="bg-green-100 text-green-700 border-green-200">
                      Published
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Link href={`/student/exam/${t.id}`}>
                      <Button size="sm" variant="outline">
                        <CheckSquare className="h-3.5 w-3.5 mr-1" /> Take
                      </Button>
                    </Link>
                    {isAdmin && (
                      <>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setDeleteConfirmId(t.id)}
                          aria-label={`Delete ${t.title}`}
                          disabled={deletingId === t.id}
                        >
                          {deletingId === t.id ? "Deleting..." : <Trash2 className="h-3.5 w-3.5" />}
                        </Button>
                        {deleteConfirmId === t.id && (
                          <Dialog open onOpenChange={(open) => !open && setDeleteConfirmId(null)}>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Delete Mock Test</DialogTitle>
                                <DialogDescription>
                                  Are you sure you want to delete <strong>{t.title}</strong>? This action cannot be undone.
                                </DialogDescription>
                              </DialogHeader>
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                <div className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={deleteQuestions}
                                    onChange={(e) => setDeleteQuestions(e.target.checked)}
                                    className="h-4 w-4 rounded border-gray-300 text-[#1e293b] focus:ring-[#1e293b]"
                                  />
                                  <label className="text-xs text-gray-600 cursor-pointer">
                                    Delete questions too
                                  </label>
                                </div>
                                <Button onClick={() => setDeleteConfirmId(null)}>Cancel</Button>
                                <Button onClick={() => deleteTest(t.id, deleteQuestions)} variant="destructive">
                                  Delete Test
                                </Button>
                              </div>
                            </DialogContent>
                          </Dialog>
                        )}
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {tests.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                  {loading ? "Loading mock tests..." : "No mock tests yet"}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
