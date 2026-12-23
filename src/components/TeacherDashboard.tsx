import { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  Users,
  FileBarChart2,
  Plus,
  LogOut,
  Copy,
  Check,
  Trash2,
  Edit3,
  Clock,
  ChevronLeft,
  CheckCircle2,
  AlertCircle,
  CopyPlus,
  Printer,
  BookOpen,
  Settings,
  Database,
} from 'lucide-react';
import {
  AppData,
  BankQuestion,
  Classroom,
  Homework,
  Question,
  Reminder,
  ReportSettings,
} from '../types';
import {
  createId,
  formatArabicDateTime,
  toAr,
  toArPercent,
} from '../lib/arabic';
import { createDefaultIslamicBank } from '../lib/islamicBankSeed';
import { BrandMark, ConfirmDialog, DeveloperFooter, EmptyState } from './UI';
import { TeacherClasses } from './TeacherClasses';
import { HomeworkBuilder } from './HomeworkBuilder';
import { TeacherHomeworkDetail } from './TeacherHomeworkDetail';
import { TeacherReports } from './TeacherReports';
import { PrintReportPage } from './PrintReportPage';
import { TeacherSettings } from './TeacherSettings';
import { QuestionBankView } from './QuestionBankView';
import { CurriculumBankView } from './CurriculumBankView';
import { BANK } from '../lib/bank';

type NavTab = 'homeworks' | 'bank' | 'classes' | 'reports' | 'settings';

