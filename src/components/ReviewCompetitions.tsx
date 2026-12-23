import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Home,
  ListChecks,
  Play,
  RotateCcw,
  Star,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  BANK,
  CurriculumBankItem,
  CurriculumGrade,
  CurriculumSemester,
  GRADE_LABELS,
  SEMESTER_LABELS,
  STAGE_LABELS,
} from '../lib/bank';
import {
  getOptionLetterArabic,
  normalizeArabicForCompare,
  toAr,
} from '../lib/arabic';
import { BrandMark, DeveloperFooter } from './UI';

type Stage = 'setup' | 'playing' | 'finished' | 'review';

interface BestScoreRecord {
  studentName: string;
  unit: string;
  bestPoints: number;
  bestCorrect: number;
  totalQuestions: number;
  updatedAt: string;
}

interface GameAnswerRecord {
  item: CurriculumBankItem;
  selectedIndex: number | null; // null = timed out
  isCorrect: boolean;
  elapsedSeconds: number;
  pointsEarned: number;
  fastBonus: boolean;
  streakBonus: boolean;
}

const BEST_SCORES_KEY = 'review_competitions_best_v1';
const QUESTION_TIME_SECONDS = 20;
const AUTO_NEXT_DELAY_MS = 1500;
const MAX_QUESTIONS_PER_GAME = 10;

