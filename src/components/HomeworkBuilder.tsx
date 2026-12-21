import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Plus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  ArrowUp,
  ArrowDown,
  FileText,
  Send,
  Save,
  Sparkles,
  Images,
  Eye,
} from 'lucide-react';
import { Classroom, Homework, Question, QuestionType } from '../types';
import {
  compressImageForUpload,
  createId,
  getOptionLetterArabic,
  toAr,
  toLocalDateTimeInput,
} from '../lib/arabic';
import { getLessonPages, saveLessonPage } from '../lib/mediaStore';
import {
  GeminiClientError,
  generateQuestionsFromLessonWithGemini,
  getStoredGeminiKey,
  readLessonPageWithGemini,
} from '../lib/geminiClient';
import { LessonPagesViewer } from './LessonPagesViewer';

const MAX_LESSON_PAGES = 15;

interface LessonPageItem {
  id: string;
  previewUrl: string;
  base64?: string;
  mimeType: string;
  extractedText?: string;
}

function createBlankQuestion(type: QuestionType): Question {
  if (type === 'true_false') {
    return {
      id: createId('q'),
      type: 'true_false',
      text: '',
      options: ['صح', 'خطأ'],
      correctIndex: 0,
      explanation: '',
      source: 'manual',
    };
  }
  return {
    id: createId('q'),
    type: 'mcq',
    text: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    explanation: '',
    source: 'manual',
  };
}

