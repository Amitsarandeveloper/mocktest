interface OptionRecord {
  optionKey: string;
  optionTextEn: string;
  optionTextHi: string | null;
  isCorrect: boolean;
  order: number;
}

interface QuestionRecord {
  id: string;
  questionEn: string;
  questionHi: string | null;
  solutionEn: string | null;
  solutionHi: string | null;
  positiveMarks: number;
  negativeMarks: number;
  options: OptionRecord[];
}

interface MockTestQuestionRecord {
  position: number;
  positiveMarks: number;
  negativeMarks: number;
  question: QuestionRecord;
}

export interface MockTestWithQuestions {
  id: string;
  title: string;
  description: string | null;
  durationMin: number;
  totalQuestions: number;
  maxMarks: number;
  positiveMarks: number;
  negativeMarks: number;
  unattemptedMarks: number;
  markingPolicy: string;
  language: string;
  isPublished: boolean;
  questions: MockTestQuestionRecord[];
}

export interface ResponseRecord {
  questionId: string;
  selectedOption: string | null;
  isCorrect: boolean | null;
  marksAwarded: number;
  timeSpentSec: number;
}

function sortedOptions(question: QuestionRecord) {
  return [...question.options]
    .sort((a, b) => a.order - b.order || a.optionKey.localeCompare(b.optionKey))
    .map((option) => ({
      optionKey: option.optionKey,
      optionTextEn: option.optionTextEn,
      optionTextHi: option.optionTextHi,
    }));
}

/**
 * Shape a mock test for an in-progress exam. Correct answers and solutions are
 * deliberately excluded so they cannot be read from the network tab.
 */
export function sanitizeExam(test: MockTestWithQuestions) {
  return {
    id: test.id,
    title: test.title,
    description: test.description,
    durationMin: test.durationMin,
    totalQuestions: test.questions.length || test.totalQuestions,
    maxMarks: test.maxMarks,
    positiveMarks: test.positiveMarks,
    negativeMarks: test.negativeMarks,
    unattemptedMarks: test.unattemptedMarks,
    markingPolicy: test.markingPolicy,
    language: test.language,
    questions: [...test.questions]
      .sort((a, b) => a.position - b.position)
      .map((mtq) => ({
        id: mtq.question.id,
        questionEn: mtq.question.questionEn,
        questionHi: mtq.question.questionHi,
        options: sortedOptions(mtq.question),
        positiveMarks: mtq.positiveMarks ?? mtq.question.positiveMarks ?? test.positiveMarks,
        negativeMarks: mtq.negativeMarks ?? mtq.question.negativeMarks ?? test.negativeMarks,
        position: mtq.position,
      })),
  };
}

/**
 * Full post-exam review, including every question (answered or not), the
 * correct option and the bilingual solution.
 */
export function buildReview(
  test: MockTestWithQuestions,
  responses: ResponseRecord[]
) {
  const byQuestion = new Map(responses.map((response) => [response.questionId, response]));

  return [...test.questions]
    .sort((a, b) => a.position - b.position)
    .map((mtq) => {
      const question = mtq.question;
      const response = byQuestion.get(question.id);
      const correct = question.options.find((option) => option.isCorrect);
      const selectedOption = response?.selectedOption ?? null;
      const isCorrect =
        response?.isCorrect ??
        (selectedOption != null && correct != null && selectedOption === correct.optionKey);

      return {
        questionId: question.id,
        questionEn: question.questionEn,
        questionHi: question.questionHi,
        options: sortedOptions(question),
        selectedOption,
        correctOption: correct?.optionKey ?? null,
        isCorrect: selectedOption == null ? false : Boolean(isCorrect),
        marksAwarded: response?.marksAwarded ?? 0,
        solutionEn: question.solutionEn,
        solutionHi: question.solutionHi,
        positiveMarks: mtq.positiveMarks ?? question.positiveMarks ?? test.positiveMarks,
        negativeMarks: mtq.negativeMarks ?? question.negativeMarks ?? test.negativeMarks,
        position: mtq.position,
      };
    });
}