function loadBestScores(): Record<string, BestScoreRecord> {
  try {
    const raw = localStorage.getItem(BEST_SCORES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveBestScores(map: Record<string, BestScoreRecord>): void {
  try {
    localStorage.setItem(BEST_SCORES_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota issues safely
  }
}

function makeBestKey(
  studentName: string,
  grade: CurriculumGrade,
  semester: CurriculumSemester,
  unit: string
): string {
  const normName = normalizeArabicForCompare(studentName.trim() || 'طالب');
  return `${normName}|${grade}|${semester}|${unit}`;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getStarRating(correct: number, total: number): {
  stars: number;
  label: string;
} {
  // Exact requested thresholds for 10 questions (scaled proportionally for shorter single-lesson pools)
  const ratio = total > 0 ? (correct / total) * 10 : 0;
  if (ratio >= 9) return { stars: 3, label: 'ممتاز!' };
  if (ratio >= 6) return { stars: 2, label: 'جيد جدا!' };
  if (ratio >= 3) return { stars: 1, label: 'جيد، حاول مرة ثانية' };
  return { stars: 0, label: 'حاول مرة ثانية، أنت تقدر!' };
}

export function ReviewCompetitions({
  onExitToRole,
}: {
  onExitToRole: () => void;
}) {
  const [stage, setStage] = useState<Stage>('setup');
  const [bestScores, setBestScores] = useState<Record<string, BestScoreRecord>>(
    () => loadBestScores()
  );

  // Student info & filters
  const [studentName, setStudentName] = useState('');
  const [grade, setGrade] = useState<CurriculumGrade>('1m');
  const [semester, setSemester] = useState<CurriculumSemester>(1);
  const [selectedSubject, setSelectedSubject] = useState('الدراسات الإسلامية');
  const [selectedUnit, setSelectedUnit] = useState('');
  const [selectedLesson, setSelectedLesson] = useState('__all__');

  // Active game state
  const [gameQuestions, setGameQuestions] = useState<CurriculumBankItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME_SECONDS);
  const [answered, setAnswered] = useState(false);
  const [chosenIndex, setChosenIndex] = useState<number | null>(null);
  const [lastFeedback, setLastFeedback] = useState<{
    isCorrect: boolean;
    timedOut: boolean;
    pointsEarned: number;
    fastBonus: boolean;
    streakBonus: boolean;
  } | null>(null);
  const [answersLog, setAnswersLog] = useState<GameAnswerRecord[]>([]);
  const [isNewBest, setIsNewBest] = useState(false);

  const autoNextTimerRef = useRef<number | null>(null);
  const questionStartMsRef = useRef<number>(Date.now());
  const answeredRef = useRef<boolean>(false);

  const clearAutoNext = () => {
    if (autoNextTimerRef.current !== null) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
  };

  // Cleanup timer on unmount
  useEffect(() => {
    return () => clearAutoNext();
  }, []);

  // Available subjects for selected grade + semester
  const availableSubjects = useMemo(() => {
    const set = new Set<string>();
    for (const q of BANK) {
      if (q.grade === grade && q.semester === semester) {
        set.add(q.subject);
      }
    }
    return Array.from(set);
  }, [grade, semester]);

  // Available units for selected grade + semester + subject
  const availableUnits = useMemo(() => {
    const set = new Set<string>();
    for (const q of BANK) {
      if (
        q.grade === grade &&
        q.semester === semester &&
        q.subject === selectedSubject
      ) {
        set.add(q.unit);
      }
    }
    return Array.from(set);
  }, [grade, semester, selectedSubject]);

  // Keep selectedSubject & selectedUnit synced when grade/semester change
  useEffect(() => {
    if (!availableSubjects.includes(selectedSubject)) {
      setSelectedSubject(availableSubjects[0] ?? 'الدراسات الإسلامية');
    }
  }, [availableSubjects, selectedSubject]);

  useEffect(() => {
    if (!availableUnits.includes(selectedUnit)) {
      setSelectedUnit(availableUnits[0] ?? '');
      setSelectedLesson('__all__');
    }
  }, [availableUnits, selectedUnit]);

  // Available lessons for selected unit
  const availableLessons = useMemo(() => {
    if (!selectedUnit) return [];
    const set = new Set<string>();
    for (const q of BANK) {
      if (
        q.grade === grade &&
        q.semester === semester &&
        q.subject === selectedSubject &&
        q.unit === selectedUnit
      ) {
        set.add(q.lesson);
      }
    }
    return Array.from(set);
  }, [grade, semester, selectedSubject, selectedUnit]);

  // Eligible MCQ / TF question pool for the selected unit (or single lesson)
  const questionPool = useMemo(() => {
    if (!selectedUnit) return [];
    return BANK.filter(
      (q) =>
        q.grade === grade &&
        q.semester === semester &&
        q.subject === selectedSubject &&
        q.unit === selectedUnit &&
        (selectedLesson === '__all__' || q.lesson === selectedLesson) &&
        (q.type === 'mcq' || q.type === 'tf')
    );
  }, [grade, semester, selectedSubject, selectedUnit, selectedLesson]);

  const currentBestRecord = useMemo(() => {
    if (!selectedUnit) return null;
    const key = makeBestKey(studentName, grade, semester, selectedUnit);
    return bestScores[key] ?? null;
  }, [bestScores, studentName, grade, semester, selectedUnit]);

  const currentQuestion = gameQuestions[currentIdx] ?? null;

  const advanceToNext = (finalLog: GameAnswerRecord[], finalScore: number) => {
    clearAutoNext();
    const nextIdx = currentIdx + 1;
    if (nextIdx >= gameQuestions.length) {
      // Finish game and save best score in localStorage
      const correctCount = finalLog.filter((r) => r.isCorrect).length;
      const displayName = studentName.trim() || 'طالب';
      const key = makeBestKey(displayName, grade, semester, selectedUnit);
      const prevBest = bestScores[key];
      const beatBest =
        !prevBest ||
        finalScore > prevBest.bestPoints ||
        (finalScore === prevBest.bestPoints &&
          correctCount > prevBest.bestCorrect);

      if (beatBest) {
        const nextRecord: BestScoreRecord = {
          studentName: displayName,
          unit: selectedUnit,
          bestPoints: finalScore,
          bestCorrect: correctCount,
          totalQuestions: gameQuestions.length,
          updatedAt: new Date().toISOString(),
        };
        const nextMap = { ...bestScores, [key]: nextRecord };
        setBestScores(nextMap);
        saveBestScores(nextMap);
      }
      setIsNewBest(beatBest);
      setStage('finished');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setCurrentIdx(nextIdx);
    setTimeLeft(QUESTION_TIME_SECONDS);
    setAnswered(false);
    answeredRef.current = false;
    setChosenIndex(null);
    setLastFeedback(null);
    questionStartMsRef.current = Date.now();
  };

  const lockAnswer = (optionIdx: number | null, timedOut: boolean) => {
    if (answeredRef.current || !currentQuestion) return;
    answeredRef.current = true;
    setAnswered(true);
    setChosenIndex(optionIdx);

    const elapsedSeconds = Math.min(
      QUESTION_TIME_SECONDS,
      Math.max(0, (Date.now() - questionStartMsRef.current) / 1000)
    );
    const isCorrect =
      !timedOut && optionIdx !== null && optionIdx === currentQuestion.answer;

    let pointsEarned = 0;
    let fastBonus = false;
    let streakBonus = false;
    const nextStreak = isCorrect ? streak + 1 : 0;

    if (isCorrect) {
      pointsEarned = 10;
      if (elapsedSeconds < 10) {
        pointsEarned += 5;
        fastBonus = true;
      }
      if (nextStreak > 0 && nextStreak % 3 === 0) {
        pointsEarned += 5;
        streakBonus = true;
      }
    }

    const nextScore = score + pointsEarned;
    setStreak(nextStreak);
    setScore(nextScore);
    setLastFeedback({
      isCorrect,
      timedOut,
      pointsEarned,
      fastBonus,
      streakBonus,
    });

    const record: GameAnswerRecord = {
      item: currentQuestion,
      selectedIndex: optionIdx,
      isCorrect,
      elapsedSeconds,
      pointsEarned,
      fastBonus,
      streakBonus,
    };
    const nextLog = [...answersLog, record];
    setAnswersLog(nextLog);

    clearAutoNext();
    autoNextTimerRef.current = window.setTimeout(() => {
      advanceToNext(nextLog, nextScore);
    }, AUTO_NEXT_DELAY_MS);
  };

  // 20-second countdown timer per question
  useEffect(() => {
    if (stage !== 'playing' || answered || !currentQuestion) return;

    const timerId = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timerId);
          // Trigger timeout on next microtask so React finishes state cleanly
          window.setTimeout(() => lockAnswer(null, true), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [stage, answered, currentIdx, currentQuestion]);

  const startCompetition = () => {
    if (questionPool.length === 0) return;
    clearAutoNext();
    const picked = shuffleArray(questionPool).slice(0, MAX_QUESTIONS_PER_GAME);
    setGameQuestions(picked);
    setCurrentIdx(0);
    setScore(0);
    setStreak(0);
    setTimeLeft(QUESTION_TIME_SECONDS);
    setAnswered(false);
    answeredRef.current = false;
    setChosenIndex(null);
    setLastFeedback(null);
    setAnswersLog([]);
    setIsNewBest(false);
    questionStartMsRef.current = Date.now();
    setStage('playing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const correctTotal = answersLog.filter((a) => a.isCorrect).length;
  const accuracyOutOf100 =
    gameQuestions.length > 0
      ? Math.round((correctTotal / gameQuestions.length) * 100)
      : 0;
  const rating = getStarRating(correctTotal, gameQuestions.length);

  return (
    <div dir="rtl" className="min-h-[100dvh] bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 pt-safe">
        <div className="mx-auto max-w-4xl px-4 h-16 flex items-center justify-between gap-3">
          <BrandMark compact onClick={onExitToRole} />
          <button
            type="button"
            onClick={() => {
              clearAutoNext();
              onExitToRole();
            }}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-100 shrink-0"
          >
            <Home className="h-4 w-4" />
            <span>الرئيسية</span>
          </button>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-8">
        {/* STAGE 1: SETUP */}
        {stage === 'setup' && (
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
            <div className="text-center space-y-2">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-sm">
                <Trophy className="h-9 w-9" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                مسابقات المراجعة
              </h1>
              <p className="text-base text-slate-600">
                {toAr(10)} أسئلة عشوائية · مؤقت {toAr(20)} ثانية · نقاط ومكافأة سرعة ونجوم
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="comp-student-name"
                  className="block text-sm font-bold text-slate-800 mb-1.5"
                >
                  اسم الطالب (اختياري)
                </label>
                <input
                  id="comp-student-name"
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="اكتب اسمك لحفظ أفضل نتيجة"
                  className="w-full min-h-[50px] rounded-xl border-2 border-slate-300 bg-slate-50 px-4 text-base font-bold text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="comp-grade"
                    className="block text-sm font-bold text-slate-800 mb-1.5"
                  >
                    الصف
                  </label>
                  <select
                    id="comp-grade"
                    value={grade}
                    onChange={(e) => {
                      setGrade(e.target.value as CurriculumGrade);
                      setSelectedLesson('__all__');
                    }}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-base font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <optgroup label={STAGE_LABELS.primary}>
                      <option value="3ib">{GRADE_LABELS['3ib']}</option>
                      <option value="4ib">{GRADE_LABELS['4ib']}</option>
                      <option value="5ib">{GRADE_LABELS['5ib']}</option>
                      <option value="6ib">{GRADE_LABELS['6ib']}</option>
                    </optgroup>
                    <optgroup label={STAGE_LABELS.middle}>
                      <option value="1m">{GRADE_LABELS['1m']}</option>
                      <option value="2m">{GRADE_LABELS['2m']}</option>
                      <option value="3m">{GRADE_LABELS['3m']}</option>
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="comp-semester"
                    className="block text-sm font-bold text-slate-800 mb-1.5"
                  >
                    الفصل الدراسي
                  </label>
                  <select
                    id="comp-semester"
                    value={semester}
                    onChange={(e) => {
                      setSemester(Number(e.target.value) as CurriculumSemester);
                      setSelectedLesson('__all__');
                    }}
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-base font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value={1}>{SEMESTER_LABELS[1]}</option>
                    <option value={2}>{SEMESTER_LABELS[2]}</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="comp-subject"
                  className="block text-sm font-bold text-slate-800 mb-1.5"
                >
                  المادة
                </label>
                <select
                  id="comp-subject"
                  value={selectedSubject}
                  onChange={(e) => {
                    setSelectedSubject(e.target.value);
                    setSelectedLesson('__all__');
                  }}
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-base font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {availableSubjects.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="comp-unit"
                  className="block text-sm font-bold text-slate-800 mb-1.5"
                >
                  الوحدة
                </label>
                <select
                  id="comp-unit"
                  value={selectedUnit}
                  onChange={(e) => {
                    setSelectedUnit(e.target.value);
                    setSelectedLesson('__all__');
                  }}
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-base font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {availableUnits.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="comp-lesson"
                  className="block text-sm font-bold text-slate-800 mb-1.5"
                >
                  الدرس
                </label>
                <select
                  id="comp-lesson"
                  value={selectedLesson}
                  onChange={(e) => setSelectedLesson(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-base font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="__all__">كل دروس الوحدة</option>
                  {availableLessons.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Pool count & best score banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-blue-50 border border-blue-200 px-4 py-3 text-sm font-bold text-blue-900">
              <span className="tabular-nums">
                الأسئلة المتاحة: {toAr(questionPool.length)} (سيتم اختيار{' '}
                {toAr(Math.min(MAX_QUESTIONS_PER_GAME, questionPool.length))}{' '}
                عشوائياً)
              </span>
              {currentBestRecord && (
                <span className="inline-flex items-center gap-1.5 text-amber-800 bg-amber-100 px-3 py-1 rounded-lg tabular-nums">
                  <Trophy className="h-4 w-4 text-amber-600" />
                  أفضل نتيجة: {toAr(currentBestRecord.bestPoints)} نقطة (
                  {toAr(currentBestRecord.bestCorrect)}/
                  {toAr(currentBestRecord.totalQuestions)})
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={questionPool.length === 0}
              onClick={startCompetition}
              className="w-full min-h-[58px] rounded-2xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xl font-extrabold shadow-sm flex items-center justify-center gap-2.5 transition-colors"
            >
              <Play className="h-6 w-6 fill-white" />
              <span>ابدأ المسابقة</span>
            </button>
          </div>
        )}

        {/* STAGE 2: PLAYING */}
        {stage === 'playing' && currentQuestion && (
          <div className="space-y-5">
            {/* Score + Progress + Streak Header */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm sm:text-base font-extrabold">
                <span className="text-slate-900 tabular-nums">
                  السؤال {toAr(currentIdx + 1)} من {toAr(gameQuestions.length)}
                </span>
                <div className="flex items-center gap-2">
                  {streak >= 2 && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-orange-100 text-orange-800 px-2.5 py-1 text-xs sm:text-sm font-extrabold tabular-nums">
                      <Flame className="h-4 w-4 text-orange-600" />
                      {toAr(streak)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 px-3 py-1 tabular-nums">
                    <Trophy className="h-4 w-4 text-amber-500" />
                    النقاط: {toAr(score)}
                  </span>
                </div>
              </div>

              {/* Overall Question Progress Bar */}
              <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-blue-700 transition-all duration-300"
                  style={{
                    width: `${((currentIdx + (answered ? 1 : 0)) / gameQuestions.length) * 100}%`,
                  }}
                />
              </div>

              {/* 20s Countdown Timer */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
                  <span
                    className={`inline-flex items-center gap-1.5 tabular-nums ${
                      timeLeft <= 5
                        ? 'text-red-600'
                        : timeLeft <= 10
                        ? 'text-amber-700'
                        : 'text-slate-600'
                    }`}
                  >
                    <Clock className="h-4 w-4" />
                    الوقت المتبقي: {toAr(timeLeft)} ثانية
                  </span>
                  {!answered && timeLeft > 10 && (
                    <span className="inline-flex items-center gap-1 text-emerald-700 text-xs">
                      <Zap className="h-3.5 w-3.5" />
                      أجب بسرعة لمكافأة +{toAr(5)}!
                    </span>
                  )}
                </div>
                <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      timeLeft <= 5
                        ? 'bg-red-600'
                        : timeLeft <= 10
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{
                      width: `${(timeLeft / QUESTION_TIME_SECONDS) * 100}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Question Card */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
              <div className="text-xs sm:text-sm font-bold text-blue-700">
                {currentQuestion.lesson}
              </div>

              <h2
                dir="auto"
                className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-relaxed"
              >
                {currentQuestion.question}
              </h2>

              {/* Options */}
              {currentQuestion.type === 'tf' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {(currentQuestion.options.length === 2
                    ? currentQuestion.options
                    : ['صح', 'خطأ']
                  ).map((label, optIdx) => {
                    const isCorrectOpt = optIdx === currentQuestion.answer;
                    const isChosen = optIdx === chosenIndex;
                    let cls =
                      'border-slate-200 bg-slate-50 text-slate-900 hover:border-blue-600 hover:bg-blue-50';
                    if (answered) {
                      if (isCorrectOpt) {
                        cls =
                          'border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-200';
                      } else if (isChosen) {
                        cls = 'border-red-600 bg-red-50 text-red-900';
                      } else {
                        cls = 'border-slate-200 bg-slate-50 text-slate-400';
                      }
                    }
                    return (
                      <button
                        key={label}
                        type="button"
                        disabled={answered}
                        onClick={() => lockAnswer(optIdx, false)}
                        className={`min-h-[68px] rounded-2xl border-2 px-6 text-xl font-extrabold flex items-center justify-center gap-3 transition-all ${cls}`}
                      >
                        {answered && isCorrectOpt && (
                          <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
                        )}
                        {answered && isChosen && !isCorrectOpt && (
                          <XCircle className="h-6 w-6 text-red-600 shrink-0" />
                        )}
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {currentQuestion.options.map((opt, optIdx) => {
                    const isCorrectOpt = optIdx === currentQuestion.answer;
                    const isChosen = optIdx === chosenIndex;
                    let cls =
                      'border-slate-200 bg-slate-50 text-slate-900 hover:border-blue-600 hover:bg-blue-50';
                    if (answered) {
                      if (isCorrectOpt) {
                        cls =
                          'border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-200';
                      } else if (isChosen) {
                        cls = 'border-red-600 bg-red-50 text-red-900';
                      } else {
                        cls = 'border-slate-200 bg-slate-50 text-slate-400';
                      }
                    }
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={answered}
                        onClick={() => lockAnswer(optIdx, false)}
                        className={`min-h-[60px] rounded-2xl border-2 px-5 py-3.5 text-right text-base sm:text-lg font-bold flex items-center gap-3 transition-all ${cls}`}
                      >
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-xl text-sm font-extrabold shrink-0 ${
                            answered && isCorrectOpt
                              ? 'bg-emerald-600 text-white'
                              : answered && isChosen
                              ? 'bg-red-600 text-white'
                              : 'bg-white border border-slate-300 text-slate-700'
                          }`}
                        >
                          {getOptionLetterArabic(optIdx)}
                        </span>
                        <span dir="auto" className="flex-1 leading-snug">
                          {opt}
                        </span>
                        {answered && isCorrectOpt && (
                          <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
                        )}
                        {answered && isChosen && !isCorrectOpt && (
                          <XCircle className="h-6 w-6 text-red-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Feedback Banner + Manual Next Button */}
              {answered && lastFeedback && (
                <div
                  className={`rounded-2xl border-2 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    lastFeedback.isCorrect
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                      : 'border-red-300 bg-red-50 text-red-950'
                  }`}
                >
                  <div className="space-y-1">
                    {lastFeedback.isCorrect ? (
                      <>
                        <div className="text-lg font-extrabold flex flex-wrap items-center gap-2">
                          <span>أحسنت!</span>
                          <span className="rounded-lg bg-emerald-600 text-white px-2.5 py-0.5 text-sm tabular-nums">
                            +{toAr(10)} نقاط
                          </span>
                          {lastFeedback.fastBonus && (
                            <span className="rounded-lg bg-blue-700 text-white px-2.5 py-0.5 text-sm tabular-nums">
                              +{toAr(5)} نقاط إضافية
                            </span>
                          )}
                        </div>
                        {lastFeedback.streakBonus && (
                          <div className="text-base font-extrabold text-orange-700">
                            🔥 سلسلة رائعة! +{toAr(5)}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="text-base sm:text-lg font-extrabold">
                          {lastFeedback.timedOut
                            ? 'انتهى الوقت!'
                            : 'إجابة غير صحيحة'}
                        </div>
                        <div className="text-sm sm:text-base font-bold text-emerald-800">
                          الإجابة الصحيحة هي:{' '}
                          {currentQuestion.options[currentQuestion.answer]}
                        </div>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => advanceToNext(answersLog, score)}
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl bg-blue-700 hover:bg-blue-800 px-6 text-base font-bold text-white shrink-0"
                  >
                    <span>
                      {currentIdx + 1 >= gameQuestions.length
                        ? 'عرض النتيجة'
                        : 'التالي'}
                    </span>
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STAGE 3: FINISHED */}
        {stage === 'finished' && (
          <div className="rounded-3xl border border-slate-200 bg-white p-7 sm:p-10 shadow-sm text-center space-y-6">
            <div className="flex items-center justify-center gap-2">
              {[0, 1, 2].map((i) => (
                <Star
                  key={i}
                  className={`h-12 w-12 sm:h-14 sm:w-14 ${
                    i < rating.stars
                      ? 'text-amber-500 fill-amber-400'
                      : 'text-slate-200 fill-slate-100'
                  }`}
                />
              ))}
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900">
                {rating.stars > 0 ? `${'⭐'.repeat(rating.stars)} ` : ''}
                {rating.label}
              </h1>
              {studentName.trim() && (
                <p className="text-lg font-bold text-blue-700">
                  {studentName.trim()}
                </p>
              )}
              {isNewBest && (
                <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 px-4 py-1.5 text-sm font-extrabold">
                  <Trophy className="h-4 w-4 text-amber-600" />
                  <span>أفضل نتيجة جديدة محفوظة!</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 max-w-xl mx-auto">
              <div className="rounded-2xl bg-blue-50 border border-blue-200 p-4">
                <div className="text-xs font-bold text-blue-800">
                  النتيجة النهائية
                </div>
                <div className="mt-1 text-3xl font-extrabold text-blue-700 tabular-nums">
                  {toAr(accuracyOutOf100)} / {toAr(100)}
                </div>
              </div>
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
                <div className="text-xs font-bold text-emerald-800">
                  الإجابات الصحيحة
                </div>
                <div className="mt-1 text-3xl font-extrabold text-emerald-700 tabular-nums">
                  {toAr(correctTotal)} من {toAr(gameQuestions.length)}
                </div>
              </div>
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4">
                <div className="text-xs font-bold text-amber-800">
                  إجمالي النقاط
                </div>
                <div className="mt-1 text-3xl font-extrabold text-amber-700 tabular-nums">
                  {toAr(score)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <button
                type="button"
                onClick={startCompetition}
                className="min-h-[54px] rounded-2xl bg-blue-700 hover:bg-blue-800 text-white text-base font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw className="h-5 w-5" />
                <span>العب مرة ثانية</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStage('review');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="min-h-[54px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-base font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <ListChecks className="h-5 w-5" />
                <span>مراجعة الإجابات الصحيحة</span>
              </button>
              <button
                type="button"
                onClick={onExitToRole}
                className="min-h-[54px] rounded-2xl border-2 border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-base font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Home className="h-5 w-5" />
                <span>الرئيسية</span>
              </button>
            </div>
          </div>
        )}

        {/* STAGE 4: REVIEW ALL QUESTIONS */}
        {stage === 'review' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStage('finished')}
                className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                <ArrowRight className="h-4 w-4" />
                <span>العودة للنتيجة</span>
              </button>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                مراجعة الإجابات ({toAr(correctTotal)}/{toAr(answersLog.length)})
              </h1>
            </div>

            <div className="space-y-3.5">
              {answersLog.map((rec, idx) => {
                const correctText = rec.item.options[rec.item.answer] ?? '';
                const studentText =
                  rec.selectedIndex !== null
                    ? rec.item.options[rec.selectedIndex] ?? ''
                    : 'انتهى الوقت بدون إجابة';
                return (
                  <div
                    key={idx}
                    className={`rounded-2xl border-2 bg-white p-5 space-y-2.5 ${
                      rec.isCorrect ? 'border-emerald-300' : 'border-red-300'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`inline-flex h-8 min-w-8 px-2 items-center justify-center rounded-lg text-sm font-extrabold tabular-nums shrink-0 ${
                          rec.isCorrect
                            ? 'bg-emerald-600 text-white'
                            : 'bg-red-600 text-white'
                        }`}
                      >
                        {toAr(idx + 1)}
                      </span>
                      <p className="text-base sm:text-lg font-bold text-slate-900 leading-relaxed flex-1">
                        {rec.item.question}
                      </p>
                    </div>

                    <div className="pr-11 space-y-1.5 text-sm sm:text-base">
                      <div
                        className={`font-bold flex items-center gap-1.5 ${
                          rec.isCorrect ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {rec.isCorrect ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                        ) : (
                          <XCircle className="h-4 w-4 shrink-0" />
                        )}
                        <span>إجابتك: {studentText}</span>
                      </div>

                      {!rec.isCorrect && (
                        <div className="font-bold text-emerald-700 flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>الإجابة الصحيحة: {correctText}</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <button
                type="button"
                onClick={startCompetition}
                className="min-h-[52px] rounded-2xl bg-blue-700 hover:bg-blue-800 text-white text-base font-bold flex items-center justify-center gap-2"
              >
                <RotateCcw className="h-5 w-5" />
                <span>العب مرة ثانية</span>
              </button>
              <button
                type="button"
                onClick={() => setStage('setup')}
                className="min-h-[52px] rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-base font-bold flex items-center justify-center gap-2"
              >
                <Trophy className="h-5 w-5" />
                <span>وحدة أخرى</span>
              </button>
              <button
                type="button"
                onClick={onExitToRole}
                className="min-h-[52px] rounded-2xl border-2 border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-base font-bold flex items-center justify-center gap-2"
              >
                <Home className="h-5 w-5" />
                <span>الرئيسية</span>
              </button>
            </div>
          </div>
        )}
      </main>

      <DeveloperFooter variant="compact" />
    </div>
  );
}
