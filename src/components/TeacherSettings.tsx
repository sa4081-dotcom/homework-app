import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  HardDrive,
  ScanText,
  ShieldCheck,
} from 'lucide-react';
import { ReportSettings } from '../types';
import { toAr } from '../lib/arabic';

export function TeacherSettings({
  classCount,
  homeworkCount,
  reportSettings,
  onUpdateReportSettings,
  onBack,
  onNotify,
}: {
  classCount: number;
  homeworkCount: number;
  reportSettings: ReportSettings;
  onUpdateReportSettings: (next: ReportSettings) => void;
  onBack: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const handleSaveSchool = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateReportSettings({
      ...reportSettings,
      schoolName: reportSettings.schoolName.trim(),
      teacherName: reportSettings.teacherName.trim(),
    });
    onNotify('تم حفظ بيانات المدرسة والتقارير بنجاح.', 'success');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50"
        >
          <ArrowRight className="h-4 w-4" />
          <span>رجوع</span>
        </button>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          الإعدادات
        </h1>
      </div>

      {/* Zero-AI / Zero-Key Mode Status */}
      <section className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-6 sm:p-7 space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shrink-0">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-emerald-950">
              التطبيق يعمل محلياً بالكامل بدون أي مفتاح أو خادم
            </h2>
            <p className="text-sm text-emerald-900/90 mt-1 leading-relaxed">
              لا يحتاج التطبيق إلى أي مفتاح API أو اشتراك أو خادم خارجي. تتم قراءة النصوص وتوليد الأسئلة وتصحيح إجابات الطلاب مباشرةً داخل متصفحك مجاناً وبلا حدود.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="rounded-2xl border border-emerald-200 bg-white/90 p-4 flex items-start gap-2.5">
            <ScanText className="h-5 w-5 text-blue-700 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-slate-900">
                قراءة الصور (OCR)
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                Tesseract.js داخل المتصفح (عربي + إنجليزي) مع إمكانية لصق النص يدوياً.
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-white/90 p-4 flex items-start gap-2.5">
            <Cpu className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-slate-900">
                توليد الأسئلة بالقواعد
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                اضغط على أي كلمة أو رقم لإنشاء أكمل الفراغ واختيار متعدد وصح أو خطأ.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Default School / Teacher Info for Reports */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 shadow-xs space-y-5">
        <div className="flex items-center gap-2.5">
          <HardDrive className="h-5 w-5 text-blue-700" />
          <h2 className="text-lg font-extrabold text-slate-900">
            بيانات التقارير والطباعة
          </h2>
        </div>

        <form onSubmit={handleSaveSchool} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-slate-800 mb-1.5">
              اسم المدرسة
            </label>
            <input
              type="text"
              value={reportSettings.schoolName}
              onChange={(e) =>
                onUpdateReportSettings({
                  ...reportSettings,
                  schoolName: e.target.value,
                })
              }
              placeholder="مثال: مدرسة النور الابتدائية"
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-slate-50 px-4 text-base text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-800 mb-1.5">
              اسم المعلم / المعلمة
            </label>
            <input
              type="text"
              value={reportSettings.teacherName}
              onChange={(e) =>
                onUpdateReportSettings({
                  ...reportSettings,
                  teacherName: e.target.value,
                })
              }
              placeholder="مثال: أ. عبدالله السالم"
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-slate-50 px-4 text-base text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl bg-blue-700 px-6 text-base font-bold text-white hover:bg-blue-800 transition-colors"
          >
            <CheckCircle2 className="h-5 w-5" />
            <span>حفظ البيانات</span>
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-6 text-sm text-slate-600 tabular-nums">
          <span>
            الفصول المحفوظة: <strong className="text-slate-900">{toAr(classCount)}</strong>
          </span>
          <span>
            الواجبات المحفوظة: <strong className="text-slate-900">{toAr(homeworkCount)}</strong>
          </span>
        </div>
      </section>
    </div>
  );
}
