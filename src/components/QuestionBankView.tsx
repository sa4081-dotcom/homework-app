import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Database,
  Plus,
  Search,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BankQuestion,
  Question,
  QuestionBank,
  QuestionDifficulty,
  QuestionType,
} from '../types';
import {
  createId,
  getCorrectAnswerDisplay,
  getOptionLetterArabic,
  isTextQuestion,
  QUESTION_TYPE_LABELS,
  toAr,
} from '../lib/arabic';
import { DIFFICULTY_META } from '../lib/islamicBankSeed';
import { ImportBankModal } from './ImportBankModal';

export function QuestionBankView({
  bank,
  questions,
  onAddBankQuestions,
  onDeleteBankQuestion,
  onCreateHomeworkFromSelected,
  onNotify,
}: {
  bank: QuestionBank;
  questions: BankQuestion[];
  onAddBankQuestions: (newItems: BankQuestion[]) => void;
  onDeleteBankQuestion: (id: string) => void;
  onCreateHomeworkFromSelected: (meta: {
    title: string;
    subject: string;
    questions: Question[];
  }) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [lessonFilter, setLessonFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Add single question form state
  const [newSection, setNewSection] = useState(bank.sections[0] ?? 'التوحيد');
  const [newUnit, setNewUnit] = useState('الوحدة الأولى');
  const [newLesson, setNewLesson] = useState('');
  const [newType, setNewType] = useState<QuestionType>('mcq');
  const [newDifficulty, setNewDifficulty] = useState<QuestionDifficulty>('medium');
  const [newText, setNewText] = useState('');
  const [newOptions, setNewOptions] = useState(['', '', '', '']);
  const [newCorrectIdx, setNewCorrectIdx] = useState(0);
  const [newAnswerText, setNewAnswerText] = useState('');
  const [newExplanation, setNewExplanation] = useState('');

  const bankQuestions = useMemo(
    () => questions.filter((q) => q.bankId === bank.id),
    [questions, bank.id]
  );

  // Dynamic units and lessons based on active filters
  const availableUnits = useMemo(() => {
    const base =
      sectionFilter === 'all'
        ? bankQuestions
        : bankQuestions.filter((q) => q.section === sectionFilter);
    return [...new Set(base.map((q) => q.unit).filter(Boolean))];
  }, [bankQuestions, sectionFilter]);

  const availableLessons = useMemo(() => {
    const base = bankQuestions.filter((q) => {
      if (sectionFilter !== 'all' && q.section !== sectionFilter) return false;
      if (unitFilter !== 'all' && q.unit !== unitFilter) return false;
      return true;
    });
    return [...new Set(base.map((q) => q.lesson).filter(Boolean))];
  }, [bankQuestions, sectionFilter, unitFilter]);

  const filteredQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return bankQuestions.filter((item) => {
      if (sectionFilter !== 'all' && item.section !== sectionFilter) return false;
      if (unitFilter !== 'all' && item.unit !== unitFilter) return false;
      if (lessonFilter !== 'all' && item.lesson !== lessonFilter) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (difficultyFilter !== 'all' && item.difficulty !== difficultyFilter) {
        return false;
      }
      if (
        qLower &&
        !item.text.toLowerCase().includes(qLower) &&
        !item.lesson.toLowerCase().includes(qLower) &&
        !item.unit.toLowerCase().includes(qLower)
      ) {
        return false;
      }
      return true;
    });
  }, [
    bankQuestions,
    sectionFilter,
    unitFilter,
    lessonFilter,
    typeFilter,
    difficultyFilter,
    searchQuery,
  ]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allFilteredSelected =
    filteredQuestions.length > 0 &&
    filteredQuestions.every((q) => selectedSet.has(q.id));

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const visibleIds = new Set(filteredQuestions.map((q) => q.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.has(id)));
    } else {
      const merged = new Set([
        ...selectedIds,
        ...filteredQuestions.map((q) => q.id),
      ]);
      setSelectedIds([...merged]);
    }
  };

  const handleCreateHomework = () => {
    const chosen = bankQuestions.filter((q) => selectedSet.has(q.id));
    if (chosen.length === 0) {
      onNotify('اختر سؤالاً واحداً على الأقل لإنشاء الواجب.', 'info');
      return;
    }

    const hwQuestions: Question[] = chosen.map((bq) => ({
      id: createId('q'),
      type: bq.type,
      text: bq.text,
      options:
        bq.type === 'true_false'
          ? ['صح', 'خطأ']
          : bq.type === 'mcq'
          ? [...bq.options]
          : [],
      correctIndex: bq.correctIndex,
      answerText: bq.answerText,
      acceptedAnswers: bq.acceptedAnswers ?? [],
      explanation: bq.explanation ?? '',
      source: 'bank',
    }));

    const sectionsUsed = [...new Set(chosen.map((q) => q.section))];
    const lessonsUsed = [...new Set(chosen.map((q) => q.lesson))];
    const suggestedTitle =
      lessonsUsed.length === 1
        ? `واجب ${sectionsUsed[0]} - ${lessonsUsed[0]}`
        : sectionsUsed.length === 1
        ? `واجب ${sectionsUsed[0]}`
        : `واجب ${bank.subject}`;

    onCreateHomeworkFromSelected({
      title: suggestedTitle,
      subject: bank.subject,
      questions: hwQuestions,
    });
  };

  const handleSaveManualBankQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim()) {
      onNotify('يرجى كتابة نص السؤال.', 'error');
      return;
    }
    if (!newLesson.trim()) {
      onNotify('يرجى كتابة اسم الدرس.', 'error');
      return;
    }
    if (newType === 'mcq' && newOptions.some((o) => !o.trim())) {
      onNotify('أكمل الخيارات الأربعة لسؤال الاختيار من متعدد.', 'error');
      return;
    }
    if (
      (newType === 'fill_blank' || newType === 'short_answer') &&
      !newAnswerText.trim()
    ) {
      onNotify('اكتب الإجابة الصحيحة للتصحيح التلقائي.', 'error');
      return;
    }

    const item: BankQuestion = {
      id: createId('bq'),
      bankId: bank.id,
      section: newSection,
      unit: newUnit.trim() || 'الوحدة الأولى',
      lesson: newLesson.trim(),
      type: newType,
      text: newText.trim(),
      options:
        newType === 'true_false'
          ? ['صح', 'خطأ']
          : newType === 'mcq'
          ? newOptions.map((o) => o.trim())
          : [],
      correctIndex:
        newType === 'mcq' || newType === 'true_false' ? newCorrectIdx : 0,
      answerText:
        newType === 'fill_blank' || newType === 'short_answer'
          ? newAnswerText.trim()
          : undefined,
      acceptedAnswers: [],
      difficulty: newDifficulty,
      explanation: newExplanation.trim(),
      createdAt: new Date().toISOString(),
    };

    onAddBankQuestions([item]);
    setNewText('');
    setNewOptions(['', '', '', '']);
    setNewCorrectIdx(0);
    setNewAnswerText('');
    setNewExplanation('');
    setAddModalOpen(false);
    onNotify('تمت إضافة السؤال إلى البنك بنجاح.', 'success');
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shrink-0">
            <Database className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              بنك {bank.subject}
            </h1>
            <p className="mt-0.5 text-sm sm:text-base text-slate-600 tabular-nums">
              {bank.grade} · {bank.semester} · {toAr(bankQuestions.length)} سؤال جاهز
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-2 min-h-[46px] rounded-xl bg-blue-700 px-4 text-sm sm:text-base font-bold text-white hover:bg-blue-800 transition-colors"
          >
            <Upload className="h-4 w-4" />
            <span>استيراد بنك {bank.subject}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setNewSection(
                sectionFilter !== 'all'
                  ? sectionFilter
                  : bank.sections[0] ?? 'التوحيد'
              );
              if (unitFilter !== 'all') setNewUnit(unitFilter);
              if (lessonFilter !== 'all') setNewLesson(lessonFilter);
              setAddModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 min-h-[46px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة سؤال</span>
          </button>
        </div>
      </div>

      {/* Filters Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        {/* Section Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSectionFilter('all');
              setUnitFilter('all');
              setLessonFilter('all');
            }}
            className={`min-h-[40px] px-4 rounded-xl text-sm font-bold transition-colors ${
              sectionFilter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            الكل ({toAr(bankQuestions.length)})
          </button>
          {bank.sections.map((sec) => {
            const count = bankQuestions.filter((q) => q.section === sec).length;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  setSectionFilter(sec);
                  setUnitFilter('all');
                  setLessonFilter('all');
                }}
                className={`min-h-[40px] px-4 rounded-xl text-sm font-bold tabular-nums transition-colors ${
                  sectionFilter === sec
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {sec} ({toAr(count)})
              </button>
            );
          })}
        </div>

        {/* Unit / Lesson / Type / Difficulty / Search */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              الوحدة
            </label>
            <select
              value={unitFilter}
              onChange={(e) => {
                setUnitFilter(e.target.value);
                setLessonFilter('all');
              }}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="all">جميع الوحدات</option>
              {availableUnits.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              الدرس
            </label>
            <select
              value={lessonFilter}
              onChange={(e) => setLessonFilter(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="all">جميع الدروس</option>
              {availableLessons.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              نوع السؤال
            </label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="all">كل الأنواع</option>
              <option value="mcq">اختيار من متعدد</option>
              <option value="true_false">صح أو خطأ</option>
              <option value="fill_blank">أكمل الفراغ</option>
              <option value="short_answer">إجابة قصيرة</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              الصعوبة
            </label>
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            >
              <option value="all">كل المستويات</option>
              <option value="easy">سهل</option>
              <option value="medium">متوسط</option>
              <option value="hard">صعب</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              بحث
            </label>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث في الأسئلة..."
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-slate-50 pr-9 pl-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Select-all + Count Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={filteredQuestions.length === 0}
            onClick={toggleSelectAllFiltered}
            className="inline-flex items-center gap-2 min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                allFilteredSelected
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-slate-300 bg-white'
              }`}
            >
              {allFilteredSelected && <Check className="h-3.5 w-3.5" />}
            </span>
            <span>
              {allFilteredSelected
                ? 'إلغاء تحديد المعروض'
                : `تحديد كل المعروض (${toAr(filteredQuestions.length)})`}
            </span>
          </button>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-sm font-bold text-slate-600 hover:text-red-700"
            >
              مسح التحديد ({toAr(selectedIds.length)})
            </button>
          )}
        </div>

        <span className="text-sm font-semibold text-slate-600 tabular-nums">
          النتائج: {toAr(filteredQuestions.length)} سؤال
        </span>
      </div>

      {/* Question Cards List */}
      {filteredQuestions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-2">
          <p className="text-lg font-bold text-slate-800">
            لا توجد أسئلة مطابقة للتصفية الحالية
          </p>
          <p className="text-sm text-slate-600">
            غيّر القسم أو الدرس، أو استورد أسئلة جديدة إلى البنك.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredQuestions.map((q) => {
            const isSelected = selectedSet.has(q.id);
            const diff = DIFFICULTY_META[q.difficulty];
            return (
              <div
                key={q.id}
                onClick={() => toggleSelect(q.id)}
                className={`cursor-pointer rounded-2xl border-2 p-4 sm:p-5 transition-all ${
                  isSelected
                    ? 'border-blue-700 bg-blue-50/40 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-blue-300'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-6 w-6 items-center justify-center rounded-lg border-2 shrink-0 transition-colors ${
                      isSelected
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {isSelected && <Check className="h-4 w-4" />}
                  </span>

                  <div className="flex-1 min-w-0 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                        <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-emerald-800">
                          {q.section}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
                          {q.lesson}
                        </span>
                        <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-800">
                          {QUESTION_TYPE_LABELS[q.type]}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 ${diff.badgeClass}`}
                        >
                          {diff.label}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteBankQuestion(q.id);
                          setSelectedIds((prev) => prev.filter((id) => id !== q.id));
                        }}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700"
                        aria-label="حذف السؤال من البنك"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <p className="text-base sm:text-lg font-bold text-slate-900 leading-relaxed">
                      {q.text}
                    </p>

                    {isTextQuestion(q) ? (
                      <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs sm:text-sm font-bold text-emerald-900">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>الإجابة الصحيحة: {getCorrectAnswerDisplay(q)}</span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {q.options.map((opt, idx) => {
                          const isCorrect = idx === q.correctIndex;
                          return (
                            <div
                              key={idx}
                              className={`rounded-lg border px-3 py-1.5 text-xs sm:text-sm flex items-center gap-2 ${
                                isCorrect
                                  ? 'border-emerald-500 bg-emerald-50 font-bold text-emerald-900'
                                  : 'border-slate-200 bg-slate-50 text-slate-700'
                              }`}
                            >
                              <span className="shrink-0 font-extrabold">
                                {isCorrect
                                  ? '✓'
                                  : getOptionLetterArabic(idx)}
                              </span>
                              <span>{opt}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Create Homework Action Bar when questions are checked */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-16 md:bottom-6 left-0 right-0 z-30 px-4 pointer-events-none">
          <div className="mx-auto max-w-2xl pointer-events-auto rounded-2xl bg-slate-900 text-white p-3.5 sm:px-5 shadow-xl flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm sm:text-base font-bold tabular-nums">
              تم اختيار {toAr(selectedIds.length)} أسئلة
            </span>
            <button
              type="button"
              onClick={handleCreateHomework}
              className="inline-flex items-center gap-2 min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-600 px-5 text-sm sm:text-base font-extrabold text-white transition-colors"
            >
              <Send className="h-4 w-4" />
              <span>إنشاء الواجب من المحدد</span>
            </button>
          </div>
        </div>
      )}

      {/* Import Bank Modal */}
      <ImportBankModal
        open={importOpen}
        bank={bank}
        existingQuestions={bankQuestions}
        defaultSection={sectionFilter}
        onClose={() => setImportOpen(false)}
        onConfirmImport={(newItems, skipped) => {
          if (newItems.length > 0) {
            onAddBankQuestions(newItems);
          }
          onNotify(
            skipped > 0
              ? `تمت إضافة ${toAr(newItems.length)} سؤال جديد وتجاهل ${toAr(skipped)} مكرر.`
              : `تمت إضافة ${toAr(newItems.length)} سؤال إلى بنك ${bank.subject}.`,
            'success'
          );
        }}
      />

      {/* Add Single Question Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4 no-print"
          role="dialog"
          aria-modal="true"
          onClick={() => setAddModalOpen(false)}
        >
          <form
            onSubmit={handleSaveManualBankQuestion}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">
                إضافة سؤال جديد للبنك
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    القسم
                  </label>
                  <select
                    value={newSection}
                    onChange={(e) => setNewSection(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold"
                  >
                    {bank.sections.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    الصعوبة
                  </label>
                  <select
                    value={newDifficulty}
                    onChange={(e) =>
                      setNewDifficulty(e.target.value as QuestionDifficulty)
                    }
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold"
                  >
                    <option value="easy">سهل</option>
                    <option value="medium">متوسط</option>
                    <option value="hard">صعب</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    الوحدة
                  </label>
                  <input
                    type="text"
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    الدرس
                  </label>
                  <input
                    type="text"
                    value={newLesson}
                    onChange={(e) => setNewLesson(e.target.value)}
                    placeholder="مثال: معنى التوحيد"
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  نوع السؤال
                </label>
                <select
                  value={newType}
                  onChange={(e) => {
                    setNewType(e.target.value as QuestionType);
                    setNewCorrectIdx(0);
                  }}
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold"
                >
                  <option value="mcq">اختيار من متعدد</option>
                  <option value="true_false">صح أو خطأ</option>
                  <option value="fill_blank">أكمل الفراغ</option>
                  <option value="short_answer">إجابة قصيرة</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  نص السؤال
                </label>
                <textarea
                  rows={2}
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base"
                />
              </div>

              {newType === 'mcq' ? (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-700">
                    الخيارات (اضغط الحرف لتحديد الإجابة الصحيحة)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {newOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setNewCorrectIdx(idx)}
                          className={`min-h-[40px] min-w-[40px] rounded-lg font-bold text-sm shrink-0 ${
                            newCorrectIdx === idx
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {getOptionLetterArabic(idx)}
                        </button>
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const copy = [...newOptions];
                            copy[idx] = e.target.value;
                            setNewOptions(copy);
                          }}
                          className="flex-1 min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : newType === 'true_false' ? (
                <div className="grid grid-cols-2 gap-2">
                  {['صح', 'خطأ'].map((label, idx) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setNewCorrectIdx(idx)}
                      className={`min-h-[44px] rounded-xl border-2 font-bold text-sm ${
                        newCorrectIdx === idx
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-emerald-800 mb-1">
                    الإجابة الصحيحة (للتصحيح التلقائي)
                  </label>
                  <input
                    type="text"
                    value={newAnswerText}
                    onChange={(e) => setNewAnswerText(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border-2 border-emerald-300 bg-emerald-50/40 px-3 text-sm font-bold"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  شرح قصير (اختياري)
                </label>
                <input
                  type="text"
                  value={newExplanation}
                  onChange={(e) => setNewExplanation(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>
            <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-slate-700"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-blue-700 px-6 text-sm font-bold text-white hover:bg-blue-800"
              >
                حفظ في البنك
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
