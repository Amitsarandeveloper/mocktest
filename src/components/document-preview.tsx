"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { ChevronLeft, ChevronRight, Search, ZoomIn, ZoomOut, FileText, FileImage, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface DocumentPreviewProps {
  importedFileId?: string;
  fileName?: string;
  fileFormat?: string;
  questions?: any[];
  onPageChange?: (page: number) => void;
  onQuestionSelect?: (questionId: string) => void;
  highlightedQuestionId?: string | null;
  className?: string;
}

interface QuestionLocation {
  questionId: string;
  pageNumber: number;
  yPosition: number;
  textReference: string;
}

export function DocumentPreview({
  importedFileId,
  fileName,
  fileFormat,
  questions,
  onPageChange,
  onQuestionSelect,
  highlightedQuestionId,
  className,
}: DocumentPreviewProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [searchQuery, setSearchQuery] = useState("");
  const [documentData, setDocumentData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  const loadDocument = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/import/document-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ importedFileId, fileName, fileFormat, questions: questions || [] }),
      });
      if (!res.ok) throw new Error("Failed to load document preview");
      const data = await res.json();
      setDocumentData(data);
      setTotalPages(data.totalPages || 1);
      setCurrentPage(1);
    } catch (err: any) {
      setError(err.message || "Failed to load document");
    } finally {
      setLoading(false);
    }
  }, [importedFileId, fileName, fileFormat, questions]);

  useEffect(() => {
    loadDocument();
  }, [loadDocument]);

  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
      onPageChange?.(page);
      // Scroll to highlighted question if on this page
      if (highlightedQuestionId && documentData) {
        const qLoc = findQuestionLocation(highlightedQuestionId);
        if (qLoc && qLoc.pageNumber === page) {
          const el = pageRefs.current.get(page);
          if (el) {
            // Scroll to approximate position
            el.scrollTop = qLoc.yPosition;
          }
        }
      }
    }
  };

  const findQuestionLocation = (questionId: string): QuestionLocation | null => {
    if (!documentData) return null;
    const q = documentData.questions.find((qq: any) => qq.id === questionId);
    if (!q) return null;
    return {
      questionId,
      pageNumber: q.sourcePageNumber || 1,
      yPosition: 0,
      textReference: q.sourceTextReference || q.questionEn?.slice(0, 50) || "",
    };
  };

  const handlePrevious = () => goToPage(currentPage - 1);
  const handleNext = () => goToPage(currentPage + 1);

  const handleSearch = () => {
    if (!searchQuery || !documentData) return;
    const matches = documentData.questions.filter((qq: any) =>
      (qq.questionEn || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (qq.questionHi || "").toLowerCase().includes(searchQuery.toLowerCase())
    );
    if (matches.length > 0) {
      const first = matches[0];
      goToPage(first.sourcePageNumber || 1);
      onQuestionSelect?.(first.id);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const getPageIcon = (format: string) => {
    switch (format?.toUpperCase()) {
      case "PDF": return <FileImage className="h-4 w-4" />;
      case "DOCX": return <FileText className="h-4 w-4" />;
      default: return <FileText className="h-4 w-4" />;
    }
  };

  if (loading) {
    return (
      <div className={className}>
        <div className="flex flex-col items-center justify-center h-full text-gray-500">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#1e293b] border-t-transparent mb-2" />
          <p className="text-sm">Loading document preview...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={className}>
        <div className="flex flex-col items-center justify-center h-full p-4 text-center">
          <RefreshCw className="h-8 w-8 text-red-500 mb-2" />
          <p className="text-sm text-red-600">{error}</p>
          <Button variant="outline" size="sm" onClick={loadDocument}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (!documentData) {
    return (
      <div className={className}>
        <div className="flex flex-col items-center justify-center h-full text-gray-400">
          <FileText className="h-12 w-12 mb-2 opacity-50" />
          <p className="text-sm">No document loaded</p>
        </div>
      </div>
    );
  }

  const pageQuestions = documentData.questions.filter(
    (q: any) => q.sourcePageNumber === currentPage || (q.sourcePageNumber == null && currentPage === 1)
  );

  return (
    <div className={className}>
      {/* Document header */}
      <div className="flex flex-col lg:flex-row gap-3 items-start lg:items-end bg-gray-50 border-b border-gray-200 p-4 rounded-t-xl">
        <div className="flex items-center gap-2">
          {getFileIcon(fileFormat || documentData.fileFormat)}
          <div className="flex flex-col">
            <p className="text-sm font-medium text-gray-900 truncate max-w-[200px]">{fileName || documentData.fileName}</p>
            <Badge variant="outline" className="text-xs">
              {fileFormat || documentData.fileFormat} • {documentData.totalPages} page(s)
            </Badge>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 ml-auto justify-end">
          <Button size="sm" variant="outline" onClick={() => setZoom(Math.max(50, zoom - 25))} disabled={zoom <= 50}>
            <ZoomOut className="h-3 w-3" />
          </Button>
          <span className="text-xs font-medium text-gray-600 w-12 text-center">{zoom}%</span>
          <Button size="sm" variant="outline" onClick={() => setZoom(Math.min(200, zoom + 25))} disabled={zoom >= 200}>
            <ZoomIn className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {/* Search bar */}
      <div className="p-3 border-b border-gray-200 bg-gray-50/50">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search in document..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyPress={(e) => e.key === "Enter" && handleSearch()}
            className="pl-10 h-9 text-sm"
          />
          <Button size="sm" onClick={handleSearch} className="absolute right-2 top-1">
            Go
          </Button>
        </div>
      </div>

      {/* Document pages container */}
      <div className="flex-1 overflow-y-auto p-4 bg-white" ref={containerRef}>
        <div className="flex flex-col gap-4">
          {[...Array(totalPages)].map((_, i) => {
            const pageNum = i + 1;
            const pageData = documentData.pages?.[i];
            const pageQuestionIds = pageData?.questionsOnPage || [];
            const pageQuestions = documentData.questions.filter((q: any) => pageQuestionIds.includes(q.id));

            return (
                <div
                  key={pageNum}
                  ref={(el: HTMLDivElement | null) => {
                    if (el) pageRefs.current.set(pageNum, el);
                    else pageRefs.current.delete(pageNum);
                  }}
                className={`relative border rounded-xl p-6 mb-6 shadow-sm ${
                  currentPage === pageNum ? "border-[#1e293b]" : "border-gray-200"
                } ${zoom !== 100 ? `transform scale(${zoom / 100})` : ""}`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Page {pageNum} of {totalPages}
                  </span>
                  <Badge variant={pageQuestions.length > 0 ? "success" : "default"} className="text-xs">
                    {pageQuestions.length} question(s)
                  </Badge>
                </div>

                <div className="prose-sm text-gray-700 leading-relaxed">
                  <p className="text-gray-400 italic mb-4">
                    {documentData.fileFormat === "PDF"
                      ? `Page ${pageNum} content from ${fileName || documentData.fileName}`
                      : `Document content from ${fileName || documentData.fileName}`
                    }
                  </p>

                  {/* Questions on this page */}
                  <div className="space-y-3">
                    {pageQuestions.length > 0 ? (
                      pageQuestions.map((q: any) => (
                        <div
                          key={q.id}
                          onClick={() => {
                            onQuestionSelect?.(q.id);
                            setCurrentPage(pageNum);
                          }}
                          className={`cursor-pointer p-3 rounded-lg border transition-all ${
                            highlightedQuestionId === q.id
                              ? "bg-[#1e293b]/10 border-[#1e293b] shadow-sm"
                              : "border-transparent hover:bg-gray-50 hover:border-gray-200"
                          }`}
                        >
                          <div className="flex justify-between items-start mb-1">
                            <span className="text-xs font-bold text-[#1e293b]">
                              Q{q.originalQuestionNumber || q.id.slice(0, 4)}
                            </span>
                            <Badge
                              variant={q.approvalStatus === "APPROVED" ? "success" : q.approvalStatus === "REJECTED" ? "destructive" : "default"}
                              className="text-[10px]"
                            >
                              {(() => {
                                const rawStatus = String(q.approvalStatus || "PENDING");
                                return rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1).toLowerCase();
                              })()}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-800 line-clamp-3">{q.questionEn}</p>
                          {q.questionHi && (
                            <p className="text-xs text-gray-600 line-clamp-2 mt-1">{q.questionHi}</p>
                          )}
                          <div className="flex items-center gap-2 mt-2 text-xs text-gray-500">
                            <span>{q.options.length} options</span>
                            <span>•</span>
                            <span>+{q.positiveMarks} / -{q.negativeMarks}</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="h-24 flex items-center justify-center text-gray-400 text-sm">
                        No questions on this page
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Page navigation */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-gray-200 p-3 bg-gray-50 rounded-b-xl">
        <div className="flex items-center gap-3">
          <Button
            size="sm"
            variant="outline"
            onClick={handlePrevious}
            disabled={currentPage <= 1}
            className="w-10"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-xs font-medium text-gray-600">
            {currentPage} / {totalPages}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={handleNext}
            disabled={currentPage >= totalPages}
            className="w-10"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <div className="text-xs text-gray-500">
          {documentData.fileSize ? formatFileSize(documentData.fileSize) : ""}
        </div>
      </div>
    </div>
  );
}

function getFileIcon(format: string) {
  const upper = format?.toUpperCase();
  switch (upper) {
    case "PDF": return <FileImage className="h-4 w-4 text-blue-600" />;
    case "DOCX": return <FileText className="h-4 w-4 text-blue-600" />;
    default: return <FileText className="h-4 w-4 text-gray-400" />;
  }
}
