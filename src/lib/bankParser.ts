import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { BankQuestion, QuestionDifficulty, QuestionType } from '../types';
import { createId, normalizeAnswerForCompare, normalizeDigits } from './arabic';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedBankItem {
  tempId: string;
  number?: number;
  section: string;
  unit: string;
  lesson: string;
  type: QuestionType;
  text: string;
  options: string[];
  correctIndex: number;
  answerText: string;
  difficulty: QuestionDifficulty;
  explanation: string;
  hasDetectedAnswer: boolean;
}

export interface BankParseDefaults {
  section: string;
  unit: string;
  lesson: string;
  difficulty: QuestionDifficulty;
}

const OPTION_LETTER_MAP: Record<string, number> = {
  أ: 0,
  ا: 0,
  إ: 0,
  آ: 0,
  a: 0,
  ب: 1,
  b: 1,
  ج: 2,
  c: 2,
  د: 3,
  d: 3,
};

function cleanInvisible(raw: string): string {
  return (raw || '')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
}

function normalizeSectionName(raw: string, fallback: string): string {
  const s = raw.trim();
  if (s.includes('توحيد') || s.includes('عقيدة')) return 'التوحيد';
  if (s.includes('تفسير') || s.includes('قرآن')) return 'التفسير';
  if (s.includes('حديث') || s.includes('سيرة')) return 'الحديث';
  if (s.includes('فقه')) return 'الفقه';
  return s || fallback;
}

function normalizeDifficulty(
  raw: string,
  fallback: QuestionDifficulty
): QuestionDifficulty {
  const n = normalizeAnswerForCompare(raw);
  if (n.includes('سهل') || n === 'easy' || n === '1') return 'easy';
  if (n.includes('صعب') || n === 'hard' || n === '3') return 'hard';
  if (n.includes('متوسط') || n === 'medium' || n === '2') return 'medium';
  return fallback;
}

function parseAnswerLetter(raw: string): number | null {
  const cleaned = normalizeDigits(raw)
    .replace(/[()[\].،,:;\-–—*]/g, ' ')
    .trim();
  const first = cleaned.split(/\s+/)[0]?.toLowerCase() ?? '';
  if (first in OPTION_LETTER_MAP) return OPTION_LETTER_MAP[first];
  const bare = first.charAt(0);
  if (first.length === 1 && bare in OPTION_LETTER_MAP) return OPTION_LETTER_MAP[bare];
  return null;
}

function parseTrueFalseAnswer(raw: string): number | null {
  const n = normalizeAnswerForCompare(raw);
  if (
    n === 'صح' ||
    n === 'صحيح' ||
    n === 'صواب' ||
    n === 'نعم' ||
    n === 'true' ||
    n === 't' ||
    n === '✓'
  ) {
    return 0;
  }
  if (
    n === 'خطا' ||
    n === 'خاطئ' ||
    n === 'خاطئه' ||
    n === 'لا' ||
    n === 'false' ||
    n === 'f' ||
    n === '×'
  ) {
    return 1;
  }
  return null;
}

/**
 * Splits lines that contain inline options like:
 * "أ) الشمس ب) القمر ج) الأرض د) المريخ"
 */
function expandInlineOptions(line: string): string[] {
  const markerRe = /(?:^|\s)(\*?\s*[(\[]?\s*[أابجدABCD]\s*[)\]\-.:]\s*\*?)/g;
  const matches = Array.from(line.matchAll(markerRe));
  if (matches.length < 2) return [line];

  const pieces: string[] = [];
  const firstStart = matches[0].index ?? 0;
  if (firstStart > 0) {
    const lead = line.slice(0, firstStart).trim();
    if (lead) pieces.push(lead);
  }
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index ?? 0;
    const end = i + 1 < matches.length ? matches[i + 1].index ?? line.length : line.length;
    const chunk = line.slice(start, end).trim();
    if (chunk) pieces.push(chunk);
  }
  return pieces;
}

