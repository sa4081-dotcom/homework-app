import { useCallback, useEffect, useRef, useState } from 'react';
import { AppData, Student, Submission, TeacherProfile } from './types';
import { createId } from './lib/arabic';
import { createDemoData, loadAppData, saveAppData } from './lib/store';
import { RoleSelector } from './components/RoleSelector';
import { TeacherAuth } from './components/TeacherAuth';
import { TeacherDashboard } from './components/TeacherDashboard';
import { StudentPortal } from './components/StudentPortal';
import { ReviewCompetitions } from './components/ReviewCompetitions';
import { ToastBanner } from './components/UI';

type Screen = 'role' | 'teacher_auth' | 'teacher_app' | 'student_app' | 'competitions';

export default function App() {
  const [data, setData] = useState<AppData>(() => {
    try {
      return loadAppData();
    } catch {
      return createDemoData();
    }
  });
  const [screen, setScreen] = useState<Screen>('role');
  const [studentPreviewCode, setStudentPreviewCode] = useState<string | null>(
    null
  );
  const [toast, setToast] = useState<{
    id: string;
    message: string;
    tone?: 'success' | 'error' | 'info';
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Persist every change automatically to localStorage
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  const notify = useCallback(
    (message: string, tone: 'success' | 'error' | 'info' = 'success') => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      const id = String(Date.now());
      setToast({ id, message, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3600);
    },
    []
  );

  const updateData = useCallback((updater: (prev: AppData) => AppData) => {
    setData((prev) => updater(prev));
  }, []);

  const currentTeacher = data.currentTeacher
    ? data.teachers.find(
        (t) => t.email.toLowerCase() === data.currentTeacher!.toLowerCase()
      ) ?? null
    : null;

  const handleTeacherAuthSuccess = (
    teacher: TeacherProfile,
    isNew: boolean
  ) => {
    setData((prev) => {
      const exists = prev.teachers.some(
        (t) => t.email.toLowerCase() === teacher.email.toLowerCase()
      );
      const nextTeachers = isNew && !exists
        ? [...prev.teachers, teacher]
        : prev.teachers;

      return {
        ...prev,
        teachers: nextTeachers,
        currentTeacher: teacher.email,
        reportSettings: {
          ...prev.reportSettings,
          teacherName: prev.reportSettings.teacherName || teacher.name,
        },
      };
    });
    setScreen('teacher_app');
    notify(`مرحباً، ${teacher.name}`, 'success');
  };

  const handleTeacherLogout = () => {
    setData((prev) => ({ ...prev, currentTeacher: null }));
    setScreen('role');
  };

  const handleUpsertSubmission = useCallback((submission: Submission) => {
    setData((prev) => {
      const exists = prev.submissions.some(
        (s) =>
          s.homeworkId === submission.homeworkId &&
          s.studentId === submission.studentId
      );
      const nextSubmissions = exists
        ? prev.submissions.map((s) =>
            s.homeworkId === submission.homeworkId &&
            s.studentId === submission.studentId
              ? submission
              : s
          )
        : [...prev.submissions, submission];
      return { ...prev, submissions: nextSubmissions };
    });
  }, []);

  const handleAddStudentToClass = useCallback(
    (classId: string, rawName: string): Student | null => {
      const cleanName = rawName.trim();
      if (!cleanName) return null;
      const existingClass = data.classes.find((c) => c.id === classId);
      const duplicate = existingClass?.students.find(
        (s) => s.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (duplicate) return duplicate;

      const created: Student = { id: createId('stu'), name: cleanName };
      setData((prev) => ({
        ...prev,
        classes: prev.classes.map((c) =>
          c.id === classId
            ? { ...c, students: [...c.students, created] }
            : c
        ),
      }));
      return created;
    },
    [data.classes]
  );

  const handleSelectTeacher = () => {
    if (currentTeacher) {
      setScreen('teacher_app');
    } else {
      setScreen('teacher_auth');
    }
  };

  const handleSelectStudent = () => {
    setStudentPreviewCode(null);
    setScreen('student_app');
  };

  const handlePreviewStudent = (classCode: string) => {
    setStudentPreviewCode(classCode);
    setScreen('student_app');
  };

  return (
    <div dir="rtl" className="min-h-[100dvh] bg-slate-50 text-slate-900">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {screen === 'role' && (
        <RoleSelector
          onSelectTeacher={handleSelectTeacher}
          onSelectStudent={handleSelectStudent}
          onSelectCompetitions={() => setScreen('competitions')}
        />
      )}

      {screen === 'competitions' && (
        <ReviewCompetitions onExitToRole={() => setScreen('role')} />
      )}

      {(screen === 'teacher_auth' ||
        (screen === 'teacher_app' && !currentTeacher)) && (
        <TeacherAuth
          teachers={data.teachers}
          onSuccess={handleTeacherAuthSuccess}
          onBack={() => setScreen('role')}
        />
      )}

      {screen === 'teacher_app' && currentTeacher && (
        <TeacherDashboard
          data={data}
          teacherName={currentTeacher.name}
          onUpdateData={updateData}
          onLogout={handleTeacherLogout}
          onNotify={notify}
          onPreviewStudent={handlePreviewStudent}
        />
      )}

      {screen === 'student_app' && (
        <StudentPortal
          classes={data.classes}
          homeworks={data.homeworks}
          submissions={data.submissions}
          reminders={data.reminders}
          initialClassCode={studentPreviewCode ?? ''}
          onAddStudentToClass={handleAddStudentToClass}
          onUpsertSubmission={handleUpsertSubmission}
          onExitToRole={() => {
            setStudentPreviewCode(null);
            setScreen('role');
          }}
          onNotify={notify}
        />
      )}
    </div>
  );
}
