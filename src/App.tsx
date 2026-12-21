import { useCallback, useEffect, useRef, useState } from 'react';
import { AppData, Submission, TeacherProfile } from './types';
import { createDemoData, loadAppData, saveAppData } from './lib/store';
import { RoleSelector } from './components/RoleSelector';
import { TeacherAuth } from './components/TeacherAuth';
import { TeacherDashboard } from './components/TeacherDashboard';
import { StudentPortal } from './components/StudentPortal';
import { ToastBanner } from './components/UI';

type Screen = 'role' | 'teacher_auth' | 'teacher_app' | 'student_app';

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

  const handleTeacherAuthSuccess = (
    teacher: TeacherProfile,
    isNewOrUpdated: boolean
  ) => {
    setData((prev) => {
      const exists = prev.teachers.some(
        (t) => t.email.toLowerCase() === teacher.email.toLowerCase()
      );
      const nextTeachers = exists
        ? prev.teachers.map((t) =>
            t.email.toLowerCase() === teacher.email.toLowerCase()
              ? teacher
              : t
          )
        : isNewOrUpdated
        ? [...prev.teachers, teacher]
        : prev.teachers;

      return {
        ...prev,
        teachers: nextTeachers,
        currentTeacherEmail: teacher.email,
        reportSettings: {
          ...prev.reportSettings,
          teacherName: prev.reportSettings.teacherName || teacher.name,
          schoolName: prev.reportSettings.schoolName || teacher.schoolName,
        },
      };
    });
    setScreen('teacher_app');
    notify(`مرحباً ${teacher.name || 'بك'}!`, 'success');
  };

  const handleTeacherLogout = () => {
    setData((prev) => ({ ...prev, currentTeacherEmail: null }));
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

  const handleSaveStudentSession = useCallback(
    (session: { classCode: string; studentId: string } | null) => {
      setData((prev) => ({ ...prev, lastStudentSession: session }));
    },
    []
  );

  const handleSelectTeacher = () => {
    if (data.currentTeacherEmail) {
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

  const demoCode = data.classes[0]?.code;

  return (
    <div dir="rtl" className="min-h-[100dvh] bg-slate-50 text-slate-900">
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {screen === 'role' && (
        <RoleSelector
          demoCode={demoCode}
          onSelectTeacher={handleSelectTeacher}
          onSelectStudent={handleSelectStudent}
        />
      )}

      {screen === 'teacher_auth' && (
        <TeacherAuth
          teachers={data.teachers}
          onSuccess={handleTeacherAuthSuccess}
          onBack={() => setScreen('role')}
        />
      )}

      {screen === 'teacher_app' && (
        <TeacherDashboard
          data={data}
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
          initialSession={
            studentPreviewCode
              ? { classCode: studentPreviewCode, studentId: '' }
              : data.lastStudentSession
          }
          onSaveSession={handleSaveStudentSession}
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
