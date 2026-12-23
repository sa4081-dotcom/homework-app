import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FileUp,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  BankQuestion,
  QuestionBank,
  QuestionDifficulty,
} from '../types';
import {
  getOptionLetterArabic,
  normalizeAnswerForCompare,
  QUESTION_TYPE_LABELS,
  toAr,
} from '../lib/arabic';
import {
  convertParsedItemsToBankQuestions,
  parseBankFile,
  parseBankText,
  ParsedBankItem,
} from '../lib/bankParser';
import { DIFFICULTY_META } from '../lib/islamicBankSeed';

const SAMPLE_BANK_TEXT = `القسم: التوحيد
الوحدة: الوحدة الأولى: التوحيد وأقسامه
الدرس: معنى التوحيد وأقسامه

1. ما معنى توحيد الربوبية؟
أ) إفراد الله بأفعاله كالخلق والرزق والتدبير *
ب) الدعاء لغير الله تعالى
ج) ترك العمل الصالح
د) حفظ النصوص فقط

2. توحيد الأسماء والصفات يعني إثبات ما أثبته الله لنفسه من الأسماء الحسنى والصفات العلى.
الإجابة: صح

3. يُسمى إفراد الله بالعبادة توحيد ___.

4. ما الدليل على وجوب توحيد الله في القرآن الكريم؟

مفتاح الإجابات:
3- الألوهية
4- قوله تعالى: وما خلقت الجن والإنس إلا ليعبدون`;