function parseAnswerKeyBlock(keyText: string): Map<number, string> {
  const map = new Map<number, string>();
  const normalized = normalizeDigits(cleanInvisible(keyText));

  // Match pairs like "1-ب", "1. أ", "1) صح", "1: ج", "س1 ب"
  const pairRe =
    /(?:س\s*)?(\d{1,3})\s*[:\-–—.)/\]]\s*([أابجدABCD]|صحيح|صواب|صح|خطأ|خطا|خاطئ|خاطئة|true|false|[^\s،,;]+)/gi;
  for (const m of normalized.matchAll(pairRe)) {
    const num = Number(m[1]);
    const val = m[2]?.trim();
    if (Number.isFinite(num) && num > 0 && val) {
      map.set(num, val);
    }
  }

  return map;
}

function finalizeDraft(
  draft: {
    number?: number;
    section: string;
    unit: string;
    lesson: string;
    text: string;
    options: Array<{ index: number; text: string; starred: boolean }>;
    inlineAnswer?: string;
    difficulty: QuestionDifficulty;
    explanation: string;
  },
  answerKeyMap: Map<number, string>
): ParsedBankItem | null {
  const text = draft.text.replace(/\s{2,}/g, ' ').trim();
  if (text.length < 3) return null;

  const keyAns =
    draft.number !== undefined ? answerKeyMap.get(draft.number) : undefined;
  const rawAnswer = (draft.inlineAnswer ?? keyAns ?? '').trim();

  // Case 1: Multiple choice options detected
  if (draft.options.length >= 2) {
    const opts = ['', '', '', ''];
    let starredIdx: number | null = null;
    for (const o of draft.options) {
      if (o.index >= 0 && o.index < 4) {
        opts[o.index] = o.text.trim();
        if (o.starred) starredIdx = o.index;
      }
    }
    const filledOpts = opts.filter(Boolean);
    if (filledOpts.length >= 2) {
      // Compact missing slots only if weird numbering; normally keep 4 slots
      const finalOpts = [...opts];
      while (finalOpts.length < 4) finalOpts.push('');
      let correctIndex = starredIdx ?? 0;
      let hasDetectedAnswer = starredIdx !== null;

      if (!hasDetectedAnswer && rawAnswer) {
        const letterIdx = parseAnswerLetter(rawAnswer);
        if (letterIdx !== null) {
          correctIndex = letterIdx;
          hasDetectedAnswer = true;
        } else {
          // Match answer text against option text
          const ansNorm = normalizeAnswerForCompare(rawAnswer);
          const matched = finalOpts.findIndex(
            (o) => o && normalizeAnswerForCompare(o) === ansNorm
          );
          if (matched >= 0) {
            correctIndex = matched;
            hasDetectedAnswer = true;
          }
        }
      }

      return {
        tempId: createId('impq'),
        number: draft.number,
        section: draft.section,
        unit: draft.unit,
        lesson: draft.lesson,
        type: 'mcq',
        text,
        options: finalOpts,
        correctIndex,
        answerText: finalOpts[correctIndex] ?? '',
        difficulty: draft.difficulty,
        explanation: draft.explanation,
        hasDetectedAnswer,
      };
    }
  }

  // Case 2: True / False detected
  const tfAns = rawAnswer ? parseTrueFalseAnswer(rawAnswer) : null;
  const textIndicatesTf =
    /^\(\s*[✓✕×]?\s*\)/.test(text) ||
    /صح\s*أم\s*خط[أا]|صح\s*أو\s*خط[أا]|ضع علامة/.test(text);

  if (tfAns !== null || textIndicatesTf) {
    const cleanText = text
      .replace(/^\(\s*[✓✕×]?\s*\)\s*/, '')
      .replace(/\(?\s*صح\s*(?:أو|أم)\s*خط[أا]\s*\)?\s*[:\-–—]?/g, '')
      .trim();
    return {
      tempId: createId('impq'),
      number: draft.number,
      section: draft.section,
      unit: draft.unit,
      lesson: draft.lesson,
      type: 'true_false',
      text: cleanText || text,
      options: ['صح', 'خطأ'],
      correctIndex: tfAns ?? 0,
      answerText: tfAns === 1 ? 'خطأ' : 'صح',
      difficulty: draft.difficulty,
      explanation: draft.explanation,
      hasDetectedAnswer: tfAns !== null,
    };
  }

  // Case 3: Fill blank vs Short answer
  const isBlank = /_{2,}|\.{4,}|أكمل|اكمل/.test(text);
  return {
    tempId: createId('impq'),
    number: draft.number,
    section: draft.section,
    unit: draft.unit,
    lesson: draft.lesson,
    type: isBlank ? 'fill_blank' : 'short_answer',
    text,
    options: [],
    correctIndex: 0,
    answerText: rawAnswer,
    difficulty: draft.difficulty,
    explanation: draft.explanation,
    hasDetectedAnswer: Boolean(rawAnswer),
  };
}

