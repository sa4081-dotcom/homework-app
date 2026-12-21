import React from 'react';
import {
  GraduationCap,
  Users,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Printer,
  Star,
} from 'lucide-react';
import { BrandMark } from './UI';
import { toAr } from '../lib/arabic';

export function RoleSelector({
  onSelectTeacher,
  onSelectStudent,
  demoCode,
}: {
  onSelectTeacher: () => void;
  onSelectStudent: () => void;
  demoCode?: string;
}) {
  return (
    <div className="min-h-[100dvh] bg-white flex flex-col">
      {/* Simple single-line header */}
      <header className="w-full border-b border-slate-100 bg-white/95 backdrop-blur-xs pt-safe">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <BrandMark />
          <span className="text-sm text-slate-500 whitespace-nowrap shrink-0">
            منصة الواجبات الذكية
          </span>
        </div>
      </header>

      {/* Main split hero directly focusing on role choice */}
      <main className="flex-1 flex flex-col justify-center mx-auto w-full max-w-6xl px-5 sm:px-8 py-10 sm:py-16">
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.25]">
            الواجب المنزلي بسهولة للمعلم والطالب
          </h1>
          <p className="mt-4 text-lg sm:text-xl text-slate-600 leading-relaxed max-w-2xl mx-auto">
            أنشئ واجباً من صورة صفحة الكتاب أو يدوياً، شارك رمز الفصل، وتابع التصحيح التلقائي والتقارير الجاهزة للطباعة.
          </p>
        </div>

        {/* Big tappable Role Cards */}
        <div className="mt-10 sm:mt-12 grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 max-w-4xl mx-auto w-full">
          {/* Teacher Card */}
          <button
            type="button"
            onClick={onSelectTeacher}
            className="group relative flex flex-col items-start text-right rounded-3xl border border-slate-200 bg-white p-7 sm:p-9 shadow-xs hover:border-blue-600 hover:shadow-md active:scale-[0.99] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-700 text-white shadow-sm group-hover:bg-blue-800 transition-colors">
              <GraduationCap className="h-9 w-9" strokeWidth={2} />
            </div>
            <h2 className="mt-6 text-2xl sm:text-3xl font-extrabold text-slate-900">
              أنا معلم
            </h2>
            <p className="mt-2.5 text-base sm:text-lg text-slate-600 leading-relaxed">
              إدارة الفصول، إنشاء الواجبات من صور الكتاب أو يدوياً، متابعة الحل والتقارير.
            </p>
            <span className="mt-7 inline-flex items-center gap-2 min-h-[48px] rounded-xl bg-blue-700 px-6 text-base font-bold text-white group-hover:bg-blue-800 transition-colors">
              <span>دخول المعلم</span>
              <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1" />
            </span>
          </button>

          {/* Student Card */}
          <button
            type="button"
            onClick={onSelectStudent}
            className="group relative flex flex-col items-start text-right rounded-3xl border border-slate-200 bg-white p-7 sm:p-9 shadow-xs hover:border-emerald-600 hover:shadow-md active:scale-[0.99] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm group-hover:bg-emerald-700 transition-colors">
              <Users className="h-9 w-9" strokeWidth={2} />
            </div>
            <h2 className="mt-6 text-2xl sm:text-3xl font-extrabold text-slate-900">
              أنا طالب
            </h2>
            <p className="mt-2.5 text-base sm:text-lg text-slate-600 leading-relaxed">
              لا تحتاج إلى حساب. أدخل رمز الفصل، اختر اسمك، وابدأ حل الواجب فوراً.
            </p>
            <span className="mt-7 inline-flex items-center gap-2 min-h-[48px] rounded-xl bg-emerald-600 px-6 text-base font-bold text-white group-hover:bg-emerald-700 transition-colors">
              <span>دخول الطالب</span>
              <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1" />
            </span>
          </button>
        </div>

        {/* Quiet demo code line */}
        {demoCode && (
          <p className="mt-7 text-center text-sm sm:text-base text-slate-500">
            للتجربة الفورية كطالب استخدم رمز الفصل التجريبي:{' '}
            <span className="font-bold text-slate-900 tracking-wider select-all" dir="ltr">
              {demoCode}
            </span>
          </p>
        )}

        {/* Calm capability summary row */}
        <div className="mt-12 sm:mt-16 pt-8 border-t border-slate-100 grid grid-cols-2 lg:grid-cols-4 gap-6 max-w-4xl mx-auto w-full">
          <div className="flex flex-col items-start gap-2">
            <Camera className="h-5 w-5 text-blue-700" />
            <div className="text-sm font-bold text-slate-900">توليد من صورة الكتاب</div>
            <p className="text-sm text-slate-500 leading-snug">
              ارفع صفحة الكتاب لاستخراج {toAr(5)}–{toAr(10)} أسئلة للمراجعة
            </p>
          </div>
          <div className="flex flex-col items-start gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <div className="text-sm font-bold text-slate-900">حفظ وتصحيح تلقائي</div>
            <p className="text-sm text-slate-500 leading-snug">
              تُحفظ كل إجابة فوراً ويعود الطالب من حيث توقف
            </p>
          </div>
          <div className="flex flex-col items-start gap-2">
            <Star className="h-5 w-5 text-amber-500 fill-amber-400" />
            <div className="text-sm font-bold text-slate-900">تصنيف ولوحة شرف</div>
            <p className="text-sm text-slate-500 leading-snug">
              درجة أداء كاملة للمُنجِزين مع شارات التميز والنجوم
            </p>
          </div>
          <div className="flex flex-col items-start gap-2">
            <Printer className="h-5 w-5 text-blue-700" />
            <div className="text-sm font-bold text-slate-900">تقارير جاهزة للطباعة</div>
            <p className="text-sm text-slate-500 leading-snug">
              تقرير فردي وتقرير شامل للفصل بتنسيق PDF أنيق
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
