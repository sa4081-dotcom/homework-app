import React, { useState } from 'react';
import { ArrowRight, Mail, Lock, User, School, LogIn } from 'lucide-react';
import { TeacherProfile } from '../types';
import { hashPassword } from '../lib/store';
import { BrandMark } from './UI';

export function TeacherAuth({
  teachers,
  onSuccess,
  onBack,
}: {
  teachers: TeacherProfile[];
  onSuccess: (teacher: TeacherProfile, isNew: boolean) => void;
  onBack: () => void;
}) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (password.length < 4) {
      setError('يرجى إدخال كلمة مرور لا تقل عن ٤ أحرف.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const existing = teachers.find((t) => t.email.toLowerCase() === cleanEmail);
        if (!existing) {
          setError('لا يوجد حساب بهذا البريد الإلكتروني. يمكنك إنشاء حساب جديد أو تجربة الحساب التجريبي.');
          return;
        }
        // Demo seeded teacher has no password hash yet; allow login and set hash
        if (existing.passwordHash && existing.passwordSalt) {
          const { hash } = await hashPassword(password, existing.passwordSalt);
          if (hash !== existing.passwordHash) {
            setError('كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى.');
            return;
          }
          onSuccess(existing, false);
          return;
        }
        const { salt, hash } = await hashPassword(password);
        onSuccess({ ...existing, passwordSalt: salt, passwordHash: hash }, true);
      } else {
        if (!name.trim()) {
          setError('يرجى إدخال اسم المعلم.');
          return;
        }
        const existing = teachers.find((t) => t.email.toLowerCase() === cleanEmail);
        if (existing) {
          setError('هذا البريد الإلكتروني مسجل مسبقاً. يرجى تسجيل الدخول.');
          return;
        }
        const { salt, hash } = await hashPassword(password);
        const newTeacher: TeacherProfile = {
          email: cleanEmail,
          name: name.trim(),
          schoolName: schoolName.trim(),
          passwordSalt: salt,
          passwordHash: hash,
        };
        onSuccess(newTeacher, true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = () => {
    const demoTeacher = teachers.find((t) => t.email === 'teacher@school.edu') ?? {
      email: 'teacher@school.edu',
      name: 'أ. خالد المنصور',
      schoolName: 'مدرسة الأمل الابتدائية',
    };
    onSuccess(demoTeacher, false);
  };

  return (
    <div className="min-h-[100dvh] bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 pt-safe">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <BrandMark compact onClick={onBack} />
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <ArrowRight className="h-4 w-4" />
            <span>العودة</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm">
          <div className="text-center">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {mode === 'login' ? 'تسجيل دخول المعلم' : 'إنشاء حساب معلم'}
            </h1>
            <p className="mt-2 text-base text-slate-600">
              {mode === 'login'
                ? 'أدخل بريدك الإلكتروني وكلمة المرور للوصول إلى فصولك وواجباتك.'
                : 'أنشئ حسابك المحلي فوراً على هذا الجهاز بدون أي إعدادات معقدة.'}
            </p>
          </div>

          {/* Mode switch */}
          <div className="mt-6 grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`min-h-[44px] rounded-lg text-sm font-bold transition-colors ${
                mode === 'login'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              تسجيل الدخول
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`min-h-[44px] rounded-lg text-sm font-bold transition-colors ${
                mode === 'signup'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              حساب جديد
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    اسم المعلم / المعلمة
                  </label>
                  <div className="relative">
                    <User className="h-5 w-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="مثال: أ. خالد المنصور"
                      className="w-full min-h-[50px] rounded-xl border border-slate-300 bg-white pr-11 pl-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    اسم المدرسة (اختياري)
                  </label>
                  <div className="relative">
                    <School className="h-5 w-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={schoolName}
                      onChange={(e) => setSchoolName(e.target.value)}
                      placeholder="مثال: مدرسة الأمل الابتدائية"
                      className="w-full min-h-[50px] rounded-xl border border-slate-300 bg-white pr-11 pl-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                البريد الإلكتروني
              </label>
              <div className="relative">
                <Mail className="h-5 w-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teacher@school.edu"
                  className="w-full min-h-[50px] rounded-xl border border-slate-300 bg-white pr-11 pl-4 text-base text-slate-900 text-left focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                كلمة المرور
              </label>
              <div className="relative">
                <Lock className="h-5 w-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  dir="ltr"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full min-h-[50px] rounded-xl border border-slate-300 bg-white pr-11 pl-4 text-base text-slate-900 text-left focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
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
              type="submit"
              disabled={submitting}
              className="w-full min-h-[52px] rounded-xl bg-blue-700 text-white text-base font-bold hover:bg-blue-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 shadow-xs"
            >
              <LogIn className="h-5 w-5" />
              <span>
                {submitting
                  ? 'جارٍ التحقق...'
                  : mode === 'login'
                  ? 'دخول'
                  : 'إنشاء الحساب والدخول'}
              </span>
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100">
            <button
              type="button"
              onClick={handleDemoLogin}
              className="w-full min-h-[48px] rounded-xl border border-blue-200 bg-blue-50 text-blue-800 text-sm sm:text-base font-bold hover:bg-blue-100 transition-colors"
            >
              الدخول السريع بالحساب التجريبي
            </button>
            <p className="mt-2.5 text-center text-xs text-slate-500">
              يُحفظ الحساب والبيانات تلقائياً في جهازك بدون أي خادم خارجي.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
