import React, { useMemo, useRef, useState } from 'react';
import {
  FileText,
  FileUp,
  Loader2,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Student } from '../types';
import {
  cleanExtractedStudentNames,
  cleanSingleStudentName,
  createId,
  normalizeArabicForCompare,
  toAr,
} from '../lib/arabic';
import {
  extractStudentsFromPdfWithGemini,
  GeminiClientError,
  getStoredGeminiKey,
} from '../lib/geminiClient';

interface PreviewItem {
  id: string;
  name: string;
}

export function ImportNamesModal({
  open,
  classNameLabel,
  existingStudents,
  onConfirmImport,
  onClose,
  onOpenSettings,
}: {
  open: boolean;
  classNameLabel: string;
  existingStudents: Student[];
  onConfirmImport: (newStudents: Student[], skippedDuplicates: number) => void;
  onClose: () => void;
  onOpenSettings?: () => void;
}) {
  const [method, setMethod] = useState<'paste' | 'pdf'>('paste');
  const [rawText, setRawText] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfFileName, setPdfFileName] = useState('');
  const [error, setError] = useState('');

  const [previewItems, setPreviewItems] = useState<PreviewItem[] | null>(null);
  const [manualAddName, setManualAddName] = useState('');
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const existingNormalizedSet = useMemo(() => {
    const s = new Set<string>();
    for (const st of existingStudents) {
      s.add(normalizeArabicForCompare(st.name));
    }
    return s;
  }, [existingStudents]);

  // Analyze duplicate status live as teacher edits preview names
  const analyzedPreview = useMemo(() => {
    if (!previewItems) return [];
    const seenInBatch = new Set<string>();
    return previewItems.map((item) => {
      const cleaned = cleanSingleStudentName(item.name);
      const key = normalizeArabicForCompare(cleaned);
      const existsInClass = key ? existingNormalizedSet.has(key) : false;
      const duplicateInBatch = key ? seenInBatch.has(key) : false;
      if (key && !existsInClass) seenInBatch.add(key);
      return {
        ...item,
        cleaned,
        existsInClass,
        duplicateInBatch,
        isEmpty: cleaned.length < 2,
      };
    });
  }, [previewItems, existingNormalizedSet]);

  const validNewCount = analyzedPreview.filter(
    (item) => !item.isEmpty && !item.existsInClass && !item.duplicateInBatch
  ).length;
  const duplicateCount = analyzedPreview.filter(
    (item) => item.existsInClass || item.duplicateInBatch
  ).length;

  if (!open) return null;

  const handleReset = () => {
    setRawText('');
    setPdfFileName('');
    setError('');
    setPreviewItems(null);
    setManualAddName('');
  };

  const handleParseText = () => {
    setError('');
    const cleaned = cleanExtractedStudentNames(rawText);
    if (cleaned.length === 0) {
      setError('لم يُعثر على أي أسماء صالحة. اكتب اسماً واحداً في كل سطر.');
      return;
    }
    setPreviewItems(cleaned.map((name) => ({ id: createId('imp'), name })));
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setError('يرجى اختيار ملف بصيغة PDF فقط.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('حجم ملف PDF كبير جداً. يرجى اختيار ملف أصغر من ١٠ ميجابايت.');
      return;
    }

    if (!getStoredGeminiKey()) {
      setError('أضف مفتاح Gemini أولاً لاستخراج الأسماء من PDF، أو استخدم "لصق نص" مباشرة.');
      if (pdfInputRef.current) pdfInputRef.current.value = '';
      return;
    }

    setPdfFileName(file.name);
    setPdfLoading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('تعذّر قراءة الملف.'));
        reader.onload = () => {
          const result = String(reader.result || '');
          resolve(result.includes(',') ? result.split(',')[1] : result);
        };
        reader.readAsDataURL(file);
      });

      const rawNames = await extractStudentsFromPdfWithGemini(base64);
      const cleaned = cleanExtractedStudentNames(rawNames.join('\n'));
      if (cleaned.length === 0) {
        setError('لم يُعثر على أسماء طلاب واضحة داخل هذا الملف.');
        return;
      }

      setPreviewItems(cleaned.map((name) => ({ id: createId('imp'), name })));
    } catch (err) {
      if (err instanceof GeminiClientError) {
        setError(err.message);
      } else {
        setError('المفتاح خطأ، تأكد منه أو احصل على مفتاح جديد');
      }
    } finally {
      setPdfLoading(false);
      if (pdfInputRef.current) {
        pdfInputRef.current.value = '';
      }
    }
  };

  const handleEditPreview = (id: string, value: string) => {
    setPreviewItems((prev) =>
      prev ? prev.map((it) => (it.id === id ? { ...it, name: value } : it)) : prev
    );
  };

  const handleDeletePreview = (id: string) => {
    setPreviewItems((prev) =>
      prev ? prev.filter((it) => it.id !== id) : prev
    );
  };

  const handleAddManualPreview = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = cleanSingleStudentName(manualAddName);
    if (cleaned.length < 2) return;
    setPreviewItems((prev) => [
      ...(prev ?? []),
      { id: createId('imp'), name: cleaned },
    ]);
    setManualAddName('');
  };

  const handleConfirm = () => {
    const newStudents: Student[] = analyzedPreview
      .filter((item) => !item.isEmpty && !item.existsInClass && !item.duplicateInBatch)
      .map((item) => ({ id: createId('stu'), name: item.cleaned }));

    onConfirmImport(newStudents, duplicateCount);
    handleReset();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">
              استيراد الأسماء إلى {classNameLabel}
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              يدعم الأسماء العربية بدقة مع تنظيف الأرقام والفراغات والتكرار تلقائياً.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {previewItems === null ? (
            <>
              {/* Switch between Paste Text & Upload PDF */}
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
                    setMethod('pdf');
                    setError('');
                  }}
                  className={`min-h-[46px] rounded-lg text-sm sm:text-base font-bold flex items-center justify-center gap-2 transition-colors ${
                    method === 'pdf'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileUp className="h-4 w-4" />
                  <span>رفع ملف PDF</span>
                </button>
              </div>

              {method === 'paste' ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-slate-800 mb-1.5">
                      الصق قائمة الأسماء (اسم واحد في كل سطر)
                    </label>
                    <textarea
                      rows={7}
                      value={rawText}
                      onChange={(e) => setRawText(e.target.value)}
                      placeholder={
                        'مثال:\n1. محمد أحمد الغامدي\n2. فاطمة سالم الشهري\n3. عبدالله ناصر المطيري\n4. مريم علي الدوسري\n5. خالد فهد العسيري'
                      }
                      className="w-full rounded-2xl border border-slate-300 bg-slate-50 p-4 text-base text-slate-900 leading-relaxed focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                    <p className="mt-1.5 text-xs sm:text-sm text-slate-500">
                      سيتم تلقائياً إزالة الأرقام مثل (1. 2. 3.) والمسافات الزائدة والأسطر الفارغة والأسماء المكررة.
                    </p>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleParseText}
                    className="w-full min-h-[52px] rounded-xl bg-blue-700 text-white text-base font-bold hover:bg-blue-800 transition-colors"
                  >
                    استخراج ومعاينة الأسماء
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handlePdfUpload}
                    className="hidden"
                  />

                  <button
                    type="button"
                    disabled={pdfLoading}
                    onClick={() => pdfInputRef.current?.click()}
                    className="w-full rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/50 hover:bg-blue-50 p-8 flex flex-col items-center justify-center text-center transition-colors disabled:opacity-70"
                  >
                    {pdfLoading ? (
                      <>
                        <Loader2 className="h-10 w-10 text-blue-700 animate-spin" />
                        <span className="mt-3 text-lg font-bold text-blue-900">
                          جارٍ قراءة بيان الأسماء من ملف PDF...
                        </span>
                        <span className="mt-1 text-sm text-slate-600">
                          {pdfFileName}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-700 text-white">
                          <FileUp className="h-7 w-7" />
                        </span>
                        <span className="mt-3 text-lg font-bold text-slate-900">
                          اضغط لاختيار ملف PDF لبيان الطلاب
                        </span>
                        <span className="mt-1 text-sm text-slate-600">
                          يدعم الملفات النصية والمصوّرة مع استخراج الأسماء العربية بدقة
                        </span>
                      </>
                    )}
                  </button>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 space-y-2"
                    >
                      <p>{error}</p>
                      {onOpenSettings && error.includes('مفتاح') && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenSettings();
                          }}
                          className="inline-flex items-center justify-center min-h-[40px] rounded-lg bg-blue-700 px-4 text-sm font-bold text-white hover:bg-blue-800"
                        >
                          الذهاب للإعدادات
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            /* Preview Table before Saving */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center gap-3 tabular-nums font-bold">
                  <span className="text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4" />
                    سيتم إضافة: {toAr(validNewCount)}
                  </span>
                  {duplicateCount > 0 && (
                    <span className="text-amber-700 flex items-center gap-1">
                      <AlertCircle className="h-4 w-4" />
                      مكرر (سيُتجاهل): {toAr(duplicateCount)}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-blue-700 font-bold hover:underline"
                >
                  استيراد قائمة أخرى
                </button>
              </div>

              {/* Add single name manually into preview */}
              <form onSubmit={handleAddManualPreview} className="flex gap-2">
                <input
                  type="text"
                  value={manualAddName}
                  onChange={(e) => setManualAddName(e.target.value)}
                  placeholder="إضافة اسم يدوياً إلى المعاينة..."
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 min-h-[44px] rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-bold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>إضافة</span>
                </button>
              </form>

              {/* Editable Preview Table */}
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 text-sm">
                      <th className="px-3 py-2.5 w-12 font-bold">م</th>
                      <th className="px-3 py-2.5 font-bold">اسم الطالب (قابل للتعديل)</th>
                      <th className="px-3 py-2.5 font-bold w-36">الحالة</th>
                      <th className="px-2 py-2.5 w-14 font-bold">حذف</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {analyzedPreview.map((item, idx) => (
                      <tr
                        key={item.id}
                        className={
                          item.existsInClass || item.duplicateInBatch
                            ? 'bg-amber-50/60'
                            : 'bg-white'
                        }
                      >
                        <td className="px-3 py-2.5 tabular-nums font-bold text-slate-600">
                          {toAr(idx + 1)}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) =>
                              handleEditPreview(item.id, e.target.value)
                            }
                            className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-base font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                          />
                        </td>
                        <td className="px-3 py-2 text-xs font-bold">
                          {item.isEmpty ? (
                            <span className="text-slate-500">اسم قصير جداً</span>
                          ) : item.existsInClass ? (
                            <span className="text-amber-800">
                              هذا الاسم موجود مسبقاً
                            </span>
                          ) : item.duplicateInBatch ? (
                            <span className="text-amber-800">
                              هذا الاسم مكرر في القائمة
                            </span>
                          ) : (
                            <span className="text-emerald-700">جديد ✓</span>
                          )}
                        </td>
                        <td className="px-2 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleDeletePreview(item.id)}
                            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                            aria-label="حذف الاسم"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer Confirm Bar */}
        {previewItems !== null && (
          <div className="px-5 sm:px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row gap-3 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="sm:flex-1 min-h-[48px] rounded-xl border border-slate-300 bg-white text-base font-bold text-slate-700 hover:bg-slate-100"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={validNewCount === 0}
              onClick={handleConfirm}
              className="sm:flex-2 min-h-[50px] rounded-xl bg-emerald-600 text-white text-base font-bold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              تأكيد الاستيراد ({toAr(validNewCount)})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