/**
 * Parses pasted/extracted Arabic question bank text into structured questions.
 * Detects question numbers, أ/ب/ج/د options, * markers, inline answers, and
 * answer key blocks at the end of the text.
 */
export function parseBankText(
  rawText: string,
  defaults: BankParseDefaults
): ParsedBankItem[] {
  const cleaned = cleanInvisible(rawText).trim();
  if (!cleaned) return [];

  // Separate optional Answer Key section at the end
  const keyHeadingRe =
    /(?:^|\n)\s*(?:مفتاح الإجابات|نموذج الإجابة|نموذج الإجابات|الإجابات الصحيحة|إجابات الأسئلة|الحلول|الإجابات|answer\s*key)\s*[:\-–—]?\s*(?:\n|$)/i;
  const keyMatch = cleaned.match(keyHeadingRe);
  let mainText = cleaned;
  let answerKeyMap = new Map<number, string>();

  if (keyMatch && keyMatch.index !== undefined) {
    mainText = cleaned.slice(0, keyMatch.index).trim();
    const keySection = cleaned.slice(keyMatch.index + keyMatch[0].length).trim();
    answerKeyMap = parseAnswerKeyBlock(keySection);
  }

  const rawLines = mainText
    .split('\n')
    .flatMap((line) => expandInlineOptions(line.trim()))
    .map((l) => l.trim())
    .filter(Boolean);

  let currentSection = defaults.section;
  let currentUnit = defaults.unit;
  let currentLesson = defaults.lesson;
  let autoNumber = 1;

  interface DraftQ {
    number?: number;
    section: string;
    unit: string;
    lesson: string;
    text: string;
    options: Array<{ index: number; text: string; starred: boolean }>;
    inlineAnswer?: string;
    difficulty: QuestionDifficulty;
    explanation: string;
  }

  const drafts: DraftQ[] = [];
  let current: DraftQ | null = null;

  const pushCurrent = () => {
    if (current) {
      drafts.push(current);
      current = null;
    }
  };

  for (const line of rawLines) {
    const asciiStart = normalizeDigits(line);

    // 1. Metadata headers: القسم / الوحدة / الدرس
    const sectionHeader = line.match(/^(?:القسم|الفرع|المجال|المادة)\s*[:\-–—]\s*(.+)$/);
    if (sectionHeader) {
      pushCurrent();
      currentSection = normalizeSectionName(sectionHeader[1], defaults.section);
      continue;
    }
    if (/^(?:التوحيد|توحيد|التفسير|تفسير|الحديث|حديث|الفقه|فقه)$/.test(line)) {
      pushCurrent();
      currentSection = normalizeSectionName(line, defaults.section);
      continue;
    }

    const unitHeader = line.match(/^(?:الوحدة)\s*[:\-–—]\s*(.+)$/);
    if (unitHeader) {
      pushCurrent();
      currentUnit = unitHeader[1].trim();
      continue;
    }
    if (/^الوحدة\s+(?:الأولى|الثانية|الثالثة|الرابعة|الخامسة|\d+|[٠-٩]+)/.test(line) && line.length < 70) {
      pushCurrent();
      currentUnit = line.trim();
      continue;
    }

    const lessonHeader = line.match(/^(?:الدرس)\s*[:\-–—]\s*(.+)$/);
    if (lessonHeader) {
      pushCurrent();
      currentLesson = lessonHeader[1].trim();
      continue;
    }

    // 2. Inline Answer / Explanation / Difficulty on current question
    const ansLine = line.match(
      /^(?:الإجابة\s*الصحيحة|الاجابة\s*الصحيحة|الإجابة|الاجابة|الجواب|الحل|الإجابة\s*النموذجية)\s*[:\-–—]\s*(.+)$/
    );
    if (ansLine && current) {
      current.inlineAnswer = ansLine[1].trim();
      continue;
    }

    const expLine = line.match(/^(?:الشرح|التوضيح|التفسير|السبب|التعليل)\s*[:\-–—]\s*(.+)$/);
    if (expLine && current) {
      current.explanation = expLine[1].trim();
      continue;
    }

    const diffLine = line.match(/^(?:الصعوبة|المستوى)\s*[:\-–—]\s*(.+)$/);
    if (diffLine && current) {
      current.difficulty = normalizeDifficulty(diffLine[1], defaults.difficulty);
      continue;
    }

    // 3. Option line: أ) / أ. / أ- / (أ) / *أ) / A) ...
    const optMatch = line.match(
      /^(\*?)\s*[(\[]?\s*([أابجدABCD])\s*[)\]\-.:]\s*(\*?)\s*(.+)$/
    );
    if (optMatch && current) {
      const letterKey = optMatch[2].toLowerCase();
      const idx = OPTION_LETTER_MAP[letterKey];
      if (idx !== undefined) {
        let optText = optMatch[4].trim();
        let starred = Boolean(optMatch[1] || optMatch[3]);
        if (optText.startsWith('*')) {
          starred = true;
          optText = optText.slice(1).trim();
        }
        if (optText.endsWith('*')) {
          starred = true;
          optText = optText.slice(0, -1).trim();
        }
        if (optText.includes('(✓)') || optText.includes('✓') || optText.includes('✔')) {
          starred = true;
          optText = optText.replace(/\(?\s*[✓✔]\s*\)?/g, '').trim();
        }
        current.options.push({ index: idx, text: optText, starred });
        continue;
      }
    }

    // 4. Numbered Question start: "1." / "1-" / "1)" / "س1:" / "السؤال 1:"
    const qMatch = asciiStart.match(
      /^(?:السؤال|س)\s*(\d{1,3})\s*[:\-–—.)/]?\s*(.+)$/
    ) || asciiStart.match(/^(\d{1,3})\s*[.\-–—)/:]\s*(.+)$/);

    if (qMatch) {
      pushCurrent();
      const num = Number(qMatch[1]);
      // Recover original Arabic digits in question text by matching prefix length loosely
      const prefixLen = line.length - (qMatch[2]?.length ?? 0);
      const qText = (prefixLen >= 0 ? line.slice(prefixLen) : qMatch[2]).trim() || qMatch[2].trim();
      autoNumber = Number.isFinite(num) ? num + 1 : autoNumber + 1;
      current = {
        number: Number.isFinite(num) ? num : undefined,
        section: currentSection,
        unit: currentUnit,
        lesson: currentLesson,
        text: qText,
        options: [],
        difficulty: defaults.difficulty,
        explanation: '',
      };
      continue;
    }

    // 5. Continuation line or unnumbered question
    if (current && current.options.length === 0) {
      // Check if it looks like a new standalone question ending in ؟
      if (line.endsWith('؟') && current.text.length > 10 && current.text.endsWith('؟')) {
        pushCurrent();
        current = {
          number: autoNumber++,
          section: currentSection,
          unit: currentUnit,
          lesson: currentLesson,
          text: line,
          options: [],
          difficulty: defaults.difficulty,
          explanation: '',
        };
      } else {
        current.text = `${current.text} ${line}`.trim();
      }
    } else if (!current && line.length >= 6) {
      current = {
        number: autoNumber++,
        section: currentSection,
        unit: currentUnit,
        lesson: currentLesson,
        text: line,
        options: [],
        difficulty: defaults.difficulty,
        explanation: '',
      };
    }
  }

  pushCurrent();

  return drafts
    .map((d) => finalizeDraft(d, answerKeyMap))
    .filter((x): x is ParsedBankItem => Boolean(x));
}

