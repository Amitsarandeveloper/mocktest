"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FileText, FileImage, RefreshCw, Eye, Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ImportJobRow {
  id: string;
  fileName: string;
  fileFormat: string;
  status: string;
  questionsDetected: number;
  questionsValid: number;
  questionsInvalid: number;
  questionsImported?: number;
  progressPct: number;
  currentStage: string;
  errorMessage?: string | null;
  createdAt: string;
}

interface ImportBatchRow {
  id: string;
  batchName: string;
  status: string;
  totalFiles: number;
  processedFiles: number;
  totalQuestionsDetected: number;
  totalQuestionsValid: number;
  totalQuestionsInvalid: number;
  totalQuestionsImported: number;
  createdAt: string;
  jobs: ImportJobRow[];
}

interface StandaloneFileRow {
  id: string;
  fileName: string;
  fileFormat: string;
  status: string;
  totalDetected: number;
  totalValid: number;
  totalInvalid: number;
  errorMessage?: string | null;
  importedAt: string;
  _count?: { questions: number };
}

interface BatchDetailQuestion {
  id: string;
  questionEn: string;
  sourcePageNumber?: number | null;
  originalQuestionNumber?: number | null;
  approvalStatus: string;
}

interface BatchDetails {
  id: string;
  batchName: string;
  status: string;
  jobs: ImportJobRow[];
  questions: BatchDetailQuestion[];
}

