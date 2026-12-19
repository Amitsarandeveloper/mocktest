"use client";

import { useState } from "react";
import { DocumentPreview } from "@/components/document-preview";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Check, X, Edit2, Maximize2, Minimize2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export interface PreviewOption {
  key: string;
  textEn: string;
  textHi?: string;
  status: "correct" | "incorrect" | "missing";
  isCorrect: boolean;
}

export interface PreviewQuestion {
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
  approvalStatus?: string;
  selected: boolean;
  sourcePageNumber?: number;
  originalQuestionNumber?: number;
  sourceSection?: string;
  sourceFile?: string;
  sourceFileType?: string;
  importedFileId?: string;
}

interface SplitScreenImportWorkspaceProps {
  importedFileId: string;
  fileName: string;
  fileFormat: string;
  questions: PreviewQuestion[];
  onQuestionSelect?: (questionId: string) => void;
  onApprove?: (questionIds: string[]) => void;
  onReject?: (questionIds: string[]) => void;
  onEdit?: (question: PreviewQuestion) => void;
}

export function SplitScreenImportWorkspace({
  importedFileId,
  fileName,
  fileFormat,
  questions,
  onQuestionSelect,
  onApprove,
  onReject,
  onEdit,
}: SplitScreenImportWorkspaceProps) {
  const { toast } = useToast();
  const [splitView, setSplitView] = useState(true);
  const [highlightedQuestionId, setHighlightedQuestionId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(questions.filter((q) => q.selected).map((q) => q.id))
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const allSelected = questions.length > 0 && questions.every((q) => selectedIds.has(q.id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(questions.map((q) => q.id)));
    }
  };

  const handleApprove = () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) {
      toast({ title: "No questions selected", type: "warning" });
      return;
    }
    onApprove?.(ids);
  };

  const handleReject = () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) {
      toast({ title: "No questions selected", type: "warning" });
      return;
    }
    onReject?.(ids);
    setSelectedIds(new Set());
  };

  const validCount = questions.filter((q) => q.isValid).length;
  const invalidCount = questions.filter((q) => !q.isValid).length;

  const statusBadge = (q: PreviewQuestion) => {
    const label =
      q.status === "approved"
        ? "Approved"
        : q.status === "rejected"
          ? "Rejected"
          : q.isValid
            ? "Valid"
            : "Needs Review";
    const variant =
      q.status === "approved"
        ? ("success" as const)
        : q.status === "rejected"
          ? ("outline" as const)
          : q.isValid
            ? ("default" as const)
            : ("destructive" as const);
    return (
      <Badge variant={variant} className="text-[10px] px-2 py-0.5">
        {label}
      </Badge>
    );
  };

  const leftPanel = (
    <div className="w-full lg:w-1/2 border-b lg:border-b-0 lg:border-r border-gray-200 bg-white flex flex-col overflow-hidden min-h-[260px]">
      <div className="p-3 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
        <span className="text-xs font-semibold text-gray-500 uppercase">Original Document</span>
        <span className="text-xs text-gray-500 truncate max-w-[220px]">{fileName}</span>
      </div>
      <div className="flex-1 overflow-y-auto">
        <DocumentPreview
          importedFileId={importedFileId}
          fileName={fileName}
          fileFormat={fileFormat}
          questions={questions}
          onPageChange={() => {}}
          onQuestionSelect={(qid) => {
            setHighlightedQuestionId(qid);
            onQuestionSelect?.(qid);
          }}
          highlightedQuestionId={highlightedQuestionId}
          className="flex-1"
        />
      </div>
    </div>
  );

  const rightPanel = (
    <div className="w-full lg:w-1/2 bg-white flex flex-col overflow-hidden min-h-[260px]">
      <div className="p-3 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-gray-500 uppercase">Extracted Questions</span>
          <Badge variant="outline" className="text-[10px]">{questions.length}</Badge>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <span>Select all</span>
          <input
            type="checkbox"
            aria-label="Select all extracted questions"
            checked={questions.length > 0 && questions.every((q) => selectedIds.has(q.id))}
            onChange={toggleSelectAll}
            className="h-4 w-4 rounded border-gray-300 text-[#1e293b] focus:ring-[#1e293b]"
          />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8">
                <input
                  type="checkbox"
                  checked={questions.length > 0 && questions.every((q) => selectedIds.has(q.id))}
                  onChange={toggleSelectAll}
                />
              </TableHead>
              <TableHead>Question</TableHead>
              <TableHead className="w-16">Page</TableHead>
              <TableHead className="w-24">Status</TableHead>
              <TableHead className="w-16">Edit</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {questions.map((q) => (
              <TableRow
                key={q.id}
                onClick={() => {
                  setHighlightedQuestionId(q.id);
                  onQuestionSelect?.(q.id);
                }}
                className={`cursor-pointer transition-all ${
                  highlightedQuestionId === q.id
                    ? "bg-[#1e293b]/10"
                    : q.status === "rejected"
                      ? "opacity-50"
                      : "hover:bg-gray-50"
                }`}
              >
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={selectedIds.has(q.id)}
                    onChange={() => toggleSelect(q.id)}
                    className="h-4 w-4 rounded border-gray-300 text-[#1e293b] focus:ring-[#1e293b]"
                  />
                </TableCell>
                <TableCell className="max-w-xs">
                  <div className="font-medium text-gray-900 line-clamp-2 text-sm">
                    {q.questionEn}
                  </div>
                  {q.questionHi && (
                    <div className="text-xs text-gray-600 line-clamp-1 mt-0.5">
                      {q.questionHi}
                    </div>
                  )}
                  <div className="text-xs text-gray-500 mt-1">
                    Q{q.originalQuestionNumber || "?"} • Page {q.sourcePageNumber || 1}
                    {q.options?.find((o) => o.isCorrect) && (
                      <> • Ans: {q.options.find((o) => o.isCorrect)?.key}</>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <span className="text-xs font-mono text-gray-600">
                    {q.sourcePageNumber || 1}
                  </span>
                </TableCell>
                <TableCell>{statusBadge(q)}</TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Edit question ${q.originalQuestionNumber || ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit?.(q);
                    }}
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="p-2 border-t border-gray-200 bg-gray-50">
        <div className="flex items-center justify-between text-xs text-gray-600">
          <span>{validCount} valid • {invalidCount} need review</span>
          <span>{selectedIds.size} selected</span>
        </div>
      </div>
    </div>
  );

  const fullView = (
    <div className="h-[520px] overflow-y-auto p-4 bg-white">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold text-gray-900">Extracted Questions ({questions.length})</h2>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={questions.length > 0 && questions.every((q) => selectedIds.has(q.id))}
            onChange={toggleSelectAll}
            className="h-4 w-4 rounded border-gray-300 text-[#1e293b] focus:ring-[#1e293b]"
          />
          <Button size="sm" onClick={handleApprove} disabled={selectedIds.size === 0}>
            <Check className="h-3 w-3 mr-1" /> Approve Selected
          </Button>
          <Button size="sm" variant="destructive" onClick={handleReject} disabled={selectedIds.size === 0}>
            <X className="h-3 w-3 mr-1" /> Reject Selected
          </Button>
        </div>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8">
              <input
                type="checkbox"
                checked={questions.length > 0 && questions.every((q) => selectedIds.has(q.id))}
                onChange={toggleSelectAll}
              />
            </TableHead>
            <TableHead>Question</TableHead>
            <TableHead className="w-20">Page</TableHead>
            <TableHead className="w-24">Status</TableHead>
            <TableHead className="w-24">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {questions.map((q) => (
            <TableRow key={q.id} className={q.status === "rejected" ? "opacity-50" : "hover:bg-gray-50"}>
              <TableCell>
                <input
                  type="checkbox"
                  checked={selectedIds.has(q.id)}
                  onChange={() => toggleSelect(q.id)}
                  className="h-4 w-4 rounded border-gray-300 text-[#1e293b] focus:ring-[#1e293b]"
                />
              </TableCell>
              <TableCell className="max-w-md">
                <div className="font-medium text-gray-900 line-clamp-2 text-sm">{q.questionEn}</div>
                {q.questionHi && (
                  <div className="text-xs text-gray-600 line-clamp-1 mt-0.5">{q.questionHi}</div>
                )}
              </TableCell>
              <TableCell>
                <span className="text-xs font-mono text-gray-600">{q.sourcePageNumber || 1}</span>
              </TableCell>
              <TableCell>{statusBadge(q)}</TableCell>
              <TableCell>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit?.(q);
                  }}
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <div className="flex flex-col rounded-xl border border-gray-200 overflow-hidden bg-white">
      <div className="flex flex-col lg:flex-row gap-3 items-start lg:items-center bg-gray-50 border-b border-gray-200 p-4">
        <div className="flex-1">
          <h2 className="text-lg font-bold text-gray-900">Import Workspace</h2>
          <p className="text-xs text-gray-600">
            Original document on the left • Extracted questions on the right
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs">
            {fileFormat}
          </Badge>
          <Button size="sm" variant="outline" onClick={() => setSplitView(!splitView)}>
            {splitView ? <Minimize2 className="h-3 w-3 mr-1" /> : <Maximize2 className="h-3 w-3 mr-1" />}
            {splitView ? "Full Table" : "Split View"}
          </Button>
        </div>
      </div>

      <div>
        {splitView ? (
          <div className="flex flex-col lg:flex-row h-[520px]">
            {leftPanel}
            {rightPanel}
          </div>
        ) : (
          fullView
        )}
      </div>

      <div className="border-t border-gray-200 p-3 bg-white flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-gray-600">
          {selectedIds.size > 0 ? `${selectedIds.size} selected` : `${questions.length} questions`}
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={handleReject} disabled={selectedIds.size === 0}>
            <X className="h-3 w-3 mr-1" /> Reject Selected
          </Button>
          <Button size="sm" onClick={handleApprove} disabled={selectedIds.size === 0}>
            <Check className="h-3 w-3 mr-1" /> Mark Approved
          </Button>
        </div>
      </div>
    </div>
  );
}