/** Parses Excel/CSV files (structured columns OR fallback single-column text). */
async function parseExcelFile(
  file: File,
  defaults: BankParseDefaults
): Promise<ParsedBankItem[]> {
  const buf = await file.arrayBuffer();
  const workbook = XLSX.read(buf, { type: 'array' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) return [];

  const sheet = workbook.Sheets[firstSheet];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  });

  if (rows.length === 0) return [];

  const findCol = (row: Record<string, unknown>, keys: string[]): string => {
    for (const [col, val] of Object.entries(row)) {
      const colNorm = normalizeAnswerForCompare(col);
      if (keys.some((k) => colNorm.includes(normalizeAnswerForCompare(k)))) {
        return String(val ?? '').trim();
      }
    }
    return '';
  };

  // Detect if it looks like a structured question table
  const sampleKeys = Object.keys(rows[0]).map((k) => normalizeAnswerForCompare(k));
  const looksStructured = sampleKeys.some(
    (k) =>
      k.includes('سؤال') ||
      k.includes('question') ||
      k.includes('text') ||
      k.includes('خيار') ||
      k.includes('اجابه')
  );

  if (!looksStructured) {
    // Fallback: join all non-empty cells line-by-line and run parseBankText
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 });
    const text = matrix
      .map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '')).join(' ').trim() : ''))
      .filter(Boolean)
      .join('\n');
    return parseBankText(text, defaults);
  }

  const parsed: ParsedBankItem[] = [];
  rows.forEach((row, idx) => {
    const text = findCol(row, ['نص السؤال', 'السؤال', 'question', 'text']);
    if (!text || text.length < 3) return;

    const sectionRaw = findCol(row, ['القسم', 'الفرع', 'المجال', 'section']);
    const unitRaw = findCol(row, ['الوحدة', 'unit']);
    const lessonRaw = findCol(row, ['الدرس', 'lesson']);
    const typeRaw = normalizeAnswerForCompare(
      findCol(row, ['النوع', 'نوع السؤال', 'type'])
    );
    const optA = findCol(row, ['أ', 'الخيار أ', 'خيار 1', 'option a', 'option1']);
    const optB = findCol(row, ['ب', 'الخيار ب', 'خيار 2', 'option b', 'option2']);
    const optC = findCol(row, ['ج', 'الخيار ج', 'خيار 3', 'option c', 'option3']);
    const optD = findCol(row, ['د', 'الخيار د', 'خيار 4', 'option d', 'option4']);
    const ansRaw = findCol(row, ['الإجابة الصحيحة', 'الإجابة', 'الجواب', 'answer']);
    const diffRaw = findCol(row, ['الصعوبة', 'المستوى', 'difficulty']);
    const expRaw = findCol(row, ['الشرح', 'التوضيح', 'explanation']);

    const opts = [optA, optB, optC, optD];
    const hasOpts = opts.filter(Boolean).length >= 2;

    let type: QuestionType = 'mcq';
    if (typeRaw.includes('صح') || typeRaw.includes('true') || typeRaw.includes('tf')) {
      type = 'true_false';
    } else if (typeRaw.includes('فراغ') || typeRaw.includes('اكمل') || typeRaw.includes('blank')) {
      type = 'fill_blank';
    } else if (typeRaw.includes('قصير') || typeRaw.includes('short')) {
      type = 'short_answer';
    } else if (!hasOpts) {
      const tfCheck = parseTrueFalseAnswer(ansRaw);
      if (tfCheck !== null) type = 'true_false';
      else if (/_{2,}|\.{4,}/.test(text)) type = 'fill_blank';
      else type = 'short_answer';
    }

    let correctIndex = 0;
    let answerText = ansRaw;
    let hasDetectedAnswer = Boolean(ansRaw);

    if (type === 'mcq') {
      const letterIdx = parseAnswerLetter(ansRaw);
      if (letterIdx !== null) {
        correctIndex = letterIdx;
        answerText = opts[letterIdx] ?? ansRaw;
      } else if (ansRaw) {
        const ansNorm = normalizeAnswerForCompare(ansRaw);
        const matched = opts.findIndex(
          (o) => o && normalizeAnswerForCompare(o) === ansNorm
        );
        if (matched >= 0) correctIndex = matched;
      }
    } else if (type === 'true_false') {
      const tfIdx = parseTrueFalseAnswer(ansRaw);
      correctIndex = tfIdx ?? 0;
      answerText = correctIndex === 1 ? 'خطأ' : 'صح';
    }

    parsed.push({
      tempId: createId('impq'),
      number: idx + 1,
      section: normalizeSectionName(sectionRaw, defaults.section),
      unit: unitRaw || defaults.unit,
      lesson: lessonRaw || defaults.lesson,
      type,
      text,
      options: type === 'true_false' ? ['صح', 'خطأ'] : type === 'mcq' ? opts : [],
      correctIndex,
      answerText,
      difficulty: normalizeDifficulty(diffRaw, defaults.difficulty),
      explanation: expRaw,
      hasDetectedAnswer,
    });
  });

  return parsed;
}

