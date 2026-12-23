import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  XCircle,
  Trophy,
  Users,
  Edit3,
  Copy,
  Share2,
  X,
  Star,
  ChevronLeft,
  Printer,
  Images,
} from 'lucide-react';
import { Classroom, Homework, Student, Submission, Reminder } from '../types';
import {
  buildReminderMessage,
  countAnsweredQuestions,
  formatArabicDateTime,
  getCorrectAnswerDisplay,
  getStudentAnswerDisplay,
  isQuestionAnswered,
  isQuestionCorrect,
  isTextQuestion,
  QUESTION_TYPE_LABELS,
  sortSubmissionsForLeaderboard,
  toAr,
  toArPercent,
  createId,
} from '../lib/arabic';
import { QualityBadge, StatusLabel } from './UI';
import { LessonPagesViewer } from './LessonPagesViewer';

export function TeacherHomeworkDetail({
  homework,
  classroom,
  submissions,
  reminders,
  onBack,
  onEdit,
  onSendReminder,
  onOpenPrint,
  onNotify,
}: {
  homework: Homework;
  classroom: Classroom;
  submissions: Submission[];
  reminders: Reminder[];
  onBack: () => void;
  onEdit: () => void;
  onSendReminder: (reminder: Reminder) => void;
  onOpenPrint: (mode: 'student' | 'class', studentId?: string | null) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [tab, setTab] = useState<'students' | 'leaderboard' | 'questions'>('students');
  const [filter, setFilter] = useState<'all' | 'solved' | 'pending'>('all');
  const [inspectStudent, setInspectStudent] = useState<Student | null>(null);
  const [pagesOpen, setPagesOpen] = useState(false);
  const [reminderModal, setReminderModal] = useState<{
    student: Student | null; // null => all unsolved students
    message: string;
  } | null>(null);

  const subByStudent = useMemo(() => {
    const map = new Map<string, Submission>();
    for (const s of submissions) {
      if (s.homeworkId === homework.id) {
        map.set(s.studentId, s);
      }
    }
    return map;
  }, [submissions, homework.id]);

  const solvedStudents = useMemo(
    () =>
      classroom.students.filter(
        (stu) => subByStudent.get(stu.id)?.status === 'submitted'
      ),
    [classroom.students, subByStudent]
  );

  const pendingStudents = useMemo(
    () =>
      classroom.students.filter(
        (stu) => subByStudent.get(stu.id)?.status !== 'submitted'
      ),
    [classroom.students, subByStudent]
  );

  const leaderboardSubs = useMemo(
    () =>
      sortSubmissionsForLeaderboard(
        Array.from(subByStudent.values()).filter((s) => s.status === 'submitted')
      ),
    [subByStudent]
  );

  const avgAccuracy = useMemo(() => {
    if (leaderboardSubs.length === 0) return 0;
    const sum = leaderboardSubs.reduce(
      (acc, s) => acc + (s.accuracyPercent ?? 0),
      0
    );
    return Math.round(sum / leaderboardSubs.length);
  }, [leaderboardSubs]);

  const hwRemindersCount = reminders.filter(
    (r) => r.homeworkId === homework.id
  ).length;

  const filteredStudents =
    filter === 'solved'
      ? solvedStudents
      : filter === 'pending'
      ? pendingStudents
      : classroom.students;

  const openReminder = (student: Student | null) => {
    const msg = buildReminderMessage(
      student ? student.name : null,
      homework.title,
      classroom.name,
      classroom.code,
      homework.deadlineAt
    );
    setReminderModal({ student, message: msg });
  };

  const handleConfirmSendReminder = (shareAfter = false) => {
    if (!reminderModal) return;
    const targetIds = reminderModal.student
      ? [reminderModal.student.id]
      : pendingStudents.map((s) => s.id);

    if (targetIds.length === 0) {
      onNotify('جميع الطلاب حلوا الواجب بالفعل!', 'info');
      setReminderModal(null);
      return;
    }

    const reminder: Reminder = {
      id: createId('rem'),
      homeworkId: homework.id,
      classId: classroom.id,
      studentIds: targetIds,
      message: reminderModal.message.trim(),
      sentAt: new Date().toISOString(),
    };
    onSendReminder(reminder);

    if (shareAfter && navigator.share) {
      navigator
        .share({ title: `تذكير: ${homework.title}`, text: reminder.message })
        .catch(() => {});
    }

    onNotify(
      reminderModal.student
        ? `تم إرسال التذكير إلى ${reminderModal.student.name}.`
        : `تم إرسال التذكير إلى ${toAr(targetIds.length)} طلاب لم يحلوا الواجب.`,
      'success'
    );
    setReminderModal(null);
  };

  const copyReminderText = async () => {
    if (!reminderModal) return;
    try {
      await navigator.clipboard.writeText(reminderModal.message);
      onNotify('تم نسخ رسالة التذكير جاهزة للمشاركة.', 'success');
    } catch {
      onNotify('تعذّر النسخ التلقائي، يمكنك نسخ النص يدوياً.', 'info');
    }
  };

  const inspectedSubmission = inspectStudent
    ? subByStudent.get(inspectStudent.id) ?? null
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shrink-0"
            aria-label="العودة إلى الواجبات"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              {homework.title}
            </h2>
            <p className="mt-1 text-sm text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{classroom.name}</span>
              <span aria-hidden="true">·</span>
              <span dir="ltr" className="font-bold text-slate-800">
                {classroom.code}
              </span>
              {homework.subject && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{homework.subject}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>التسليم: {formatArabicDateTime(homework.deadlineAt)}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {homework.lessonPageIds && homework.lessonPageIds.length > 0 && (
            <button
              type="button"
              onClick={() => setPagesOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-bold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
            >
              <Images className="h-4 w-4" />
              <span>صفحات الدرس ({toAr(homework.lessonPageIds.length)})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenPrint('class')}
            className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-900 hover:bg-slate-100 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            <span>طباعة / إصدار التقرير</span>
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Edit3 className="h-4 w-4" />
            <span>تعديل الواجب</span>
          </button>
          {pendingStudents.length > 0 && (
            <button
              type="button"
              onClick={() => openReminder(null)}
              className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl bg-blue-700 px-4 text-sm font-bold text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Bell className="h-4 w-4" />
              <span>تذكير غير الحالّين ({toAr(pendingStudents.length)})</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="text-sm text-slate-500">إجمالي الطلاب</div>
          <div className="mt-1 text-3xl font-extrabold text-slate-900 tabular-nums">
            {toAr(classroom.students.length)}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5">
          <div className="text-sm text-emerald-800 font-semibold">حلّوا الواجب</div>
          <div className="mt-1 text-3xl font-extrabold text-emerald-800 tabular-nums">
            {toAr(solvedStudents.length)}
          </div>
        </div>
        <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 sm:p-5">
          <div className="text-sm text-red-800 font-semibold">لم يحلّوا بعد</div>
          <div className="mt-1 text-3xl font-extrabold text-red-800 tabular-nums">
            {toAr(pendingStudents.length)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="text-sm text-slate-500">متوسط الدقة</div>
          <div className="mt-1 text-3xl font-extrabold text-blue-800 tabular-nums">
            {solvedStudents.length > 0 ? toArPercent(avgAccuracy) : '—'}
          </div>
        </div>
      </div>

      {hwRemindersCount > 0 && (
        <div className="text-sm text-slate-600">
          تم إرسال {toAr(hwRemindersCount)} تذكير لهذا الواجب.
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 overflow-x-auto">
        <button
          type="button"
          onClick={() => setTab('students')}
          className={`flex-1 min-h-[44px] px-4 rounded-lg text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-colors ${
            tab === 'students'
              ? 'bg-white text-blue-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="h-4 w-4" />
          <span>حالة الطلاب</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('leaderboard')}
          className={`flex-1 min-h-[44px] px-4 rounded-lg text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-colors ${
            tab === 'leaderboard'
              ? 'bg-white text-amber-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Trophy className="h-4 w-4" />
          <span>لوحة الشرف</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('questions')}
          className={`flex-1 min-h-[44px] px-4 rounded-lg text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-colors ${
            tab === 'questions'
              ? 'bg-white text-blue-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span>الأسئلة ({toAr(homework.questions.length)})</span>
        </button>
      </div>

      {/* Tab Content */}
      {tab === 'students' && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          {/* Filter bar */}
          <div className="px-4 sm:px-6 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `الكل (${toAr(classroom.students.length)})` },
                  { id: 'solved', label: `تم الحل (${toAr(solvedStudents.length)})` },
                  { id: 'pending', label: `لم يحل (${toAr(pendingStudents.length)})` },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`min-h-[38px] px-3 rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${
                    filter === item.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500">
              اضغط على اسم الطالب لعرض إجاباته وأخطائه
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredStudents.length === 0 ? (
              <div className="px-6 py-10 text-center text-slate-500">
                لا يوجد طلاب ضمن هذا التصنيف حالياً.
              </div>
            ) : (
              filteredStudents.map((stu) => {
                const sub = subByStudent.get(stu.id);
                const solved = sub?.status === 'submitted';
                const inProgress = sub?.status === 'in_progress';
                return (
                  <div
                    key={stu.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 py-4 transition-colors ${
                      solved
                        ? 'bg-emerald-50/25 hover:bg-emerald-50/50'
                        : 'bg-red-50/20 hover:bg-red-50/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setInspectStudent(stu)}
                      className="flex items-center gap-3 text-right flex-1 min-w-0"
                    >
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${
                          solved
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {solved ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : (
                          <XCircle className="h-5 w-5" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-base font-bold text-slate-900 truncate">
                          {stu.name}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600 tabular-nums">
                          <StatusLabel solved={solved} inProgress={inProgress} />
                          {solved && sub && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                الأداء: {toAr(sub.performanceScore ?? homework.performanceGrade)} /{' '}
                                {toAr(homework.performanceGrade)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {toAr(sub.correctCount ?? 0)}/{toAr(sub.totalQuestions ?? homework.questions.length)} ({toArPercent(sub.accuracyPercent ?? 0)})
                              </span>
                            </>
                          )}
                          {inProgress && sub && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                أجاب على {toAr(countAnsweredQuestions(homework, sub.answers, sub.textAnswers))} من {toAr(homework.questions.length)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0 justify-end">
                      {solved && sub?.qualityTier && (
                        <QualityBadge tier={sub.qualityTier} size="sm" />
                      )}
                      {!solved && (
                        <button
                          type="button"
                          onClick={() => openReminder(stu)}
                          className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-red-200 bg-white px-3 text-sm font-bold text-red-700 hover:bg-red-50 whitespace-nowrap"
                        >
                          <Bell className="h-4 w-4" />
                          <span>تذكير</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setInspectStudent(stu)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-white"
                        aria-label={`عرض إجابات ${stu.name}`}
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {tab === 'leaderboard' && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-slate-100 bg-amber-50/40">
            <h3 className="text-lg font-extrabold text-slate-900">
              لوحة شرف الفصل
            </h3>
            <p className="text-sm text-slate-600">
              مرتبة حسب تصنيف الجودة، والطلاب أصحاب الإجابة النموذجية في القمة مع النجمة الذهبية.
            </p>
          </div>
          {leaderboardSubs.length === 0 ? (
            <div className="px-6 py-10 text-center text-slate-500">
              لم يسلّم أي طالب هذا الواجب بعد.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {leaderboardSubs.map((sub, idx) => {
                const student = classroom.students.find((s) => s.id === sub.studentId);
                const isExemplary = sub.qualityTier === 'exemplary';
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => student && setInspectStudent(student)}
                    className={`w-full text-right flex items-center justify-between gap-3 px-5 sm:px-6 py-4 transition-colors ${
                      isExemplary
                        ? 'bg-amber-50/40 hover:bg-amber-50/70'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl text-base font-extrabold tabular-nums shrink-0 ${
                          isExemplary
                            ? 'bg-amber-400 text-amber-950'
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
                          {student?.name ?? 'طالب'}
                        </div>
                        <div className="text-sm text-slate-600 tabular-nums">
                          {toAr(sub.correctCount ?? 0)} من {toAr(sub.totalQuestions ?? homework.questions.length)} صحيحة ·{' '}
                          {toArPercent(sub.accuracyPercent ?? 0)} · الأداء {toAr(sub.performanceScore ?? homework.performanceGrade)}/{toAr(homework.performanceGrade)}
                        </div>
                      </div>
                    </div>
                    {sub.qualityTier && <QualityBadge tier={sub.qualityTier} size="sm" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'questions' && (
        <div className="space-y-3">
          {homework.questions.map((q, idx) => (
            <div
              key={q.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-white text-sm font-bold tabular-nums shrink-0">
                  {toAr(idx + 1)}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-500 mb-0.5">
                    {QUESTION_TYPE_LABELS[q.type]}
                  </div>
                  <p className="text-base sm:text-lg font-bold text-slate-900">
                    {q.text}
                  </p>
                </div>
              </div>
              {isTextQuestion(q) ? (
                <div className="pr-11">
                  <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500 bg-emerald-50 px-3.5 py-2 text-sm sm:text-base font-bold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>الإجابة الصحيحة: {getCorrectAnswerDisplay(q)}</span>
                  </div>
                  {q.acceptedAnswers && q.acceptedAnswers.length > 0 && (
                    <div className="text-xs text-slate-500 mt-1">
                      بدائل مقبولة: {q.acceptedAnswers.join('، ')}
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pr-11">
                  {q.options.map((opt, optIdx) => {
                    const isCorrect = optIdx === q.correctIndex;
                    return (
                      <div
                        key={optIdx}
                        className={`rounded-xl border px-3.5 py-2.5 text-sm sm:text-base flex items-center gap-2 ${
                          isCorrect
                            ? 'border-emerald-500 bg-emerald-50 font-bold text-emerald-900'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {isCorrect && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        )}
                        <span>{opt}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Inspect Student Answers Modal */}
      {inspectStudent && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setInspectStudent(null)}
        >
          <div
            className="w-full sm:max-w-2xl max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">
                  إجابات الطالب: {inspectStudent.name}
                </h3>
                {inspectedSubmission?.status === 'submitted' && (
                  <p className="text-sm text-slate-600 tabular-nums mt-0.5">
                    درجة الأداء: {toAr(inspectedSubmission.performanceScore ?? homework.performanceGrade)} /{' '}
                    {toAr(homework.performanceGrade)} · الدقة:{' '}
                    {toArPercent(inspectedSubmission.accuracyPercent ?? 0)}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const stId = inspectStudent.id;
                    setInspectStudent(null);
                    onOpenPrint('student', stId);
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                >
                  <Printer className="h-4 w-4" />
                  <span>طباعة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectStudent(null)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 shrink-0"
                  aria-label="إغلاق"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
              {!inspectedSubmission ? (
                <div className="text-center py-8 space-y-4">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-700">
                    <XCircle className="h-7 w-7" />
                  </div>
                  <p className="text-lg font-bold text-slate-900">
                    لم يبدأ الطالب بحل هذا الواجب بعد
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectStudent;
                      setInspectStudent(null);
                      openReminder(target);
                    }}
                    className="inline-flex items-center gap-2 min-h-[48px] rounded-xl bg-blue-700 px-6 text-base font-bold text-white hover:bg-blue-800"
                  >
                    <Bell className="h-5 w-5" />
                    <span>إرسال تذكير للطالب</span>
                  </button>
                </div>
              ) : (
                <>
                  {inspectedSubmission.status === 'submitted' &&
                    inspectedSubmission.qualityTier && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <QualityBadge
                          tier={inspectedSubmission.qualityTier}
                          size="md"
                        />
                        <div className="text-sm text-slate-600 tabular-nums">
                          {toAr(inspectedSubmission.correctCount ?? 0)} صحيحة من{' '}
                          {toAr(homework.questions.length)} · سُلّم{' '}
                          {formatArabicDateTime(
                            inspectedSubmission.submittedAt ?? ''
                          )}
                        </div>
                      </div>
                    )}

                  {inspectedSubmission.status === 'in_progress' && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
                      الطالب لا يزال يحل الواجب — هذه الإجابات التي حفظها حتى الآن (لم يضغط تسليم بعد).
                    </div>
                  )}

                  <div className="space-y-3">
                    {homework.questions.map((q, idx) => {
                      const answered = isQuestionAnswered(
                        q,
                        inspectedSubmission.answers,
                        inspectedSubmission.textAnswers
                      );
                      const isCorrect =
                        answered &&
                        isQuestionCorrect(
                          q,
                          inspectedSubmission.answers,
                          inspectedSubmission.textAnswers
                        );
                      const studentDisplay = answered
                        ? getStudentAnswerDisplay(
                            q,
                            inspectedSubmission.answers,
                            inspectedSubmission.textAnswers
                          )
                        : '—';
                      const correctDisplay = getCorrectAnswerDisplay(q);
                      return (
                        <div
                          key={q.id}
                          className={`rounded-2xl border p-4 space-y-2 ${
                            !answered
                              ? 'border-slate-200 bg-slate-50'
                              : isCorrect
                              ? 'border-emerald-200 bg-emerald-50/40'
                              : 'border-red-200 bg-red-50/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-base font-bold text-slate-900">
                              {toAr(idx + 1)}. {q.text}
                            </p>
                            <span
                              className={`text-xs font-bold whitespace-nowrap shrink-0 px-2 py-1 rounded-lg ${
                                !answered
                                  ? 'bg-slate-200 text-slate-700'
                                  : isCorrect
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {!answered
                                ? 'لم يُجب'
                                : isCorrect
                                ? 'إجابة صحيحة'
                                : 'إجابة خاطئة'}
                            </span>
                          </div>
                          <div className="text-sm space-y-1">
                            <div className="text-slate-700">
                              <span className="font-semibold">إجابة الطالب:</span>{' '}
                              <span
                                className={
                                  !answered
                                    ? 'text-slate-500'
                                    : isCorrect
                                    ? 'text-emerald-800 font-bold'
                                    : 'text-red-800 font-bold'
                                }
                              >
                                {studentDisplay}
                              </span>
                            </div>
                            {(!answered || !isCorrect) && (
                              <div className="text-emerald-800">
                                <span className="font-semibold">الإجابة الصحيحة:</span>{' '}
                                <span className="font-bold">
                                  {correctDisplay}
                                </span>
                              </div>
                            )}
                            {q.explanation && (
                              <p className="text-slate-600 pt-1 text-xs sm:text-sm">
                                التوضيح: {q.explanation}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reminder Modal */}
      {reminderModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setReminderModal(null)}
        >
          <div
            className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xl font-extrabold text-slate-900">
                  {reminderModal.student
                    ? `تذكير الطالب: ${reminderModal.student.name}`
                    : `تذكير غير الحالّين (${toAr(pendingStudents.length)} طلاب)`}
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  سيظهر التذكير داخل التطبيق للطالب ويمكنك نسخه أو مشاركته مباشرة مع ولي الأمر.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReminderModal(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <textarea
              rows={4}
              value={reminderModal.message}
              onChange={(e) =>
                setReminderModal({ ...reminderModal, message: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-base text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={copyReminderText}
                className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                <Copy className="h-4 w-4" />
                <span>نسخ الرسالة</span>
              </button>
              <button
                type="button"
                onClick={() => handleConfirmSendReminder(true)}
                className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-bold text-blue-800 hover:bg-blue-100"
              >
                <Share2 className="h-4 w-4" />
                <span>حفظ ومشاركة</span>
              </button>
            </div>

            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setReminderModal(null)}
                className="flex-1 min-h-[48px] rounded-xl border border-slate-200 bg-white text-base font-semibold text-slate-700"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => handleConfirmSendReminder(false)}
                className="flex-1 min-h-[48px] rounded-xl bg-blue-700 text-base font-bold text-white hover:bg-blue-800"
              >
                إرسال التذكير
              </button>
            </div>
          </div>
        </div>
      )}
      <LessonPagesViewer
        open={pagesOpen}
        title={`صفحات درس: ${homework.title}`}
        pageIds={homework.lessonPageIds}
        onClose={() => setPagesOpen(false)}
      />
    </div>
  );
}