export function HomeworkBuilder({
  classes,
  initialClassId,
  editingHomework,
  onSave,
  onCancel,
  onNotify,
  onOpenSettings,
}: {
  classes: Classroom[];
  initialClassId: string | null;
  editingHomework: Homework | null;
  onSave: (hw: Homework) => void;
  onCancel: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onOpenSettings?: () => void;
}) {
  const defaultStart = new Date();
  const defaultDeadline = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

  const [classId, setClassId] = useState(
    editingHomework?.classId ?? initialClassId ?? classes[0]?.id ?? ''
  );
  const [title, setTitle] = useState(editingHomework?.title ?? '');
  const [subject, setSubject] = useState(editingHomework?.subject ?? '');
  const [startAt, setStartAt] = useState(
    toLocalDateTimeInput(editingHomework?.startAt ?? defaultStart.toISOString())
  );
  const [deadlineAt, setDeadlineAt] = useState(
    toLocalDateTimeInput(editingHomework?.deadlineAt ?? defaultDeadline.toISOString())
  );
  const [performanceGrade, setPerformanceGrade] = useState(
    editingHomework?.performanceGrade ?? 10
  );
  const [questions, setQuestions] = useState<Question[]>(
    editingHomework?.questions ?? []
  );

  // Multi-page lesson state
  const [activeTab, setActiveTab] = useState<'book' | 'manual'>(
    editingHomework &&
      editingHomework.questions.length > 0 &&
      !(editingHomework.lessonPageIds?.length)
      ? 'manual'
      : 'book'
  );
  const [lessonPages, setLessonPages] = useState<LessonPageItem[]>([]);
  const [questionCount, setQuestionCount] = useState(8);
  const [subjectHint, setSubjectHint] = useState('');
  const [generating, setGenerating] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);
  const [aiError, setAiError] = useState('');
  const [savingPages, setSavingPages] = useState(false);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [missingKeyModalOpen, setMissingKeyModalOpen] = useState(false);

  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  // Load previously saved lesson pages when editing an existing homework
  useEffect(() => {
    const ids = editingHomework?.lessonPageIds;
    if (!ids || ids.length === 0) return;
    let cancelled = false;
    getLessonPages(ids).then((items) => {
      if (cancelled || items.length === 0) return;
      setLessonPages(
        items.map((it) => ({
          id: it.id,
          previewUrl: it.url,
          base64: it.url.includes(',') ? it.url.split(',')[1] : it.url,
          mimeType: 'image/jpeg',
        }))
      );
    });
    return () => {
      cancelled = true;
    };
  }, [editingHomework]);

  const handleAddFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setAiError('');
    const remainingSlots = MAX_LESSON_PAGES - lessonPages.length;
    if (remainingSlots <= 0) {
      onNotify(`الحد الأقصى هو ${toAr(MAX_LESSON_PAGES)} صفحة لكل واجب.`, 'info');
      return;
    }

    const files = Array.from(fileList).slice(0, remainingSlots);
    const added: LessonPageItem[] = [];
    for (const file of files) {
      try {
        const compressed = await compressImageForUpload(file, 1300, 0.8);
        added.push({
          id: createId('pg'),
          previewUrl: compressed.previewUrl,
          base64: compressed.base64,
          mimeType: compressed.mimeType,
        });
      } catch {
        // Skip unreadable image silently and continue batch
      }
    }

    if (added.length > 0) {
      setLessonPages((prev) => [...prev, ...added]);
      onNotify(
        `تمت إضافة ${toAr(added.length)} ${
          added.length === 1 ? 'صفحة' : 'صفحات'
        }. اضغط "توليد الأسئلة من جميع الصفحات" عند الانتهاء.`,
        'success'
      );
    }

    if (fileList.length > remainingSlots) {
      onNotify(
        `تم قبول أول ${toAr(remainingSlots)} صفحات للالتزام بالحد الأقصى (${toAr(MAX_LESSON_PAGES)} صفحة).`,
        'info'
      );
    }

    if (galleryInputRef.current) galleryInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const moveLessonPage = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= lessonPages.length) return;
    const copy = [...lessonPages];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setLessonPages(copy);
  };

  const deleteLessonPageItem = (id: string) => {
    setLessonPages((prev) => prev.filter((p) => p.id !== id));
  };

  const handleGenerateFromAllPages = async () => {
    if (!getStoredGeminiKey()) {
      setMissingKeyModalOpen(true);
      return;
    }

    if (lessonPages.length === 0) {
      setAiError('يرجى إضافة صفحة واحدة على الأقل من الدرس أولاً.');
      return;
    }

    setAiError('');
    setGenerating(true);
    setProgressPercent(0);

    try {
      const total = lessonPages.length;
      const extractedPages: Array<{ pageNumber: number; content: string }> = [];

      // Step 1: Read EVERY page sequentially with truthful progress indicator
      for (let i = 0; i < total; i++) {
        const page = lessonPages[i];
        setProgressText(`جارٍ قراءة الصفحة ${toAr(i + 1)} من ${toAr(total)}...`);
        setProgressPercent(Math.round(((i + 0.4) / (total + 1)) * 100));

        if (page.extractedText) {
          extractedPages.push({ pageNumber: i + 1, content: page.extractedText });
          continue;
        }

        const base64Data =
          page.base64 ??
          (page.previewUrl.includes(',')
            ? page.previewUrl.split(',')[1]
            : page.previewUrl);

        const content = await readLessonPageWithGemini({
          imageBase64: base64Data,
          mimeType: page.mimeType || 'image/jpeg',
          pageNumber: i + 1,
          totalPages: total,
        });

        // Cache extracted text on the page object so retries are instant
        setLessonPages((prev) =>
          prev.map((p) => (p.id === page.id ? { ...p, extractedText: content } : p))
        );
        if (content) {
          extractedPages.push({ pageNumber: i + 1, content });
        }
        setProgressPercent(Math.round(((i + 1) / (total + 1)) * 100));
      }

      if (extractedPages.length === 0) {
        setAiError('لم يُعثر على نص واضح في الصفحات المرفوعة. جرّب صوراً أوضح.');
        return;
      }

      // Step 2: Synthesize ALL pages together as ONE unified lesson
      setProgressText(
        `جارٍ توليد الأسئلة من كامل الدرس (${toAr(total)} ${
          total === 1 ? 'صفحة' : 'صفحات'
        })...`
      );
      setProgressPercent(92);

      const genPayload = await generateQuestionsFromLessonWithGemini({
        pages: extractedPages,
        questionCount,
        subjectHint: subjectHint.trim() || subject.trim(),
      });

      const generated = (genPayload.questions ?? []).map((q) => ({
        id: createId('q'),
        type: q.type,
        text: q.text,
        options:
          q.type === 'true_false'
            ? ['صح', 'خطأ']
            : [...q.options, '', '', '', ''].slice(0, 4),
        correctIndex: q.correctIndex,
        explanation: q.explanation ?? '',
        source: 'ai' as const,
      }));

      if (generated.length === 0) {
        setAiError('لم تُولَّد أسئلة كافية من الصفحات. جرّب صوراً أوضح.');
        return;
      }

      setProgressPercent(100);
      setQuestions((prev) => [...prev, ...generated]);
      if (!title.trim() && genPayload.suggestedTitle) {
        setTitle(genPayload.suggestedTitle);
      }
      onNotify(
        `تمت قراءة ${toAr(total)} ${
          total === 1 ? 'صفحة' : 'صفحات'
        } وتوليد ${toAr(generated.length)} أسئلة تغطي كامل الدرس.`,
        'success'
      );
    } catch (err) {
      if (err instanceof GeminiClientError) {
        if (err.code === 'missing_key') {
          setMissingKeyModalOpen(true);
          return;
        }
        setAiError(err.message);
        return;
      }
      setAiError(
        'المفتاح خطأ، تأكد منه أو احصل على مفتاح جديد'
      );
    } finally {
      setGenerating(false);
      setProgressText('');
      setProgressPercent(0);
    }
  };

  const addManualQuestion = (type: QuestionType) => {
    setQuestions((prev) => [...prev, createBlankQuestion(type)]);
    setTimeout(() => {
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }, 60);
  };

  const updateQuestion = (id: string, patch: Partial<Question>) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, ...patch } : q))
    );
  };

  const switchQuestionType = (q: Question, nextType: QuestionType) => {
    if (q.type === nextType) return;
    if (nextType === 'true_false') {
      updateQuestion(q.id, {
        type: 'true_false',
        options: ['صح', 'خطأ'],
        correctIndex: 0,
      });
    } else {
      updateQuestion(q.id, {
        type: 'mcq',
        options: ['', '', '', ''],
        correctIndex: 0,
      });
    }
  };

  const updateOption = (q: Question, optIdx: number, value: string) => {
    const next = [...q.options];
    next[optIdx] = value;
    updateQuestion(q.id, { options: next });
  };

  const deleteQuestion = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const moveQuestion = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= questions.length) return;
    const copy = [...questions];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setQuestions(copy);
  };

  const validateAndSave = async (status: 'published' | 'draft') => {
    if (!classId) {
      onNotify('يرجى اختيار الفصل الدراسي.', 'error');
      return;
    }
    if (!title.trim()) {
      onNotify('يرجى كتابة عنوان الواجب.', 'error');
      return;
    }
    if (questions.length === 0) {
      onNotify('أضف سؤالاً واحداً على الأقل من صفحات الكتاب أو يدوياً.', 'error');
      return;
    }

    if (status === 'published') {
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        if (!q.text.trim()) {
          onNotify(`السؤال رقم ${toAr(i + 1)} فارغ. يرجى كتابة نص السؤال.`, 'error');
          return;
        }
        if (q.type === 'mcq' && q.options.some((o) => !o.trim())) {
          onNotify(
            `يرجى إكمال جميع الخيارات الأربعة للسؤال رقم ${toAr(i + 1)}.`,
            'error'
          );
          return;
        }
      }
    }

    const startIso = startAt
      ? new Date(startAt).toISOString()
      : new Date().toISOString();
    const endIso = deadlineAt
      ? new Date(deadlineAt).toISOString()
      : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();

    if (new Date(endIso).getTime() <= new Date(startIso).getTime()) {
      onNotify('يجب أن يكون موعد التسليم بعد وقت البداية.', 'error');
      return;
    }

    // Persist ALL lesson page photos into IndexedDB so students can swipe through them
    setSavingPages(true);
    try {
      const savedPageIds: string[] = [];
      for (const page of lessonPages) {
        await saveLessonPage(page.id, page.previewUrl);
        savedPageIds.push(page.id);
      }

      const now = new Date().toISOString();
      const hw: Homework = {
        id: editingHomework?.id ?? createId('hw'),
        classId,
        title: title.trim(),
        subject: subject.trim(),
        startAt: startIso,
        deadlineAt: endIso,
        performanceGrade: Math.max(1, Math.min(100, Number(performanceGrade) || 10)),
        status,
        questions: questions.map((q) => ({
          ...q,
          text: q.text.trim(),
          options:
            q.type === 'true_false'
              ? ['صح', 'خطأ']
              : q.options.map((o) => o.trim()),
          explanation: q.explanation?.trim() ?? '',
        })),
        lessonPageIds:
          savedPageIds.length > 0 ? savedPageIds : editingHomework?.lessonPageIds,
        lessonPageCount:
          savedPageIds.length > 0
            ? savedPageIds.length
            : editingHomework?.lessonPageCount,
        createdAt: editingHomework?.createdAt ?? now,
        updatedAt: now,
      };

      onSave(hw);
    } finally {
      setSavingPages(false);
    }
  };

  return (
    <div className="space-y-6 pb-28 sm:pb-12">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shrink-0"
            aria-label="العودة"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 truncate">
              {editingHomework ? 'تعديل الواجب' : 'إنشاء واجب جديد'}
            </h2>
            <p className="text-sm text-slate-600">
              ارفع عدة صفحات من الدرس ليقرأها الذكاء الاصطناعي معاً، أو أضف أسئلة يدوياً.
            </p>
          </div>
        </div>
      </div>

      {/* Homework Details Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <h3 className="text-lg font-bold text-slate-900">بيانات الواجب الأساسية</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              عنوان الواجب
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: مراجعة الفصل الثاني - الكسور"
              className="w-full min-h-[50px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              الفصل الدراسي
            </label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full min-h-[50px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} ({cls.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              المادة (اختياري)
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="مثال: العلوم / الرياضيات / لغتي"
              className="w-full min-h-[50px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              وقت البداية
            </label>
            <input
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="w-full min-h-[50px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              آخر موعد للتسليم
            </label>
            <input
              type="datetime-local"
              value={deadlineAt}
              onChange={(e) => setDeadlineAt(e.target.value)}
              className="w-full min-h-[50px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              درجة الأداء الكاملة (تُمنح لكل طالب يكمل الواجب)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min={1}
                max={100}
                value={performanceGrade}
                onChange={(e) => setPerformanceGrade(Number(e.target.value))}
                className="w-28 min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base font-bold text-slate-900 text-center tabular-nums focus:border-blue-600 focus:outline-none"
              />
              <span className="text-sm text-slate-600">
                مثال: {toAr(performanceGrade)} من {toAr(performanceGrade)} عند الإنجاز، مع تصنيف جودة تلقائي حسب الإجابات الصحيحة.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Multi-Page Book Upload OR Manual Question Switcher */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-slate-900">
            صفحات الدرس والأسئلة
          </h3>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab('book')}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${
                activeTab === 'book'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Images className="h-4 w-4" />
              <span>صفحات الكتاب ({toAr(lessonPages.length)})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('manual')}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${
                activeTab === 'manual'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Plus className="h-4 w-4" />
              <span>سؤال يدوي</span>
            </button>
          </div>
        </div>

        {activeTab === 'book' ? (
          <div className="space-y-5">
            {/* Hidden file inputs: multi-select gallery + camera capture */}
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => handleAddFiles(e.target.files)}
              className="hidden"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handleAddFiles(e.target.files)}
              className="hidden"
            />

            {/* Two big iPhone-Safari-friendly add buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={generating || lessonPages.length >= MAX_LESSON_PAGES}
                onClick={() => galleryInputRef.current?.click()}
                className="min-h-[60px] rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/60 hover:bg-blue-50 px-5 flex items-center justify-center gap-2.5 text-base font-bold text-blue-900 transition-colors disabled:opacity-50"
              >
                <Images className="h-5 w-5 text-blue-700 shrink-0" />
                <span>اختيار عدة صور من المعرض</span>
              </button>
              <button
                type="button"
                disabled={generating || lessonPages.length >= MAX_LESSON_PAGES}
                onClick={() => cameraInputRef.current?.click()}
                className="min-h-[60px] rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 hover:bg-emerald-50 px-5 flex items-center justify-center gap-2.5 text-base font-bold text-emerald-900 transition-colors disabled:opacity-50"
              >
                <Camera className="h-5 w-5 text-emerald-700 shrink-0" />
                <span>تصوير صفحة بالكاميرا</span>
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-500 tabular-nums">
              أضف حتى {toAr(MAX_LESSON_PAGES)} صفحة للدرس الواحد ({toAr(lessonPages.length)} / {toAr(MAX_LESSON_PAGES)} مضافة). ستُحفظ جميع الصفحات مع الواجب ليتمكن الطالب من تصفحها بالسحب.
            </p>

            {/* Thumbnails Gallery with Reorder / Delete / Zoom */}
            {lessonPages.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {lessonPages.map((page, idx) => (
                  <div
                    key={page.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewIndex(idx)}
                      className="relative aspect-[3/4] w-full overflow-hidden bg-white group"
                    >
                      <img
                        src={page.previewUrl}
                        alt={`صفحة ${toAr(idx + 1)}`}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute top-2 right-2 rounded-lg bg-slate-900/80 text-white text-xs font-bold px-2 py-0.5 tabular-nums">
                        صفحة {toAr(idx + 1)}
                      </span>
                      <span className="absolute inset-0 bg-black/0 group-hover:bg-black/20 flex items-center justify-center transition-colors">
                        <Eye className="h-6 w-6 text-white opacity-0 group-hover:opacity-100" />
                      </span>
                    </button>

                    <div className="flex items-center justify-between gap-1 p-1.5 bg-white border-t border-slate-100">
                      <button
                        type="button"
                        disabled={idx === 0 || generating}
                        onClick={() => moveLessonPage(idx, -1)}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        title="تقديم الصفحة"
                        aria-label="تقديم الصفحة"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={generating}
                        onClick={() => deleteLessonPageItem(page.id)}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-30"
                        title="حذف الصفحة"
                        aria-label="حذف الصفحة"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === lessonPages.length - 1 || generating}
                        onClick={() => moveLessonPage(idx, 1)}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        title="تأخير الصفحة"
                        aria-label="تأخير الصفحة"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Question Count + Hint + Generate All Button */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  عدد الأسئلة المطلوبة من كامل الدرس
                </label>
                <div className="flex items-center gap-1.5">
                  {[5, 6, 8, 10, 12].map((num) => (
                    <button
                      key={num}
                      type="button"
                      disabled={generating}
                      onClick={() => setQuestionCount(num)}
                      className={`flex-1 min-h-[44px] rounded-xl text-sm sm:text-base font-bold tabular-nums transition-colors ${
                        questionCount === num
                          ? 'bg-blue-700 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {toAr(num)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  توجيه إضافي (اختياري)
                </label>
                <input
                  type="text"
                  disabled={generating}
                  value={subjectHint}
                  onChange={(e) => setSubjectHint(e.target.value)}
                  placeholder="مثال: وزّع الأسئلة على جميع صفحات الدرس"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Generate from ALL pages CTA + Real Progress Bar */}
            {generating ? (
              <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5 space-y-3">
                <div className="flex items-center gap-3 text-blue-900">
                  <Loader2 className="h-6 w-6 animate-spin shrink-0" />
                  <span className="text-base sm:text-lg font-bold">
                    {progressText || 'جارٍ قراءة صفحات الدرس...'}
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-blue-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-700 transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="text-xs sm:text-sm text-blue-800 tabular-nums">
                  التقدم: {toAr(progressPercent)}٪ — يتم تحليل جميع الصفحات معاً كدرس واحد
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={lessonPages.length === 0}
                onClick={handleGenerateFromAllPages}
                className="w-full min-h-[54px] rounded-2xl bg-blue-700 text-white text-base sm:text-lg font-bold hover:bg-blue-800 disabled:opacity-50 shadow-xs transition-colors flex items-center justify-center gap-2"
              >
                <Sparkles className="h-5 w-5" />
                <span>
                  توليد الأسئلة من جميع الصفحات ({toAr(lessonPages.length)})
                </span>
              </button>
            )}

            {aiError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
              >
                {aiError}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => addManualQuestion('mcq')}
              className="min-h-[56px] rounded-2xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-900 px-5 flex items-center justify-center gap-2 text-base font-bold transition-colors"
            >
              <Plus className="h-5 w-5" />
              <span>إضافة سؤال اختيار من متعدد ({toAr(4)} خيارات)</span>
            </button>
            <button
              type="button"
              onClick={() => addManualQuestion('true_false')}
              className="min-h-[56px] rounded-2xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-900 px-5 flex items-center justify-center gap-2 text-base font-bold transition-colors"
            >
              <Plus className="h-5 w-5" />
              <span>إضافة سؤال صح أو خطأ</span>
            </button>
          </div>
        )}
      </section>

      {/* Review & Edit Questions List */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-700" />
            <h3 className="text-xl font-extrabold text-slate-900">
              مراجعة الأسئلة ({toAr(questions.length)})
            </h3>
          </div>
          {questions.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => addManualQuestion('mcq')}
                className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-blue-700 hover:bg-blue-50 whitespace-nowrap"
              >
                + اختيار من متعدد
              </button>
              <button
                type="button"
                onClick={() => addManualQuestion('true_false')}
                className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 whitespace-nowrap"
              >
                + صح أو خطأ
              </button>
            </div>
          )}
        </div>

        {questions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500 text-base">
            لا توجد أسئلة بعد. أضف صفحات الدرس وولّد الأسئلة منها أو أضف سؤالاً يدوياً للبدء.
          </div>
        ) : (
          <div className="space-y-4">
            {questions.map((q, index) => (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-8 min-w-8 px-2 items-center justify-center rounded-lg bg-blue-700 text-white text-sm font-bold tabular-nums">
                      {toAr(index + 1)}
                    </span>
                    <span className="text-sm font-semibold text-slate-500">
                      {q.source === 'ai' ? 'مولّد من صفحات الدرس' : 'سؤال يدوي'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="flex rounded-lg bg-slate-100 p-0.5">
                      <button
                        type="button"
                        onClick={() => switchQuestionType(q, 'mcq')}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-bold whitespace-nowrap ${
                          q.type === 'mcq'
                            ? 'bg-white text-blue-700 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        اختيار متعدد
                      </button>
                      <button
                        type="button"
                        onClick={() => switchQuestionType(q, 'true_false')}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-bold whitespace-nowrap ${
                          q.type === 'true_false'
                            ? 'bg-white text-emerald-700 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        صح / خطأ
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveQuestion(index, -1)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                      aria-label="تحريك لأعلى"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={index === questions.length - 1}
                      onClick={() => moveQuestion(index, 1)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                      aria-label="تحريك لأسفل"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteQuestion(q.id)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                      aria-label="حذف السؤال"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    نص السؤال
                  </label>
                  <textarea
                    rows={2}
                    value={q.text}
                    onChange={(e) => updateQuestion(q.id, { text: e.target.value })}
                    placeholder="اكتب نص السؤال بوضوح هنا..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base font-medium text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="space-y-2.5">
                  <div className="text-sm font-semibold text-slate-700">
                    الخيارات (اضغط لتحديد الإجابة الصحيحة)
                  </div>
                  {q.type === 'true_false' ? (
                    <div className="grid grid-cols-2 gap-3">
                      {['صح', 'خطأ'].map((label, optIdx) => {
                        const isCorrect = q.correctIndex === optIdx;
                        return (
                          <button
                            key={label}
                            type="button"
                            onClick={() =>
                              updateQuestion(q.id, { correctIndex: optIdx })
                            }
                            className={`min-h-[52px] rounded-xl border-2 px-4 flex items-center justify-center gap-2 text-base font-bold transition-colors ${
                              isCorrect
                                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <CheckCircle2
                              className={`h-5 w-5 ${
                                isCorrect ? 'text-emerald-600' : 'text-slate-300'
                              }`}
                            />
                            <span>{label}</span>
                            {isCorrect && <span className="text-xs">(الصحيحة)</span>}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {q.options.map((opt, optIdx) => {
                        const isCorrect = q.correctIndex === optIdx;
                        return (
                          <div
                            key={optIdx}
                            className={`flex items-center gap-2 rounded-xl border-2 p-2 transition-colors ${
                              isCorrect
                                ? 'border-emerald-500 bg-emerald-50/60'
                                : 'border-slate-200 bg-white'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                updateQuestion(q.id, { correctIndex: optIdx })
                              }
                              className={`min-h-[42px] min-w-[42px] rounded-lg flex items-center justify-center text-sm font-bold shrink-0 transition-colors ${
                                isCorrect
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-100 text-slate-600 hover:bg-emerald-100'
                              }`}
                              title="تحديد كإجابة صحيحة"
                            >
                              {isCorrect ? (
                                <CheckCircle2 className="h-5 w-5" />
                              ) : (
                                getOptionLetterArabic(optIdx)
                              )}
                            </button>
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) =>
                                updateOption(q, optIdx, e.target.value)
                              }
                              placeholder={`الخيار ${getOptionLetterArabic(optIdx)}`}
                              className="flex-1 min-w-0 bg-transparent text-base text-slate-900 px-1 py-1.5 focus:outline-none"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    شرح قصير يظهر للطالب بعد الحل (اختياري)
                  </label>
                  <input
                    type="text"
                    value={q.explanation ?? ''}
                    onChange={(e) =>
                      updateQuestion(q.id, { explanation: e.target.value })
                    }
                    placeholder="مثال: لأن النبات ينمو ويتنفس ويحتاج إلى ماء وضوء."
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm sm:text-base text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bottom Publish / Save Draft Action Bar */}
      <div className="fixed sm:static bottom-0 left-0 right-0 z-30 bg-white/95 sm:bg-transparent backdrop-blur-md border-t sm:border-t-0 border-slate-200 p-4 sm:p-0 pb-safe">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row gap-3 sm:justify-end">
          <button
            type="button"
            disabled={savingPages}
            onClick={() => validateAndSave('draft')}
            className="order-2 sm:order-1 inline-flex items-center justify-center gap-2 min-h-[50px] rounded-xl border border-slate-300 bg-white px-6 text-base font-bold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            <Save className="h-5 w-5" />
            <span>حفظ كمسودة</span>
          </button>
          <button
            type="button"
            disabled={savingPages}
            onClick={() => validateAndSave('published')}
            className="order-1 sm:order-2 inline-flex items-center justify-center gap-2 min-h-[52px] rounded-xl bg-blue-700 px-8 text-base font-bold text-white hover:bg-blue-800 shadow-sm transition-colors disabled:opacity-50"
          >
            {savingPages ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
            <span>
              {savingPages
                ? 'جارٍ حفظ صفحات الدرس...'
                : `نشر الواجب للطلاب (${toAr(questions.length)})`}
            </span>
          </button>
        </div>
      </div>

      {/* Preview selected thumbnail full screen */}
      <LessonPagesViewer
        open={previewIndex !== null}
        title={title.trim() || 'معاينة صفحات الدرس'}
        initialUrls={lessonPages.map((p) => p.previewUrl)}
        initialIndex={previewIndex ?? 0}
        onClose={() => setPreviewIndex(null)}
      />

      {/* Missing Gemini API key popup */}
      {missingKeyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="missing-key-title"
          onClick={() => setMissingKeyModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              id="missing-key-title"
              className="text-xl font-extrabold text-slate-900"
            >
              أضف مفتاح Gemini أولاً
            </h3>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              لقراءة صفحات الدرس وتوليد الأسئلة تلقائياً، أضف مفتاحك من صفحة الإعدادات.
            </p>
            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMissingKeyModalOpen(false);
                  onOpenSettings?.();
                }}
                className="w-full min-h-[48px] rounded-xl bg-blue-700 px-5 text-base font-bold text-white hover:bg-blue-800 transition-colors"
              >
                الذهاب للإعدادات
              </button>
              <button
                type="button"
                onClick={() => setMissingKeyModalOpen(false)}
                className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-white px-5 text-base font-bold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
