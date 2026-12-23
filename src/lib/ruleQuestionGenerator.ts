import { Question } from '../types';
import { createId, normalizeAnswerForCompare, normalizeDigits } from './arabic';

export interface TextToken {
  id: string;
  raw: string;
  /** Cleaned word or number without surrounding punctuation */
  core: string;
  /** Leading punctuation attached before the word (e.g., quotes/parens) */
  leading: string;
  /** Trailing punctuation attached after the word (e.g., period/comma) */
  trailing: string;
  /** Whether the teacher can tap this token to use it as an answer */
  selectable: boolean;
  isNumber: boolean;
}

export interface ParsedSentence {
  id: string;
  raw: string;
  tokens: TextToken[];
}

const ARABIC_STOP_WORDS = new Set([
  'في', 'من', 'إلى', 'الى', 'على', 'عن', 'مع', 'بين', 'حتى', 'منذ', 'عند',
  'هو', 'هي', 'هم', 'هن', 'هما', 'أنا', 'انا', 'نحن', 'أنت', 'انت', 'أنتم',
  'هذا', 'هذه', 'هذان', 'هؤلاء', 'ذلك', 'تلك', 'الذي', 'التي', 'الذين', 'اللذان',
  'و', 'أو', 'او', 'ثم', 'بل', 'لكن', 'لا', 'لم', 'لن', 'ما', 'أن', 'ان',
  'إن', 'كان', 'كانت', 'يكون', 'تكون', 'قد', 'لقد', 'كل', 'بعض', 'غير',
  'أي', 'اي', 'كم', 'كيف', 'أين', 'متى', 'لماذا', 'إذا', 'اذا', 'كما', 'مثل',
  'حيث', 'لأن', 'لان', 'لذلك', 'فإن', 'وهو', 'وهي', 'وأن', 'وان', 'به', 'بها',
  'له', 'لها', 'منه', 'منها', 'فيه', 'فيها', 'عليه', 'عليها', 'إليه', 'اليها',
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her',
  'was', 'one', 'our', 'out', 'has', 'his', 'with', 'that', 'this', 'from',
  'have', 'were', 'they', 'been', 'will', 'what', 'when', 'your', 'into',
]);

