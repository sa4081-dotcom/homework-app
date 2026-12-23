export type CurriculumStage = 'primary' | 'middle';
export type CurriculumGrade = '3ib' | '4ib' | '5ib' | '6ib' | '1m' | '2m' | '3m';
export type CurriculumSemester = 1 | 2;
export type CurriculumBankQuestionType = 'mcq' | 'tf' | 'essay' | 'scenario';

/**
 * Unified flat record schema for the Saudi curriculum question bank (1448هـ / 2026).
 * Later batches append directly into the single BANK array using this exact shape.
 */
export interface CurriculumBankItem {
  stage?: CurriculumStage; // optional for legacy middle-school modules (resolved via getStageForGrade)
  grade: CurriculumGrade;
  semester: CurriculumSemester;
  subject: string;
  unit: string;
  lesson: string;
  text?: string;        // النص أو القاعدة
  means?: string;       // معاني الكلمات / المصطلحات
  summary?: string;     // ملخص الفوائد
  type: CurriculumBankQuestionType;
  question: string;
  options: string[];    // 4 options for mcq, ['صح', 'خطأ'] or ['True', 'False'] for tf, [] for essay/scenario
  answer: number;       // 0-3 for mcq, 0=صح/True / 1=خطأ/False for tf, -1 for essay/scenario
  answer_text?: string; // optional answer key text
}

export const STAGE_LABELS: Record<CurriculumStage, string> = {
  primary: 'المرحلة الابتدائية',
  middle: 'المرحلة المتوسطة',
};

export const GRADE_STAGE: Record<CurriculumGrade, CurriculumStage> = {
  '3ib': 'primary',
  '4ib': 'primary',
  '5ib': 'primary',
  '6ib': 'primary',
  '1m': 'middle',
  '2m': 'middle',
  '3m': 'middle',
};

export function getStageForGrade(grade: CurriculumGrade): CurriculumStage {
  return GRADE_STAGE[grade] ?? 'middle';
}

export function getItemStage(item: Pick<CurriculumBankItem, 'stage' | 'grade'>): CurriculumStage {
  return item.stage ?? getStageForGrade(item.grade);
}

export const GRADE_LABELS: Record<CurriculumGrade, string> = {
  '3ib': 'الثالث الابتدائي',
  '4ib': 'الرابع الابتدائي',
  '5ib': 'الخامس الابتدائي',
  '6ib': 'السادس الابتدائي',
  '1m': 'الأول المتوسط',
  '2m': 'الثاني المتوسط',
  '3m': 'الثالث المتوسط',
};

export const SEMESTER_LABELS: Record<CurriculumSemester, string> = {
  1: 'الفصل الدراسي الأول',
  2: 'الفصل الدراسي الثاني',
};

export const BANK_TYPE_LABELS: Record<CurriculumBankQuestionType, string> = {
  mcq: 'اختيار من متعدد',
  tf: 'صح أو خطأ',
  essay: 'سؤال مقالي',
  scenario: 'موقف تطبيقي',
};

export function getBankTypeLabel(
  type: CurriculumBankQuestionType,
  subject: string
): string {
  if (
    type === 'scenario' &&
    (subject === 'الرياضيات' || subject === 'العلوم')
  ) {
    return 'مسألة تطبيقية';
  }
  return BANK_TYPE_LABELS[type];
}

export const REVIEW_UNIT_NAME = 'المراجعة الشاملة';
export const REVIEW_LESSON_NAME = 'أسئلة المراجعة الشاملة (٢٠ سؤالاً)';
