import { QualityTier, Question, QuestionType, Submission, Homework } from '../types';

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/** Converts Western digits (0-9) to Eastern Arabic-Indic digits (٠-٩). */
export function toAr(value: number | string): string {
  return String(value).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)]);
}

/** Converts Arabic-Indic or Persian digits back to Western ASCII digits (for inputs/codes). */
export function normalizeDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

export function normalizeClassCode(input: string): string {
  return normalizeDigits(input).trim().toUpperCase().replace(/\s+/g, '');
}

export function toArPercent(value: number): string {
  const rounded = Math.round(value);
  return `${toAr(rounded)}٪`;
}

export function createId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

/** Generates a clean, easy-to-read uppercase alphanumeric class code like WJ45K. */
export function generateClassCode(existingCodes: string[] = []): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const existing = new Set(existingCodes.map((c) => c.toUpperCase()));

  for (let attempt = 0; attempt < 50; attempt++) {
    const code =
      letters[Math.floor(Math.random() * letters.length)] +
      letters[Math.floor(Math.random() * letters.length)] +
      digits[Math.floor(Math.random() * digits.length)] +
      digits[Math.floor(Math.random() * digits.length)] +
      letters[Math.floor(Math.random() * letters.length)];
    if (!existing.has(code)) return code;
  }
  return `WJ${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

export interface QualityMeta {
  tier: QualityTier;
  label: string;
  shortLabel: string;
  description: string;
  rank: number; // Higher is better
  bgClass: string;
  textClass: string;
  borderClass: string;
  printBg: string;
  printColor: string;
}

export const QUALITY_META: Record<QualityTier, QualityMeta> = {
  exemplary: {
    tier: 'exemplary',
    label: 'إجابة نموذجية',
    shortLabel: 'نموذجية',
    description: 'أداء متميز وتفوق رائع في الفهم والإتقان!',
    rank: 4,
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-300',
    printBg: '#FFFBEB',
    printColor: '#92400E',
  },
  excellent: {
    tier: 'excellent',
    label: 'ممتاز',
    shortLabel: 'ممتاز',
    description: 'عمل رائع جداً! استمر على هذا الاجتهاد.',
    rank: 3,
    bgClass: 'bg-blue-50',
    textClass: 'text-blue-800',
    borderClass: 'border-blue-200',
    printBg: '#EFF6FF',
    printColor: '#1E40AF',
  },
  good: {
    tier: 'good',
    label: 'جيد',
    shortLabel: 'جيد',
    description: 'أحسنت المحاولة! راجع الأخطاء لتتقدم أكثر.',
    rank: 2,
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-200',
    printBg: '#ECFDF5',
    printColor: '#065F46',
  },
  needs_followup: {
    tier: 'needs_followup',
    label: 'يحتاج متابعة',
    shortLabel: 'يحتاج متابعة',
    description: 'شكراً على حل الواجب! راجع الشرح وستتحسن بسرعة.',
    rank: 1,
    bgClass: 'bg-red-50',
    textClass: 'text-red-800',
    borderClass: 'border-red-200',
    printBg: '#FEF2F2',
    printColor: '#991B1B',
  },
};

export function classifyQuality(accuracyPercent: number): QualityTier {
  if (accuracyPercent >= 90) return 'exemplary';
  if (accuracyPercent >= 70) return 'excellent';
  if (accuracyPercent >= 50) return 'good';
  return 'needs_followup';
}

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  mcq: 'اختيار من متعدد',
  true_false: 'صح أو خطأ',
  fill_blank: 'أكمل الفراغ',
  short_answer: 'إجابة قصيرة',
};

export function isTextQuestion(q: Question): boolean {
  return q.type === 'fill_blank' || q.type === 'short_answer';
}

/** Normalizes Arabic/English short answers for fair automatic correction. */
export function normalizeAnswerForCompare(raw: string): string {
  return normalizeDigits(raw || '')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip tashkeel & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[.,،؛:!?؟"'`«»()[\]{}\-–—_/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function isQuestionAnswered(
  q: Question,
  answers: Record<string, number>,
  textAnswers?: Record<string, string>
): boolean {
  if (isTextQuestion(q)) {
    return Boolean((textAnswers?.[q.id] ?? '').trim());
  }
  return answers[q.id] !== undefined;
}

export function isQuestionCorrect(
  q: Question,
  answers: Record<string, number>,
  textAnswers?: Record<string, string>
): boolean {
  if (isTextQuestion(q)) {
    const studentNorm = normalizeAnswerForCompare(textAnswers?.[q.id] ?? '');
    if (!studentNorm) return false;
    const candidates = [
      q.answerText ?? '',
      ...(q.acceptedAnswers ?? []),
    ]
      .map((a) => normalizeAnswerForCompare(a))
      .filter(Boolean);
    return candidates.some((target) => target === studentNorm);
  }
  return answers[q.id] !== undefined && answers[q.id] === q.correctIndex;
}

export function countAnsweredQuestions(
  homework: Homework,
  answers: Record<string, number>,
  textAnswers?: Record<string, string>
): number {
  let count = 0;
  for (const q of homework.questions) {
    if (isQuestionAnswered(q, answers, textAnswers)) count += 1;
  }
  return count;
}

export function getStudentAnswerDisplay(
  q: Question,
  answers: Record<string, number>,
  textAnswers?: Record<string, string>
): string {
  if (isTextQuestion(q)) {
    const val = (textAnswers?.[q.id] ?? '').trim();
    return val || 'لم يُجب';
  }
  const idx = answers[q.id];
  return idx !== undefined ? q.options[idx] ?? 'لم يُجب' : 'لم يُجب';
}

export function getCorrectAnswerDisplay(q: Question): string {
  if (isTextQuestion(q)) {
    return (q.answerText ?? '').trim() || '—';
  }
  return q.options[q.correctIndex] ?? '—';
}

