"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  X as XIcon,
  RotateCcw,
  Trash2,
  Maximize2,
  Minimize2,
  Clock,
  Languages,
  AlertCircle,
} from "lucide-react";

type Lang = "en" | "hi" | "both";

interface ExamOption {
  optionKey: string;
  optionTextEn: string;
  optionTextHi?: string | null;
}

interface ExamQuestion {
  id: string;
  questionEn: string;
  questionHi?: string | null;
  options: ExamOption[];
  positiveMarks: number;
  negativeMarks: number;
  position: number;
}

interface ExamData {
  id: string;
  title: string;
  durationMin: number;
  positiveMarks: number;
  negativeMarks: number;
  unattemptedMarks: number;
  markingPolicy: string;
  language: string;
  questions: ExamQuestion[];
}

const PALETTE_STATUSES = {
  notAnswered: "not-answered",
  answered: "answered",
  marked: "marked",
  answeredMarked: "answered-marked",
} as const;

export default function ExamPage() {
  const router = useRouter();
  const params = useParams();
  const [exam, setExam] = useState<ExamData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [marked, setMarked] = useState<Set<string>>(new Set());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [lang, setLang] = useState<Lang>("both");
  const [fullscreen, setFullscreen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [timedOut, setTimedOut] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const timerRef = useRef<number | null>(null);
  const deadlineRef = useRef<number | null>(null);
  const attemptIdRef = useRef<string | null>(null);
  const submitRef = useRef(false);

  const stopTimer = useCallback(() => {
    if (timerRef.current != null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const submitAttempt = useCallback(
    async (auto = false) => {
      const attemptId = attemptIdRef.current;
      if (!attemptId || submitRef.current) return;
      submitRef.current = true;
      setSubmitting(true);
      setSubmitError("");
      try {
        const res = await fetch(`/api/attempts/${attemptId}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ autoSubmitted: auto }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || "Submit failed");

        stopTimer();
        router.replace(data?.redirectTo || `/student/results/${attemptId}`);
      } catch (err: any) {
        submitRef.current = false;
        setSubmitting(false);
        setSubmitError(err?.message || "Could not submit. Please try again.");
      }
    },
    [router, stopTimer]
  );

  const startTimer = useCallback(() => {
    stopTimer();
    timerRef.current = window.setInterval(() => {
      const deadline = deadlineRef.current;
      if (!deadline) return;
      const left = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
      setTimeLeft(left);
      if (left <= 0) {
        stopTimer();
        setTimedOut(true);
        void submitAttempt(true);
      }
    }, 1000);
  }, [stopTimer, submitAttempt]);

  const loadExam = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mockTestId: params.id }),
        signal,
      });
      const data = await res.json().catch(() => ({}));
      if (signal?.aborted) return;
      if (res.status === 401) {
        router.replace(`/login?next=${encodeURIComponent(`/student/exam/${params.id}`)}`);
        return;
      }
      if (!res.ok) throw new Error(data?.error || "Could not start this test");

      if (!data.attempt || data.attempt.status !== "IN_PROGRESS") {
        router.replace(
          data?.attempt?.id ? `/student/results/${data.attempt.id}` : "/student/exams"
        );
        return;
      }

      const test = data.test as ExamData;
      attemptIdRef.current = data.attempt.id;
      deadlineRef.current = new Date(data.attempt.deadlineAt).getTime();

      const restored: Record<string, string | null> = {};
      for (const response of data.responses || []) {
        restored[response.questionId] = response.selectedOption;
      }

      setExam({
        id: test.id,
        title: test.title,
        durationMin: test.durationMin,
        positiveMarks: test.positiveMarks,
        negativeMarks: test.negativeMarks,
        unattemptedMarks: test.unattemptedMarks,
        markingPolicy: test.markingPolicy,
        language: test.language,
        questions: [...test.questions].sort((a, b) => a.position - b.position),
      });
      setAnswers(restored);
      setCurrentIndex(0);

      const storedMarked = window.localStorage.getItem(`exam_marked_${data.attempt.id}`);
      if (storedMarked) {
        try {
          setMarked(new Set(JSON.parse(storedMarked)));
        } catch {
          setMarked(new Set());
        }
      } else {
        setMarked(new Set());
      }

      const left = Math.max(
        0,
        Math.floor((deadlineRef.current - Date.now()) / 1000)
      );
      setTimeLeft(left);
      startTimer();
      setLoading(false);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      setLoadError(err instanceof Error ? err.message : "Could not load this test");
      setLoading(false);
    }
  }, [params.id, router, startTimer]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const run = async () => {
      if (!active) return;
      await loadExam(controller.signal);
    };
    void run();
    return () => {
      active = false;
      controller.abort();
      stopTimer();
    };
  }, [loadExam, stopTimer]);

  function persistMarked(next: Set<string>) {
    const attemptId = attemptIdRef.current;
    if (!attemptId) return;
    try {
      window.localStorage.setItem(`exam_marked_${attemptId}`, JSON.stringify([...next]));
    } catch {
      // Storage can be unavailable in private mode; markings are cosmetic.
    }
  }

  async function saveAnswer(questionId: string, optionKey: string | null) {
    const attemptId = attemptIdRef.current;
    if (!attemptId) return;
    try {
      const res = await fetch(`/api/attempts/${attemptId}/responses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, selectedOption: optionKey, timeSpentSec: 0 }),
      });
      if (res.status === 409) {
        const data = await res.json().catch(() => ({}));
        if (data?.submitted) {
          stopTimer();
          setTimedOut(true);
          router.replace(`/student/results/${data.attemptId || attemptId}`);
        }
      }
    } catch {
      // Offline: the answer stays in local state and is retried on the next change.
    }
  }

  function selectOption(optionKey: string) {
    const question = exam?.questions[currentIndex];
    if (!question) return;
    setAnswers((prev) => ({ ...prev, [question.id]: optionKey }));
    setMarked((prev) => {
      if (!prev.has(question.id)) return prev;
      const next = new Set(prev);
      next.delete(question.id);
      persistMarked(next);
      return next;
    });
    void saveAnswer(question.id, optionKey);
  }

  function clearAnswer() {
    const question = exam?.questions[currentIndex];
    if (!question) return;
    setAnswers((prev) => ({ ...prev, [question.id]: null }));
    void saveAnswer(question.id, null);
  }

  function toggleMark() {
    const question = exam?.questions[currentIndex];
    if (!question) return;
    setMarked((prev) => {
      const next = new Set(prev);
      if (next.has(question.id)) next.delete(question.id);
      else next.add(question.id);
      persistMarked(next);
      return next;
    });
  }

  function goTo(index: number) {
    if (!exam) return;
    if (index >= 0 && index < exam.questions.length) setCurrentIndex(index);
  }

  function nextQuestion() {
    if (exam && currentIndex < exam.questions.length - 1) setCurrentIndex(currentIndex + 1);
  }

  function prevQuestion() {
    if (currentIndex > 0) setCurrentIndex(currentIndex - 1);
  }

  function saveAndNext() {
    const question = exam?.questions[currentIndex];
    if (!question) return;
    void saveAnswer(question.id, answers[question.id] ?? null);
    nextQuestion();
  }

  function formatTime(sec: number) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function paletteStatus(questionId: string) {
    const answered = answers[questionId] != null;
    const isMarked = marked.has(questionId);
    if (answered && isMarked) return PALETTE_STATUSES.answeredMarked;
    if (answered) return PALETTE_STATUSES.answered;
    if (isMarked) return PALETTE_STATUSES.marked;
    return PALETTE_STATUSES.notAnswered;
  }

  function questionText(question: ExamQuestion) {
    if (lang === "en") return question.questionEn;
    if (lang === "hi") return question.questionHi || question.questionEn;
    return `${question.questionEn}${question.questionHi ? " / " + question.questionHi : ""}`;
  }

  function optionText(option: ExamOption) {
    if (lang === "en") return option.optionTextEn;
    if (lang === "hi") return option.optionTextHi || option.optionTextEn;
    return `${option.optionTextEn}${option.optionTextHi ? " / " + option.optionTextHi : ""}`;
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#1e293b] border-t-transparent" />
          <p className="text-gray-600">Loading test...</p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex h-screen items-center justify-center px-4">
        <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 text-center">
          <AlertCircle className="mx-auto mb-3 h-8 w-8 text-red-600" />
          <h1 className="text-lg font-bold text-gray-900">Could not open this test</h1>
          <p className="mt-1 text-sm text-gray-600">{loadError}</p>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="outline" onClick={() => router.push("/student/exams")}>
              Back to tests
            </Button>
            <Button onClick={() => void loadExam()}>Try again</Button>
          </div>
        </div>
      </div>
    );
  }

  if (!exam || exam.questions.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center px-4 text-center">
        <div>
          <p className="text-gray-600">This test has no questions yet.</p>
          <Button className="mt-4" onClick={() => router.push("/student/exams")}>
            Back to tests
          </Button>
        </div>
      </div>
    );
  }

  const question = exam.questions[currentIndex];
  const timeWarning = timeLeft <= 300 && timeLeft > 0;
  const answeredCount = Object.values(answers).filter((answer) => answer != null).length;

  return (
    <div className={`flex h-screen ${fullscreen ? "fixed inset-0 z-50 bg-white" : "bg-gray-50"}`}>
      <header
        className={`sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-white px-4 ${
          fullscreen ? "hidden" : ""
        }`}
      >
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/student/exams")}
            disabled={submitting}
          >
            ← Exit
          </Button>
          <div className="flex flex-col">
            <span className="text-xs uppercase tracking-wider text-gray-500">
              CUET PG • Mass Communication
            </span>
            <span className="font-semibold text-gray-900">{exam.title}</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div
            className={`flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-xs font-bold ${
              timeWarning
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-[#1e293b]/20 bg-[#1e293b]/10 text-[#1e293b]"
            }`}
          >
            <Clock className="h-3 w-3" /> {formatTime(timeLeft)}
          </div>
          <div className="flex items-center gap-2">
            <Languages className="h-4 w-4 text-gray-500" />
            <div className="flex overflow-hidden rounded-md border">
              {[
                ["en", "EN"],
                ["hi", "हिंदी"],
                ["both", "Both"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setLang(key as Lang)}
                  className={`px-3 py-1 text-xs ${
                    lang === key
                      ? "bg-[#1e293b] text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => setFullscreen((value) => !value)}>
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
        </div>
      </header>

      {fullscreen && (
        <div className="absolute left-1/2 top-4 z-30 flex -translate-x-1/2 flex-col items-center gap-1">
          <span className="text-xs uppercase tracking-wider text-gray-500">Time Remaining</span>
          <div className="font-mono text-6xl font-bold text-[#1e293b]">{formatTime(timeLeft)}</div>
          <Button size="sm" variant="outline" onClick={() => setFullscreen(false)}>
            <Minimize2 className="mr-2 h-4 w-4" /> Exit fullscreen
          </Button>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        {!fullscreen && (
          <aside className="hidden w-72 flex-col border-l border-gray-200 bg-white lg:flex">
            <div className="border-b border-gray-200 p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                Question Palette
              </h2>
              <div className="mt-2 flex items-center gap-2 text-xs">
                <div className="h-2 w-2 rounded-full bg-green-500" /> Answered
                <div className="ml-2 h-2 w-2 rounded-full bg-purple-500" /> Marked
                <div className="ml-2 h-2 w-2 rounded-full bg-gray-200" /> Not answered
              </div>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto p-2">
              <div className="grid grid-cols-10 gap-1">
                {exam.questions.map((item, index) => {
                  const status = paletteStatus(item.id);
                  const isCurrent = index === currentIndex;
                  const cls =
                    status === PALETTE_STATUSES.answered
                      ? "bg-green-500"
                      : status === PALETTE_STATUSES.marked
                        ? "bg-purple-500"
                        : status === PALETTE_STATUSES.answeredMarked
                          ? "bg-purple-500 ring-2 ring-green-500"
                          : "bg-gray-200";
                  return (
                    <button
                      key={item.id}
                      onClick={() => goTo(index)}
                      className={`h-9 rounded-sm text-xs font-medium transition ${
                        isCurrent ? "ring-2 ring-[#1e293b]" : ""
                      } ${cls} ${isCurrent || status !== PALETTE_STATUSES.notAnswered ? "text-white" : "text-gray-700"}`}
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        )}

        <main className="flex-1 overflow-y-auto p-4 lg:p-8">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-gray-500">Question</span>
              <span className="text-xl font-bold text-gray-900">{currentIndex + 1}</span>
              <span className="text-xs font-semibold text-gray-500">
                of {exam.questions.length}
              </span>
            </div>
            <div className="font-mono text-sm font-bold text-gray-600">
              {answeredCount}/{exam.questions.length} answered
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm lg:p-8">
            <p className="prose-sm mb-6 leading-relaxed text-gray-800">
              {questionText(question)}
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              {question.options.map((option) => (
                <button
                  key={option.optionKey}
                  onClick={() => selectOption(option.optionKey)}
                  className={`flex items-center gap-3 rounded-lg border p-3 text-left transition ${
                    answers[question.id] === option.optionKey
                      ? "border-[#1e293b] bg-[#1e293b]/10 text-[#1e293b]"
                      : "border-gray-200 bg-white hover:bg-gray-50"
                  }`}
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-current text-sm font-bold">
                    {option.optionKey}
                  </span>
                  <span className="text-sm">{optionText(option)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={prevQuestion} disabled={currentIndex === 0 || submitting}>
                <ChevronLeft className="mr-2 h-4 w-4" /> Previous
              </Button>
              <Button onClick={toggleMark} variant="outline" disabled={submitting}>
                {marked.has(question.id) ? (
                  <XIcon className="mr-2 h-4 w-4" />
                ) : (
                  <RotateCcw className="mr-2 h-4 w-4" />
                )}
                Mark for Review
              </Button>
              <Button variant="outline" onClick={clearAnswer} disabled={submitting}>
                <Trash2 className="mr-2 h-4 w-4" /> Clear Response
              </Button>
            </div>
            <div className="flex gap-2">
              <Button onClick={saveAndNext} disabled={submitting}>
                Save & Next <ChevronRight className="ml-2 h-4 w-4" />
              </Button>
              <Button
                onClick={() => setShowSubmitConfirm(true)}
                className="bg-[#1e293b] text-white hover:bg-[#334155]"
                disabled={submitting}
              >
                {submitting ? "Submitting..." : "Submit Test"}
              </Button>
            </div>
          </div>
        </main>
      </div>

      {timedOut && !submitting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="max-w-md rounded-xl bg-white p-6 text-center">
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-red-600" />
            <h3 className="text-lg font-bold text-gray-900">Time&apos;s up</h3>
            <p className="mb-4 text-gray-600">
              The test time has expired. Your saved answers are being submitted.
            </p>
            {submitError && <p className="mb-3 text-sm text-red-600">{submitError}</p>}
            <Button onClick={() => void submitAttempt(true)} className="w-full" disabled={submitting}>
              {submitting ? "Submitting..." : "Retry submission"}
            </Button>
          </div>
        </div>
      )}

      {showSubmitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setShowSubmitConfirm(false)} />
          <div className="relative w-full max-w-md rounded-xl bg-white p-6">
            <h3 className="mb-2 text-lg font-bold text-gray-900">Confirm Submit</h3>
            <p className="mb-4 text-sm text-gray-600">
              {answeredCount}/{exam.questions.length} answered. Unanswered questions score{" "}
              {exam.unattemptedMarks}.
            </p>
            {submitError && <p className="mb-3 text-sm text-red-600">{submitError}</p>}
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setShowSubmitConfirm(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  setShowSubmitConfirm(false);
                  void submitAttempt(false);
                }}
                className="bg-[#1e293b] text-white hover:bg-[#334155]"
              >
                Yes, Submit
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