export function TeacherDashboard({
  data,
  teacherName,
  onUpdateData,
  onLogout,
  onNotify,
  onPreviewStudent,
}: {
  data: AppData;
  teacherName: string;
  onUpdateData: (updater: (prev: AppData) => AppData) => void;
  onLogout: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onPreviewStudent: (classCode: string) => void;
}) {
  const [nav, setNav] = useState<NavTab>('homeworks');
  const [selectedClassId, setSelectedClassId] = useState<string | null>(
    data.classes[0]?.id ?? null
  );
  const [filterClassId, setFilterClassId] = useState<string>('all');

  const [builderOpen, setBuilderOpen] = useState(false);
  const [bankMode, setBankMode] = useState<'curriculum' | 'custom'>('curriculum');
  const [editingHomework, setEditingHomework] = useState<Homework | null>(null);
  const [builderDraft, setBuilderDraft] = useState<{
    title: string;
    subject: string;
    questions: Question[];
  } | null>(null);
  const [activeHomeworkId, setActiveHomeworkId] = useState<string | null>(null);
  const [pendingDeleteHw, setPendingDeleteHw] = useState<Homework | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [printState, setPrintState] = useState<{
    mode: 'student' | 'class';
    classId: string;
    homeworkId: string | null;
    studentId?: string | null;
  } | null>(null);

  const visibleHomeworks = useMemo(() => {
    const list =
      filterClassId === 'all'
        ? data.homeworks
        : data.homeworks.filter((h) => h.classId === filterClassId);
    return [...list].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [data.homeworks, filterClassId]);

  const activeHomework = useMemo(
    () => data.homeworks.find((h) => h.id === activeHomeworkId) ?? null,
    [data.homeworks, activeHomeworkId]
  );

  const activeHomeworkClass = activeHomework
    ? data.classes.find((c) => c.id === activeHomework.classId) ?? null
    : null;

  const overallStats = useMemo(() => {
    const totalStudents = data.classes.reduce(
      (acc, c) => acc + c.students.length,
      0
    );
    const published = data.homeworks.filter((h) => h.status === 'published');
    let expected = 0;
    let solved = 0;
    for (const hw of published) {
      const cls = data.classes.find((c) => c.id === hw.classId);
      if (!cls) continue;
      expected += cls.students.length;
      solved += data.submissions.filter(
        (s) => s.homeworkId === hw.id && s.status === 'submitted'
      ).length;
    }
    return {
      totalClasses: data.classes.length,
      totalStudents,
      publishedCount: published.length,
      completionRate: expected > 0 ? Math.round((solved / expected) * 100) : 0,
    };
  }, [data.classes, data.homeworks, data.submissions]);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      onNotify(`تم نسخ رمز الفصل: ${code}`, 'success');
      setTimeout(() => setCopiedCode((p) => (p === code ? null : p)), 2000);
    } catch {
      onNotify(`رمز الفصل: ${code}`, 'info');
    }
  };

  const handleAddClass = (cls: Classroom) => {
    onUpdateData((prev) => ({
      ...prev,
      classes: [...prev.classes, cls],
    }));
  };

  const handleUpdateClass = (updated: Classroom) => {
    onUpdateData((prev) => ({
      ...prev,
      classes: prev.classes.map((c) => (c.id === updated.id ? updated : c)),
    }));
  };

  const handleDeleteClass = (classId: string) => {
    onUpdateData((prev) => {
      const remainingClasses = prev.classes.filter((c) => c.id !== classId);
      const removedHwIds = new Set(
        prev.homeworks.filter((h) => h.classId === classId).map((h) => h.id)
      );
      return {
        ...prev,
        classes: remainingClasses,
        homeworks: prev.homeworks.filter((h) => h.classId !== classId),
        submissions: prev.submissions.filter(
          (s) => !removedHwIds.has(s.homeworkId)
        ),
        reminders: prev.reminders.filter((r) => !removedHwIds.has(r.homeworkId)),
      };
    });
    if (selectedClassId === classId) {
      const next = data.classes.find((c) => c.id !== classId);
      setSelectedClassId(next?.id ?? null);
    }
    if (filterClassId === classId) setFilterClassId('all');
  };

  const handleSaveHomework = (hw: Homework) => {
    onUpdateData((prev) => {
      const exists = prev.homeworks.some((h) => h.id === hw.id);
      return {
        ...prev,
        homeworks: exists
          ? prev.homeworks.map((h) => (h.id === hw.id ? hw : h))
          : [hw, ...prev.homeworks],
      };
    });
    setBuilderOpen(false);
    setEditingHomework(null);
    setBuilderDraft(null);
    onNotify(
      hw.status === 'published'
        ? `تم نشر واجب "${hw.title}" بنجاح!`
        : `تم حفظ مسودة "${hw.title}".`,
      'success'
    );
  };

  const handleDuplicateHomework = (hw: Homework) => {
    const now = new Date().toISOString();
    const copy: Homework = {
      ...hw,
      id: createId('hw'),
      title: `${hw.title} (نسخة)`,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
      questions: hw.questions.map((q) => ({ ...q, id: createId('q') })),
    };
    onUpdateData((prev) => ({
      ...prev,
      homeworks: [copy, ...prev.homeworks],
    }));
    onNotify('تم إنشاء نسخة كمسودة للتعديل.', 'success');
  };

  const handleDeleteHomework = () => {
    if (!pendingDeleteHw) return;
    const hwId = pendingDeleteHw.id;
    onUpdateData((prev) => ({
      ...prev,
      homeworks: prev.homeworks.filter((h) => h.id !== hwId),
      submissions: prev.submissions.filter((s) => s.homeworkId !== hwId),
      reminders: prev.reminders.filter((r) => r.homeworkId !== hwId),
    }));
    if (activeHomeworkId === hwId) setActiveHomeworkId(null);
    onNotify(`تم حذف واجب "${pendingDeleteHw.title}".`, 'info');
    setPendingDeleteHw(null);
  };

  const handleSendReminder = (reminder: Reminder) => {
    onUpdateData((prev) => ({
      ...prev,
      reminders: [reminder, ...prev.reminders],
    }));
  };

  const handleUpdateReportSettings = (reportSettings: ReportSettings) => {
    onUpdateData((prev) => ({ ...prev, reportSettings }));
  };

  const defaultBankBundle = useMemo(() => createDefaultIslamicBank(), []);
  const activeBank = data.questionBanks?.[0] ?? defaultBankBundle.bank;
  const activeBankQuestions = data.bankQuestions ?? defaultBankBundle.questions;

  const handleAddBankQuestions = (items: BankQuestion[]) => {
    if (items.length === 0) return;
    onUpdateData((prev) => {
      const existingBanks =
        prev.questionBanks && prev.questionBanks.length > 0
          ? prev.questionBanks
          : [defaultBankBundle.bank];
      const existingQuestions =
        prev.bankQuestions ?? defaultBankBundle.questions;
      return {
        ...prev,
        questionBanks: existingBanks,
        bankQuestions: [...items, ...existingQuestions],
      };
    });
  };

  const handleDeleteBankQuestion = (id: string) => {
    onUpdateData((prev) => ({
      ...prev,
      bankQuestions: (prev.bankQuestions ?? []).filter((q) => q.id !== id),
    }));
    onNotify('تم حذف السؤال من بنك الأسئلة.', 'info');
  };

  const handleQuickCreateHomeworkFromBank = ({
    homework,
    newClass,
  }: {
    homework: Homework;
    newClass?: Classroom;
  }) => {
    onUpdateData((prev) => ({
      ...prev,
      classes: newClass ? [...prev.classes, newClass] : prev.classes,
      homeworks: [homework, ...prev.homeworks],
    }));
    if (newClass) {
      setSelectedClassId(newClass.id);
    }
  };

  const openNewHomework = () => {
    if (data.classes.length === 0) {
      setNav('classes');
      onNotify('أنشئ فصلاً دراسياً أولاً ثم أضف الواجب.', 'info');
      return;
    }
    setEditingHomework(null);
    setBuilderDraft(null);
    setBuilderOpen(true);
    setNav('homeworks');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (printState) {
    const printClass =
      data.classes.find((c) => c.id === printState.classId) ?? null;
    if (printClass) {
      const printHomework = printState.homeworkId
        ? data.homeworks.find((h) => h.id === printState.homeworkId) ?? null
        : null;
      const allClassHomeworks = data.homeworks
        .filter((h) => h.classId === printClass.id)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      return (
        <PrintReportPage
          mode={printState.mode}
          classroom={printClass}
          homework={printHomework}
          allClassHomeworks={allClassHomeworks}
          submissions={data.submissions}
          initialStudentId={printState.studentId ?? null}
          reportSettings={data.reportSettings}
          onBack={() => setPrintState(null)}
          onNotify={onNotify}
        />
      );
    }
  }

  return (
    <div className="min-h-[100dvh] bg-slate-50 flex flex-col">
      {/* Top 3-zone header (hidden on print) */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 pt-safe">
        <div className="mx-auto max-w-6xl px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-6">
          {/* Zone 1: Brand */}
          <BrandMark
            compact
            onClick={() => {
              setBuilderOpen(false);
              setActiveHomeworkId(null);
              setNav('homeworks');
            }}
          />

          {/* Zone 2: Desktop nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-bold text-slate-600">
            <button
              type="button"
              onClick={() => {
                setBuilderOpen(false);
                setActiveHomeworkId(null);
                setNav('homeworks');
              }}
              className={`min-h-[44px] px-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                nav === 'homeworks'
                  ? 'border-blue-700 text-blue-700'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              الواجبات
            </button>
            <button
              type="button"
              onClick={() => {
                setBuilderOpen(false);
                setActiveHomeworkId(null);
                setNav('bank');
              }}
              className={`min-h-[44px] px-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                nav === 'bank'
                  ? 'border-blue-700 text-blue-700'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              بنك الأسئلة
            </button>
            <button
              type="button"
              onClick={() => {
                setBuilderOpen(false);
                setActiveHomeworkId(null);
                setNav('classes');
              }}
              className={`min-h-[44px] px-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                nav === 'classes'
                  ? 'border-blue-700 text-blue-700'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              الفصول والطلاب
            </button>
            <button
              type="button"
              onClick={() => {
                setBuilderOpen(false);
                setActiveHomeworkId(null);
                setNav('reports');
              }}
              className={`min-h-[44px] px-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                nav === 'reports'
                  ? 'border-blue-700 text-blue-700'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              التقارير والطباعة
            </button>
          </nav>

          {/* Zone 3: Primary action / Settings (always visible) / sign out */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={openNewHomework}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[42px] rounded-xl bg-blue-700 px-4 text-sm font-bold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>واجب جديد</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setBuilderOpen(false);
                setActiveHomeworkId(null);
                setNav('settings');
              }}
              className={`inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                nav === 'settings'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 border border-slate-200 bg-white'
              }`}
              aria-label="الإعدادات"
              title="الإعدادات"
            >
              <Settings className="h-5 w-5" />
              <span>الإعدادات</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-100 hover:text-slate-900 border border-slate-200 bg-white whitespace-nowrap shrink-0"
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">تسجيل الخروج</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        {builderOpen ? (
          <HomeworkBuilder
            classes={data.classes}
            bankQuestions={activeBankQuestions}
            questionBanks={data.questionBanks ?? [defaultBankBundle.bank]}
            defaultBankId={activeBank.id}
            onAddBankQuestion={(q) => handleAddBankQuestions([q])}
            initialClassId={selectedClassId}
            editingHomework={editingHomework}
            initialDraft={builderDraft}
            onSave={handleSaveHomework}
            onCancel={() => {
              setBuilderOpen(false);
              setEditingHomework(null);
              setBuilderDraft(null);
            }}
            onNotify={onNotify}
          />
        ) : activeHomework && activeHomeworkClass ? (
          <TeacherHomeworkDetail
            homework={activeHomework}
            classroom={activeHomeworkClass}
            submissions={data.submissions}
            reminders={data.reminders}
            onBack={() => setActiveHomeworkId(null)}
            onEdit={() => {
              setBuilderDraft(null);
              setEditingHomework(activeHomework);
              setBuilderOpen(true);
            }}
            onSendReminder={handleSendReminder}
            onOpenPrint={(mode, studentId) =>
              setPrintState({
                mode,
                classId: activeHomeworkClass.id,
                homeworkId: activeHomework.id,
                studentId: studentId ?? null,
              })
            }
            onNotify={onNotify}
          />
        ) : nav === 'settings' ? (
          <TeacherSettings
            classCount={data.classes.length}
            homeworkCount={data.homeworks.length}
            reportSettings={data.reportSettings}
            onUpdateReportSettings={handleUpdateReportSettings}
            onBack={() => setNav('homeworks')}
            onNotify={onNotify}
          />
        ) : nav === 'bank' ? (
          <div className="space-y-5">
            <div className="no-print grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-200/70">
              <button
                type="button"
                onClick={() => setBankMode('curriculum')}
                className={`min-h-[46px] rounded-xl px-4 text-sm font-extrabold transition-colors ${
                  bankMode === 'curriculum'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                بنك الدراسات الإسلامية ({toAr(BANK.length)} سؤالاً)
              </button>
              <button
                type="button"
                onClick={() => setBankMode('custom')}
                className={`min-h-[46px] rounded-xl px-4 text-sm font-extrabold transition-colors ${
                  bankMode === 'custom'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                البنك المخصص والاستيراد ({toAr(activeBankQuestions.length)} سؤالاً)
              </button>
            </div>

            {bankMode === 'curriculum' ? (
              <CurriculumBankView
                classes={data.classes}
                onQuickCreateHomework={handleQuickCreateHomeworkFromBank}
                onOpenInBuilder={(draft) => {
                  if (data.classes.length === 0) {
                    setNav('classes');
                    onNotify(
                      'أنشئ فصلاً دراسياً أولاً ثم افتح الأسئلة في منشئ الواجب.',
                      'info'
                    );
                    return;
                  }
                  setEditingHomework(null);
                  setBuilderDraft(draft);
                  setBuilderOpen(true);
                  setNav('homeworks');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenHomeworkDetail={(hwId) => {
                  setActiveHomeworkId(hwId);
                  setNav('homeworks');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onNotify={onNotify}
              />
            ) : (
              <QuestionBankView
                bank={activeBank}
                questions={activeBankQuestions}
                onAddBankQuestions={handleAddBankQuestions}
                onDeleteBankQuestion={handleDeleteBankQuestion}
                onCreateHomeworkFromSelected={(draft) => {
                  if (data.classes.length === 0) {
                    setNav('classes');
                    onNotify(
                      'أنشئ فصلاً دراسياً أولاً ثم أنشئ الواجب من بنك الأسئلة.',
                      'info'
                    );
                    return;
                  }
                  setEditingHomework(null);
                  setBuilderDraft(draft);
                  setBuilderOpen(true);
                  setNav('homeworks');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onNotify={onNotify}
              />
            )}
          </div>
        ) : nav === 'classes' ? (
          <TeacherClasses
            classes={data.classes}
            selectedClassId={selectedClassId}
            onSelectClass={setSelectedClassId}
            onAddClass={handleAddClass}
            onUpdateClass={handleUpdateClass}
            onDeleteClass={handleDeleteClass}
            onNotify={onNotify}
          />
        ) : nav === 'reports' ? (
          <TeacherReports
            classes={data.classes}
            homeworks={data.homeworks}
            submissions={data.submissions}
            reportSettings={data.reportSettings}
            onUpdateReportSettings={handleUpdateReportSettings}
            onOpenPrint={(mode, classId, studentId) =>
              setPrintState({
                mode,
                classId,
                homeworkId: null,
                studentId: studentId ?? null,
              })
            }
          />
        ) : (
          /* Homeworks Overview Dashboard */
          <div className="space-y-6">
            {/* Greeting + Primary CTA */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {teacherName ? `مرحباً، ${teacherName}` : 'لوحة تحكم المعلم'}
                </h1>
                <p className="mt-1 text-base text-slate-600">
                  تابع جميع واجباتك وحالة كل طالب من مكان واحد.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewHomework}
                className="inline-flex items-center justify-center gap-2 min-h-[50px] rounded-xl bg-blue-700 px-6 text-base font-bold text-white hover:bg-blue-800 shadow-xs whitespace-nowrap shrink-0 sm:hidden"
              >
                <Plus className="h-5 w-5" />
                <span>إنشاء واجب جديد</span>
              </button>
            </div>

            {/* Summary KPI Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <div className="text-sm text-slate-500">الفصول</div>
                <div className="mt-1 text-3xl font-extrabold text-slate-900 tabular-nums">
                  {toAr(overallStats.totalClasses)}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <div className="text-sm text-slate-500">إجمالي الطلاب</div>
                <div className="mt-1 text-3xl font-extrabold text-slate-900 tabular-nums">
                  {toAr(overallStats.totalStudents)}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <div className="text-sm text-slate-500">الواجبات المنشورة</div>
                <div className="mt-1 text-3xl font-extrabold text-blue-800 tabular-nums">
                  {toAr(overallStats.publishedCount)}
                </div>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 sm:p-5">
                <div className="text-sm text-emerald-800 font-semibold">
                  نسبة الحل العامة
                </div>
                <div className="mt-1 text-3xl font-extrabold text-emerald-800 tabular-nums">
                  {toArPercent(overallStats.completionRate)}
                </div>
              </div>
            </div>

            {/* Quick class code strip */}
            {data.classes.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-sm font-semibold text-slate-600">
                  رموز الفصول:
                </span>
                {data.classes.map((cls) => (
                  <div
                    key={cls.id}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm"
                  >
                    <span className="font-bold text-slate-800">{cls.name}</span>
                    <span
                      dir="ltr"
                      className="font-extrabold tracking-wider text-blue-700"
                    >
                      {cls.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(cls.code)}
                      className="p-1 rounded-md text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                      aria-label={`نسخ رمز ${cls.name}`}
                    >
                      {copiedCode === cls.code ? (
                        <Check className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewStudent(cls.code)}
                      className="text-xs font-bold text-emerald-700 hover:underline px-1"
                    >
                      جرّب كطالب
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Class filter */}
            {data.classes.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setFilterClassId('all')}
                  className={`min-h-[40px] px-4 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                    filterClassId === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  جميع الفصول
                </button>
                {data.classes.map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => setFilterClassId(cls.id)}
                    className={`min-h-[40px] px-4 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                      filterClassId === cls.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {cls.name}
                  </button>
                ))}
              </div>
            )}

            {/* Homework List */}
            {visibleHomeworks.length === 0 ? (
              <EmptyState
                icon={<BookOpenCheck className="h-7 w-7" />}
                title="لا توجد واجبات منشورة بعد"
                description="أنشئ واجبك الأول باختيار الأسئلة مباشرة من بنك الأسئلة خلال دقائق."
                action={
                  <button
                    type="button"
                    onClick={openNewHomework}
                    className="inline-flex items-center gap-2 min-h-[48px] rounded-xl bg-blue-700 px-6 text-base font-bold text-white hover:bg-blue-800"
                  >
                    <Plus className="h-5 w-5" />
                    <span>إنشاء أول واجب</span>
                  </button>
                }
              />
            ) : (
              <div className="space-y-4">
                {visibleHomeworks.map((hw) => {
                  const cls = data.classes.find((c) => c.id === hw.classId);
                  const total = cls?.students.length ?? 0;
                  const solved = data.submissions.filter(
                    (s) => s.homeworkId === hw.id && s.status === 'submitted'
                  ).length;
                  const unsolved = Math.max(0, total - solved);
                  const pct = total > 0 ? Math.round((solved / total) * 100) : 0;

                  return (
                    <div
                      key={hw.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 hover:border-blue-300 transition-colors space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveHomeworkId(hw.id)}
                          className="text-right flex-1 min-w-0 group"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-xl font-extrabold text-slate-900 group-hover:text-blue-700 transition-colors">
                              {hw.title}
                            </h3>
                            {hw.status === 'draft' && (
                              <span className="text-xs font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                                مسودة
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-sm text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
                            <span className="font-semibold text-slate-800">
                              {cls?.name ?? 'فصل'}
                            </span>
                            {hw.subject && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{hw.subject}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{toAr(hw.questions.length)} أسئلة</span>
                            {(hw.lessonPageIds?.length ?? hw.lessonPageCount ?? 0) > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-blue-700 font-semibold">
                                  <BookOpen className="h-3.5 w-3.5" />
                                  {toAr(hw.lessonPageIds?.length ?? hw.lessonPageCount ?? 0)}{' '}
                                  صفحات درس
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" />
                              التسليم: {formatArabicDateTime(hw.deadlineAt)}
                            </span>
                          </p>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setBuilderDraft(null);
                              setEditingHomework(hw);
                              setBuilderOpen(true);
                            }}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="تعديل"
                            aria-label={`تعديل ${hw.title}`}
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateHomework(hw)}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="نسخ كمسودة"
                            aria-label={`نسخ ${hw.title}`}
                          >
                            <CopyPlus className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteHw(hw)}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-red-50 hover:text-red-700"
                            title="حذف"
                            aria-label={`حذف ${hw.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* Completion Stats Row */}
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold tabular-nums">
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                            <span className="text-slate-700">
                              الطلاب: {toAr(total)}
                            </span>
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <CheckCircle2 className="h-4 w-4" />
                              حلّوا: {toAr(solved)}
                            </span>
                            <span className="inline-flex items-center gap-1 text-red-700">
                              <AlertCircle className="h-4 w-4" />
                              لم يحلّوا: {toAr(unsolved)}
                            </span>
                          </div>
                          <span className="text-slate-700">{toArPercent(pct)}</span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-red-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-1 flex flex-wrap items-center justify-end gap-2">
                        {cls && (
                          <button
                            type="button"
                            onClick={() =>
                              setPrintState({
                                mode: 'class',
                                classId: cls.id,
                                homeworkId: hw.id,
                                studentId: null,
                              })
                            }
                            className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 px-4 text-sm font-bold transition-colors"
                          >
                            <Printer className="h-4 w-4" />
                            <span>طباعة التقرير</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveHomeworkId(hw.id)}
                          className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl bg-blue-50 text-blue-800 hover:bg-blue-100 px-5 text-sm font-bold transition-colors"
                        >
                          <span>عرض الطلاب والنتائج</span>
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      <DeveloperFooter variant="compact" className="pb-24 md:pb-4" />

      {/* Mobile Bottom Tab Bar (Compact <= 15% viewport height, hidden on print & inside builder) */}
      {!builderOpen && (
        <nav className="no-print md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe">
          <div className="grid grid-cols-4 h-16">
            <button
              type="button"
              onClick={() => {
                setActiveHomeworkId(null);
                setNav('homeworks');
              }}
              className={`flex flex-col items-center justify-center gap-1 text-xs font-bold ${
                nav === 'homeworks' ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              <BookOpenCheck className="h-5 w-5" />
              <span>الواجبات</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveHomeworkId(null);
                setNav('bank');
              }}
              className={`flex flex-col items-center justify-center gap-1 text-xs font-bold ${
                nav === 'bank' ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              <Database className="h-5 w-5" />
              <span>بنك الأسئلة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveHomeworkId(null);
                setNav('classes');
              }}
              className={`flex flex-col items-center justify-center gap-1 text-xs font-bold ${
                nav === 'classes' ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              <Users className="h-5 w-5" />
              <span>الفصول</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveHomeworkId(null);
                setNav('reports');
              }}
              className={`flex flex-col items-center justify-center gap-1 text-xs font-bold ${
                nav === 'reports' ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              <FileBarChart2 className="h-5 w-5" />
              <span>التقارير</span>
            </button>
          </div>
        </nav>
      )}

      <ConfirmDialog
        open={!!pendingDeleteHw}
        title="حذف الواجب"
        message={
          pendingDeleteHw
            ? `هل أنت متأكد من حذف واجب "${pendingDeleteHw.title}" وجميع إجابات الطلاب المرتبطة به؟`
            : ''
        }
        confirmLabel="حذف الواجب"
        danger
        onCancel={() => setPendingDeleteHw(null)}
        onConfirm={handleDeleteHomework}
      />
    </div>
  );
}