export default function ImportHistoryClient() {
  const { toast } = useToast();
  const [batches, setBatches] = useState<ImportBatchRow[]>([]);
  const [standaloneFiles, setStandaloneFiles] = useState<StandaloneFileRow[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [detailBatch, setDetailBatch] = useState<BatchDetails | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadBatches = useCallback(async () => {
    try {
      const res = await fetch("/api/import/history-detailed");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to load import history");
      const list: ImportBatchRow[] = data.batches || [];
      setBatches(list);
      setStandaloneFiles(data.standaloneFiles || []);
      setSelectedBatchId((prev) => prev || list[0]?.id || null);
    } catch (err: unknown) {
      toast({
        title: "Failed to load history",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    let active = true;
    fetch("/api/import/history-detailed")
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Failed to load import history");
        return data;
      })
      .then((data) => {
        if (!active) return;
        const list: ImportBatchRow[] = data.batches || [];
        setBatches(list);
        setStandaloneFiles(data.standaloneFiles || []);
        setSelectedBatchId((prev) => prev || list[0]?.id || null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        toast({
          title: "Failed to load history",
          description: err instanceof Error ? err.message : "Error",
          type: "error",
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  async function openBatchDetails(batchId: string) {
    setSelectedBatchId(batchId);
    try {
      const res = await fetch(`/api/import/batches/${batchId}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to load batch details");
      setDetailBatch(data.batch);
      setDetailOpen(true);
    } catch (err: unknown) {
      toast({
        title: "Could not load details",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    }
  }

  const statusColor = (s: string) => {
    switch (s) {
      case "COMPLETED":
        return "bg-green-100 text-green-700 border-green-200";
      case "FAILED":
        return "bg-red-100 text-red-700 border-red-200";
      case "PARTIAL":
      case "PROCESSING":
      case "ANALYZING":
      case "EXTRACTING":
      case "VALIDATING":
      case "IMPORTING":
        return "bg-amber-100 text-amber-700 border-amber-200";
      default:
        return "bg-gray-100 text-gray-600 border-gray-200";
    }
  };

  const selectedBatch = batches.find((b) => b.id === selectedBatchId) || batches[0] || null;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[400px]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#1e293b] border-t-transparent mb-2" />
        <p className="text-sm text-gray-600">Loading import history...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-4 sm:items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Import History</h1>
          <p className="text-sm text-muted-foreground">View all imported documents and their processing status.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/import">
            <Button variant="outline">
              <Upload className="h-3.5 w-3.5 mr-1.5" /> New Import
            </Button>
          </Link>
          <Button
            onClick={() => {
              void loadBatches();
              toast({ title: "Refreshed", type: "success" });
            }}
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Refresh
          </Button>
        </div>
      </div>

      {batches.length === 0 && standaloneFiles.length === 0 && (
        <div className="rounded-xl border border-gray-200 bg-white p-12 text-center">
          <FileText className="h-12 w-12 text-gray-400 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-gray-900">No import history</h3>
          <p className="text-sm text-gray-600 mt-1">Imported documents will appear here.</p>
        </div>
      )}

      {batches.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Batch / File</TableHead>
                <TableHead className="w-24">Format</TableHead>
                <TableHead className="w-20">Detected</TableHead>
                <TableHead className="w-16">Valid</TableHead>
                <TableHead className="w-16">Invalid</TableHead>
                <TableHead className="w-20">Imported</TableHead>
                <TableHead className="w-28">Status</TableHead>
                <TableHead className="w-40">Date</TableHead>
                <TableHead className="w-24">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {batches.map((batch) => (
                <TableRow
                  key={batch.id}
                  onClick={() => setSelectedBatchId(batch.id)}
                  className={`cursor-pointer ${selectedBatch?.id === batch.id ? "bg-gray-50" : "hover:bg-gray-50"}`}
                >
                  <TableCell className="max-w-xs">
                    <div className="flex items-center gap-2">
                      {batch.jobs[0]?.fileFormat === "PDF" ? (
                        <FileImage className="h-4 w-4 text-blue-500 shrink-0" />
                      ) : (
                        <FileText className="h-4 w-4 text-blue-500 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="font-medium text-gray-900 text-sm truncate max-w-[220px]">
                          {batch.batchName}
                        </div>
                        <div className="text-xs text-gray-500">{batch.totalFiles} file(s)</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs font-mono text-gray-600">
                    {batch.jobs.map((j) => j.fileFormat).join(", ") || "—"}
                  </TableCell>
                  <TableCell className="text-sm font-medium text-gray-900">{batch.totalQuestionsDetected}</TableCell>
                  <TableCell className="text-sm text-green-600">{batch.totalQuestionsValid}</TableCell>
                  <TableCell className="text-sm text-red-600">{batch.totalQuestionsInvalid}</TableCell>
                  <TableCell className="text-sm text-blue-600">{batch.totalQuestionsImported}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={statusColor(batch.status)}>
                      {batch.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-gray-600">
                    {new Date(batch.createdAt).toLocaleString()}
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Button size="sm" variant="outline" onClick={() => void openBatchDetails(batch.id)}>
                      <Eye className="h-3.5 w-3.5 mr-1" /> View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {selectedBatch && selectedBatch.jobs.length > 0 && (
            <div className="border-t border-gray-200 bg-white overflow-hidden">
              <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-gray-900 uppercase tracking-wider">
                  Files in {selectedBatch.batchName}
                </h2>
                <Badge variant="outline" className="text-xs">
                  {selectedBatch.jobs.length} file(s)
                </Badge>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>File</TableHead>
                    <TableHead className="w-20">Format</TableHead>
                    <TableHead className="w-24">Stage</TableHead>
                    <TableHead className="w-28">Progress</TableHead>
                    <TableHead className="w-20">Detected</TableHead>
                    <TableHead className="w-16">Valid</TableHead>
                    <TableHead className="w-16">Invalid</TableHead>
                    <TableHead className="w-28">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedBatch.jobs.map((job) => (
                    <TableRow key={job.id}>
                      <TableCell className="text-sm text-gray-900 truncate max-w-[220px]">{job.fileName}</TableCell>
                      <TableCell className="text-xs font-mono text-gray-600">{job.fileFormat}</TableCell>
                      <TableCell className="text-xs text-gray-600">{job.currentStage}</TableCell>
                      <TableCell>
                        <div className="w-full bg-gray-200 rounded-full h-1.5">
                          <div className="bg-[#1e293b] h-1.5 rounded-full" style={{ width: `${job.progressPct}%` }} />
                        </div>
                        <span className="text-[11px] text-gray-600">{job.progressPct}%</span>
                      </TableCell>
                      <TableCell className="text-sm font-medium">{job.questionsDetected}</TableCell>
                      <TableCell className="text-sm text-green-600">{job.questionsValid}</TableCell>
                      <TableCell className="text-sm text-red-600">{job.questionsInvalid}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusColor(job.status)}>
                          {job.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}

      {standaloneFiles.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
          <div className="p-4 border-b border-gray-200 bg-gray-50">
            <h2 className="text-xs font-semibold text-gray-700 uppercase tracking-wider">Direct File Uploads</h2>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>File</TableHead>
                <TableHead className="w-20">Format</TableHead>
                <TableHead className="w-20">Detected</TableHead>
                <TableHead className="w-20">Saved</TableHead>
                <TableHead className="w-28">Status</TableHead>
                <TableHead className="w-44">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {standaloneFiles.map((f) => (
                <TableRow key={f.id}>
                  <TableCell className="text-sm font-medium text-gray-900">{f.fileName}</TableCell>
                  <TableCell className="text-xs font-mono text-gray-600">{f.fileFormat}</TableCell>
                  <TableCell className="text-sm">{f.totalDetected}</TableCell>
                  <TableCell className="text-sm text-blue-600">{f._count?.questions ?? 0}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={statusColor(f.status)}>
                      {f.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-gray-600">
                    {new Date(f.importedAt).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{detailBatch?.batchName || "Batch Details"}</DialogTitle>
            <DialogDescription>Status: {detailBatch?.status}</DialogDescription>
          </DialogHeader>
          {detailBatch && (
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-gray-500">Files</h4>
                {detailBatch.jobs.map((j) => (
                  <div key={j.id} className="rounded border p-2.5 text-xs flex items-center justify-between">
                    <div>
                      <div className="font-medium text-gray-900">{j.fileName}</div>
                      <div className="text-gray-500">
                        {j.fileFormat} • Detected: {j.questionsDetected} • Imported: {j.questionsImported ?? 0}
                      </div>
                      {j.errorMessage && <div className="text-red-600 mt-0.5">{j.errorMessage}</div>}
                    </div>
                    <Badge variant="outline" className={statusColor(j.status)}>
                      {j.status}
                    </Badge>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-gray-500">
                  Imported Questions ({detailBatch.questions.length})
                </h4>
                {detailBatch.questions.length === 0 ? (
                  <p className="text-xs text-gray-500">No questions saved to the Question Bank from this batch yet.</p>
                ) : (
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {detailBatch.questions.map((q) => (
                      <div key={q.id} className="rounded border p-2 text-xs">
                        <div className="font-medium text-gray-800 line-clamp-2">{q.questionEn}</div>
                        <div className="text-gray-500 mt-0.5">
                          Q{q.originalQuestionNumber || "?"} • Page {q.sourcePageNumber || 1} • {q.approvalStatus}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