export function ImportBankModal({
  open,
  bank,
  existingQuestions,
  defaultSection,
  onConfirmImport,
  onClose,
}: {
  open: boolean;
  bank: QuestionBank;
  existingQuestions: BankQuestion[];
  defaultSection?: string;
  onConfirmImport: (newQuestions: BankQuestion[], skippedDuplicates: number) => void;
  onClose: () => void;
}) {
  const [method, setMethod] = useState<'paste' | 'file'>('paste');
  const [section, setSection] = useState(
    defaultSection && defaultSection !== 'all'
      ? defaultSection
      : bank.sections[0] ?? 'التوحيد'
  );
  const [unit, setUnit] = useState('الوحدة الأولى');
  const [lesson, setLesson] = useState('درس مستورد');
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>('medium');

  const [rawText, setRawText] = useState('');
  const [fileLoading, setFileLoading] = useState(false);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [previewItems, setPreviewItems] = useState<ParsedBankItem[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const existingNormSet = useMemo(() => {
    const s = new Set<string>();
    for (const q of existingQuestions) {
      s.add(normalizeAnswerForCompare(q.text));
    }
    return s;
  }, [existingQuestions]);

  const analyzed = useMemo(() => {
    if (!previewItems) return [];
    const seen = new Set<string>();
    return previewItems.map((item) => {
      const key = normalizeAnswerForCompare(item.text);
      const exists = key ? existingNormSet.has(key) : false;
      const dupInBatch = key ? seen.has(key) : false;
      if (key && !exists) seen.add(key);
      return {
        ...item,
        exists,
        dupInBatch,
        isDuplicate: exists || dupInBatch,
        isEmpty: item.text.trim().length < 3,
      };
    });
  }, [previewItems, existingNormSet]);

  const validNewCount = analyzed.filter(
    (x) => !x.isEmpty && !x.isDuplicate
  ).length;
  const dupCount = analyzed.filter((x) => x.isDuplicate).length;

  if (!open) return null;

  const getDefaults = () => ({
    section: section.trim() || bank.sections[0] || 'التوحيد',
    unit: unit.trim() || 'الوحدة الأولى',
    lesson: lesson.trim() || 'درس عام',
    difficulty,
  });

  const handleParseText = () => {
    setError('');
    const items = parseBankText(rawText, getDefaults());
    if (items.length === 0) {
      setError(
        'لم يُعثر على أسئلة واضحة. تأكد من ترقيم الأسئلة (1. 2. 3.) أو إضافة خيارات أ / ب / ج / د.'
      );
      return;
    }
    setPreviewItems(items);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setFileName(file.name);
    setFileLoading(true);
    try {
      const res = await parseBankFile(file, getDefaults());
      if (res.notice) {
        setError(res.notice);
      }
      if (res.items.length === 0) {
        if (!res.notice) {
          setError(
            'لم يُعثر على أسئلة منظمة في الملف. يمكنك نسخ النص ولصقه في تبويب "لصق نص".'
          );
        }
        return;
      }
      setPreviewItems(res.items);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(
        `تعذّر قراءة الملف${msg ? ` (${msg})` : ''}. يمكنك تجربة ملف Word أو Excel أو PDF نصي أو لصق النص مباشرة.`
      );
    } finally {
      setFileLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const updateItem = (tempId: string, patch: Partial<ParsedBankItem>) => {
    setPreviewItems((prev) =>
      prev
        ? prev.map((it) => (it.tempId === tempId ? { ...it, ...patch } : it))
        : prev
    );
  };

  const removeItem = (tempId: string) => {
    setPreviewItems((prev) =>
      prev ? prev.filter((it) => it.tempId !== tempId) : prev
    );
  };

  const handleConfirm = () => {
    const toSave = analyzed.filter((x) => !x.isEmpty && !x.isDuplicate);
    const converted = convertParsedItemsToBankQuestions(toSave, bank.id);
    onConfirmImport(converted, dupCount);
    setPreviewItems(null);
    setRawText('');
    setFileName('');
    setError('');
    onClose();
  };

  const handleReset = () => {
    setPreviewItems(null);
    setError('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-3xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
              استيراد بنك {bank.subject}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {bank.grade} · {bank.semester} — يدعم الترقيم، خيارات أ/ب/ج/د، علامة *، ومفتاح الإجابات في النهاية
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 shrink-0"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {previewItems === null ? (
            <>
              {/* Default Section / Unit / Lesson / Difficulty */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    القسم الافتراضي
                  </label>
                  <select
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900"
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
                    الوحدة الافتراضية
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="الوحدة الأولى"
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    الدرس الافتراضي
                  </label>
                  <input
                    type="text"
                    value={lesson}
                    onChange={(e) => setLesson(e.target.value)}
                    placeholder="اسم الدرس"
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    الصعوبة الافتراضية
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(e.target.value as QuestionDifficulty)
                    }
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900"
                  >
                    <option value="easy">سهل</option>
                    <option value="medium">متوسط</option>
                    <option value="hard">صعب</option>
                  </select>
                </div>
              </div>

              {/* Paste / File Switch */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setMethod('paste');
                    setError('');
                  }}
                  className={`min-h-[46px] rounded-lg text-sm sm:text-base font-bold flex items-center justify-center gap-2 transition-colors ${
                    method === 'paste'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="h-4 w-4" />
                  <span>لصق نص</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMethod('file');
                    setError('');
                  }}
                  className={`min-h-[46px] rounded-lg text-sm sm:text-base font-bold flex items-center justify-center gap-2 transition-colors ${
                    method === 'file'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileUp className="h-4 w-4" />
                  <span>Word / Excel / PDF / Text</span>
                </button>
              </div>

              {method === 'paste' ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-sm font-bold text-slate-800">
                      الصق الأسئلة هنا
                    </label>
                    <button
                      type="button"
                      onClick={() => setRawText(SAMPLE_BANK_TEXT)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>إدراج مثال جاهز للتجربة</span>
                    </button>
                  </div>
                  <textarea
                    rows={8}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder={SAMPLE_BANK_TEXT}
                    className="w-full rounded-2xl border border-slate-300 bg-slate-50 p-4 text-sm sm:text-base text-slate-900 leading-relaxed focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                  <button
                    type="button"
                    onClick={handleParseText}
                    className="w-full min-h-[52px] rounded-xl bg-blue-700 text-white text-base font-bold hover:bg-blue-800 transition-colors"
                  >
                    تحليل ومعاينة الأسئلة
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".docx,.xlsx,.xls,.csv,.pdf,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/plain"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={fileLoading}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/50 hover:bg-blue-50 p-8 flex flex-col items-center justify-center text-center transition-colors disabled:opacity-70"
                  >
                    {fileLoading ? (
                      <>
                        <Loader2 className="h-10 w-10 text-blue-700 animate-spin" />
                        <span className="mt-3 text-base sm:text-lg font-bold text-blue-900">
                          جارٍ قراءة وتحليل الملف داخل المتصفح...
                        </span>
                        <span className="mt-1 text-sm text-slate-600">
                          {fileName}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-700 text-white">
                          <FileUp className="h-7 w-7" />
                        </span>
                        <span className="mt-3 text-base sm:text-lg font-bold text-slate-900">
                          اختر ملف Word أو Excel أو PDF أو TXT
                        </span>
                        <span className="mt-1 text-xs sm:text-sm text-slate-600">
                          يعمل بالكامل داخل متصفحك بدون أي مفتاح أو خادم
                        </span>
                      </>
                    )}
                  </button>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    لجداول Excel: يدعم أعمدة مثل (القسم، الوحدة، الدرس، نص السؤال، أ، ب، ج، د، الإجابة، الصعوبة، الشرح) أو عمود نصي واحد يحتوي الأسئلة المرقمة.
                  </p>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 leading-relaxed"
                >
                  {error}
                </div>
              )}
            </>
          ) : (
            /* Preview Before Saving */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center gap-3 font-bold tabular-nums">
                  <span className="text-emerald-700 inline-flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4" />
                    سيُحفظ: {toAr(validNewCount)} سؤال جديد
                  </span>
                  {dupCount > 0 && (
                    <span className="text-amber-700 inline-flex items-center gap-1">
                      <AlertCircle className="h-4 w-4" />
                      مكرر (سيُتجاهل): {toAr(dupCount)}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-blue-700 font-bold hover:underline"
                >
                  استيراد ملف أو نص آخر
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
                >
                  {error}
                </div>
              )}

              <div className="space-y-3">
                {analyzed.map((item, idx) => (
                  <div
                    key={item.tempId}
                    className={`rounded-2xl border p-4 space-y-3 ${
                      item.isDuplicate
                        ? 'border-amber-300 bg-amber-50/40 opacity-75'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span className="inline-flex h-7 min-w-7 px-2 items-center justify-center rounded-lg bg-blue-700 text-white tabular-nums">
                          {toAr(idx + 1)}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-700">
                          {QUESTION_TYPE_LABELS[item.type]}
                        </span>
                        <span className="rounded-md bg-blue-50 px-2 py-1 text-blue-800">
                          {item.section} · {item.lesson}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 ${
                            DIFFICULTY_META[item.difficulty].badgeClass
                          }`}
                        >
                          {DIFFICULTY_META[item.difficulty].label}
                        </span>
                        {item.isDuplicate && (
                          <span className="rounded-md bg-amber-200 px-2 py-0.5 text-amber-900">
                            موجود مسبقاً — سيُتجاهل
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.tempId)}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                        aria-label="حذف السؤال من المعاينة"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <textarea
                      rows={2}
                      value={item.text}
                      onChange={(e) =>
                        updateItem(item.tempId, { text: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm sm:text-base font-bold text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />

                    {item.type === 'mcq' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {item.options.map((opt, optIdx) => {
                          const isCorrect = item.correctIndex === optIdx;
                          return (
                            <button
                              key={optIdx}
                              type="button"
                              onClick={() =>
                                updateItem(item.tempId, {
                                  correctIndex: optIdx,
                                  answerText: opt,
                                  hasDetectedAnswer: true,
                                })
                              }
                              className={`text-right rounded-xl border px-3 py-2 text-sm flex items-center gap-2 ${
                                isCorrect
                                  ? 'border-emerald-500 bg-emerald-50 font-bold text-emerald-900'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                              }`}
                            >
                              <span className="shrink-0 font-extrabold">
                                {isCorrect ? '✓' : getOptionLetterArabic(optIdx)}
                              </span>
                              <span className="truncate">{opt || '—'}</span>
                            </button>
                          );
                        })}
                      </div>
                    ) : item.type === 'true_false' ? (
                      <div className="flex items-center gap-2">
                        {['صح', 'خطأ'].map((label, optIdx) => (
                          <button
                            key={label}
                            type="button"
                            onClick={() =>
                              updateItem(item.tempId, {
                                correctIndex: optIdx,
                                answerText: label,
                                hasDetectedAnswer: true,
                              })
                            }
                            className={`min-h-[38px] rounded-lg border px-4 text-sm font-bold ${
                              item.correctIndex === optIdx
                                ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                                : 'border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={item.answerText}
                        onChange={(e) =>
                          updateItem(item.tempId, {
                            answerText: e.target.value,
                            hasDetectedAnswer: Boolean(e.target.value.trim()),
                          })
                        }
                        placeholder="اكتب الإجابة النموذجية للتصحيح التلقائي..."
                        className="w-full min-h-[40px] rounded-xl border border-emerald-300 bg-emerald-50/40 px-3 text-sm font-bold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {previewItems !== null && (
          <div className="px-5 sm:px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[46px] rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-slate-700 hover:bg-slate-100"
            >
              رجوع
            </button>
            <button
              type="button"
              disabled={validNewCount === 0}
              onClick={handleConfirm}
              className="min-h-[46px] rounded-xl bg-blue-700 px-6 text-sm sm:text-base font-bold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              حفظ في البنك ({toAr(validNewCount)})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