/** Extracts text from PDF files purely in the browser via pdfjs-dist. */
async function extractPdfText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buf });
  const pdf = await loadingTask.promise;
  const pages: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const linesMap = new Map<number, Array<{ x: number; str: string }>>();

    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const y = Math.round(item.transform[5] / 4) * 4;
      const x = item.transform[4];
      const bucket = linesMap.get(y) ?? [];
      bucket.push({ x, str: item.str });
      linesMap.set(y, bucket);
    }

    const sortedY = [...linesMap.keys()].sort((a, b) => b - a);
    const pageLines = sortedY.map((y) => {
      const items = (linesMap.get(y) ?? []).sort((a, b) => b.x - a.x); // RTL reading order
      return items.map((it) => it.str).join(' ').replace(/\s{2,}/g, ' ').trim();
    });
    pages.push(pageLines.join('\n'));
  }

  return pages.join('\n\n').trim();
}

/**
 * Extracts and parses a Word (.docx), Excel (.xlsx/.xls/.csv), PDF (.pdf),
 * or Text (.txt/.md) file completely inside the browser.
 */
export async function parseBankFile(
  file: File,
  defaults: BankParseDefaults
): Promise<{ items: ParsedBankItem[]; rawText?: string; notice?: string }> {
  const name = file.name.toLowerCase();

  if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
    const items = await parseExcelFile(file, defaults);
    return { items };
  }

  if (name.endsWith('.docx')) {
    const buf = await file.arrayBuffer();
    const res = await mammoth.extractRawText({ arrayBuffer: buf });
    const rawText = cleanInvisible(res.value || '').trim();
    if (!rawText) {
      return {
        items: [],
        notice: 'ملف Word فارغ أو يحتوي صوراً فقط. يمكنك لصق النص مباشرة.',
      };
    }
    return { items: parseBankText(rawText, defaults), rawText };
  }

  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    const rawText = await extractPdfText(file);
    if (!rawText) {
      return {
        items: [],
        notice:
          'ملف PDF هذا مصوّر (لا يحتوي نصاً قابلاً للنسخ). انسخ الأسئلة والصقها في تبويب "لصق نص"، أو استخرج النص منها في منشئ الواجبات.',
      };
    }
    return { items: parseBankText(rawText, defaults), rawText };
  }

  // Plain text / markdown
  const rawText = cleanInvisible(await file.text()).trim();
  return { items: parseBankText(rawText, defaults), rawText };
}

export function convertParsedItemsToBankQuestions(
  items: ParsedBankItem[],
  bankId: string
): BankQuestion[] {
  const now = new Date().toISOString();
  return items.map((item) => ({
    id: createId('bq'),
    bankId,
    section: item.section,
    unit: item.unit,
    lesson: item.lesson,
    type: item.type,
    text: item.text.trim(),
    options:
      item.type === 'true_false'
        ? ['صح', 'خطأ']
        : item.type === 'mcq'
        ? [...item.options, '', '', '', ''].slice(0, 4).map((o) => o.trim())
        : [],
    correctIndex: item.type === 'mcq' || item.type === 'true_false' ? item.correctIndex : 0,
    answerText:
      item.type === 'fill_blank' || item.type === 'short_answer'
        ? item.answerText.trim()
        : undefined,
    acceptedAnswers: [],
    difficulty: item.difficulty,
    explanation: item.explanation.trim(),
    createdAt: now,
  }));
}
