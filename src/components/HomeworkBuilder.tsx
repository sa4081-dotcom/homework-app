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
  ScanText,
  Images,
  Eye,
} from 'lucide-react';
import { Classroom, Homework, Question, QuestionType } from '../types';
import {
  compressImageForUpload,
  createId,
  getOptionLetterArabic,
  isTextQuestion,
  QUESTION_TYPE_LABELS,
  toAr,
  toLocalDateTimeInput,
} from '../lib/arabic';
import { getLessonPages, saveLessonPage } from '../lib/mediaStore';
import { extractTextFromImagesWithOcr } from '../lib/ocrClient';
import { LessonPagesViewer } from './LessonPagesViewer';
import { RuleQuestionPanel } from './RuleQuestionPanel';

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
  if (type === 'fill_blank') {
    return {
      id: createId('q'),
      type: 'fill_blank',
      text: '',
      options: [],
      correctIndex: 0,
      answerText: '',
      acceptedAnswers: [],
      explanation: '',
      source: 'manual',
    };
  }
  if (type === 'short_answer') {
    return {
      id: createId('q'),
      type: 'short_answer',
      text: '',
      options: [],
      correctIndex: 0,
      answerText: '',
      acceptedAnswers: [],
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
  initialDraft,
  onSave,
  onCancel,
  onNotify,
}: {
  classes: Classroom[];
  initialClassId: string | null;
  editingHomework: Homework | null;
  initialDraft?: {
    title: string;
    subject: string;
    questions: Question[];
  } | null;
  onSave: (hw: Homework) => void;
  onCancel: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const defaultStart = new Date();
  const defaultDeadline = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

  const [classId, setClassId] = useState(
    editingHomework?.classId ?? initialClassId ?? classes[0]?.id ?? ''
  );
  const [title, setTitle] = useState(
    editingHomework?.title ?? initialDraft?.title ?? ''
  );
  const [subject, setSubject] = useState(
    editingHomework?.subject ?? initialDraft?.subject ?? ''
  );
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
    editingHomework?.questions ?? initialDraft?.questions ?? []
  );

  // Multi-page lesson + browser OCR + rule-based text state
  const [activeTab, setActiveTab] = useState<'book' | 'manual'>(
    (initialDraft && initialDraft.questions.length > 0) ||
      (editingHomework &&
        editingHomework.questions.length > 0 &&
        !(editingHomework.lessonPageIds?.length))
      ? 'manual'
      : 'book'
  );
  const [lessonPages, setLessonPages] = useState<LessonPageItem[]>([]);
  const [lessonText, setLessonText] = useState('');
  const [ocrRunning, setOcrRunning] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);
  const [ocrError, setOcrError] = useState('');
  const [savingPages, setSavingPages] = useState(false);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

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
    setOcrError('');
    const remainingSlots = MAX_LESSON_PAGES - lessonPages.length;
    if (remainingSlots <= 0) {
      onNotify(`الحد الأقصى هو ${toAr(MAX_LESSON_PAGES)} صفحة لكل واجب.`, 'info');
      return;
    }

    const files = Array.from(fileList).slice(0, remainingSlots);
    const added: LessonPageItem[] = [];
    for (const file of files) {
      try {
        const compressed = await compressImageForUpload(file, 1500, 0.85);
        added.push({
          id: createId('pg'),
          previewUrl: compressed.previewUrl,
          base64: compressed.base64,
          mimeType: compressed.mimeType,
        });
      } catch {
        // Skip unreadable image and continue batch
      }
    }

    if (added.length > 0) {
      setLessonPages((prev) => [...prev, ...added]);
      onNotify(
        `تمت إضافة ${toAr(added.length)} ${
          added.length === 1 ? 'صفحة' : 'صفحات'
        }. اضغط "قراءة النص من الصور" أو الصق نص الدرس مباشرة.`,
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

  const handleExtractTextWithOcr = async () => {
    if (lessonPages.length === 0) {
      setOcrError('أضف صورة واحدة على الأقل أولاً، أو الصق نص الدرس يدوياً في المربع أدناه.');
      return;
    }

    setOcrError('');
    setOcrRunning(true);
    setProgressPercent(2);
    setProgressText('جارٍ تجهيز قارئ النصوص العربي داخل المتصفح...');

    try {
      const results = await extractTextFromImagesWithOcr(
        lessonPages.map((p) => p.previewUrl),
        (info) => {
          setProgressPercent(info.overallProgress);
          setProgressText(
            `صفحة ${toAr(info.pageIndex + 1)} من ${toAr(info.totalPages)}: ${info.statusText}`
          );
        }
      );

      const nonEmpty = results
        .map((r) => r.text.trim())
        .filter(Boolean);

      if (nonEmpty.length === 0) {
        setOcrError(
          'لم يتم العثور على نص واضح في الصور. جرّب صوراً أوضح وإضاءة أفضل، أو الصق نص الدرس يدوياً في المربع أدناه.'
        );
        return;
      }

      const combined = nonEmpty.join('\n\n');
      setLessonText((prev) => (prev.trim() ? `${prev.trim()}\n\n${combined}` : combined));
      setLessonPages((prev) =>
        prev.map((p, idx) => ({
          ...p,
          extractedText: results[idx]?.text ?? p.extractedText,
        }))
      );
      onNotify(
        `تم استخراج النص من ${toAr(nonEmpty.length)} ${
          nonEmpty.length === 1 ? 'صفحة' : 'صفحات'
        }. اضغط على أي كلمة أو رقم أدناه لتوليد الأسئلة.`,
        'success'
      );
    } catch (err) {
      const detail = err instanceof Error ? err.message : '';
      setOcrError(
        `تعذّر تشغيل قارئ النصوص داخل المتصفح${
          detail ? ` (${detail})` : ''
        }. يمكنك لصق نص الدرس يدوياً في المربع أدناه والمتابعة فوراً دون أي مشاكل.`
      );
    } finally {
      setOcrRunning(false);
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

  const addGeneratedQuestions = (items: Question[]) => {
    setQuestions((prev) => [...prev, ...items]);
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
        answerText: undefined,
        acceptedAnswers: undefined,
      });
    } else if (nextType === 'mcq') {
      const seed = (q.answerText ?? '').trim();
      updateQuestion(q.id, {
        type: 'mcq',
        options: [seed, '', '', ''],
        correctIndex: 0,
        answerText: undefined,
        acceptedAnswers: undefined,
      });
    } else {
      const seed =
        q.answerText ??
        (q.options[q.correctIndex] && q.type === 'mcq'
          ? q.options[q.correctIndex]
          : '');
      updateQuestion(q.id, {
        type: nextType,
        options: [],
        correctIndex: 0,
        answerText: seed,
        acceptedAnswers: q.acceptedAnswers ?? [],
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
      onNotify('أضف سؤالاً واحداً على الأقل من نص الدرس أو يدوياً.', 'error');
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
        if (isTextQuestion(q) && !(q.answerText ?? '').trim()) {
          onNotify(
            `يرجى كتابة الإجابة النموذجية للسؤال رقم ${toAr(i + 1)} للتصحيح التلقائي.`,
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

    // Persist ALL lesson page photos into IndexedDB so students can view them while solving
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
        questions: questions.map((q) => {
          if (q.type === 'true_false') {
            return {
              ...q,
              text: q.text.trim(),
              options: ['صح', 'خطأ'],
              explanation: q.explanation?.trim() ?? '',
            };
          }
          if (isTextQuestion(q)) {
            return {
              ...q,
              text: q.text.trim(),
              options: [],
              correctIndex: 0,
              answerText: (q.answerText ?? '').trim(),
              acceptedAnswers: (q.acceptedAnswers ?? [])
                .map((a) => a.trim())
                .filter(Boolean),
              explanation: q.explanation?.trim() ?? '',
            };
          }
          return {
            ...q,
            text: q.text.trim(),
            options: q.options.map((o) => o.trim()),
            explanation: q.explanation?.trim() ?? '',
          };
        }),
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
              استخرج النص من صفحات الكتاب داخل المتصفح (بدون إنترنت أو مفتاح أو ذكاء اصطناعي) أو أضف أسئلة يدوياً.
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
                مثال: {toAr(performanceGrade)} من {toAr(performanceGrade)} عند الإنجاز، مع تصحيح تلقائي حسب إجاباتك.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Multi-Page OCR + Rule-based OR Manual Question Switcher */}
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
              <span>صور ونص الدرس ({toAr(lessonPages.length)})</span>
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
              <span>إضافة يدوية سريعة</span>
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
                disabled={ocrRunning || lessonPages.length >= MAX_LESSON_PAGES}
                onClick={() => galleryInputRef.current?.click()}
                className="min-h-[60px] rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/60 hover:bg-blue-50 px-5 flex items-center justify-center gap-2.5 text-base font-bold text-blue-900 transition-colors disabled:opacity-50"
              >
                <Images className="h-5 w-5 text-blue-700 shrink-0" />
                <span>اختيار عدة صور من المعرض</span>
              </button>
              <button
                type="button"
                disabled={ocrRunning || lessonPages.length >= MAX_LESSON_PAGES}
                onClick={() => cameraInputRef.current?.click()}
                className="min-h-[60px] rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 hover:bg-emerald-50 px-5 flex items-center justify-center gap-2.5 text-base font-bold text-emerald-900 transition-colors disabled:opacity-50"
              >
                <Camera className="h-5 w-5 text-emerald-700 shrink-0" />
                <span>تصوير صفحة بالكاميرا</span>
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-500 tabular-nums">
              أضف حتى {toAr(MAX_LESSON_PAGES)} صفحة للدرس الواحد ({toAr(lessonPages.length)} / {toAr(MAX_LESSON_PAGES)} مضافة). ستُعرض جميع الصفحات للطالب كمرجع أثناء الحل.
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
                        disabled={idx === 0 || ocrRunning}
                        onClick={() => moveLessonPage(idx, -1)}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        title="تقديم الصفحة"
                        aria-label="تقديم الصفحة"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={ocrRunning}
                        onClick={() => deleteLessonPageItem(page.id)}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-30"
                        title="حذف الصفحة"
                        aria-label="حذف الصفحة"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === lessonPages.length - 1 || ocrRunning}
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

            {/* OCR CTA + Progress Bar */}
            {ocrRunning ? (
              <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5 space-y-3">
                <div className="flex items-center gap-3 text-blue-900">
                  <Loader2 className="h-6 w-6 animate-spin shrink-0" />
                  <span className="text-sm sm:text-base font-bold">
                    {progressText || 'جارٍ قراءة النص داخل المتصفح...'}
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-blue-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-700 transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="text-xs sm:text-sm text-blue-800 tabular-nums">
                  التقدم: {toAr(progressPercent)}٪ — يتم الاستخراج داخل متصفحك مجاناً وبدون أي مفتاح أو خادم
                </div>
              </div>
            ) : (
              lessonPages.length > 0 && (
                <button
                  type="button"
                  onClick={handleExtractTextWithOcr}
                  className="w-full min-h-[54px] rounded-2xl bg-blue-700 text-white text-base sm:text-lg font-bold hover:bg-blue-800 shadow-xs transition-colors flex items-center justify-center gap-2"
                >
                  <ScanText className="h-5 w-5" />
                  <span>
                    قراءة النص من الصور داخل المتصفح ({toAr(lessonPages.length)})
                  </span>
                </button>
              )
            )}

            {ocrError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 leading-relaxed"
              >
                {ocrError}
              </div>
            )}

            {/* Rule-based text -> tap word/number -> 3 question types */}
            <RuleQuestionPanel
              lessonText={lessonText}
              onChangeLessonText={setLessonText}
              onAddQuestions={addGeneratedQuestions}
              onNotify={onNotify}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => addManualQuestion('mcq')}
              className="min-h-[56px] rounded-2xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-900 px-5 flex items-center justify-center gap-2 text-base font-bold transition-colors"
            >
              <Plus className="h-5 w-5" />
              <span>اختيار من متعدد ({toAr(4)} خيارات)</span>
            </button>
            <button
              type="button"
              onClick={() => addManualQuestion('true_false')}
              className="min-h-[56px] rounded-2xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-900 px-5 flex items-center justify-center gap-2 text-base font-bold transition-colors"
            >
              <Plus className="h-5 w-5" />
              <span>صح أو خطأ</span>
            </button>
            <button
              type="button"
              onClick={() => addManualQuestion('fill_blank')}
              className="min-h-[56px] rounded-2xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-amber-900 px-5 flex items-center justify-center gap-2 text-base font-bold transition-colors"
            >
              <Plus className="h-5 w-5" />
              <span>أكمل الفراغ (___)</span>
            </button>
            <button
              type="button"
              onClick={() => addManualQuestion('short_answer')}
              className="min-h-[56px] rounded-2xl border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-900 px-5 flex items-center justify-center gap-2 text-base font-bold transition-colors"
            >
              <Plus className="h-5 w-5" />
              <span>إجابة قصيرة</span>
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
            <div className="flex flex-wrap items-center gap-1.5">
              {(['mcq', 'true_false', 'fill_blank', 'short_answer'] as const).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => addManualQuestion(t)}
                    className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    + {QUESTION_TYPE_LABELS[t]}
                  </button>
                )
              )}
            </div>
          )}
        </div>

        {questions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500 text-base">
            لا توجد أسئلة بعد. استخرج نص الدرس واضغط على أي كلمة أو رقم، أو أضف سؤالاً يدوياً للبدء.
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
                      {q.source === 'bank'
                        ? 'من بنك الأسئلة'
                        : q.source === 'rule' || q.source === 'ocr'
                        ? 'مولّد من نص الدرس'
                        : q.source === 'ai'
                        ? 'سؤال سابق'
                        : 'سؤال يدوي'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      aria-label="نوع السؤال"
                      value={q.type}
                      onChange={(e) =>
                        switchQuestionType(q, e.target.value as QuestionType)
                      }
                      className="min-h-[38px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs sm:text-sm font-bold text-slate-800 focus:border-blue-600 focus:outline-none"
                    >
                      <option value="mcq">اختيار متعدد</option>
                      <option value="true_false">صح أو خطأ</option>
                      <option value="fill_blank">أكمل الفراغ</option>
                      <option value="short_answer">إجابة قصيرة</option>
                    </select>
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
                    {q.type === 'fill_blank'
                      ? 'نص الجملة (ضع ___ مكان الفراغ)'
                      : 'نص السؤال'}
                  </label>
                  <textarea
                    rows={2}
                    value={q.text}
                    onChange={(e) => updateQuestion(q.id, { text: e.target.value })}
                    placeholder={
                      q.type === 'fill_blank'
                        ? 'مثال: تدور الأرض حول ___ كل سنة.'
                        : 'اكتب نص السؤال بوضوح هنا...'
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base font-medium text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                {/* Type-specific Answer Editor */}
                {q.type === 'true_false' ? (
                  <div className="space-y-2.5">
                    <div className="text-sm font-semibold text-slate-700">
                      الإجابة الصحيحة
                    </div>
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
                  </div>
                ) : q.type === 'mcq' ? (
                  <div className="space-y-2.5">
                    <div className="text-sm font-semibold text-slate-700">
                      الخيارات (اضغط لتحديد الإجابة الصحيحة)
                    </div>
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
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-semibold text-emerald-800 mb-1.5">
                        الإجابة الصحيحة (للتصحيح التلقائي)
                      </label>
                      <input
                        type="text"
                        value={q.answerText ?? ''}
                        onChange={(e) =>
                          updateQuestion(q.id, { answerText: e.target.value })
                        }
                        placeholder="مثال: الشمس"
                        className="w-full min-h-[48px] rounded-xl border-2 border-emerald-300 bg-emerald-50/40 px-4 text-base font-bold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                        إجابات بديلة مقبولة (اختياري، مفصولة بفاصلة)
                      </label>
                      <input
                        type="text"
                        value={(q.acceptedAnswers ?? []).join('، ')}
                        onChange={(e) =>
                          updateQuestion(q.id, {
                            acceptedAnswers: e.target.value
                              .split(/[،,]/)
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="مثال: نجم الشمس، شمس"
                        className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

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
                    placeholder="مثال: لأن الأرض تدور حول الشمس دورة كاملة كل سنة."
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
    </div>
  );
}
