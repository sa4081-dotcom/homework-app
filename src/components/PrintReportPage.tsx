import { useMemo, useState } from 'react';
import { ArrowRight, Download, Printer, User, Users } from 'lucide-react';
import {
  Classroom,
  Homework,
  ReportSettings,
  Student,
  Submission,
} from '../types';
import {
  classifyQuality,
  formatArabicDate,
  formatArabicDateTime,
  getCorrectAnswerDisplay,
  getStudentAnswerDisplay,
  isQuestionAnswered,
  isQuestionCorrect,
  QUALITY_META,
  toAr,
  toArPercent,
} from '../lib/arabic';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function PrintReportPage({
  mode: initialMode,
  classroom,
  homework,
  allClassHomeworks,
  submissions,
  initialStudentId,
  reportSettings,
  onBack,
  onNotify,
}: {
  mode: 'student' | 'class';
  classroom: Classroom;
  homework: Homework | null;
  allClassHomeworks: Homework[];
  submissions: Submission[];
  initialStudentId?: string | null;
  reportSettings: ReportSettings;
  onBack: () => void;
  onNotify?: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [mode, setMode] = useState<'student' | 'class'>(initialMode);
  const [selectedHwId, setSelectedHwId] = useState<string>(
    homework?.id ?? allClassHomeworks[0]?.id ?? 'all'
  );
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    initialStudentId ?? classroom.students[0]?.id ?? ''
  );

  const selectedHw = useMemo(
    () => allClassHomeworks.find((h) => h.id === selectedHwId) ?? null,
    [allClassHomeworks, selectedHwId]
  );

  const selectedStudent: Student | null = useMemo(
    () =>
      classroom.students.find((s) => s.id === selectedStudentId) ??
      classroom.students[0] ??
      null,
    [classroom.students, selectedStudentId]
  );

  const studentHwSubmission = useMemo(() => {
    if (!selectedStudent || !selectedHw) return null;
    return (
      submissions.find(
        (s) =>
          s.homeworkId === selectedHw.id &&
          s.studentId === selectedStudent.id &&
          s.status === 'submitted'
      ) ?? null
    );
  }, [selectedStudent, selectedHw, submissions]);

  const classRows = useMemo(() => {
    if (selectedHw) {
      return classroom.students.map((stu) => {
        const sub =
          submissions.find(
            (s) =>
              s.homeworkId === selectedHw.id &&
              s.studentId === stu.id &&
              s.status === 'submitted'
          ) ?? null;
        const totalQ = selectedHw.questions.length;
        const correct = sub?.correctCount ?? 0;
        const wrong = sub ? Math.max(0, totalQ - correct) : 0;
        return {
          student: stu,
          solved: Boolean(sub),
          scoreText: sub
            ? `${toAr(sub.performanceScore ?? selectedHw.performanceGrade)} / ${toAr(selectedHw.performanceGrade)}`
            : `٠ / ${toAr(selectedHw.performanceGrade)}`,
          accuracyText: sub ? toArPercent(sub.accuracyPercent ?? 0) : '—',
          correctText: sub ? toAr(correct) : '—',
          wrongText: sub ? toAr(wrong) : '—',
          statusText: sub
            ? `تم الحل — ${sub.qualityTier ? QUALITY_META[sub.qualityTier].label : ''}`
            : 'لم يحل',
        };
      });
    }

    // All homeworks combined summary
    return classroom.students.map((stu) => {
      const assigned = allClassHomeworks.length;
      const stuSubs = allClassHomeworks
        .map((hw) =>
          submissions.find(
            (s) =>
              s.homeworkId === hw.id &&
              s.studentId === stu.id &&
              s.status === 'submitted'
          )
        )
        .filter((s): s is Submission => Boolean(s));
      const solvedCount = stuSubs.length;
      const avgAcc =
        solvedCount > 0
          ? Math.round(
              stuSubs.reduce((a, s) => a + (s.accuracyPercent ?? 0), 0) /
                solvedCount
            )
          : 0;
      const totalPerf = stuSubs.reduce(
        (a, s) => a + (s.performanceScore ?? 0),
        0
      );
      const maxPerf = allClassHomeworks.reduce(
        (a, hw) => a + hw.performanceGrade,
        0
      );
      const tier = solvedCount > 0 ? classifyQuality(avgAcc) : null;
      return {
        student: stu,
        solved: solvedCount > 0,
        scoreText: `${toAr(totalPerf)} / ${toAr(maxPerf)}`,
        accuracyText: solvedCount > 0 ? toArPercent(avgAcc) : '—',
        correctText: toAr(solvedCount),
        wrongText: toAr(Math.max(0, assigned - solvedCount)),
        statusText: tier
          ? `أنجز ${toAr(solvedCount)} من ${toAr(assigned)} — ${QUALITY_META[tier].label}`
          : 'لم يحل أي واجب',
      };
    });
  }, [selectedHw, classroom.students, submissions, allClassHomeworks]);

  const classSolvedCount = classRows.filter((r) => r.solved).length;
  const reportDateLabel = reportSettings.reportDate
    ? formatArabicDate(reportSettings.reportDate)
    : formatArabicDate(new Date().toISOString());

  const handleTriggerPrint = () => {
    // Scroll to top before printing so iPhone Safari captures the whole report cleanly
    window.scrollTo(0, 0);
    setTimeout(() => {
      try {
        window.print();
      } catch {
        onNotify?.(
          'تعذّر فتح نافذة الطباعة مباشرة. استخدم زر تنزيل نسخة جاهزة للطباعة.',
          'info'
        );
      }
    }, 60);
  };

  const handleDownloadStandaloneHtml = () => {
    const titleText =
      mode === 'student'
        ? `تقرير الطالب: ${selectedStudent?.name ?? ''}`
        : `ملخص الفصل: ${classroom.name}`;

    const hwLabel = selectedHw
      ? selectedHw.title
      : 'جميع الواجبات المنشورة';

    let bodyContent = '';

    if (mode === 'student' && selectedStudent) {
      if (selectedHw) {
        const totalQ = selectedHw.questions.length;
        const correct = studentHwSubmission?.correctCount ?? 0;
        const wrong = studentHwSubmission ? Math.max(0, totalQ - correct) : 0;
        const scoreStr = studentHwSubmission
          ? `${toAr(studentHwSubmission.performanceScore ?? selectedHw.performanceGrade)} / ${toAr(selectedHw.performanceGrade)}`
          : `٠ / ${toAr(selectedHw.performanceGrade)}`;
        const accStr = studentHwSubmission
          ? toArPercent(studentHwSubmission.accuracyPercent ?? 0)
          : '—';
        const statusStr = studentHwSubmission
          ? `تم الحل (${studentHwSubmission.qualityTier ? QUALITY_META[studentHwSubmission.qualityTier].label : ''})`
          : 'لم يحل بعد';

        const qRows = selectedHw.questions
          .map((q, idx) => {
            const subAnswers = studentHwSubmission?.answers ?? {};
            const subTextAnswers = studentHwSubmission?.textAnswers;
            const answered = isQuestionAnswered(q, subAnswers, subTextAnswers);
            const isCorrect =
              answered && isQuestionCorrect(q, subAnswers, subTextAnswers);
            const studentAns = answered
              ? getStudentAnswerDisplay(q, subAnswers, subTextAnswers)
              : 'لم يُجب';
            const correctAns = getCorrectAnswerDisplay(q);
            return `<tr>
              <td>${escapeHtml(toAr(idx + 1))}</td>
              <td>${escapeHtml(q.text)}</td>
              <td>${escapeHtml(studentAns)}</td>
              <td>${escapeHtml(correctAns)}</td>
              <td><strong>${studentHwSubmission ? (isCorrect ? 'صحيحة' : 'خطأ') : '—'}</strong></td>
            </tr>`;
          })
          .join('');

        bodyContent = `
          <table class="summary-grid">
            <tr>
              <td><strong>اسم الطالب:</strong> ${escapeHtml(selectedStudent.name)}</td>
              <td><strong>الحالة:</strong> ${escapeHtml(statusStr)}</td>
            </tr>
            <tr>
              <td><strong>الدرجة الكلية (الأداء):</strong> ${escapeHtml(scoreStr)}</td>
              <td><strong>نسبة الدقة:</strong> ${escapeHtml(accStr)}</td>
            </tr>
            <tr>
              <td><strong>الإجابات الصحيحة:</strong> ${escapeHtml(studentHwSubmission ? toAr(correct) : '—')}</td>
              <td><strong>الإجابات الخاطئة:</strong> ${escapeHtml(studentHwSubmission ? toAr(wrong) : '—')}</td>
            </tr>
          </table>
          <h3>تفاصيل الأسئلة والإجابات</h3>
          <table class="data">
            <thead>
              <tr>
                <th style="width:40px">م</th>
                <th>السؤال</th>
                <th>إجابة الطالب</th>
                <th>الإجابة الصحيحة</th>
                <th style="width:80px">النتيجة</th>
              </tr>
            </thead>
            <tbody>${qRows}</tbody>
          </table>`;
      } else {
        const hwRows = allClassHomeworks
          .map((hw) => {
            const sub = submissions.find(
              (s) =>
                s.homeworkId === hw.id &&
                s.studentId === selectedStudent.id &&
                s.status === 'submitted'
            );
            const totalQ = hw.questions.length;
            const correct = sub?.correctCount ?? 0;
            const wrong = sub ? Math.max(0, totalQ - correct) : 0;
            return `<tr>
              <td>${escapeHtml(hw.title)}</td>
              <td>${sub ? `${escapeHtml(toAr(sub.performanceScore ?? hw.performanceGrade))} / ${escapeHtml(toAr(hw.performanceGrade))}` : `٠ / ${escapeHtml(toAr(hw.performanceGrade))}`}</td>
              <td>${sub ? escapeHtml(toAr(correct)) : '—'}</td>
              <td>${sub ? escapeHtml(toAr(wrong)) : '—'}</td>
              <td>${sub ? `تم الحل — ${escapeHtml(sub.qualityTier ? QUALITY_META[sub.qualityTier].label : '')}` : 'لم يحل'}</td>
            </tr>`;
          })
          .join('');
        bodyContent = `
          <p><strong>اسم الطالب:</strong> ${escapeHtml(selectedStudent.name)}</p>
          <table class="data">
            <thead>
              <tr><th>الواجب</th><th>الدرجة</th><th>صحيحة</th><th>خاطئة</th><th>الحالة</th></tr>
            </thead>
            <tbody>${hwRows}</tbody>
          </table>`;
      }
    } else {
      const rows = classRows
        .map(
          (r, idx) => `<tr>
            <td>${escapeHtml(toAr(idx + 1))}</td>
            <td><strong>${escapeHtml(r.student.name)}</strong></td>
            <td>${escapeHtml(r.scoreText)}</td>
            <td>${escapeHtml(r.accuracyText)}</td>
            <td>${escapeHtml(r.correctText)}</td>
            <td>${escapeHtml(r.wrongText)}</td>
            <td>${escapeHtml(r.statusText)}</td>
          </tr>`
        )
        .join('');
      const col3 = selectedHw ? 'صحيحة' : 'محلولة';
      const col4 = selectedHw ? 'خاطئة' : 'فائتة';
      bodyContent = `
        <table class="summary-grid">
          <tr>
            <td><strong>إجمالي الطلاب:</strong> ${escapeHtml(toAr(classroom.students.length))}</td>
            <td><strong>عدد الحالّين:</strong> ${escapeHtml(toAr(classSolvedCount))}</td>
            <td><strong>لم يحلّوا:</strong> ${escapeHtml(toAr(Math.max(0, classroom.students.length - classSolvedCount)))}</td>
          </tr>
        </table>
        <table class="data">
          <thead>
            <tr>
              <th style="width:36px">م</th>
              <th>اسم الطالب</th>
              <th>الدرجة</th>
              <th>الدقة</th>
              <th>${col3}</th>
              <th>${col4}</th>
              <th>الحالة والتصنيف</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>`;
    }

    const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(titleText)}</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  body { font-family: "IBM Plex Sans Arabic", "Cairo", Tahoma, Arial, sans-serif; direction: rtl; background: #fff; color: #000; margin: 0; padding: 20px; line-height: 1.5; }
  .toolbar { margin-bottom: 18px; text-align: left; }
  .toolbar button { padding: 10px 20px; font-size: 16px; font-weight: bold; background: #1d4ed8; color: #fff; border: 0; border-radius: 8px; cursor: pointer; }
  .header { border-bottom: 2px solid #000; padding-bottom: 12px; margin-bottom: 18px; }
  .header h1 { margin: 0 0 6px 0; font-size: 22px; }
  .meta { font-size: 14px; color: #222; display: flex; flex-wrap: wrap; gap: 16px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  table.summary-grid td { border: 1px solid #000; padding: 8px 10px; font-size: 14px; }
  table.data th, table.data td { border: 1px solid #000; padding: 8px 10px; font-size: 13px; text-align: right; }
  table.data th { background: #f1f5f9; font-weight: bold; }
  .sign { margin-top: 32px; display: flex; justify-content: space-between; font-size: 14px; }
  @media print { .toolbar { display: none !important; } body { padding: 0; } }
</style>
</head>
<body>
  <div class="toolbar"><button onclick="window.print()">طباعة / حفظ كـ PDF</button></div>
  <div class="header">
    <h1>${escapeHtml(titleText)}</h1>
    <div class="meta">
      <span><strong>المدرسة:</strong> ${escapeHtml(reportSettings.schoolName || '__________')}</span>
      <span><strong>المعلم:</strong> ${escapeHtml(reportSettings.teacherName || '__________')}</span>
      <span><strong>الفصل:</strong> ${escapeHtml(classroom.name)} (${escapeHtml(classroom.code)})</span>
      <span><strong>الواجب:</strong> ${escapeHtml(hwLabel)}</span>
      <span><strong>التاريخ:</strong> ${escapeHtml(reportDateLabel)}</span>
    </div>
  </div>
  ${bodyContent}
  <div class="sign">
    <div>توقيع المعلم: _____________________</div>
    <div>ملاحظات ولي الأمر: _____________________</div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `report-${classroom.code}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify?.('تم تنزيل نسخة التقرير الجاهزة للطباعة بنجاح.', 'success');
  };

  return (
    <div className="min-h-[100dvh] bg-white text-black print-sheet" dir="rtl">
      {/* Screen-only Print Toolbar */}
      <div className="no-print sticky top-0 z-40 bg-slate-50 border-b border-slate-300 px-4 py-3 pt-safe">
        <div className="mx-auto max-w-4xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-900 hover:bg-slate-100 whitespace-nowrap"
            >
              <ArrowRight className="h-4 w-4" />
              <span>العودة إلى لوحة التحكم</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadStandaloneHtml}
                className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-900 hover:bg-slate-100 whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                <span>تنزيل للطباعة</span>
              </button>
              <button
                type="button"
                onClick={handleTriggerPrint}
                className="inline-flex items-center gap-2 min-h-[46px] rounded-xl bg-blue-700 px-6 text-base font-bold text-white hover:bg-blue-800 whitespace-nowrap"
              >
                <Printer className="h-5 w-5" />
                <span>طباعة التقرير الآن</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200">
              <button
                type="button"
                onClick={() => setMode('student')}
                className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1 ${
                  mode === 'student'
                    ? 'bg-white text-black shadow-xs'
                    : 'text-slate-700'
                }`}
              >
                <User className="h-4 w-4" />
                <span>طالب واحد</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('class')}
                className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1 ${
                  mode === 'class'
                    ? 'bg-white text-black shadow-xs'
                    : 'text-slate-700'
                }`}
              >
                <Users className="h-4 w-4" />
                <span>ملخص الفصل</span>
              </button>
            </div>

            <select
              value={selectedHwId}
              onChange={(e) => setSelectedHwId(e.target.value)}
              className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-black"
            >
              <option value="all">جميع الواجبات المنشورة</option>
              {allClassHomeworks.map((h) => (
                <option key={h.id} value={h.id}>
                  واجب: {h.title}
                </option>
              ))}
            </select>

            {mode === 'student' && (
              <select
                value={selectedStudent?.id ?? ''}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-black"
              >
                {classroom.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    الطالب: {s.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Pure Clean White / Black Printable Page */}
      <article className="mx-auto max-w-4xl px-5 sm:px-8 py-6 sm:py-8 bg-white text-black space-y-6">
        <header className="border-b-2 border-black pb-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <h1 className="text-2xl font-extrabold text-black">
              {mode === 'student'
                ? 'تقرير أداء الطالب التفصيلي'
                : 'تقرير ملخص الفصل الدراسي'}
            </h1>
            <div className="text-sm font-bold text-black">
              التاريخ: <span className="tabular-nums">{reportDateLabel}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm text-black pt-2 border-t border-slate-400">
            <div>
              <strong>اسم المدرسة:</strong>{' '}
              {reportSettings.schoolName.trim() || '________________________'}
            </div>
            <div>
              <strong>اسم المعلم:</strong>{' '}
              {reportSettings.teacherName.trim() || '________________________'}
            </div>
            <div>
              <strong>الفصل / الرمز:</strong> {classroom.name}{' '}
              <span dir="ltr">({classroom.code})</span>
            </div>
            <div>
              <strong>عنوان الواجب:</strong>{' '}
              {selectedHw ? selectedHw.title : 'جميع الواجبات المنشورة'}
            </div>
          </div>
        </header>

        {mode === 'student' && selectedStudent ? (
          selectedHw ? (
            <>
              {/* Single Student + Single Assignment Summary */}
              <table className="print-table w-full border-collapse text-sm">
                <tbody>
                  <tr>
                    <td className="border border-black p-2.5">
                      <strong>اسم الطالب:</strong> {selectedStudent.name}
                    </td>
                    <td className="border border-black p-2.5">
                      <strong>الحالة:</strong>{' '}
                      {studentHwSubmission
                        ? `تم الحل (${studentHwSubmission.qualityTier ? QUALITY_META[studentHwSubmission.qualityTier].label : ''})`
                        : 'لم يحل بعد'}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-black p-2.5 tabular-nums">
                      <strong>الدرجة الكلية (درجة الأداء):</strong>{' '}
                      {studentHwSubmission
                        ? `${toAr(studentHwSubmission.performanceScore ?? selectedHw.performanceGrade)} / ${toAr(selectedHw.performanceGrade)}`
                        : `٠ / ${toAr(selectedHw.performanceGrade)}`}
                    </td>
                    <td className="border border-black p-2.5 tabular-nums">
                      <strong>نسبة الإجابات الصحيحة:</strong>{' '}
                      {studentHwSubmission
                        ? toArPercent(studentHwSubmission.accuracyPercent ?? 0)
                        : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-black p-2.5 tabular-nums">
                      <strong>عدد الإجابات الصحيحة:</strong>{' '}
                      {studentHwSubmission
                        ? toAr(studentHwSubmission.correctCount ?? 0)
                        : '—'}
                    </td>
                    <td className="border border-black p-2.5 tabular-nums">
                      <strong>عدد الإجابات الخاطئة:</strong>{' '}
                      {studentHwSubmission
                        ? toAr(
                            Math.max(
                              0,
                              selectedHw.questions.length -
                                (studentHwSubmission.correctCount ?? 0)
                            )
                          )
                        : '—'}
                    </td>
                  </tr>
                  {studentHwSubmission?.submittedAt && (
                    <tr>
                      <td colSpan={2} className="border border-black p-2.5 tabular-nums">
                        <strong>وقت التسليم:</strong>{' '}
                        {formatArabicDateTime(studentHwSubmission.submittedAt)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {/* Full list of questions with student answer vs correct answer */}
              <div className="space-y-2">
                <h2 className="text-lg font-extrabold text-black">
                  قائمة الأسئلة وإجابة الطالب مقابل الإجابة الصحيحة
                </h2>
                <table className="print-table w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className="border border-black px-2 py-2 bg-slate-100 w-10">
                        م
                      </th>
                      <th className="border border-black px-3 py-2 bg-slate-100 text-right">
                        السؤال
                      </th>
                      <th className="border border-black px-3 py-2 bg-slate-100 text-right">
                        إجابة الطالب
                      </th>
                      <th className="border border-black px-3 py-2 bg-slate-100 text-right">
                        الإجابة الصحيحة
                      </th>
                      <th className="border border-black px-2 py-2 bg-slate-100 w-20">
                        النتيجة
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedHw.questions.map((q, idx) => {
                      const subAnswers = studentHwSubmission?.answers ?? {};
                      const subTextAnswers = studentHwSubmission?.textAnswers;
                      const answered = isQuestionAnswered(q, subAnswers, subTextAnswers);
                      const isCorrect =
                        answered && isQuestionCorrect(q, subAnswers, subTextAnswers);
                      return (
                        <tr key={q.id} className="print-q-row">
                          <td className="border border-black px-2 py-2 text-center tabular-nums font-bold">
                            {toAr(idx + 1)}
                          </td>
                          <td className="border border-black px-3 py-2 font-semibold">
                            {q.text}
                          </td>
                          <td className="border border-black px-3 py-2">
                            {studentHwSubmission
                              ? answered
                                ? getStudentAnswerDisplay(q, subAnswers, subTextAnswers)
                                : 'لم يُجب'
                              : '—'}
                          </td>
                          <td className="border border-black px-3 py-2 font-bold">
                            {getCorrectAnswerDisplay(q)}
                          </td>
                          <td className="border border-black px-2 py-2 text-center font-bold">
                            {studentHwSubmission
                              ? isCorrect
                                ? 'صحيحة'
                                : 'خطأ'
                              : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            /* Single Student + All Homeworks Summary */
            <>
              <div className="border border-black p-3 text-base font-bold">
                اسم الطالب: {selectedStudent.name}
              </div>
              <table className="print-table w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="border border-black px-3 py-2 bg-slate-100 text-right">
                      عنوان الواجب
                    </th>
                    <th className="border border-black px-3 py-2 bg-slate-100">
                      الدرجة الكلية
                    </th>
                    <th className="border border-black px-3 py-2 bg-slate-100">
                      صحيحة
                    </th>
                    <th className="border border-black px-3 py-2 bg-slate-100">
                      خاطئة
                    </th>
                    <th className="border border-black px-3 py-2 bg-slate-100">
                      الحالة والتصنيف
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {allClassHomeworks.map((hw) => {
                    const sub = submissions.find(
                      (s) =>
                        s.homeworkId === hw.id &&
                        s.studentId === selectedStudent.id &&
                        s.status === 'submitted'
                    );
                    const totalQ = hw.questions.length;
                    const correct = sub?.correctCount ?? 0;
                    const wrong = sub ? Math.max(0, totalQ - correct) : 0;
                    return (
                      <tr key={hw.id}>
                        <td className="border border-black px-3 py-2 font-bold">
                          {hw.title}
                        </td>
                        <td className="border border-black px-3 py-2 text-center tabular-nums">
                          {sub
                            ? `${toAr(sub.performanceScore ?? hw.performanceGrade)} / ${toAr(hw.performanceGrade)}`
                            : `٠ / ${toAr(hw.performanceGrade)}`}
                        </td>
                        <td className="border border-black px-3 py-2 text-center tabular-nums">
                          {sub ? toAr(correct) : '—'}
                        </td>
                        <td className="border border-black px-3 py-2 text-center tabular-nums">
                          {sub ? toAr(wrong) : '—'}
                        </td>
                        <td className="border border-black px-3 py-2">
                          {sub
                            ? `تم الحل — ${sub.qualityTier ? QUALITY_META[sub.qualityTier].label : ''}`
                            : 'لم يحل'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          )
        ) : (
          /* Whole Class Summary Table */
          <>
            <table className="print-table w-full border-collapse text-sm">
              <tbody>
                <tr>
                  <td className="border border-black p-2.5 tabular-nums">
                    <strong>إجمالي الطلاب:</strong> {toAr(classroom.students.length)}
                  </td>
                  <td className="border border-black p-2.5 tabular-nums">
                    <strong>حلّوا الواجب:</strong> {toAr(classSolvedCount)}
                  </td>
                  <td className="border border-black p-2.5 tabular-nums">
                    <strong>لم يحلّوا:</strong>{' '}
                    {toAr(Math.max(0, classroom.students.length - classSolvedCount))}
                  </td>
                </tr>
              </tbody>
            </table>

            <table className="print-table w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className="border border-black px-2 py-2 bg-slate-100 w-10">
                    م
                  </th>
                  <th className="border border-black px-3 py-2 bg-slate-100 text-right">
                    اسم الطالب
                  </th>
                  <th className="border border-black px-3 py-2 bg-slate-100">
                    الدرجة
                  </th>
                  <th className="border border-black px-3 py-2 bg-slate-100">
                    الدقة
                  </th>
                  <th className="border border-black px-3 py-2 bg-slate-100">
                    {selectedHw ? 'صحيحة' : 'محلولة'}
                  </th>
                  <th className="border border-black px-3 py-2 bg-slate-100">
                    {selectedHw ? 'خاطئة' : 'فائتة'}
                  </th>
                  <th className="border border-black px-3 py-2 bg-slate-100 text-right">
                    الحالة
                  </th>
                </tr>
              </thead>
              <tbody>
                {classRows.map((row, idx) => (
                  <tr key={row.student.id}>
                    <td className="border border-black px-2 py-2 text-center tabular-nums font-bold">
                      {toAr(idx + 1)}
                    </td>
                    <td className="border border-black px-3 py-2 font-bold">
                      {row.student.name}
                    </td>
                    <td className="border border-black px-3 py-2 text-center tabular-nums">
                      {row.scoreText}
                    </td>
                    <td className="border border-black px-3 py-2 text-center tabular-nums">
                      {row.accuracyText}
                    </td>
                    <td className="border border-black px-3 py-2 text-center tabular-nums">
                      {row.correctText}
                    </td>
                    <td className="border border-black px-3 py-2 text-center tabular-nums">
                      {row.wrongText}
                    </td>
                    <td className="border border-black px-3 py-2 font-semibold">
                      {row.statusText}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <footer className="pt-8 mt-8 border-t border-black grid grid-cols-2 gap-8 text-sm text-black">
          <div>
            <strong>توقيع المعلم / المعلمة:</strong>
            <div className="mt-7 border-b border-black w-44" />
          </div>
          <div>
            <strong>توقيع ولي الأمر / الإدارة:</strong>
            <div className="mt-7 border-b border-black w-44" />
          </div>
        </footer>
      </article>
    </div>
  );
}
