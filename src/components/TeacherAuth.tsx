import React, { useState } from 'react';
import { ArrowRight, GraduationCap } from 'lucide-react';
import { TeacherProfile } from '../types';
import { constantTimeEqual, hashPassword } from '../lib/store';
import { BrandMark, DeveloperFooter } from './UI';

type AuthTab = 'register' | 'login';

function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return false;
  const domain = trimmed.slice(atIndex + 1);
  if (domain.includes('@')) return false;
  const dotIndex = domain.indexOf('.');
  return dotIndex > 0 && dotIndex < domain.length - 1 && !trimmed.includes(' ');
}

export function TeacherAuth({
  teachers,
  onSuccess,
  onBack,
}: {
  teachers: TeacherProfile[];
  onSuccess: (teacher: TeacherProfile, isNew: boolean) => void;
  onBack: () => void;
}) {
  const [tab, setTab] = useState<AuthTab>(
    teachers.length === 0 ? 'register' : 'login'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setError('');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setError('اكتب اسم المعلم');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setError('اكتب ايميل صحيح');
      return;
    }
    if (password.length < 6) {
      setError('كلمة المرور لازم 6 أحرف على الأقل');
      return;
    }
    if (password !== confirmPassword) {
      setError('كلمة المرور غير متطابقة');
      return;
    }

    const exists = teachers.some(
      (t) => t.email.trim().toLowerCase() === cleanEmail
    );
    if (exists) {
      setError('هذا الايميل مسجل من قبل، سجل دخول');
      return;
    }

    setSubmitting(true);
    try {
      const { salt, hash } = await hashPassword(password);
      const newTeacher: TeacherProfile = {
        name: cleanName,
        email: cleanEmail,
        passwordSalt: salt,
        passwordHash: hash,
      };
      onSuccess(newTeacher, true);
    } catch {
      setError('تعذر إنشاء الحساب، يرجى المحاولة مرة أخرى');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setError('الايميل أو كلمة المرور غير صحيحة');
      return;
    }

    const existing = teachers.find(
      (t) => t.email.trim().toLowerCase() === cleanEmail
    );
    if (!existing) {
      setError('الايميل أو كلمة المرور غير صحيحة');
      return;
    }

    setSubmitting(true);
    try {
      const { hash } = await hashPassword(password, existing.passwordSalt);
      if (!constantTimeEqual(hash, existing.passwordHash)) {
        setError('الايميل أو كلمة المرور غير صحيحة');
        return;
      }
      onSuccess(existing, false);
    } catch {
      setError('الايميل أو كلمة المرور غير صحيحة');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 pt-safe">
        <div className="mx-auto max-w-4xl px-4 h-16 flex items-center justify-between">
          <BrandMark compact onClick={onBack} />
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
          >
            <ArrowRight className="h-4 w-4" />
            <span>الرئيسية</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-700 text-white shadow-sm">
              <GraduationCap className="h-7 w-7" />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold text-slate-900">
              بوابة المعلم
            </h1>
          </div>

          {/* Two Tabs: تسجيل جديد / تسجيل دخول */}
          <div
            role="tablist"
            className="mt-6 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              onClick={() => switchTab('register')}
              className={`min-h-[44px] rounded-xl text-sm font-bold transition-colors ${
                tab === 'register'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              تسجيل جديد
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => switchTab('login')}
              className={`min-h-[44px] rounded-xl text-sm font-bold transition-colors ${
                tab === 'login'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              تسجيل دخول
            </button>
          </div>

          {tab === 'register' ? (
            <form
              onSubmit={handleRegister}
              noValidate
              className="mt-6 space-y-4"
            >
              <div>
                <label
                  htmlFor="reg-teacher-name"
                  className="block text-sm font-bold text-slate-700 mb-1.5"
                >
                  اسم المعلم
                </label>
                <input
                  id="reg-teacher-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="مثال: أ. خالد المنصور"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-teacher-email"
                  className="block text-sm font-bold text-slate-700 mb-1.5"
                >
                  الايميل
                </label>
                <input
                  id="reg-teacher-email"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="name@school.edu"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 text-left focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-teacher-password"
                  className="block text-sm font-bold text-slate-700 mb-1.5"
                >
                  كلمة المرور
                </label>
                <input
                  id="reg-teacher-password"
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="••••••"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 text-left focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-teacher-confirm"
                  className="block text-sm font-bold text-slate-700 mb-1.5"
                >
                  تأكيد كلمة المرور
                </label>
                <input
                  id="reg-teacher-confirm"
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="••••••"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 text-left focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-800"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[52px] rounded-xl bg-blue-700 text-white text-base font-bold hover:bg-blue-800 disabled:opacity-60 transition-colors shadow-xs"
              >
                {submitting ? 'جارٍ التسجيل...' : 'تسجيل'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} noValidate className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-teacher-email"
                  className="block text-sm font-bold text-slate-700 mb-1.5"
                >
                  الايميل
                </label>
                <input
                  id="login-teacher-email"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="name@school.edu"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 text-left focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="login-teacher-password"
                  className="block text-sm font-bold text-slate-700 mb-1.5"
                >
                  كلمة المرور
                </label>
                <input
                  id="login-teacher-password"
                  type="password"
                  dir="ltr"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="••••••"
                  className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 text-left focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-800"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[52px] rounded-xl bg-blue-700 text-white text-base font-bold hover:bg-blue-800 disabled:opacity-60 transition-colors shadow-xs"
              >
                {submitting ? 'جارٍ الدخول...' : 'دخول'}
              </button>
            </form>
          )}
        </div>
      </main>

      <DeveloperFooter variant="compact" />
    </div>
  );
}
