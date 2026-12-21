import React, { useState } from 'react';
import {
  Plus,
  Copy,
  Check,
  Trash2,
  UserPlus,
  Users,
  Edit3,
  Share2,
  ClipboardPaste,
  FileUp,
} from 'lucide-react';
import { Classroom, Student } from '../types';
import {
  createId,
  generateClassCode,
  normalizeArabicForCompare,
  toAr,
} from '../lib/arabic';
import { ConfirmDialog, EmptyState } from './UI';
import { ImportNamesModal } from './ImportNamesModal';

export function TeacherClasses({
  classes,
  selectedClassId,
  onSelectClass,
  onAddClass,
  onUpdateClass,
  onDeleteClass,
  onNotify,
  onOpenSettings,
}: {
  classes: Classroom[];
  selectedClassId: string | null;
  onSelectClass: (classId: string) => void;
  onAddClass: (classroom: Classroom) => void;
  onUpdateClass: (classroom: Classroom) => void;
  onDeleteClass: (classId: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onOpenSettings?: () => void;
}) {
  const [newClassName, setNewClassName] = useState('');
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [singleStudentName, setSingleStudentName] = useState('');
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkNamesText, setBulkNamesText] = useState('');

  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editingClassName, setEditingClassName] = useState('');

  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editingStudentName, setEditingStudentName] = useState('');

  const [pendingDeleteClass, setPendingDeleteClass] = useState<Classroom | null>(null);
  const [pendingDeleteStudent, setPendingDeleteStudent] = useState<Student | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const activeClass =
    classes.find((c) => c.id === selectedClassId) ?? classes[0] ?? null;

  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newClassName.trim();
    if (!trimmed) {
      onNotify('يرجى إدخال اسم الفصل أولاً.', 'error');
      return;
    }
    const existingCodes = classes.map((c) => c.code);
    const classroom: Classroom = {
      id: createId('cls'),
      name: trimmed,
      code: generateClassCode(existingCodes),
      students: [],
      createdAt: new Date().toISOString(),
    };
    onAddClass(classroom);
    onSelectClass(classroom.id);
    setNewClassName('');
    setCreating(false);
    onNotify(`تم إنشاء فصل "${classroom.name}" برمز ${classroom.code}`, 'success');
  };

  const handleCopyCode = async (cls: Classroom) => {
    try {
      await navigator.clipboard.writeText(cls.code);
      setCopiedId(cls.id);
      onNotify(`تم نسخ رمز الفصل: ${cls.code}`, 'success');
      setTimeout(() => setCopiedId((prev) => (prev === cls.id ? null : prev)), 2000);
    } catch {
      onNotify(`رمز الفصل هو: ${cls.code}`, 'info');
    }
  };

  const handleShareCode = async (cls: Classroom) => {
    const text = `رمز الدخول إلى فصل ${cls.name} في تطبيق الواجب المنزلي هو: ${cls.code}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `رمز فصل ${cls.name}`, text });
        return;
      } catch {
        // User cancelled share or fallback to copy
      }
    }
    handleCopyCode(cls);
  };

  const handleAddSingleStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass) return;
    const trimmed = singleStudentName.trim();
    if (!trimmed) return;
    const normalizedNew = normalizeArabicForCompare(trimmed);
    const exists = activeClass.students.some(
      (s) => normalizeArabicForCompare(s.name) === normalizedNew
    );
    if (exists) {
      onNotify('هذا الاسم موجود مسبقاً في هذا الفصل.', 'info');
      return;
    }
    const updated: Classroom = {
      ...activeClass,
      students: [
        ...activeClass.students,
        { id: createId('stu'), name: trimmed },
      ],
    };
    onUpdateClass(updated);
    setSingleStudentName('');
    onNotify(`تمت إضافة الطالب "${trimmed}"`, 'success');
  };

  const handleAddBulkStudents = () => {
    if (!activeClass) return;
    const names = bulkNamesText
      .split(/\r?\n/)
      .map((line) => line.replace(/^[\d٠-٩]+[.)\-:\s]+/, '').trim())
      .filter(Boolean);
    if (names.length === 0) {
      onNotify('يرجى كتابة أو لصق اسم واحد على الأقل.', 'error');
      return;
    }
    const existingSet = new Set(activeClass.students.map((s) => s.name.trim()));
    const newStudents: Student[] = [];
    for (const name of names) {
      if (!existingSet.has(name)) {
        existingSet.add(name);
        newStudents.push({ id: createId('stu'), name });
      }
    }
    if (newStudents.length === 0) {
      onNotify('جميع الأسماء المدخلة موجودة مسبقاً في هذا الفصل.', 'info');
      return;
    }
    onUpdateClass({
      ...activeClass,
      students: [...activeClass.students, ...newStudents],
    });
    setBulkNamesText('');
    setBulkMode(false);
    onNotify(`تمت إضافة ${toAr(newStudents.length)} طلاب إلى الفصل.`, 'success');
  };

  const handleSaveClassName = () => {
    if (!activeClass || !editingClassName.trim()) {
      setEditingClassId(null);
      return;
    }
    onUpdateClass({ ...activeClass, name: editingClassName.trim() });
    setEditingClassId(null);
    onNotify('تم تحديث اسم الفصل.', 'success');
  };

  const handleSaveStudentName = (studentId: string) => {
    if (!activeClass || !editingStudentName.trim()) {
      setEditingStudentId(null);
      return;
    }
    onUpdateClass({
      ...activeClass,
      students: activeClass.students.map((s) =>
        s.id === studentId ? { ...s, name: editingStudentName.trim() } : s
      ),
    });
    setEditingStudentId(null);
    onNotify('تم تحديث اسم الطالب.', 'success');
  };

  const confirmRemoveStudent = () => {
    if (!activeClass || !pendingDeleteStudent) return;
    onUpdateClass({
      ...activeClass,
      students: activeClass.students.filter((s) => s.id !== pendingDeleteStudent.id),
    });
    onNotify(`تم حذف الطالب "${pendingDeleteStudent.name}".`, 'info');
    setPendingDeleteStudent(null);
  };

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">الفصول والطلاب</h2>
          <p className="mt-1 text-base text-slate-600">
            لكل فصل رمز ثابت طوال الفصل الدراسي يستخدمه الطلاب للدخول بدون حساب.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating((prev) => !prev)}
          className="inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl bg-blue-700 px-5 text-base font-bold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-5 w-5" />
          <span>إنشاء فصل جديد</span>
        </button>
      </div>

      {/* Create class panel */}
      {creating && (
        <form
          onSubmit={handleCreateClass}
          className="rounded-2xl border border-blue-200 bg-blue-50/60 p-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
        >
          <div className="flex-1">
            <label className="block text-sm font-bold text-slate-800 mb-1.5">
              اسم الفصل الجديد
            </label>
            <input
              type="text"
              autoFocus
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder="مثال: الصف الرابع ب"
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 sm:flex-none min-h-[48px] rounded-xl bg-blue-700 px-6 text-base font-bold text-white hover:bg-blue-800 transition-colors"
            >
              إنشاء الفصل
            </button>
            <button
              type="button"
              onClick={() => {
                setCreating(false);
                setNewClassName('');
              }}
              className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base font-semibold text-slate-700 hover:bg-slate-50"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {classes.length === 0 ? (
        <EmptyState
          icon={<Users className="h-7 w-7" />}
          title="لا توجد فصول دراسية بعد"
          description="أنشئ فصلك الأول ليتم توليد رمز دخول ثابت، ثم أضف أسماء الطلاب مرة واحدة."
          action={
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="min-h-[48px] rounded-xl bg-blue-700 px-6 text-base font-bold text-white hover:bg-blue-800"
            >
              إنشاء أول فصل
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Class selector list */}
          <div className="lg:col-span-4 space-y-3">
            {classes.map((cls) => {
              const isSelected = activeClass?.id === cls.id;
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => onSelectClass(cls.id)}
                  className={`w-full text-right rounded-2xl border p-4 transition-all ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold text-slate-900 truncate">
                      {cls.name}
                    </h3>
                    <span
                      dir="ltr"
                      className="text-sm font-extrabold tracking-wider text-blue-800 bg-white border border-blue-200 rounded-lg px-2.5 py-1 shrink-0"
                    >
                      {cls.code}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-600 tabular-nums">
                    {toAr(cls.students.length)} {cls.students.length === 1 ? 'طالب' : cls.students.length === 2 ? 'طالبان' : 'طلاب'}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active class details & students */}
          {activeClass && (
            <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white overflow-hidden">
              {/* Top code & edit banner */}
              <div className="p-5 sm:p-6 border-b border-slate-100 bg-slate-50/60">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    {editingClassId === activeClass.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          autoFocus
                          value={editingClassName}
                          onChange={(e) => setEditingClassName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveClassName();
                            if (e.key === 'Escape') setEditingClassId(null);
                          }}
                          className="min-h-[44px] rounded-xl border border-blue-500 bg-white px-3 text-lg font-bold text-slate-900 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleSaveClassName}
                          className="min-h-[44px] rounded-xl bg-blue-700 px-4 text-sm font-bold text-white"
                        >
                          حفظ
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <h3 className="text-2xl font-extrabold text-slate-900 truncate">
                          {activeClass.name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingClassId(activeClass.id);
                            setEditingClassName(activeClass.name);
                          }}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
                          aria-label="تعديل اسم الفصل"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                    <p className="mt-1 text-sm text-slate-600 tabular-nums">
                      إجمالي الطلاب المسجلين: {toAr(activeClass.students.length)}
                    </p>
                  </div>

                  {/* Fixed class code display */}
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="rounded-xl border border-blue-200 bg-white px-4 py-2 text-center">
                      <div className="text-xs text-slate-500">رمز الفصل الثابت</div>
                      <div
                        dir="ltr"
                        className="text-xl font-extrabold tracking-widest text-blue-800 select-all"
                      >
                        {activeClass.code}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(activeClass)}
                      className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                      aria-label="نسخ رمز الفصل"
                      title="نسخ رمز الفصل"
                    >
                      {copiedId === activeClass.id ? (
                        <Check className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <Copy className="h-5 w-5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareCode(activeClass)}
                      className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                      aria-label="مشاركة رمز الفصل"
                      title="مشاركة رمز الفصل"
                    >
                      <Share2 className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Add student section */}
              <div className="p-5 sm:p-6 border-b border-slate-100 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h4 className="text-base font-bold text-slate-900">إضافة طلاب</h4>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setImportModalOpen(true)}
                      className="inline-flex items-center justify-center gap-2 min-h-[46px] rounded-xl bg-emerald-600 px-5 text-sm sm:text-base font-bold text-white hover:bg-emerald-700 shadow-xs transition-colors whitespace-nowrap"
                    >
                      <FileUp className="h-5 w-5" />
                      <span>استيراد الأسماء</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkMode((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg text-sm font-semibold text-blue-700 hover:bg-blue-50 transition-colors"
                    >
                      <ClipboardPaste className="h-4 w-4" />
                      <span>{bulkMode ? 'إضافة فردية' : 'لصق سريع'}</span>
                    </button>
                  </div>
                </div>

                {!bulkMode ? (
                  <form onSubmit={handleAddSingleStudent} className="flex gap-2">
                    <input
                      type="text"
                      value={singleStudentName}
                      onChange={(e) => setSingleStudentName(e.target.value)}
                      placeholder="اكتب اسم الطالب ثم اضغط إضافة"
                      className="flex-1 min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 min-h-[48px] rounded-xl bg-blue-700 px-5 text-base font-bold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      <UserPlus className="h-5 w-5" />
                      <span>إضافة</span>
                    </button>
                  </form>
                ) : (
                  <div className="space-y-3">
                    <textarea
                      rows={5}
                      value={bulkNamesText}
                      onChange={(e) => setBulkNamesText(e.target.value)}
                      placeholder={'اكتب كل اسم في سطر منفصل، مثال:\nمحمد علي\nفاطمة سالم\nخالد ناصر'}
                      className="w-full rounded-xl border border-slate-300 bg-white p-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleAddBulkStudents}
                        className="min-h-[48px] rounded-xl bg-blue-700 px-6 text-base font-bold text-white hover:bg-blue-800"
                      >
                        إضافة جميع الأسماء
                      </button>
                      <button
                        type="button"
                        onClick={() => setBulkMode(false)}
                        className="min-h-[48px] rounded-xl border border-slate-200 bg-white px-4 text-base font-semibold text-slate-700"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Student list */}
              <div className="divide-y divide-slate-100">
                {activeClass.students.length === 0 ? (
                  <div className="px-6 py-10 text-center text-slate-500 text-base">
                    لم تُضف أسماء طلاب بعد. أضف الأسماء مرة واحدة لتظهر للطلاب عند إدخال رمز الفصل.
                  </div>
                ) : (
                  activeClass.students.map((student, idx) => (
                    <div
                      key={student.id}
                      className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 min-h-[60px] hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-sm font-bold text-slate-700 tabular-nums shrink-0">
                          {toAr(idx + 1)}
                        </span>
                        {editingStudentId === student.id ? (
                          <div className="flex items-center gap-2 flex-1">
                            <input
                              type="text"
                              autoFocus
                              value={editingStudentName}
                              onChange={(e) => setEditingStudentName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveStudentName(student.id);
                                if (e.key === 'Escape') setEditingStudentId(null);
                              }}
                              className="flex-1 min-h-[40px] rounded-lg border border-blue-500 bg-white px-3 text-base text-slate-900 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveStudentName(student.id)}
                              className="min-h-[40px] rounded-lg bg-blue-700 px-3 text-sm font-bold text-white"
                            >
                              حفظ
                            </button>
                          </div>
                        ) : (
                          <span className="text-base font-semibold text-slate-900 truncate">
                            {student.name}
                          </span>
                        )}
                      </div>

                      {editingStudentId !== student.id && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStudentId(student.id);
                              setEditingStudentName(student.name);
                            }}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            aria-label={`تعديل اسم ${student.name}`}
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteStudent(student)}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                            aria-label={`حذف ${student.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Footer destructive action */}
              <div className="px-5 sm:px-6 py-4 bg-slate-50/70 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setPendingDeleteClass(activeClass)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg text-sm font-semibold text-red-700 hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>حذف هذا الفصل</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={!!pendingDeleteClass}
        title="حذف الفصل الدراسي"
        message={
          pendingDeleteClass
            ? `هل أنت متأكد من حذف فصل "${pendingDeleteClass.name}" وجميع واجباته؟ لا يمكن التراجع عن هذه الخطوة.`
            : ''
        }
        confirmLabel="نعم، احذف الفصل"
        danger
        onCancel={() => setPendingDeleteClass(null)}
        onConfirm={() => {
          if (pendingDeleteClass) {
            onDeleteClass(pendingDeleteClass.id);
            onNotify(`تم حذف فصل "${pendingDeleteClass.name}".`, 'info');
            setPendingDeleteClass(null);
          }
        }}
      />

      <ConfirmDialog
        open={!!pendingDeleteStudent}
        title="حذف الطالب"
        message={
          pendingDeleteStudent
            ? `هل تريد حذف "${pendingDeleteStudent.name}" من قائمة طلاب الفصل؟`
            : ''
        }
        confirmLabel="حذف الطالب"
        danger
        onCancel={() => setPendingDeleteStudent(null)}
        onConfirm={confirmRemoveStudent}
      />

      {activeClass && (
        <ImportNamesModal
          open={importModalOpen}
          classNameLabel={activeClass.name}
          existingStudents={activeClass.students}
          onClose={() => setImportModalOpen(false)}
          onOpenSettings={onOpenSettings}
          onConfirmImport={(newStudents, skippedDuplicates) => {
            if (newStudents.length === 0) {
              onNotify('جميع الأسماء موجودة مسبقاً في هذا الفصل.', 'info');
              return;
            }
            onUpdateClass({
              ...activeClass,
              students: [...activeClass.students, ...newStudents],
            });
            const msg =
              skippedDuplicates > 0
                ? `تم استيراد ${toAr(newStudents.length)} طلاب وتجاهل ${toAr(skippedDuplicates)} اسم مكرر.`
                : `تم استيراد ${toAr(newStudents.length)} طلاب إلى ${activeClass.name} بنجاح.`;
            onNotify(msg, 'success');
          }}
        />
      )}
    </div>
  );
}
