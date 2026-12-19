"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, MinusCircle, Clock, RotateCcw } from "lucide-react";

interface ReviewOption {
  optionKey: string;
  optionTextEn: string;
  optionTextHi?: string | null;
}

interface ReviewItem {
  questionId: string;
  questionEn: string;
  questionHi?: string | null;
  options: ReviewOption[];
  selectedOption: string | null;
  correctOption: string | null;
  isCorrect: boolean;
  marksAwarded: number;
  solutionEn?: string | null;
  solutionHi?: string | null;
  positiveMarks: number;
  negativeMarks: number;
  position: number;
}

interface AttemptResultData {
  id: string;
  mockTestId: string;
  status: string;
  startedAt: string;
  submittedAt: string | null;
  score: number | null;
  maxScore: number | null;
  correctCount: number | null;
  incorrectCount: number | null;
  unattemptedCount: number | null;
  percentage: number | null;
  accuracy: number | null;
  timeTakenSec: number | null;
  mockTest: { id: string; title: string; totalQuestions: number };
  review?: ReviewItem[];
  resumed?: boolean;
}

function formatDuration(seconds: number | null) {
  if (seconds == null) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function ResultsPage() {
  const router = useRouter();
  const params = useParams();
  const [attempt, setAttempt] = useState<AttemptResultData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/attempts/${params.id}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        router.replace(`/login?next=${encodeURIComponent(`/student/results/${params.id}`)}`);
        return;
      }
      if (!res.ok) throw new Error(data?.error || "Could not load this result");
      setAttempt(data.attempt);
    } catch (err: any) {
      setError(err?.message || "Could not load this result");
    } finally {
      setLoading(false);
    }
  }, [params.id, router]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-gray-600">Loading results...</div>
      </div>
    );
  }

  if (error || !attempt) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-gray-200 bg-white p-6 text-center">
        <h1 className="text-lg font-bold text-gray-900">Result unavailable</h1>
        <p className="mt-1 text-sm text-gray-600">{error || "This attempt was not found."}</p>
        <div className="mt-4 flex justify-center gap-2">
          <Button variant="outline" onClick={() => router.push("/student/history")}>
            History
          </Button>
          <Button onClick={() => void load()}>Try again</Button>
        </div>
      </div>
    );
  }

  if (attempt.status === "IN_PROGRESS" || attempt.resumed) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-gray-200 bg-white p-6 text-center">
        <Clock className="mx-auto mb-3 h-8 w-8 text-[#1e293b]" />
        <h1 className="text-lg font-bold text-gray-900">This test is still in progress</h1>
        <p className="mt-1 text-sm text-gray-600">
          Resume it to finish. The timer is still running.
        </p>
        <Button
          className="mt-4 bg-[#1e293b] text-white hover:bg-[#334155]"
          onClick={() => router.push(`/student/exam/${attempt.mockTestId}`)}
        >
          Resume test
        </Button>
      </div>
    );
  }

  const review = attempt.review ?? [];
  const correct = attempt.correctCount ?? review.filter((item) => item.isCorrect).length;
  const unattempted =
    attempt.unattemptedCount ?? review.filter((item) => item.selectedOption == null).length;
  const incorrect =
    attempt.incorrectCount ??
    review.filter((item) => item.selectedOption != null && !item.isCorrect).length;
  const attempted = correct + incorrect;
  const accuracy =
    attempt.accuracy ?? (attempted > 0 ? (correct / attempted) * 100 : 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Test Results</h1>
          <p className="text-sm text-muted-foreground">{attempt.mockTest.title}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push("/student/history")}>
            History
          </Button>
          <Button
            className="bg-[#1e293b] text-white hover:bg-[#334155]"
            onClick={() => router.push(`/student/exam/${attempt.mockTestId}`)}
          >
            <RotateCcw className="mr-2 h-4 w-4" /> Retake test
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card className="border border-gray-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Final Score</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#1e293b]">{attempt.score ?? 0}</div>
            <p className="text-xs text-muted-foreground">of {attempt.maxScore ?? 0}</p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Percentage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#1e293b]">
              {(attempt.percentage ?? 0).toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">of maximum marks</p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Accuracy</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#1e293b]">{accuracy.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground">of attempted questions</p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Time Taken</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#1e293b]">
              {formatDuration(attempt.timeTakenSec)}
            </div>
            <p className="text-xs text-muted-foreground">HH:MM:SS</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card className="border border-gray-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Correct</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{correct}</div>
            <p className="text-xs text-muted-foreground">answers</p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Incorrect</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">{incorrect}</div>
            <p className="text-xs text-muted-foreground">answers</p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Unattempted</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-gray-500">{unattempted}</div>
            <p className="text-xs text-muted-foreground">questions</p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge
              variant={attempt.status === "AUTO_SUBMITTED" ? "outline" : "success"}
              className="text-xs capitalize"
            >
              {attempt.status === "AUTO_SUBMITTED" ? "Auto submitted" : "Submitted"}
            </Badge>
          </CardContent>
        </Card>
      </div>

      <Card className="border border-gray-200">
        <CardHeader>
          <CardTitle className="text-sm font-medium">
            Question-wise Review ({review.length} questions)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-0">
          {review.map((item, index) => {
            const result =
              item.selectedOption == null
                ? "unattempted"
                : item.isCorrect
                  ? "correct"
                  : "incorrect";
            return (
              <div key={item.questionId} className="rounded-lg border border-gray-200 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Question {index + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {item.marksAwarded >= 0 ? "+" : ""}
                      {item.marksAwarded} marks
                    </span>
                    <Badge
                      className={
                        result === "correct"
                          ? "border-green-200 bg-green-100 text-green-700"
                          : result === "incorrect"
                            ? "border-red-200 bg-red-100 text-red-700"
                            : "border-gray-200 bg-gray-100 text-gray-700"
                      }
                    >
                      {result === "correct" ? (
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                      ) : result === "incorrect" ? (
                        <XCircle className="mr-1 h-3 w-3" />
                      ) : (
                        <MinusCircle className="mr-1 h-3 w-3" />
                      )}
                      {result === "correct"
                        ? "Correct"
                        : result === "incorrect"
                          ? "Incorrect"
                          : "Unattempted"}
                    </Badge>
                  </div>
                </div>

                <p className="text-sm font-medium text-gray-900">{item.questionEn}</p>
                {item.questionHi && (
                  <p className="mt-1 text-sm text-gray-600">{item.questionHi}</p>
                )}

                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  {item.options.map((option) => {
                    const isCorrectOption = option.optionKey === item.correctOption;
                    const isSelected = option.optionKey === item.selectedOption;
                    return (
                      <div
                        key={option.optionKey}
                        className={`flex items-start gap-2 rounded-md border p-2 text-sm ${
                          isCorrectOption
                            ? "border-green-300 bg-green-50"
                            : isSelected
                              ? "border-red-300 bg-red-50"
                              : "border-gray-200 bg-white"
                        }`}
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-xs font-bold">
                          {option.optionKey}
                        </span>
                        <span>
                          {option.optionTextEn}
                          {option.optionTextHi && (
                            <span className="block text-xs text-gray-500">
                              {option.optionTextHi}
                            </span>
                          )}
                        </span>
                        {isSelected && (
                          <span className="ml-auto shrink-0 text-xs text-gray-500">your answer</span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {(item.solutionEn || item.solutionHi) && (
                  <div className="mt-3 rounded-md bg-blue-50 p-3">
                    <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-blue-700">
                      Solution
                    </div>
                    {item.solutionEn && (
                      <p className="text-sm text-blue-900">{item.solutionEn}</p>
                    )}
                    {item.solutionHi && (
                      <p className="mt-1 text-sm text-blue-900">{item.solutionHi}</p>
                    )}
                  </div>
                )}

                <div className="mt-2 text-xs text-muted-foreground">
                  Correct answer: <span className="font-mono">{item.correctOption ?? "—"}</span>
                  {item.selectedOption != null && (
                    <>
                      {" "}
                      • Your answer:{" "}
                      <span className="font-mono">{item.selectedOption}</span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
