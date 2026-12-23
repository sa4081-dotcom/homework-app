import {
  CurriculumBankItem,
  CurriculumGrade,
  CurriculumSemester,
  REVIEW_LESSON_NAME,
  REVIEW_UNIT_NAME,
} from './types';

export interface McqSeed {
  q: string;
  opts: [string, string, string, string];
  ans: 0 | 1 | 2 | 3;
  note?: string;
}

export interface TfSeed {
  q: string;
  isTrue: boolean;
  /** Required explanation / correction for false statements */
  correction: string;
}

export interface OpenSeed {
  q: string;
  modelAnswer: string;
}

export interface LessonSpec {
  unit: string;
  lesson: string;
  text: string;
  means: string;
  summary: string;
  mcq: [McqSeed, McqSeed, McqSeed, McqSeed];
  tf: [TfSeed, TfSeed, TfSeed];
  essay: [OpenSeed, OpenSeed];
  scenario: OpenSeed;
}

export interface ReviewSeed {
  type: 'mcq' | 'tf' | 'essay' | 'scenario';
  q: string;
  opts?: [string, string, string, string];
  ans?: 0 | 1 | 2 | 3;
  isTrue?: boolean;
  answerText: string;
}

export function buildLessonItems(
  grade: CurriculumGrade,
  semester: CurriculumSemester,
  subject: string,
  spec: LessonSpec
): CurriculumBankItem[] {
  const base = {
    grade,
    semester,
    subject,
    unit: spec.unit,
    lesson: spec.lesson,
    text: spec.text,
    means: spec.means,
    summary: spec.summary,
  };

  const mcqItems: CurriculumBankItem[] = spec.mcq.map((m) => ({
    ...base,
    type: 'mcq',
    question: m.q,
    options: [...m.opts],
    answer: m.ans,
    answer_text: m.note ? `${m.opts[m.ans]} — ${m.note}` : m.opts[m.ans],
  }));

  const tfItems: CurriculumBankItem[] = spec.tf.map((t) => ({
    ...base,
    type: 'tf',
    question: t.q,
    options: ['صح', 'خطأ'],
    answer: t.isTrue ? 0 : 1,
    answer_text: t.isTrue
      ? `صح${t.correction ? ` — ${t.correction}` : ''}`
      : `خطأ — التصحيح: ${t.correction}`,
  }));

  const essayItems: CurriculumBankItem[] = spec.essay.map((e) => ({
    ...base,
    type: 'essay',
    question: e.q,
    options: [],
    answer: -1,
    answer_text: e.modelAnswer,
  }));

  const scenarioItem: CurriculumBankItem = {
    ...base,
    type: 'scenario',
    question: spec.scenario.q,
    options: [],
    answer: -1,
    answer_text: spec.scenario.modelAnswer,
  };

  return [...mcqItems, ...tfItems, ...essayItems, scenarioItem];
}

export function buildReviewItems(
  grade: CurriculumGrade,
  semester: CurriculumSemester,
  subject: string,
  reviewSummary: { text: string; means: string; summary: string },
  seeds: ReviewSeed[]
): CurriculumBankItem[] {
  return seeds.map((s) => {
    const base = {
      grade,
      semester,
      subject,
      unit: REVIEW_UNIT_NAME,
      lesson: REVIEW_LESSON_NAME,
      text: reviewSummary.text,
      means: reviewSummary.means,
      summary: reviewSummary.summary,
      question: s.q,
    };
    if (s.type === 'mcq') {
      const opts = s.opts ?? ['—', '—', '—', '—'];
      const ans = s.ans ?? 0;
      return {
        ...base,
        type: 'mcq',
        options: [...opts],
        answer: ans,
        answer_text: s.answerText || opts[ans],
      };
    }
    if (s.type === 'tf') {
      const isTrue = Boolean(s.isTrue);
      return {
        ...base,
        type: 'tf',
        options: ['صح', 'خطأ'],
        answer: isTrue ? 0 : 1,
        answer_text: isTrue
          ? `صح${s.answerText ? ` — ${s.answerText}` : ''}`
          : `خطأ — التصحيح: ${s.answerText}`,
      };
    }
    return {
      ...base,
      type: s.type,
      options: [],
      answer: -1,
      answer_text: s.answerText,
    };
  });
}