export function computeSubmissionResult(
  homework: Homework,
  answers: Record<string, number>,
  textAnswers?: Record<string, string>
): {
  correctCount: number;
  totalQuestions: number;
  accuracyPercent: number;
  performanceScore: number;
  qualityTier: QualityTier;
} {
  const total = homework.questions.length;
  let correct = 0;
  for (const q of homework.questions) {
    if (isQuestionCorrect(q, answers, textAnswers)) {
      correct += 1;
    }
  }
  const accuracyPercent = total > 0 ? Math.round((correct / total) * 100) : 0;
  return {
    correctCount: correct,
    totalQuestions: total,
    accuracyPercent,
    // Every student who completes the homework gets the full performance grade
    performanceScore: homework.performanceGrade,
    qualityTier: classifyQuality(accuracyPercent),
  };
}

export function formatArabicDate(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ar-SA-u-nu-arab-ca-gregory', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatArabicDateTime(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ar-SA-u-nu-arab-ca-gregory', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function toLocalDateTimeInput(iso: string): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function getHomeworkTimeState(
  hw: Homework
): 'upcoming' | 'active' | 'ended' {
  const now = Date.now();
  const start = new Date(hw.startAt).getTime();
  const end = new Date(hw.deadlineAt).getTime();
  if (!Number.isNaN(start) && now < start) return 'upcoming';
  if (!Number.isNaN(end) && now > end) return 'ended';
  return 'active';
}

export function sortSubmissionsForLeaderboard(
  subs: Submission[]
): Submission[] {
  return [...subs].sort((a, b) => {
    const rankA = a.qualityTier ? QUALITY_META[a.qualityTier].rank : 0;
    const rankB = b.qualityTier ? QUALITY_META[b.qualityTier].rank : 0;
    if (rankB !== rankA) return rankB - rankA;
    const accA = a.accuracyPercent ?? 0;
    const accB = b.accuracyPercent ?? 0;
    if (accB !== accA) return accB - accA;
    const timeA = a.submittedAt ? new Date(a.submittedAt).getTime() : Infinity;
    const timeB = b.submittedAt ? new Date(b.submittedAt).getTime() : Infinity;
    return timeA - timeB;
  });
}

export function todayIsoDate(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Compresses & converts a selected image file (including large iPhone Safari photos)
 * to a crisp JPEG base64 string ready for fast upload to the AI endpoint.
 */
export async function compressImageForUpload(
  file: File,
  maxDimension = 1400,
  quality = 0.84
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذّر قراءة ملف الصورة.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => {
        // Fallback: return raw file if browser cannot decode into Image (e.g. certain HEIC contexts)
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        resolve({
          base64,
          mimeType: file.type || 'image/jpeg',
          previewUrl: dataUrl,
        });
      };
      img.onload = () => {
        const scale = Math.min(
          1,
          maxDimension / Math.max(img.width, img.height)
        );
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
          resolve({
            base64,
            mimeType: file.type || 'image/jpeg',
            previewUrl: dataUrl,
          });
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressedUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = compressedUrl.split(',')[1] ?? '';
        resolve({
          base64,
          mimeType: 'image/jpeg',
          previewUrl: compressedUrl,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function buildReminderMessage(
  studentName: string | null,
  homeworkTitle: string,
  className: string,
  classCode: string,
  deadlineIso: string
): string {
  const greeting = studentName ? `السلام عليكم يا ${studentName}` : 'السلام عليكم أولياء الأمور الأعزاء';
  const deadline = formatArabicDateTime(deadlineIso);
  return `${greeting}، نذكّركم بحل واجب "${homeworkTitle}" لفصل ${className} قبل موعد التسليم (${deadline}).\nرمز الفصل للدخول: ${classCode}`;
}

export function getOptionLetterArabic(index: number): string {
  const letters = ['أ', 'ب', 'ج', 'د'];
  return letters[index] ?? toAr(index + 1);
}

/** Removes invisible BiDi marks, extra spaces, leading/trailing numbering, and bullets. */
export function cleanSingleStudentName(raw: string): string {
  let s = raw
    // Strip invisible directional/zero-width Unicode marks common in PDF/Word exports
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    // Replace tabs & non-breaking spaces with regular spaces
    .replace(/[\t\u00A0]+/g, ' ')
    .trim();

  // Strip leading bullets / numbering like "1.", "12)", "٣ -", "(4)", "٠١/"
  s = s.replace(/^[(\[•·▪◦\-–—*#]*\s*[\d٠-٩۰-۹]+\s*[.)\-–—:/\\\]\)]*\s*/, '');
  s = s.replace(/^[•·▪◦\-–—*]+\s*/, '');

  // Strip trailing numbering/punctuation artifacts
  s = s.replace(/\s*[\d٠-٩۰-۹]+\s*$/, '').replace(/[.,،؛:]+$/, '');

  // Collapse multiple spaces
  s = s.replace(/\s{2,}/g, ' ').trim();
  return s;
}

/**
 * Cleans pasted raw text into a unique array of clean student names.
 * Removes numbers (1. 2. 3.), extra spaces, empty lines, and duplicates.
 */
export function cleanExtractedStudentNames(rawText: string): string[] {
  const lines = rawText.split(/\r?\n/);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const line of lines) {
    const cleaned = cleanSingleStudentName(line);
    if (!cleaned || cleaned.length < 2) continue;
    const key = normalizeArabicForCompare(cleaned);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}

/** Normalizes Arabic name variants for reliable duplicate detection (alef, taa marbuta, spaces). */
export function normalizeArabicForCompare(name: string): string {
  return name
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/[\u064B-\u065F\u0670]/g, '') // remove tashkeel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

