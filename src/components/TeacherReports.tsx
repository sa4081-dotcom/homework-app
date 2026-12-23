import { useMemo, useState } from 'react';
import { Printer, User, Users, Star, AlertCircle } from 'lucide-react';
import { Classroom, Homework, ReportSettings, Submission } from '../types';
import {
  classifyQuality,
  formatArabicDate,
  QUALITY_META,
  toAr,
  toArPercent,
} from '../lib/arabic';
import { QualityBadge } from './UI';

export function TeacherReports({
  classes,
  homeworks,
  submissions,
  reportSettings,
  onUpdateReportSettings,
  onOpenPrint,
}: {
  classes: Classroom[];
  homeworks: Homework[];
  submissions: Submission[];
  reportSettings: ReportSettings;
  onUpdateReportSettings: (settings: ReportSettings) => void;
  onOpenPrint: (
    mode: 'student' | 'class',
    classId: string,
    studentId?: string | null
  ) => void;
}) {
  const [reportType, setReportType] = useState<'class' | 'student'>('class');
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id ?? '');
  const activeClass =
    classes.find((c) => c.id === selectedClassId) ?? classes[0] ?? null;

  const [selectedStudentId, setSelectedStudentId] = useState(
    activeClass?.students[0]?.id ?? ''
  );

  const classHomeworks = useMemo(
    () =>
      activeClass
        ? homeworks.filter(
            (h) => h.classId === activeClass.id && h.status === 'published'
          )
        : [],
    [homeworks, activeClass]
  );

  const activeStudent =
    activeClass?.students.find((s) => s.id === selectedStudentId) ??
    activeClass?.students[0] ??
    null;

  // Per-student aggregated metrics for the selected class
  const studentSummaries = useMemo(() => {
    if (!activeClass) return [];
    return activeClass.students.map((student) => {
      const assigned = classHomeworks.length;
      const studentSubs = classHomeworks
        .map((hw) =>
          submissions.find(
            (s) =>
              s.homeworkId === hw.id &&
              s.studentId === student.id &&
              s.status === 'submitted'
          )
        )
        .filter((s): s is Submission => Boolean(s));

      const solvedCount = studentSubs.length;
      const missedCount = Math.max(0, assigned - solvedCount);
      const completionPercent =
        assigned > 0 ? Math.round((solvedCount / assigned) * 100) : 0;
      const avgAccuracy =
        solvedCount > 0
          ? Math.round(
              studentSubs.reduce((acc, s) => acc + (s.accuracyPercent ?? 0), 0) /
                solvedCount
            )
          : 0;
      const totalPerformance = studentSubs.reduce(
        (acc, s) => acc + (s.performanceScore ?? 0),
        0
      );
      const maxPerformance = classHomeworks.reduce(
        (acc, hw) => acc + hw.performanceGrade,
        0
      );
      const avgTier = solvedCount > 0 ? classifyQuality(avgAccuracy) : null;

      return {
        student,
        assigned,
        solvedCount,
        missedCount,
        completionPercent,
        avgAccuracy,
        totalPerformance,
        maxPerformance,
        avgTier,
      };
    });
  }, [activeClass, classHomeworks, submissions]);

  const classTotals = useMemo(() => {
    const totalExpected = studentSummaries.reduce((a, s) => a + s.assigned, 0);
    const totalSolved = studentSummaries.reduce((a, s) => a + s.solvedCount, 0);
    const solvingPercent =
      totalExpected > 0 ? Math.round((totalSolved / totalExpected) * 100) : 0;
    const withSubs = studentSummaries.filter((s) => s.solvedCount > 0);
    const avgAccuracy =
      withSubs.length > 0
        ? Math.round(
            withSubs.reduce((a, s) => a + s.avgAccuracy, 0) / withSubs.length
          )
        : 0;

    const topStudents = [...withSubs]
      .filter((s) => s.avgAccuracy >= 70)
      .sort((a, b) => b.avgAccuracy - a.avgAccuracy);

    const needsFollowUp = studentSummaries.filter(
      (s) => s.missedCount > 0 || (s.solvedCount > 0 && s.avgAccuracy < 50)
    );

    return {
      totalExpected,
      totalSolved,
      solvingPercent,
      avgAccuracy,
      topStudents,
      needsFollowUp,
    };
  }, [studentSummaries]);

  const singleStudentSummary = activeStudent
    ? studentSummaries.find((s) => s.student.id === activeStudent.id) ?? null
    : null;

  const handlePrint = () => {
    if (!activeClass) return;
    onOpenPrint(
      reportType,
      activeClass.id,
      reportType === 'student' ? activeStudent?.id ?? null : null
    );
  };

  if (classes.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-600">
        أنشئ فصلاً وواجباً واحداً على الأقل لعرض التقارير وطباعتها.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls (Hidden when printing) */}
      <div className="no-print space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">
              التقارير والطباعة
            </h2>
            <p className="mt-1 text-base text-slate-600">
              اختر نوع التقرير واملأ بيانات الترويسة ثم اضغط طباعة / إصدار التقرير لفتح صفحة طباعة نظيفة.
            </p>
          </div>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center justify-center gap-2 min-h-[50px] rounded-xl bg-blue-700 px-6 text-base font-bold text-white hover:bg-blue-800 shadow-xs transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="h-5 w-5" />
            <span>طباعة / إصدار التقرير</span>
          </button>
        </div>

        {/* Report Type + Filters */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 max-w-md">
            <button
              type="button"
              onClick={() => setReportType('class')}
              className={`min-h-[44px] rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                reportType === 'class'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>تقرير الفصل الكامل</span>
            </button>
            <button
              type="button"
              onClick={() => setReportType('student')}
              className={`min-h-[44px] rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                reportType === 'student'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              <User className="h-4 w-4" />
              <span>تقرير طالب واحد</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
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
                placeholder="مثال: مدرسة الأمل الابتدائية"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm sm:text-base text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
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
                placeholder="مثال: أ. خالد المنصور"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm sm:text-base text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                الفصل الدراسي
              </label>
              <select
                value={activeClass?.id ?? ''}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedClassId(nextId);
                  const nextCls = classes.find((c) => c.id === nextId);
                  setSelectedStudentId(nextCls?.students[0]?.id ?? '');
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm sm:text-base text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                تاريخ التقرير
              </label>
              <input
                type="date"
                value={reportSettings.reportDate}
                onChange={(e) =>
                  onUpdateReportSettings({
                    ...reportSettings,
                    reportDate: e.target.value,
                  })
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm sm:text-base text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {reportType === 'student' && activeClass && (
            <div className="max-w-sm">
              <label className="block text-xs font-bold text-slate-600 mb-1">
                اختر الطالب
              </label>
              <select
                value={activeStudent?.id ?? ''}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm sm:text-base text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {activeClass.students.map((stu) => (
                  <option key={stu.id} value={stu.id}>
                    {stu.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Printable Report Sheet */}
      {activeClass && (
        <article className="print-card rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-7">
          {/* Formal School Print Header */}
          <header className="border-b-2 border-slate-900 pb-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {reportType === 'class'
                    ? 'تقرير متابعة واجبات الفصل'
                    : 'تقرير أداء الطالب في الواجبات المنزلية'}
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  المنصة الذكية للواجبات المنزلية — ملخص الإنجاز والتصنيف
                </p>
              </div>
              <div className="text-sm text-slate-700 font-semibold">
                التاريخ:{' '}
                <span className="tabular-nums">
                  {reportSettings.reportDate
                    ? formatArabicDate(reportSettings.reportDate)
                    : '____ / ____ / ______'}
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm border-t border-slate-200 pt-4">
              <div>
                <span className="text-slate-500">اسم المدرسة:</span>{' '}
                <span className="font-bold text-slate-900">
                  {reportSettings.schoolName.trim() || '________________________'}
                </span>
              </div>
              <div>
                <span className="text-slate-500">اسم المعلم:</span>{' '}
                <span className="font-bold text-slate-900">
                  {reportSettings.teacherName.trim() || '________________________'}
                </span>
              </div>
              <div>
                <span className="text-slate-500">الفصل:</span>{' '}
                <span className="font-bold text-slate-900">
                  {activeClass.name} ({activeClass.code})
                </span>
              </div>
            </div>
          </header>

          {reportType === 'class' ? (
            <>
              {/* Whole Class Summary Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-slate-200 p-4 text-center">
                  <div className="text-xs text-slate-500">عدد الطلاب</div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                    {toAr(activeClass.students.length)}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 p-4 text-center">
                  <div className="text-xs text-slate-500">الواجبات المنشورة</div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                    {toAr(classHomeworks.length)}
                  </div>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 text-center">
                  <div className="text-xs text-emerald-800 font-semibold">نسبة الحل</div>
                  <div className="mt-1 text-2xl font-extrabold text-emerald-800 tabular-nums">
                    {toArPercent(classTotals.solvingPercent)}
                  </div>
                </div>
                <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 text-center">
                  <div className="text-xs text-blue-800 font-semibold">متوسط الدقة</div>
                  <div className="mt-1 text-2xl font-extrabold text-blue-800 tabular-nums">
                    {classTotals.totalSolved > 0
                      ? toArPercent(classTotals.avgAccuracy)
                      : '—'}
                  </div>
                </div>
              </div>

              {/* Best Students & Follow Up Highlights */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 space-y-2">
                  <h3 className="text-base font-extrabold text-amber-900 flex items-center gap-1.5">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                    <span>أفضل الطلاب</span>
                  </h3>
                  {classTotals.topStudents.length === 0 ? (
                    <p className="text-sm text-slate-600">لا توجد بيانات كافية بعد.</p>
                  ) : (
                    <ul className="space-y-1.5 text-sm">
                      {classTotals.topStudents.slice(0, 5).map((item) => (
                        <li
                          key={item.student.id}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="font-bold text-slate-900">
                            {item.student.name}
                          </span>
                          <span className="tabular-nums text-amber-900 font-semibold">
                            {toArPercent(item.avgAccuracy)} ·{' '}
                            {item.avgTier ? QUALITY_META[item.avgTier].label : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-2xl border border-red-200 bg-red-50/40 p-4 space-y-2">
                  <h3 className="text-base font-extrabold text-red-900 flex items-center gap-1.5">
                    <AlertCircle className="h-4 w-4 text-red-600" />
                    <span>طلاب يحتاجون متابعة</span>
                  </h3>
                  {classTotals.needsFollowUp.length === 0 ? (
                    <p className="text-sm text-emerald-800 font-semibold">
                      ممتاز! لا يوجد طلاب متأخرون أو يحتاجون متابعة حالياً.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 text-sm">
                      {classTotals.needsFollowUp.map((item) => (
                        <li
                          key={item.student.id}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="font-bold text-slate-900">
                            {item.student.name}
                          </span>
                          <span className="tabular-nums text-red-800 font-semibold">
                            {item.missedCount > 0
                              ? `فاته ${toAr(item.missedCount)} واجب`
                              : `الدقة ${toArPercent(item.avgAccuracy)}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Full Table */}
              <div className="overflow-x-auto">
                <table className="print-table w-full text-right border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 text-sm">
                      <th className="border border-slate-200 px-3 py-2.5 font-bold">م</th>
                      <th className="border border-slate-200 px-3 py-2.5 font-bold">اسم الطالب</th>
                      <th className="border border-slate-200 px-3 py-2.5 font-bold">تم حلها</th>
                      <th className="border border-slate-200 px-3 py-2.5 font-bold">لم يحلها</th>
                      <th className="border border-slate-200 px-3 py-2.5 font-bold">متوسط الدقة</th>
                      <th className="border border-slate-200 px-3 py-2.5 font-bold">متوسط التصنيف</th>
                    </tr>
                  </thead>
                  <tbody className="text-sm">
                    {studentSummaries.map((item, idx) => (
                      <tr key={item.student.id}>
                        <td className="border border-slate-200 px-3 py-2.5 tabular-nums font-semibold">
                          {toAr(idx + 1)}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 font-bold text-slate-900">
                          {item.student.name}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 tabular-nums text-emerald-800 font-bold">
                          {toAr(item.solvedCount)}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 tabular-nums text-red-800 font-bold">
                          {toAr(item.missedCount)}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5 tabular-nums font-semibold">
                          {item.solvedCount > 0 ? toArPercent(item.avgAccuracy) : '—'}
                        </td>
                        <td className="border border-slate-200 px-3 py-2.5">
                          {item.avgTier ? (
                            <QualityBadge tier={item.avgTier} size="sm" />
                          ) : (
                            <span className="text-slate-500">لم يبدأ بعد</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            /* Single Student Report */
            activeStudent &&
            singleStudentSummary && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                  <div>
                    <div className="text-xs text-slate-500">اسم الطالب</div>
                    <div className="text-2xl font-extrabold text-slate-900 mt-0.5">
                      {activeStudent.name}
                    </div>
                  </div>
                  {singleStudentSummary.avgTier && (
                    <QualityBadge
                      tier={singleStudentSummary.avgTier}
                      size="lg"
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 text-center">
                    <div className="text-xs text-emerald-800 font-semibold">
                      واجبات محلولة
                    </div>
                    <div className="mt-1 text-2xl font-extrabold text-emerald-800 tabular-nums">
                      {toAr(singleStudentSummary.solvedCount)}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4 text-center">
                    <div className="text-xs text-red-800 font-semibold">
                      واجبات فائتة
                    </div>
                    <div className="mt-1 text-2xl font-extrabold text-red-800 tabular-nums">
                      {toAr(singleStudentSummary.missedCount)}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 text-center">
                    <div className="text-xs text-blue-800 font-semibold">
                      متوسط الدقة
                    </div>
                    <div className="mt-1 text-2xl font-extrabold text-blue-800 tabular-nums">
                      {singleStudentSummary.solvedCount > 0
                        ? toArPercent(singleStudentSummary.avgAccuracy)
                        : '—'}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 p-4 text-center">
                    <div className="text-xs text-slate-500">درجات الأداء</div>
                    <div className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                      {toAr(singleStudentSummary.totalPerformance)} /{' '}
                      {toAr(singleStudentSummary.maxPerformance)}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="print-table w-full text-right border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-800 text-sm">
                        <th className="border border-slate-200 px-3 py-2.5 font-bold">
                          عنوان الواجب
                        </th>
                        <th className="border border-slate-200 px-3 py-2.5 font-bold">
                          الحالة
                        </th>
                        <th className="border border-slate-200 px-3 py-2.5 font-bold">
                          درجة الأداء
                        </th>
                        <th className="border border-slate-200 px-3 py-2.5 font-bold">
                          الدقة
                        </th>
                        <th className="border border-slate-200 px-3 py-2.5 font-bold">
                          التصنيف
                        </th>
                      </tr>
                    </thead>
                    <tbody className="text-sm">
                      {classHomeworks.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="border border-slate-200 px-3 py-6 text-center text-slate-500"
                          >
                            لا توجد واجبات منشورة لهذا الفصل بعد.
                          </td>
                        </tr>
                      ) : (
                        classHomeworks.map((hw) => {
                          const sub = submissions.find(
                            (s) =>
                              s.homeworkId === hw.id &&
                              s.studentId === activeStudent.id &&
                              s.status === 'submitted'
                          );
                          return (
                            <tr key={hw.id}>
                              <td className="border border-slate-200 px-3 py-2.5 font-bold text-slate-900">
                                {hw.title}
                              </td>
                              <td className="border border-slate-200 px-3 py-2.5">
                                {sub ? (
                                  <span className="font-bold text-emerald-700">
                                    تم الحل
                                  </span>
                                ) : (
                                  <span className="font-bold text-red-700">
                                    لم يحل
                                  </span>
                                )}
                              </td>
                              <td className="border border-slate-200 px-3 py-2.5 tabular-nums font-semibold">
                                {sub
                                  ? `${toAr(sub.performanceScore ?? hw.performanceGrade)} / ${toAr(hw.performanceGrade)}`
                                  : `٠ / ${toAr(hw.performanceGrade)}`}
                              </td>
                              <td className="border border-slate-200 px-3 py-2.5 tabular-nums font-semibold">
                                {sub ? toArPercent(sub.accuracyPercent ?? 0) : '—'}
                              </td>
                              <td className="border border-slate-200 px-3 py-2.5">
                                {sub?.qualityTier ? (
                                  <QualityBadge tier={sub.qualityTier} size="sm" />
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )
          )}

          {/* Print Signature Footer */}
          <footer className="pt-8 mt-6 border-t border-slate-200 grid grid-cols-2 gap-8 text-sm text-slate-700">
            <div>
              <div className="font-bold text-slate-900">توقيع المعلم / المعلمة:</div>
              <div className="mt-8 border-b border-dashed border-slate-400 w-48" />
            </div>
            <div>
              <div className="font-bold text-slate-900">ملاحظات وتوقيع ولي الأمر / الإدارة:</div>
              <div className="mt-8 border-b border-dashed border-slate-400 w-48" />
            </div>
          </footer>
        </article>
      )}
    </div>
  );
}
