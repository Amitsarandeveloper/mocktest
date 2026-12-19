export type Role = "ADMIN" | "STUDENT";
export type QuestionType = "MULTIPLE_CHOICE" | "OTHER";
export type QuestionStatus = "DRAFT" | "PENDING_REVIEW" | "APPROVED" | "REJECTED";
export type ImportStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
export type FileFormat = "DOCX" | "TXT" | "CSV" | "XLSX" | "JSON" | "PDF" | "UNKNOWN";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";
export type AttemptStatus = "IN_PROGRESS" | "COMPLETED" | "SUBMITTED" | "AUTO_SUBMITTED" | "ABANDONED";
export type SyncStatus = "IDLE" | "SYNCING" | "COMPLETED" | "FAILED";
export type MarkingPolicy = "question" | "test" | "mixed";
export type LanguageMode = "en" | "hi" | "both";
export type OptionKey = "A" | "B" | "C" | "D";

export interface ExtractedQuestion {
  questionEn: string;
  questionHi?: string;
  questionType: string;
  options: ExtractedOption[];
  solutionEn?: string;
  solutionHi?: string;
  positiveMarks?: number;
  negativeMarks?: number;
  sourceFile?: string;
  sourceFileType?: string;
  sourcePageNumber?: number;
  originalQuestionNumber?: number;
  sourceSection?: string;
  sourcePosition?: string;
  sourceTextReference?: string;
  validationWarnings: string[];
  isValid: boolean;
  difficulty?: string;
  topic?: string;
}

export interface ExtractedOption {
  key: OptionKey;
  textEn: string;
  textHi?: string;
  status: "correct" | "incorrect" | "missing";
  isCorrect: boolean;
}

export interface ParseResult {
  questions: ExtractedQuestion[];
  errors: string[];
  fileFormat: FileFormat;
  sourceFile?: string;
  totalPages?: number;
}

export interface ImportPreviewQuestion extends ExtractedQuestion {
  id: string; // temp client id
  status: ApprovalStatus;
  selected: boolean;
}

export interface DocumentPage {
  pageNumber: number;
  text: string;
  html?: string;
  imageUrl?: string;
  questionsOnPage: number[];
}

export interface DocumentPreview {
  totalPages: number;
  format: string;
  pages: DocumentPage[];
  fileName: string;
  fileSize: number;
}

export interface ImportBatchStatus {
  id: string;
  batchName: string;
  status: string;
  totalFiles: number;
  processedFiles: number;
  totalQuestionsDetected: number;
  totalQuestionsValid: number;
  totalQuestionsInvalid: number;
  totalQuestionsImported: number;
  progressPct: number;
  currentStage: string;
  createdAt: string;
}

export interface ImportJobStatus {
  id: string;
  batchId: string;
  fileName: string;
  fileFormat: string;
  status: string;
  pagesProcessed: number;
  totalPages?: number;
  questionsDetected: number;
  questionsValid: number;
  questionsInvalid: number;
  questionsImported: number;
  progressPct: number;
  currentStage: string;
  errorMessage?: string;
  createdAt: string;
}

export interface UserSession {
  id: string;
  email: string;
  name?: string | null;
  role: Role;
}

export interface TestConfig {
  examName: string;
  course: string;
  year?: number;
  durationMin: number;
  totalQuestions: number;
  maxMarks: number;
  positiveMarks: number;
  negativeMarks: number;
  unattemptedMarks: number;
  markingPolicy: MarkingPolicy;
  language: LanguageMode;
  navigationRules?: string;
  reviewSettings?: string;
  resultVisibility?: string;
}

export interface StudentAnswer {
  questionId: string;
  selectedOption: OptionKey | null;
  isCorrect?: boolean;
  marksAwarded: number;
  timeSpentSec: number;
}

export interface AttemptResult {
  attemptId: string;
  score: number;
  maxScore: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  percentage: number;
  accuracy: number;
  timeTakenSec: number;
  responses: AttemptResultResponse[];
}

export interface AttemptResultResponse {
  questionId: string;
  questionEn: string;
  questionHi?: string;
  selectedOption: OptionKey | null;
  correctOption: OptionKey | null;
  isCorrect: boolean;
  marksAwarded: number;
  solutionEn?: string;
  solutionHi?: string;
  positiveMarks: number;
  negativeMarks: number;
}