const LEADING_PUNCT_RE = /^([("'[«{“‘\-–—•·*]+)/;
const TRAILING_PUNCT_RE = /([)"'\]»}”’.,،؛:!?؟\-–—]+)$/;

function isNumericToken(core: string): boolean {
  const ascii = normalizeDigits(core).replace(/[%٪.,]/g, '');
  return ascii.length > 0 && /^\d+$/.test(ascii);
}

/** Splits lesson text into clean, readable sentences preserving Arabic & English. */
export function splitIntoSentences(rawText: string): ParsedSentence[] {
  const normalized = (rawText || '')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();

  if (!normalized) return [];

  // Split on newlines or sentence terminators (. ؟ ! ؛)
  const rawParts = normalized
    .split(/(?:\n+|(?<=[.!؟؛])\s+)/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4);

  const sentences: ParsedSentence[] = [];
  rawParts.forEach((raw, sIdx) => {
    const pieces = raw.split(/\s+/).filter(Boolean);
    if (pieces.length < 2) return;

    const tokens: TextToken[] = pieces.map((piece, tIdx) => {
      const leadMatch = piece.match(LEADING_PUNCT_RE);
      const leading = leadMatch ? leadMatch[1] : '';
      const afterLead = piece.slice(leading.length);

      const trailMatch = afterLead.match(TRAILING_PUNCT_RE);
      const trailing = trailMatch ? trailMatch[1] : '';
      const core = trailMatch
        ? afterLead.slice(0, afterLead.length - trailing.length)
        : afterLead;

      const isNumber = isNumericToken(core);
      const cleanLower = normalizeAnswerForCompare(core);
      const hasLettersOrDigits = /[\p{L}\p{N}]/u.test(core);
      const selectable =
        hasLettersOrDigits &&
        (isNumber || (core.length >= 2 && !ARABIC_STOP_WORDS.has(cleanLower)));

      return {
        id: `t_${sIdx}_${tIdx}`,
        raw: piece,
        core,
        leading,
        trailing,
        selectable,
        isNumber,
      };
    });

    if (tokens.some((t) => t.selectable)) {
      sentences.push({
        id: `s_${sIdx}`,
        raw,
        tokens,
      });
    }
  });

  return sentences;
}

/** Collects unique selectable words & numbers from the entire lesson text for distractors. */
export function collectLessonWordPool(
  rawText: string
): { words: string[]; numbers: string[] } {
  const sentences = splitIntoSentences(rawText);
  const seenWords = new Set<string>();
  const seenNumbers = new Set<string>();
  const words: string[] = [];
  const numbers: string[] = [];

  for (const s of sentences) {
    for (const t of s.tokens) {
      if (!t.selectable) continue;
      const key = normalizeAnswerForCompare(t.core);
      if (!key) continue;
      if (t.isNumber) {
        if (!seenNumbers.has(key)) {
          seenNumbers.add(key);
          numbers.push(t.core);
        }
      } else if (t.core.length >= 2 && !seenWords.has(key)) {
        seenWords.add(key);
        words.push(t.core);
      }
    }
  }

  return { words, numbers };
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Picks up to `count` wrong options from the same lesson text.
 * Prefers numbers if the answer is a number, and similar-length words if it is a word.
 */
export function pickDistractorsFromLesson(
  answerCore: string,
  lessonText: string,
  count = 3
): string[] {
  const answerNorm = normalizeAnswerForCompare(answerCore);
  const answerIsNum = isNumericToken(answerCore);
  const pool = collectLessonWordPool(lessonText);

  const primary = answerIsNum ? pool.numbers : pool.words;
  const secondary = answerIsNum ? pool.words : pool.numbers;

  const filterOutAnswer = (arr: string[]) =>
    arr.filter((w) => {
      const norm = normalizeAnswerForCompare(w);
      return norm && norm !== answerNorm && !norm.includes(answerNorm) && !answerNorm.includes(norm);
    });

  const targetLen = answerCore.length;
  const sortedPrimary = shuffleArray(filterOutAnswer(primary)).sort(
    (a, b) => Math.abs(a.length - targetLen) - Math.abs(b.length - targetLen)
  );

  const chosen: string[] = [];
  const chosenNorms = new Set<string>([answerNorm]);

  for (const candidate of [...sortedPrimary, ...shuffleArray(filterOutAnswer(secondary))]) {
    if (chosen.length >= count) break;
    const norm = normalizeAnswerForCompare(candidate);
    if (!norm || chosenNorms.has(norm)) continue;
    chosenNorms.add(norm);
    chosen.push(candidate);
  }

  // If the lesson text was very short and didn't have enough unique words, generate numeric variants or generic placeholders
  if (answerIsNum && chosen.length < count) {
    const baseAscii = Number(normalizeDigits(answerCore).replace(/[^\d.]/g, ''));
    if (Number.isFinite(baseAscii)) {
      const offsets = [1, -1, 2, 10, -2, 5];
      for (const off of offsets) {
        if (chosen.length >= count) break;
        const val = baseAscii + off;
        if (val < 0) continue;
        const str = String(Number.isInteger(baseAscii) ? Math.round(val) : Number(val.toFixed(1)));
        if (!chosenNorms.has(normalizeAnswerForCompare(str))) {
          chosenNorms.add(normalizeAnswerForCompare(str));
          chosen.push(str);
        }
      }
    }
  }

  return chosen;
}

/** Replaces one token in a sentence while keeping punctuation intact. */
export function buildSentenceWithReplacement(
  sentence: ParsedSentence,
  tokenIndex: number,
  replacement: string
): string {
  return sentence.tokens
    .map((t, idx) =>
      idx === tokenIndex ? `${t.leading}${replacement}${t.trailing}` : t.raw
    )
    .join(' ');
}

export function createRuleFillBlankQuestion(
  sentence: ParsedSentence,
  tokenIndex: number
): Question {
  const target = sentence.tokens[tokenIndex];
  return {
    id: createId('q'),
    type: 'fill_blank',
    text: buildSentenceWithReplacement(sentence, tokenIndex, '___'),
    options: [],
    correctIndex: 0,
    answerText: target.core,
    acceptedAnswers: [],
    explanation: `الإجابة الصحيحة من نص الدرس: ${target.core}`,
    source: 'rule',
  };
}

export function createRuleMcqQuestion(
  sentence: ParsedSentence,
  tokenIndex: number,
  lessonText: string
): Question {
  const target = sentence.tokens[tokenIndex];
  const distractors = pickDistractorsFromLesson(target.core, lessonText, 3);
  while (distractors.length < 3) {
    distractors.push(`خيار ${distractors.length + 1}`);
  }
  const mixed = shuffleArray([target.core, ...distractors.slice(0, 3)]);
  const correctIndex = mixed.findIndex((o) => o === target.core);

  return {
    id: createId('q'),
    type: 'mcq',
    text: buildSentenceWithReplacement(sentence, tokenIndex, '___'),
    options: mixed,
    correctIndex: correctIndex >= 0 ? correctIndex : 0,
    explanation: `الإجابة الصحيحة من نص الدرس: ${target.core}`,
    source: 'rule',
  };
}

export function createRuleTrueFalseQuestion(
  sentence: ParsedSentence,
  tokenIndex: number,
  lessonText: string,
  variant: 'true' | 'false',
  customSwapWord?: string
): Question {
  const target = sentence.tokens[tokenIndex];
  if (variant === 'true') {
    return {
      id: createId('q'),
      type: 'true_false',
      text: sentence.raw,
      options: ['صح', 'خطأ'],
      correctIndex: 0,
      explanation: `عبارة صحيحة كما وردت في نص الدرس.`,
      source: 'rule',
    };
  }

  const swapWord =
    customSwapWord?.trim() ||
    pickDistractorsFromLesson(target.core, lessonText, 1)[0] ||
    'غير ذلك';

  return {
    id: createId('q'),
    type: 'true_false',
    text: buildSentenceWithReplacement(sentence, tokenIndex, swapWord),
    options: ['صح', 'خطأ'],
    correctIndex: 1,
    explanation: `العبارة خاطئة؛ الصحيح هو "${target.core}" بدلاً من "${swapWord}".`,
    source: 'rule',
  };
}

export interface GeneratedRulePack {
  fillBlank: Question;
  mcq: Question;
  trueFalse: Question;
  falseVariant: Question;
  trueVariant: Question;
  answerWord: string;
  swappedWord: string;
}

/**
 * Generates all 3 rule-based question types (Fill blank, MCQ, True/False)
 * from a single tapped word/number in a lesson sentence.
 */
export function generateRuleQuestionPack(
  sentence: ParsedSentence,
  tokenIndex: number,
  lessonText: string,
  preferredTfVariant: 'true' | 'false' = 'false'
): GeneratedRulePack {
  const target = sentence.tokens[tokenIndex];
  const swappedWord =
    pickDistractorsFromLesson(target.core, lessonText, 1)[0] || 'كلمة أخرى';
  const fillBlank = createRuleFillBlankQuestion(sentence, tokenIndex);
  const mcq = createRuleMcqQuestion(sentence, tokenIndex, lessonText);
  const trueVariant = createRuleTrueFalseQuestion(
    sentence,
    tokenIndex,
    lessonText,
    'true'
  );
  const falseVariant = createRuleTrueFalseQuestion(
    sentence,
    tokenIndex,
    lessonText,
    'false',
    swappedWord
  );

  return {
    fillBlank,
    mcq,
    trueFalse: preferredTfVariant === 'true' ? trueVariant : falseVariant,
    trueVariant,
    falseVariant,
    answerWord: target.core,
    swappedWord,
  };
}
