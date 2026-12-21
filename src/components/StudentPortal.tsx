import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Clock,
  LogOut,
  Search,
  Star,
  Trophy,
  XCircle,
  Play,
  RotateCcw,
  Images,
} from 'lucide-react';
import { Classroom, Homework, Reminder, Student, Submission } from '../types';
import {
  computeSubmissionResult,
  createId,
  formatArabicDateTime,
  getHomeworkTimeState,
  getOptionLetterArabic,
  normalizeClassCode,
  QUALITY_META,
  sortSubmissionsForLeaderboard,
  toAr,
  toArPercent,
} from '../lib/arabic';
import { BrandMark, ConfirmDialog, QualityBadge } from './UI';
import { LessonPagesViewer } from './LessonPagesViewer';

export function StudentPortal({
  classes,
  homeworks,
  submissions,
  reminders,
  initialSession,
  onSaveSession,
  onUpsertSubmission,
  onExitToRole,
  onNotify,
}: {
  classes: Classroom[];
  homeworks: Homework[];
  submissions: Submission[];
  reminders: Reminder[];
  initialSession?: { classCode: string; studentId: string } | null;
  onSaveSession: (session: { classCode: string; studentId: string } | null) => void;
  onUpsertSubmission: (submission: Submission) => void;
  onExitToRole: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const initialClass = initialSession
    ? classes.find(
        (c) => normalizeClassCode(c.code) === normalizeClassCode(initialSession.classCode)
      ) ?? null
    : null;
  const initialStudent =
    initialClass && initialSession
      ? initialClass.students.find((s) => s.id === initialSession.studentId) ?? null
      : null;

  const [codeInput, setCodeInput] = useState(initialSession?.classCode ?? '');
  const [codeError, setCodeError] = useState('');
  const [selectedClass, setSelectedClass] = useState<Classroom | null>(initialClass);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(initialStudent);
  const [nameSearch, setNameSearch] = useState('');

  const [activeHomeworkId, setActiveHomeworkId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'quiz' | 'result' | 'leaderboard'>('quiz');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [lessonViewerOpen, setLessonViewerOpen] = useState(false);

  const classHomeworks = useMemo(() => {
    if (!selectedClass) return [];
    return homeworks
      .filter((h) => h.classId === selectedClass.id && h.status === 'published')
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [homeworks, selectedClass]);

  const studentReminders = useMemo(() => {
    if (!selectedClass || !selectedStudent) return [];
    return reminders
      .filter(
        (r) =>
          r.classId === selectedClass.id &&
          r.studentIds.includes(selectedStudent.id)
      )
      .filter((r) => {
        // Hide reminders for homeworks the student has already submitted
        const sub = submissions.find(
          (s) =>
            s.homeworkId === r.homeworkId &&
            s.studentId === selectedStudent.id &&
            s.status === 'submitted'
        );
        return !sub;
      })
      .sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime());
  }, [reminders, selectedClass, selectedStudent, submissions]);

  const activeHomework = useMemo(
    () => classHomeworks.find((h) => h.id === activeHomeworkId) ?? null,
    [classHomeworks, activeHomeworkId]
  );

  const activeSubmission = useMemo(() => {
    if (!activeHomework || !selectedStudent) return null;
    return (
      submissions.find(
        (s) =>
          s.homeworkId === activeHomework.id &&
          s.studentId === selectedStudent.id
      ) ?? null
    );
  }, [submissions, activeHomework, selectedStudent]);

  const leaderboardSubs = useMemo(() => {
    if (!activeHomework) return [];
    return sortSubmissionsForLeaderboard(
      submissions.filter(
        (s) => s.homeworkId === activeHomework.id && s.status === 'submitted'
      )
    );
  }, [submissions, activeHomework]);

  const handleFindClass = (e: React.FormEvent) => {
    e.preventDefault();
    setCodeError('');
    const normalized = normalizeClassCode(codeInput);
    if (!normalized) {
      setCodeError('يرجى إدخال رمز الفصل الذي أعطاك إياه المعلم.');
      return;
    }
    const found = classes.find((c) => normalizeClassCode(c.code) === normalized);
    if (!found) {
      setCodeError(
        'لم نعثر على فصل بهذا الرمز. تأكد من كتابة الرمز بشكل صحيح أو جرّب DEMO12.'
      );
      return;
    }
    setSelectedClass(found);
    setSelectedStudent(null);
    setNameSearch('');
  };

  const handlePickStudent = (student: Student) => {
    if (!selectedClass) return;
    setSelectedStudent(student);
    onSaveSession({ classCode: selectedClass.code, studentId: student.id });
    onNotify(`مرحباً يا ${student.name}!`, 'success');
  };

  const handleSwitchStudent = () => {
    setSelectedStudent(null);
    setActiveHomeworkId(null);
    onSaveSession(null);
  };

  const handleChangeClass = () => {
    setSelectedClass(null);
    setSelectedStudent(null);
    setActiveHomeworkId(null);
    onSaveSession(null);
  };

  const openHomework = (hw: Homework) => {
    if (!selectedStudent || !selectedClass) return;
    const existing = submissions.find(
      (s) => s.homeworkId === hw.id && s.studentId === selectedStudent.id
    );
    setActiveHomeworkId(hw.id);
    if (existing?.status === 'submitted') {
      setActiveTab('result');
      setQuestionIndex(0);
    } else {
      const startIdx = Math.min(
        Math.max(0, existing?.currentIndex ?? 0),
        Math.max(0, hw.questions.length - 1)
      );
      setQuestionIndex(startIdx);
      setActiveTab('quiz');
      if (!existing) {
        const now = new Date().toISOString();
        onUpsertSubmission({
          id: createId('sub'),
          homeworkId: hw.id,
          classId: selectedClass.id,
          studentId: selectedStudent.id,
          answers: {},
          currentIndex: 0,
          status: 'in_progress',
          startedAt: now,
          updatedAt: now,
        });
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectAnswer = (questionId: string, optionIdx: number) => {
    if (!activeHomework || !selectedStudent || !selectedClass) return;
    if (activeSubmission?.status === 'submitted') return;

    const now = new Date().toISOString();
    const baseSub: Submission = activeSubmission ?? {
      id: createId('sub'),
      homeworkId: activeHomework.id,
      classId: selectedClass.id,
      studentId: selectedStudent.id,
      answers: {},
      currentIndex: questionIndex,
      status: 'in_progress',
      startedAt: now,
      updatedAt: now,
    };

    const nextAnswers = { ...baseSub.answers, [questionId]: optionIdx };
    onUpsertSubmission({
      ...baseSub,
      answers: nextAnswers,
      currentIndex: questionIndex,
      updatedAt: now,
    });
  };

  const goToQuestion = (nextIdx: number) => {
    if (!activeHomework) return;
    const clamped = Math.max(
      0,
      Math.min(activeHomework.questions.length - 1, nextIdx)
    );
    setQuestionIndex(clamped);
    if (activeSubmission && activeSubmission.status === 'in_progress') {
      onUpsertSubmission({
        ...activeSubmission,
        currentIndex: clamped,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const handleSubmitAttempt = () => {
    if (!activeHomework) return;
    const answeredCount = Object.keys(activeSubmission?.answers ?? {}).length;
    if (answeredCount < activeHomework.questions.length) {
      setConfirmSubmitOpen(true);
      return;
    }
    finalizeSubmission();
  };

  const finalizeSubmission = () => {
    if (!activeHomework || !selectedStudent || !selectedClass) return;
    const answers = activeSubmission?.answers ?? {};
    const computed = computeSubmissionResult(activeHomework, answers);
    const now = new Date().toISOString();

    const finalSub: Submission = {
      id: activeSubmission?.id ?? createId('sub'),
      homeworkId: activeHomework.id,
      classId: selectedClass.id,
      studentId: selectedStudent.id,
      answers,
      currentIndex: activeHomework.questions.length - 1,
      status: 'submitted',
      startedAt: activeSubmission?.startedAt ?? now,
      updatedAt: now,
      submittedAt: now,
      ...computed,
    };
    onUpsertSubmission(finalSub);
    setConfirmSubmitOpen(false);
    setActiveTab('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // SCREEN 1: Enter Class Code
  if (!selectedClass) {
    return (
      <div className="min-h-[100dvh] bg-slate-50 flex flex-col">
        <header className="bg-white border-b border-slate-200 pt-safe">
          <div className="mx-auto max-w-4xl px-4 h-16 flex items-center justify-between">
            <BrandMark compact onClick={onExitToRole} />
            <button
              type="button"
              onClick={onExitToRole}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              <ArrowRight className="h-4 w-4" />
              <span>الرئيسية</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-10">
          <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-7 sm:p-9 shadow-sm text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
              <BookOpen className="h-8 w-8" />
            </div>
            <h1 className="mt-5 text-2xl sm:text-3xl font-extrabold text-slate-900">
              أهلاً بك يا بطل!
            </h1>
            <p className="mt-2 text-base text-slate-600">
              أدخل رمز الفصل الذي أعطاك إياه المعلم لتبدأ حل واجباتك.
            </p>

            <form onSubmit={handleFindClass} className="mt-7 space-y-4">
              <input
                type="text"
                dir="ltr"
                autoFocus
                autoCapitalize="characters"
                autoCorrect="off"
                value={codeInput}
                onChange={(e) => {
                  setCodeInput(e.target.value);
                  if (codeError) setCodeError('');
                }}
                placeholder="DEMO12"
                className="w-full min-h-[60px] rounded-2xl border-2 border-slate-300 bg-slate-50 px-4 text-center text-2xl font-extrabold tracking-[0.2em] text-slate-900 uppercase focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
              />

              {codeError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 text-right"
                >
                  {codeError}
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[56px] rounded-2xl bg-blue-700 text-white text-lg font-bold hover:bg-blue-800 shadow-xs transition-colors"
              >
                دخول إلى الفصل
              </button>
            </form>

            {classes.length > 0 && (
              <div className="mt-6 pt-5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCodeInput(classes[0].code)}
                  className="text-sm font-semibold text-blue-700 hover:underline"
                >
                  استخدم رمز الفصل التجريبي: {classes[0].code}
                </button>
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  // SCREEN 2: Select Student Name
  if (!selectedStudent) {
    const filtered = selectedClass.students.filter((s) =>
      s.name.toLowerCase().includes(nameSearch.trim().toLowerCase())
    );

    return (
      <div className="min-h-[100dvh] bg-slate-50 flex flex-col">
        <header className="bg-white border-b border-slate-200 pt-safe">
          <div className="mx-auto max-w-4xl px-4 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={handleChangeClass}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 shrink-0"
                aria-label="تغيير الفصل"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
              <span className="font-bold text-lg text-slate-900 truncate">
                {selectedClass.name}
              </span>
            </div>
            <span
              dir="ltr"
              className="text-sm font-extrabold tracking-wider text-blue-800 bg-blue-50 border border-blue-200 rounded-lg px-3 py-1 shrink-0"
            >
              {selectedClass.code}
            </span>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-2xl px-4 py-8 space-y-6">
          <div className="text-center">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              اختر اسمك من القائمة
            </h1>
            <p className="mt-1.5 text-base text-slate-600">
              اضغط على اسمك لعرض واجباتك ومتابعة الحل من حيث توقفت.
            </p>
          </div>

          {selectedClass.students.length > 6 && (
            <div className="relative">
              <Search className="h-5 w-5 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={nameSearch}
                onChange={(e) => setNameSearch(e.target.value)}
                placeholder="ابحث عن اسمك..."
                className="w-full min-h-[50px] rounded-2xl border border-slate-300 bg-white pr-12 pl-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
              لا توجد أسماء مطابقة للبحث.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filtered.map((student) => (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => handlePickStudent(student)}
                  className="min-h-[68px] rounded-2xl border border-slate-200 bg-white px-5 py-4 flex items-center justify-between gap-3 text-right hover:border-blue-600 hover:bg-blue-50/40 active:scale-[0.99] transition-all shadow-xs"
                >
                  <span className="text-lg font-bold text-slate-900 truncate">
                    {student.name}
                  </span>
                  <ChevronLeft className="h-5 w-5 text-blue-700 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </main>
      </div>
    );
  }

  // SCREEN 3: Active Homework Quiz / Result / Leaderboard
  if (activeHomework) {
    const questions = activeHomework.questions;
    const currentQ = questions[questionIndex] ?? questions[0];
    const answers = activeSubmission?.answers ?? {};
    const answeredCount = Object.keys(answers).length;
    const isSubmitted = activeSubmission?.status === 'submitted';
    const progressPercent =
      questions.length > 0
        ? Math.round((answeredCount / questions.length) * 100)
        : 0;

    return (
      <div className="min-h-[100dvh] bg-slate-50 flex flex-col">
        {/* Compact sticky header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 pt-safe">
          <div className="mx-auto max-w-3xl px-4 h-14 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveHomeworkId(null)}
              className="inline-flex items-center gap-1 min-h-[44px] px-2 -mr-2 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-100 shrink-0"
            >
              <ArrowRight className="h-5 w-5" />
              <span>الواجبات</span>
            </button>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
              {activeHomework.title}
            </h2>
            <div className="flex items-center gap-2 shrink-0">
              {activeHomework.lessonPageIds &&
                activeHomework.lessonPageIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setLessonViewerOpen(true)}
                    className="inline-flex items-center gap-1 min-h-[38px] rounded-xl border border-blue-200 bg-blue-50 px-2.5 text-xs font-bold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
                  >
                    <Images className="h-3.5 w-3.5" />
                    <span>صفحات ({toAr(activeHomework.lessonPageIds.length)})</span>
                  </button>
                )}
              <span className="text-xs sm:text-sm font-bold text-blue-700 whitespace-nowrap tabular-nums">
                {isSubmitted
                  ? 'مكتمل'
                  : `${toAr(answeredCount)}/${toAr(questions.length)}`}
              </span>
            </div>
          </div>
          {activeTab === 'quiz' && !isSubmitted && (
            <div className="w-full h-1.5 bg-slate-100">
              <div
                className="h-full bg-blue-700 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          )}
        </header>

        <main className="flex-1 mx-auto w-full max-w-3xl px-4 py-6 pb-28 space-y-6">
          {/* Tabs when submitted */}
          {isSubmitted && (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/70">
              <button
                type="button"
                onClick={() => setActiveTab('result')}
                className={`min-h-[44px] rounded-lg text-sm font-bold transition-colors ${
                  activeTab === 'result'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                نتيجتي وإجاباتي
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('leaderboard')}
                className={`min-h-[44px] rounded-lg text-sm font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  activeTab === 'leaderboard'
                    ? 'bg-white text-amber-700 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                <Trophy className="h-4 w-4" />
                <span>لوحة الشرف</span>
              </button>
            </div>
          )}

          {/* Quiz One-by-One View */}
          {activeTab === 'quiz' && !isSubmitted && currentQ && (
            <div className="space-y-6">
              {/* Auto-save reassurance */}
              <div className="flex items-center justify-between text-sm text-slate-600">
                <span className="font-bold text-slate-900 tabular-nums">
                  السؤال {toAr(questionIndex + 1)} من {toAr(questions.length)}
                </span>
                <span className="text-emerald-700 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>يُحفظ تلقائياً</span>
                </span>
              </div>

              {/* Big readable question card */}
              <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6">
                <div className="text-xs font-bold text-blue-700">
                  {currentQ.type === 'true_false' ? 'صح أو خطأ' : 'اختر الإجابة الصحيحة'}
                </div>

                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-relaxed">
                  {currentQ.text}
                </h1>

                <div className="space-y-3">
                  {currentQ.options.map((opt, optIdx) => {
                    const isSelected = answers[currentQ.id] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => handleSelectAnswer(currentQ.id, optIdx)}
                        className={`w-full min-h-[60px] rounded-2xl border-2 px-5 py-3.5 text-right flex items-center gap-3.5 transition-all active:scale-[0.99] ${
                          isSelected
                            ? 'border-blue-700 bg-blue-50 text-blue-950 shadow-xs'
                            : 'border-slate-200 bg-white text-slate-800 hover:border-blue-300 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-xl text-sm font-extrabold shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-blue-700 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {currentQ.type === 'true_false'
                            ? optIdx === 0
                              ? '✓'
                              : '✕'
                            : getOptionLetterArabic(optIdx)}
                        </span>
                        <span className="text-lg font-bold leading-snug">
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Question dots navigator */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {questions.map((q, idx) => {
                  const answered = answers[q.id] !== undefined;
                  const active = idx === questionIndex;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => goToQuestion(idx)}
                      className={`h-10 min-w-10 px-2 rounded-xl text-sm font-bold tabular-nums transition-colors ${
                        active
                          ? 'bg-blue-700 text-white shadow-xs'
                          : answered
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      {toAr(idx + 1)}
                    </button>
                  );
                })}
              </div>

              {/* Bottom Sticky Nav Bar */}
              <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 p-4 pb-safe">
                <div className="mx-auto max-w-3xl flex items-center gap-3">
                  <button
                    type="button"
                    disabled={questionIndex === 0}
                    onClick={() => goToQuestion(questionIndex - 1)}
                    className="min-h-[52px] rounded-2xl border border-slate-300 bg-white px-5 text-base font-bold text-slate-700 disabled:opacity-40"
                  >
                    السابق
                  </button>

                  {questionIndex < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => goToQuestion(questionIndex + 1)}
                      className="flex-1 min-h-[52px] rounded-2xl bg-blue-700 text-white text-lg font-bold hover:bg-blue-800 transition-colors"
                    >
                      السؤال التالي
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSubmitAttempt}
                      className="flex-1 min-h-[52px] rounded-2xl bg-emerald-600 text-white text-lg font-bold hover:bg-emerald-700 transition-colors"
                    >
                      تسليم الواجب والحصول على النتيجة
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Instant Result & Feedback View */}
          {activeTab === 'result' && isSubmitted && activeSubmission && (
            <div className="space-y-6">
              {/* Celebration / Score Summary Card */}
              <div
                className={`rounded-3xl border-2 p-6 sm:p-8 text-center space-y-4 ${
                  activeSubmission.qualityTier === 'exemplary'
                    ? 'border-amber-300 bg-amber-50/70'
                    : 'border-slate-200 bg-white'
                }`}
              >
                {activeSubmission.qualityTier === 'exemplary' ? (
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-400 text-white shadow-sm">
                    <Star className="h-9 w-9 fill-white" />
                  </div>
                ) : (
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
                    <CheckCircle2 className="h-9 w-9" />
                  </div>
                )}

                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  أحسنت يا {selectedStudent.name}!
                </h1>

                {activeSubmission.qualityTier && (
                  <div className="flex flex-col items-center gap-2">
                    <QualityBadge tier={activeSubmission.qualityTier} size="lg" />
                    <p className="text-base text-slate-700">
                      {QUALITY_META[activeSubmission.qualityTier].description}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 pt-3 max-w-md mx-auto">
                  <div className="rounded-2xl bg-white border border-emerald-200 p-4">
                    <div className="text-xs sm:text-sm text-emerald-800 font-semibold">
                      درجة الأداء (لإنجازك)
                    </div>
                    <div className="mt-1 text-3xl font-extrabold text-emerald-700 tabular-nums">
                      {toAr(activeSubmission.performanceScore ?? activeHomework.performanceGrade)}{' '}
                      <span className="text-base font-bold text-slate-500">
                        / {toAr(activeHomework.performanceGrade)}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white border border-blue-200 p-4">
                    <div className="text-xs sm:text-sm text-blue-800 font-semibold">
                      الإجابات الصحيحة
                    </div>
                    <div className="mt-1 text-3xl font-extrabold text-blue-700 tabular-nums">
                      {toAr(activeSubmission.correctCount ?? 0)}{' '}
                      <span className="text-base font-bold text-slate-500">
                        / {toAr(activeSubmission.totalQuestions ?? questions.length)}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-600 tabular-nums mt-0.5">
                      {toArPercent(activeSubmission.accuracyPercent ?? 0)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Per-Question Instant Feedback */}
              <div className="space-y-3">
                <h2 className="text-xl font-extrabold text-slate-900">
                  التصحيح والتغذية الراجعة
                </h2>
                {questions.map((q, idx) => {
                  const chosen = answers[q.id];
                  const answered = chosen !== undefined;
                  const isCorrect = answered && chosen === q.correctIndex;
                  return (
                    <div
                      key={q.id}
                      className={`rounded-2xl border p-5 space-y-2.5 ${
                        isCorrect
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : 'border-red-200 bg-red-50/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-base sm:text-lg font-bold text-slate-900">
                          {toAr(idx + 1)}. {q.text}
                        </p>
                        {isCorrect ? (
                          <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="h-6 w-6 text-red-600 shrink-0" />
                        )}
                      </div>

                      <div className="text-sm sm:text-base space-y-1">
                        <div>
                          <span className="text-slate-600">إجابتك:</span>{' '}
                          <span
                            className={`font-bold ${
                              isCorrect ? 'text-emerald-800' : 'text-red-800'
                            }`}
                          >
                            {answered ? q.options[chosen] : 'لم تُجب'}
                          </span>
                        </div>
                        {!isCorrect && (
                          <div>
                            <span className="text-slate-600">الإجابة الصحيحة:</span>{' '}
                            <span className="font-bold text-emerald-800">
                              {q.options[q.correctIndex]}
                            </span>
                          </div>
                        )}
                        {q.explanation && (
                          <p className="mt-2 rounded-xl bg-white/80 border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 leading-relaxed">
                            {q.explanation}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('leaderboard')}
                className="w-full min-h-[54px] rounded-2xl bg-blue-700 text-white text-lg font-bold hover:bg-blue-800 flex items-center justify-center gap-2"
              >
                <Trophy className="h-5 w-5" />
                <span>عرض لوحة الشرف للفصل</span>
              </button>
            </div>
          )}

          {/* Leaderboard Tab */}
          {activeTab === 'leaderboard' && (
            <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-5 bg-amber-50/50 border-b border-amber-100 text-center">
                <Trophy className="h-8 w-8 text-amber-500 mx-auto" />
                <h2 className="mt-2 text-2xl font-extrabold text-slate-900">
                  لوحة الشرف - {selectedClass.name}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  أصحاب الإجابة النموذجية في القمة مع النجمة الذهبية!
                </p>
              </div>
              <div className="divide-y divide-slate-100">
                {leaderboardSubs.length === 0 ? (
                  <div className="p-8 text-center text-slate-500">
                    لا توجد نتائج بعد.
                  </div>
                ) : (
                  leaderboardSubs.map((sub, idx) => {
                    const stu = selectedClass.students.find(
                      (s) => s.id === sub.studentId
                    );
                    const isMe = stu?.id === selectedStudent.id;
                    const isExemplary = sub.qualityTier === 'exemplary';
                    return (
                      <div
                        key={sub.id}
                        className={`flex items-center justify-between gap-3 px-5 py-4 ${
                          isMe
                            ? 'bg-blue-50/70'
                            : isExemplary
                            ? 'bg-amber-50/35'
                            : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`flex h-10 w-10 items-center justify-center rounded-xl text-base font-extrabold tabular-nums shrink-0 ${
                              isExemplary
                                ? 'bg-amber-400 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {isExemplary ? (
                              <Star className="h-5 w-5 fill-white text-white" />
                            ) : (
                              toAr(idx + 1)
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="text-base font-bold text-slate-900 truncate">
                              {stu?.name ?? 'طالب'}{' '}
                              {isMe && (
                                <span className="text-xs font-bold text-blue-700">
                                  (أنت)
                                </span>
                              )}
                            </div>
                            <div className="text-xs sm:text-sm text-slate-600 tabular-nums">
                              {toArPercent(sub.accuracyPercent ?? 0)} إجابات صحيحة
                            </div>
                          </div>
                        </div>
                        {sub.qualityTier && (
                          <QualityBadge tier={sub.qualityTier} size="sm" />
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </main>

        <ConfirmDialog
          open={confirmSubmitOpen}
          title="بعض الأسئلة لم تُجب عنها بعد"
          message={`لقد أجبت على ${toAr(answeredCount)} من أصل ${toAr(
            questions.length
          )} أسئلة. هل تريد تسليم الواجب الآن أم العودة لإكمال الأسئلة المتبقية؟`}
          confirmLabel="تسليم الآن"
          cancelLabel="إكمال الأسئلة"
          onCancel={() => {
            setConfirmSubmitOpen(false);
            const firstUnanswered = questions.findIndex(
              (q) => answers[q.id] === undefined
            );
            if (firstUnanswered >= 0) {
              goToQuestion(firstUnanswered);
            }
          }}
          onConfirm={finalizeSubmission}
        />

        <LessonPagesViewer
          open={lessonViewerOpen}
          title={`صفحات درس: ${activeHomework.title}`}
          pageIds={activeHomework.lessonPageIds}
          onClose={() => setLessonViewerOpen(false)}
        />
      </div>
    );
  }

  // SCREEN 2.5: Student Homeworks List
  return (
    <div className="min-h-[100dvh] bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 pt-safe">
        <div className="mx-auto max-w-4xl px-4 h-16 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
              مرحباً يا {selectedStudent.name}
            </div>
            <div className="text-xs text-slate-500">
              {selectedClass.name} ·{' '}
              <span dir="ltr" className="font-bold">
                {selectedClass.code}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSwitchStudent}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <LogOut className="h-4 w-4" />
            <span>تبديل الطالب</span>
          </button>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-6 sm:py-8 space-y-6">
        {/* Reminders banner from teacher */}
        {studentReminders.length > 0 && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5 space-y-2">
            <div className="flex items-center gap-2 text-amber-900 font-extrabold text-base">
              <Bell className="h-5 w-5" />
              <span>تذكير من المعلم</span>
            </div>
            {studentReminders.slice(0, 2).map((rem) => {
              const hw = classHomeworks.find((h) => h.id === rem.homeworkId);
              return (
                <div
                  key={rem.id}
                  className="text-sm sm:text-base text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1"
                >
                  <span>{rem.message}</span>
                  {hw && (
                    <button
                      type="button"
                      onClick={() => openHomework(hw)}
                      className="min-h-[40px] rounded-xl bg-amber-600 px-4 text-sm font-bold text-white hover:bg-amber-700 whitespace-nowrap shrink-0"
                    >
                      ابدأ الحل الآن
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">واجباتك</h1>
          <p className="mt-1 text-base text-slate-600">
            اختر الواجب لبدء الحل أو استكمال ما بدأته.
          </p>
        </div>

        {classHomeworks.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <BookOpen className="h-10 w-10 text-slate-400 mx-auto" />
            <h3 className="mt-3 text-lg font-bold text-slate-900">
              لا توجد واجبات حالياً
            </h3>
            <p className="mt-1 text-base text-slate-600">
              عندما ينشر المعلم واجباً جديداً سيظهر هنا تلقائياً.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {classHomeworks.map((hw) => {
              const sub = submissions.find(
                (s) =>
                  s.homeworkId === hw.id &&
                  s.studentId === selectedStudent.id
              );
              const isSolved = sub?.status === 'submitted';
              const isInProgress = sub?.status === 'in_progress';
              const timeState = getHomeworkTimeState(hw);
              const answeredCount = Object.keys(sub?.answers ?? {}).length;

              return (
                <button
                  key={hw.id}
                  type="button"
                  onClick={() => openHomework(hw)}
                  className={`text-right rounded-3xl border p-5 sm:p-6 flex flex-col justify-between gap-5 transition-all hover:shadow-sm active:scale-[0.99] ${
                    isSolved
                      ? 'border-emerald-200 bg-white'
                      : 'border-slate-200 bg-white hover:border-blue-500'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-xl font-extrabold text-slate-900">
                        {hw.title}
                      </h3>
                      {isSolved && sub?.qualityTier && (
                        <QualityBadge tier={sub.qualityTier} size="sm" />
                      )}
                    </div>

                    <div className="text-sm text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
                      {hw.subject && (
                        <>
                          <span className="font-semibold text-slate-800">
                            {hw.subject}
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span>{toAr(hw.questions.length)} أسئلة</span>
                      {hw.lessonPageIds && hw.lessonPageIds.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-blue-700 font-semibold">
                            {toAr(hw.lessonPageIds.length)} صفحات درس
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>درجة الأداء: {toAr(hw.performanceGrade)}</span>
                    </div>

                    <div className="flex items-center gap-1.5 text-sm text-slate-500">
                      <Clock className="h-4 w-4 shrink-0" />
                      <span>
                        {timeState === 'ended'
                          ? 'انتهى الموعد'
                          : timeState === 'upcoming'
                          ? `يبدأ: ${formatArabicDateTime(hw.startAt)}`
                          : `التسليم: ${formatArabicDateTime(hw.deadlineAt)}`}
                      </span>
                    </div>
                  </div>

                  {isSolved && sub ? (
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-sm">
                      <span className="font-bold text-emerald-700 flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          تم الحل · {toAr(sub.performanceScore ?? hw.performanceGrade)}/{toAr(hw.performanceGrade)} ({toArPercent(sub.accuracyPercent ?? 0)})
                        </span>
                      </span>
                      <span className="text-blue-700 font-bold">عرض النتيجة</span>
                    </div>
                  ) : isInProgress ? (
                    <div className="min-h-[48px] rounded-2xl bg-amber-500 text-white font-bold text-base flex items-center justify-center gap-2">
                      <RotateCcw className="h-5 w-5" />
                      <span>
                        أكمل الحل ({toAr(answeredCount)}/{toAr(hw.questions.length)})
                      </span>
                    </div>
                  ) : (
                    <div className="min-h-[48px] rounded-2xl bg-blue-700 text-white font-bold text-base flex items-center justify-center gap-2">
                      <Play className="h-5 w-5" />
                      <span>ابدأ حل الواجب</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
