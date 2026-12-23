import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Eye,
  EyeOff,
  FileText,
  Lightbulb,
  Printer,
  Send,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { Classroom, Homework, Question } from '../types';
import {
  createId,
  getOptionLetterArabic,
  normalizeClassCode,
  toAr,
} from '../lib/arabic';
import {
  BANK,
  CurriculumBankItem,
  CurriculumGrade,
  CurriculumSemester,
  CurriculumStage,
  getBankTypeLabel,
  getItemStage,
  GRADE_LABELS,
  REVIEW_UNIT_NAME,
  SEMESTER_LABELS,
  STAGE_LABELS,
} from '../lib/bank';

interface IndexedBankItem {
  key: string;
  item: CurriculumBankItem;
}

function generateFourDigitCode(existingCodes: string[]): string {
  const used = new Set(existingCodes.map((c) => normalizeClassCode(c)));
  for (let i = 0; i < 100; i++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!used.has(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

function bankItemToHomeworkQuestion(item: CurriculumBankItem): Question {
  if (item.type === 'mcq') {
    return {
      id: createId('q'),
      type: 'mcq',
      text: item.question,
      options: [...item.options],
      correctIndex: item.answer >= 0 && item.answer < 4 ? item.answer : 0,
      ...(item.answer_text ? { explanation: item.answer_text } : {}),
      source: 'bank',
    };
  }
  if (item.type === 'tf') {
    return {
      id: createId('q'),
      type: 'true_false',
      text: item.question,
      options:
        item.options && item.options.length === 2
          ? [...item.options]
          : ['صح', 'خطأ'],
      correctIndex: item.answer === 1 ? 1 : 0,
      ...(item.answer_text ? { explanation: item.answer_text } : {}),
      source: 'bank',
    };
  }
  const prefix =
    item.type === 'scenario'
      ? item.subject === 'الرياضيات' || item.subject === 'العلوم'
        ? 'مسألة تطبيقية — '
        : 'موقف تطبيقي — '
      : 'سؤال مقالي — ';
  return {
    id: createId('q'),
    type: 'short_answer',
    text: item.question,
    options: [],
    correctIndex: 0,
    answerText: item.answer_text ?? '',
    acceptedAnswers: [],
    ...(item.answer_text
      ? { explanation: `${prefix}الإجابة النموذجية: ${item.answer_text}` }
      : {}),
    source: 'bank',
  };
}

export function CurriculumBankView({
  classes,
  onQuickCreateHomework,
  onOpenInBuilder,
  onOpenHomeworkDetail,
  onNotify,
}: {
  classes: Classroom[];
  onQuickCreateHomework: (payload: {
    homework: Homework;
    newClass?: Classroom;
  }) => void;
  onOpenInBuilder: (draft: {
    title: string;
    subject: string;
    questions: Question[];
  }) => void;
  onOpenHomeworkDetail: (homeworkId: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const indexedBank = useMemo<IndexedBankItem[]>(
    () =>
      BANK.map((item, idx) => ({
        key: `${item.grade}_${item.semester}_${idx}`,
        item,
      })),
    []
  );

  // Available stages & grades derived from BANK (keeps الابتدائي and المتوسط cleanly separated)
  const availableStages = useMemo(
    () =>
      (['primary', 'middle'] as CurriculumStage[]).filter((st) =>
        BANK.some((i) => getItemStage(i) === st)
      ),
    []
  );

  const [stage, setStage] = useState<CurriculumStage>('middle');

  const availableGrades = useMemo(
    () =>
      [
        ...new Set(
          BANK.filter((i) => getItemStage(i) === stage).map((i) => i.grade)
        ),
      ] as CurriculumGrade[],
    [stage]
  );

  const [grade, setGrade] = useState<CurriculumGrade>(availableGrades[0] ?? '1m');

  useEffect(() => {
    if (availableGrades.length > 0 && !availableGrades.includes(grade)) {
      setGrade(availableGrades[0]);
    }
  }, [availableGrades, grade]);

  const availableSemesters = useMemo(() => {
    const list = BANK.filter((i) => i.grade === grade).map((i) => i.semester);
    return [...new Set(list)].sort((a, b) => a - b) as CurriculumSemester[];
  }, [grade]);

  const [semester, setSemester] = useState<CurriculumSemester>(
    availableSemesters[0] ?? 1
  );

  useEffect(() => {
    if (!availableSemesters.includes(semester)) {
      setSemester(availableSemesters[0] ?? 1);
    }
  }, [availableSemesters, semester]);

  const availableSubjects = useMemo(
    () => [
      ...new Set(
        BANK.filter((i) => i.grade === grade && i.semester === semester).map(
          (i) => i.subject
        )
      ),
    ],
    [grade, semester]
  );

  const [subject, setSubject] = useState<string>(availableSubjects[0] ?? '');

  useEffect(() => {
    if (availableSubjects.length > 0 && !availableSubjects.includes(subject)) {
      setSubject(availableSubjects[0]);
    }
  }, [availableSubjects, subject]);

  const availableUnits = useMemo(
    () => [
      ...new Set(
        BANK.filter(
          (i) =>
            i.grade === grade &&
            i.semester === semester &&
            i.subject === subject
        ).map((i) => i.unit)
      ),
    ],
    [grade, semester, subject]
  );

  const [unit, setUnit] = useState<string>(availableUnits[0] ?? '');

  useEffect(() => {
    if (availableUnits.length > 0 && !availableUnits.includes(unit)) {
      setUnit(availableUnits[0]);
    }
  }, [availableUnits, unit]);

  const availableLessons = useMemo(
    () => [
      ...new Set(
        BANK.filter(
          (i) =>
            i.grade === grade &&
            i.semester === semester &&
            i.subject === subject &&
            i.unit === unit
        ).map((i) => i.lesson)
      ),
    ],
    [grade, semester, subject, unit]
  );

  const [lesson, setLesson] = useState<string>(availableLessons[0] ?? '');

  useEffect(() => {
    if (availableLessons.length > 0 && !availableLessons.includes(lesson)) {
      setLesson(availableLessons[0]);
    }
  }, [availableLessons, lesson]);

  const lessonItems = useMemo(
    () =>
      indexedBank.filter(
        ({ item }) =>
          item.grade === grade &&
          item.semester === semester &&
          item.subject === subject &&
          item.unit === unit &&
          item.lesson === lesson
      ),
    [indexedBank, grade, semester, subject, unit, lesson]
  );

  const lessonMeta = lessonItems[0]?.item ?? null;
  const isReviewLesson = unit === REVIEW_UNIT_NAME;

  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [showAnswers, setShowAnswers] = useState<boolean>(true);
  const [hwTitle, setHwTitle] = useState<string>('');
  const [classNameInput, setClassNameInput] = useState<string>(
    classes[0]?.name ?? ''
  );
  const [classCodeInput, setClassCodeInput] = useState<string>('');
  const [createdSummary, setCreatedSummary] = useState<{
    homeworkId: string;
    title: string;
    subject: string;
    className: string;
    classCode: string;
    questionsCount: number;
    lessonMeta: CurriculumBankItem | null;
    items: CurriculumBankItem[];
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Keep default suggested title synced when changing lesson
  useEffect(() => {
    if (lesson && subject) {
      setHwTitle(
        isReviewLesson
          ? `مراجعة شاملة - ${subject}`
          : `واجب ${subject} - ${lesson}`
      );
      setSelectedKeys([]);
    }
  }, [grade, semester, subject, unit, lesson, isReviewLesson]);

  // If teacher selects an existing class name, clear code override notice smoothly
  const matchedExistingClass = useMemo(
    () =>
      classes.find(
        (c) => c.name.trim().toLowerCase() === classNameInput.trim().toLowerCase()
      ) ?? null,
    [classes, classNameInput]
  );

  const selectedSet = useMemo(() => new Set(selectedKeys), [selectedKeys]);
  const allLessonSelected =
    lessonItems.length > 0 &&
    lessonItems.every((x) => selectedSet.has(x.key));

  const toggleKey = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleSelectAll = () => {
    if (allLessonSelected) {
      setSelectedKeys([]);
    } else {
      setSelectedKeys(lessonItems.map((x) => x.key));
    }
  };

  /** Picks 4 MCQ + 3 TF + 2 Essay + 1 Scenario (or up to 10 evenly across review questions). */
  const handleAutoSelect10 = () => {
    if (lessonItems.length === 0) return;

    const mcqs = lessonItems.filter((x) => x.item.type === 'mcq');
    const tfs = lessonItems.filter((x) => x.item.type === 'tf');
    const essays = lessonItems.filter((x) => x.item.type === 'essay');
    const scenarios = lessonItems.filter((x) => x.item.type === 'scenario');

    const picked: IndexedBankItem[] = [
      ...mcqs.slice(0, 4),
      ...tfs.slice(0, 3),
      ...essays.slice(0, 2),
      ...scenarios.slice(0, 1),
    ];

    if (picked.length < 10) {
      const used = new Set(picked.map((p) => p.key));
      for (const candidate of lessonItems) {
        if (picked.length >= 10) break;
        if (!used.has(candidate.key)) {
          picked.push(candidate);
          used.add(candidate.key);
        }
      }
    }

    setSelectedKeys(picked.map((p) => p.key));
    const mcqPicked = picked.filter((p) => p.item.type === 'mcq').length;
    const tfPicked = picked.filter((p) => p.item.type === 'tf').length;
    const essayPicked = picked.filter((p) => p.item.type === 'essay').length;
    const scenarioPicked = picked.filter((p) => p.item.type === 'scenario').length;
    const parts = [
      mcqPicked > 0 ? `${toAr(mcqPicked)} اختيار متعدد` : '',
      tfPicked > 0 ? `${toAr(tfPicked)} صح/خطأ` : '',
      essayPicked > 0 ? `${toAr(essayPicked)} مقالي` : '',
      scenarioPicked > 0 ? `${toAr(scenarioPicked)} تطبيقي` : '',
    ].filter(Boolean);
    onNotify(
      `تم اختيار ${toAr(picked.length)} أسئلة تلقائياً (${parts.join(' · ')}).`,
      'success'
    );
  };

  const getChosenItems = (): CurriculumBankItem[] =>
    lessonItems.filter((x) => selectedSet.has(x.key)).map((x) => x.item);

  const handleCreateHomework = () => {
    const chosen = getChosenItems();
    if (chosen.length === 0) {
      onNotify(
        'اختر سؤالاً واحداً على الأقل أو اضغط «اختيار تلقائي ١٠ أسئلة».',
        'info'
      );
      return;
    }

    const finalTitle =
      hwTitle.trim() || `واجب ${subject} - ${lesson}`;
    const trimmedClassName = classNameInput.trim() || `${GRADE_LABELS[grade]} - ١`;

    const existingClass = classes.find(
      (c) => c.name.trim().toLowerCase() === trimmedClassName.toLowerCase()
    );

    const typedCode = normalizeClassCode(classCodeInput);
    const finalCode =
      existingClass && !typedCode
        ? existingClass.code
        : typedCode || generateFourDigitCode(classes.map((c) => c.code));

    const now = new Date().toISOString();
    const deadline = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();

    let targetClass: Classroom;
    let newClassToCreate: Classroom | undefined;

    if (existingClass) {
      targetClass = existingClass;
    } else {
      targetClass = {
        id: createId('cls'),
        name: trimmedClassName,
        code: finalCode,
        students: [],
        createdAt: now,
      };
      newClassToCreate = targetClass;
    }

    const hw: Homework = {
      id: createId('hw'),
      classId: targetClass.id,
      title: finalTitle,
      subject,
      startAt: now,
      deadlineAt: deadline,
      performanceGrade: 10,
      status: 'published',
      questions: chosen.map(bankItemToHomeworkQuestion),
      createdAt: now,
      updatedAt: now,
    };

    onQuickCreateHomework({
      homework: hw,
      newClass: newClassToCreate,
    });

    setCreatedSummary({
      homeworkId: hw.id,
      title: finalTitle,
      subject,
      className: targetClass.name,
      classCode: targetClass.code,
      questionsCount: chosen.length,
      lessonMeta,
      items: chosen,
    });
    setCopied(false);
    onNotify(
      `تم إنشاء الواجب وحفظه برمز الفصل: ${targetClass.code}`,
      'success'
    );
  };

  const handleOpenInBuilder = () => {
    const chosen = getChosenItems();
    if (chosen.length === 0) {
      onNotify(
        'اختر سؤالاً واحداً على الأقل أو اضغط «اختيار تلقائي ١٠ أسئلة».',
        'info'
      );
      return;
    }
    onOpenInBuilder({
      title: hwTitle.trim() || `واجب ${subject} - ${lesson}`,
      subject,
      questions: chosen.map(bankItemToHomeworkQuestion),
    });
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      onNotify(`تم نسخ رمز الفصل: ${code}`, 'success');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onNotify(`رمز الفصل: ${code}`, 'info');
    }
  };

  const handlePrintWorksheet = () => {
    window.print();
  };

  const currentTotalCount = BANK.filter(
    (i) => i.grade === grade && i.semester === semester
  ).length;

  const currentLessonsCount = useMemo(
    () =>
      new Set(
        BANK.filter((i) => i.grade === grade && i.semester === semester).map(
          (i) => `${i.subject}||${i.unit}||${i.lesson}`
        )
      ).size,
    [grade, semester]
  );

  const isEnglish =
    subject.includes('الإنجليزية') || subject.toLowerCase().includes('english');

  return (
    <div className="space-y-6 pb-16">
      {/* Screen Header (hidden on print) */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-700 text-white shrink-0">
            <Database className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              بنك الأسئلة{subject ? ` — ${subject}` : ''}
            </h2>
            <p className="mt-0.5 text-sm sm:text-base text-slate-600 tabular-nums">
              {STAGE_LABELS[stage]} · {GRADE_LABELS[grade]} · {SEMESTER_LABELS[semester]} ·{' '}
              {toAr(currentLessonsCount)} درساً · {toAr(currentTotalCount)} سؤالاً
              (اختيار من متعدد وصح/خطأ)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAnswers((p) => !p)}
          className={`inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl text-sm font-bold border transition-colors self-start lg:self-auto ${
            showAnswers
              ? 'border-blue-200 bg-blue-50 text-blue-800'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          {showAnswers ? (
            <>
              <EyeOff className="h-4 w-4" />
              <span>إخفاء مفتاح الإجابة</span>
            </>
          ) : (
            <>
              <Eye className="h-4 w-4" />
              <span>إظهار مفتاح الإجابة</span>
            </>
          )}
        </button>
      </div>

      {/* Cascading Hierarchical Filters: Stage > Grade > Semester > Subject > Unit > Lesson */}
      <section className="no-print rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {/* 1. Stage */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              ١. المرحلة الدراسية
            </label>
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value as CurriculumStage)}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {availableStages.map((st) => (
                <option key={st} value={st}>
                  {STAGE_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Grade */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              ٢. الصف الدراسي
            </label>
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value as CurriculumGrade)}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {availableGrades.map((g) => (
                <option key={g} value={g}>
                  {GRADE_LABELS[g]}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Semester */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              ٣. الفصل الدراسي
            </label>
            <select
              value={semester}
              onChange={(e) =>
                setSemester(Number(e.target.value) as CurriculumSemester)
              }
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {availableSemesters.map((s) => (
                <option key={s} value={s}>
                  {SEMESTER_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Subject */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              ٤. المادة
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {availableSubjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          {/* 5. Unit */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              ٥. الوحدة / القسم
            </label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {availableUnits.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          {/* 6. Lesson */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              ٦. الدرس
            </label>
            <select
              value={lesson}
              onChange={(e) => setLesson(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {availableLessons.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick subject chips strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {availableSubjects.map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => setSubject(sub)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                subject === sub
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      </section>

      {/* Lesson Header (shows Text/Meanings/Summary only when present in bank item) */}
      {lessonMeta && (
        <section className="rounded-2xl border border-blue-200 bg-gradient-to-l from-blue-50/80 to-white p-5 sm:p-6 space-y-4">
          <div
            className={`flex flex-wrap items-center justify-between gap-2 ${
              lessonMeta.text || lessonMeta.means || lessonMeta.summary
                ? 'pb-3 border-b border-blue-100'
                : ''
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white shrink-0">
                <BookOpen className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-blue-700">
                  {subject} · {unit}
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  {lesson}
                </h3>
              </div>
            </div>
            <span className="text-xs font-bold text-blue-800 bg-blue-100 px-3 py-1 rounded-full tabular-nums">
              {toAr(lessonItems.length)} أسئلة متاحة
            </span>
          </div>

          {(lessonMeta.text || lessonMeta.means || lessonMeta.summary) && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {lessonMeta.text && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-blue-800">
                    <FileText className="h-4 w-4 shrink-0" />
                    <span>النص أو القاعدة</span>
                  </div>
                  <p
                    dir={isEnglish ? 'ltr' : 'rtl'}
                    className="text-sm text-slate-800 leading-relaxed whitespace-pre-line"
                  >
                    {lessonMeta.text}
                  </p>
                </div>
              )}

              {lessonMeta.means && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-800">
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span>
                      {isEnglish
                        ? 'معاني الكلمات والمفردات (Vocabulary)'
                        : 'معاني الكلمات / المصطلحات'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                    {lessonMeta.means}
                  </p>
                </div>
              )}

              {lessonMeta.summary && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-amber-800">
                    <Lightbulb className="h-4 w-4 shrink-0" />
                    <span>ملخص الفوائد</span>
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                    {lessonMeta.summary}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Selection Toolbar + Auto-select 10 */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAutoSelect10}
            className="inline-flex items-center gap-2 min-h-[46px] rounded-xl bg-blue-700 hover:bg-blue-800 px-4 text-sm font-bold text-white shadow-xs transition-colors"
          >
            <Wand2 className="h-4 w-4" />
            <span>اختيار تلقائي {toAr(10)} أسئلة</span>
          </button>

          <button
            type="button"
            onClick={toggleSelectAll}
            className="inline-flex items-center gap-1.5 min-h-[46px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 text-sm font-bold text-slate-800 transition-colors"
          >
            <Check className="h-4 w-4" />
            <span>
              {allLessonSelected ? 'إلغاء التحديد' : 'تحديد كل أسئلة الدرس'}
            </span>
          </button>

          <span className="text-sm font-bold text-blue-800 px-2 tabular-nums">
            المحدد: {toAr(selectedKeys.length)} / {toAr(lessonItems.length)}
          </span>
        </div>

        <button
          type="button"
          onClick={handlePrintWorksheet}
          className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 text-sm font-bold text-slate-700 transition-colors"
        >
          <Printer className="h-4 w-4" />
          <span>طباعة الدرس ومفتاح الإجابة</span>
        </button>
      </div>

      {/* Questions List */}
      <section className="space-y-3">
        {lessonItems.map(({ key, item }, idx) => {
          const isSelected = selectedSet.has(key);
          const typeLabel = getBankTypeLabel(item.type, item.subject);
          const typeClass =
            item.type === 'mcq'
              ? 'bg-blue-50 text-blue-800 border-blue-200'
              : item.type === 'tf'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : item.type === 'essay'
              ? 'bg-purple-50 text-purple-800 border-purple-200'
              : 'bg-amber-50 text-amber-900 border-amber-200';

          return (
            <div
              key={key}
              onClick={() => toggleKey(key)}
              role="checkbox"
              aria-checked={isSelected}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  toggleKey(key);
                }
              }}
              className={`rounded-2xl border-2 p-4 sm:p-5 transition-colors cursor-pointer ${
                isSelected
                  ? 'border-blue-700 bg-blue-50/40'
                  : 'border-slate-200 bg-white hover:border-blue-300'
              }`}
            >
              <div className="flex items-start gap-3">
                {/* Checkbox */}
                <span
                  className={`no-print mt-0.5 flex h-6 w-6 items-center justify-center rounded-lg border-2 shrink-0 transition-colors ${
                    isSelected
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <Check className="h-4 w-4" />}
                </span>

                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-6 min-w-6 px-1.5 items-center justify-center rounded-md bg-slate-900 text-white text-xs font-bold tabular-nums">
                      {toAr(idx + 1)}
                    </span>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${typeClass}`}
                    >
                      {typeLabel}
                    </span>
                  </div>

                  <p
                    dir={isEnglish ? 'ltr' : 'rtl'}
                    className="text-base font-bold text-slate-900 leading-relaxed"
                  >
                    {item.question}
                  </p>

                  {/* MCQ Options */}
                  {item.type === 'mcq' && item.options.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {item.options.map((opt, optIdx) => {
                        const isCorrect = optIdx === item.answer;
                        return (
                          <div
                            key={optIdx}
                            dir={isEnglish ? 'ltr' : 'rtl'}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
                              showAnswers && isCorrect
                                ? 'border-emerald-500 bg-emerald-50 font-bold text-emerald-900'
                                : 'border-slate-200 bg-slate-50 text-slate-700'
                            }`}
                          >
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white border border-slate-200 text-xs font-bold shrink-0">
                              {getOptionLetterArabic(optIdx)}
                            </span>
                            <span className="flex-1">{opt}</span>
                            {showAnswers && isCorrect && (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* True / False pills */}
                  {item.type === 'tf' && (
                    <div className="flex flex-wrap items-center gap-2">
                      {(item.options && item.options.length === 2
                        ? item.options
                        : ['صح', 'خطأ']
                      ).map((label, optIdx) => {
                        const isCorrect = optIdx === item.answer;
                        return (
                          <span
                            key={label}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-sm font-bold ${
                              showAnswers && isCorrect
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                            }`}
                          >
                            {showAnswers && isCorrect && (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            )}
                            {label}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {/* Teacher Answer Key */}
                  {showAnswers && item.answer_text && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-sm text-emerald-950 leading-relaxed">
                      <span className="font-extrabold text-emerald-800">
                        مفتاح الإجابة:{' '}
                      </span>
                      <span dir={isEnglish ? 'ltr' : 'rtl'}>
                        {item.answer_text}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Inline Create Homework Card */}
      <section className="no-print rounded-2xl border-2 border-blue-200 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">
              إنشاء واجب مباشر من الأسئلة المحددة
            </h3>
            <p className="text-sm text-slate-600 tabular-nums">
              عدد الأسئلة المحددة: <strong>{toAr(selectedKeys.length)}</strong> — يُحفظ
              الواجب تلقائياً في المتصفح (localStorage) دون أي خادم أو مفتاح.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1.5">
              عنوان الواجب
            </label>
            <input
              type="text"
              value={hwTitle}
              onChange={(e) => setHwTitle(e.target.value)}
              placeholder="مثال: واجب الرياضيات - القوى والأسس"
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1.5">
              اسم الفصل (اختر أو اكتب فصلاً جديداً)
            </label>
            <input
              type="text"
              list="existing-classes-list"
              value={classNameInput}
              onChange={(e) => {
                setClassNameInput(e.target.value);
                const found = classes.find(
                  (c) =>
                    c.name.trim().toLowerCase() ===
                    e.target.value.trim().toLowerCase()
                );
                if (found) setClassCodeInput(found.code);
              }}
              placeholder="مثال: أول متوسط - أ"
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
            />
            <datalist id="existing-classes-list">
              {classes.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1.5">
              رمز الفصل (توليد تلقائي ٤ أرقام إذا تركته فارغاً)
            </label>
            <input
              type="text"
              dir="ltr"
              value={classCodeInput}
              onChange={(e) => setClassCodeInput(e.target.value)}
              placeholder={
                matchedExistingClass
                  ? matchedExistingClass.code
                  : 'مثال: 4821 (تلقائي)'
              }
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-extrabold tracking-widest text-blue-800 text-center focus:border-blue-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleCreateHomework}
            className="inline-flex items-center justify-center gap-2 min-h-[52px] rounded-xl bg-blue-700 hover:bg-blue-800 px-7 text-base font-extrabold text-white shadow-xs transition-colors"
          >
            <Send className="h-5 w-5" />
            <span>إنشاء الواجب</span>
          </button>

          <button
            type="button"
            onClick={handleOpenInBuilder}
            className="inline-flex items-center justify-center gap-2 min-h-[50px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-5 text-sm font-bold text-slate-800 transition-colors"
          >
            <FileText className="h-4 w-4" />
            <span>فتح في منشئ الواجب (لصور الكتاب أو التعديل)</span>
          </button>
        </div>
      </section>

      {/* Success Modal after Creating Homework: Class Code + Copy + Print */}
      {createdSummary && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 sm:p-7 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 shrink-0">
                  <CheckCircle2 className="h-7 w-7" />
                </span>
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">
                    تم إنشاء الواجب بنجاح!
                  </h3>
                  <p className="text-sm text-slate-600 tabular-nums">
                    {createdSummary.title} · {toAr(createdSummary.questionsCount)}{' '}
                    أسئلة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreatedSummary(null)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/70 p-5 text-center space-y-2">
              <div className="text-sm font-bold text-blue-800">
                رمز الفصل الدراسي ({createdSummary.className})
              </div>
              <div
                dir="ltr"
                className="text-4xl font-extrabold tracking-[0.22em] text-blue-800 tabular-nums select-all"
              >
                {createdSummary.classCode}
              </div>
              <p className="text-xs text-slate-600">
                شارك هذا الرمز مع طلابك للدخول الفوري وحل الواجب.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleCopyCode(createdSummary.classCode)}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="h-5 w-5" />
                    <span>تم النسخ!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-5 w-5" />
                    <span>نسخ رمز الفصل</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setCreatedSummary(null);
                  setTimeout(() => window.print(), 120);
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold transition-colors"
              >
                <Printer className="h-5 w-5" />
                <span>طباعة الواجب والإجابات</span>
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  const id = createdSummary.homeworkId;
                  setCreatedSummary(null);
                  onOpenHomeworkDetail(id);
                }}
                className="text-sm font-bold text-blue-700 hover:underline"
              >
                عرض صفحة الواجب والنتائج ←
              </button>
              <button
                type="button"
                onClick={() => setCreatedSummary(null)}
                className="text-sm font-bold text-slate-500 hover:text-slate-800"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
