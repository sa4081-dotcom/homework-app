import { GraduationCap, Users } from 'lucide-react';
import { BrandMark, DeveloperFooter } from './UI';

export function RoleSelector({
  onSelectTeacher,
  onSelectStudent,
}: {
  onSelectTeacher: () => void;
  onSelectStudent: () => void;
}) {
  return (
    <div className="min-h-[100dvh] bg-slate-50 flex flex-col">
      <header className="w-full border-b border-slate-200 bg-white pt-safe">
        <div className="mx-auto max-w-5xl px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <BrandMark />
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center mx-auto w-full max-w-3xl px-5 sm:px-8 py-6 sm:py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 w-full">
          <button
            type="button"
            onClick={onSelectTeacher}
            className="group flex flex-col items-center justify-center gap-4 min-h-[180px] sm:min-h-[230px] rounded-3xl bg-blue-700 px-8 py-8 text-white shadow-sm hover:bg-blue-800 active:scale-[0.99] transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
          >
            <div className="flex h-18 w-18 sm:h-20 sm:w-20 items-center justify-center rounded-2xl bg-white/15">
              <GraduationCap className="h-10 w-10 sm:h-11 sm:w-11" strokeWidth={2} />
            </div>
            <span className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              معلم
            </span>
          </button>

          <button
            type="button"
            onClick={onSelectStudent}
            className="group flex flex-col items-center justify-center gap-4 min-h-[180px] sm:min-h-[230px] rounded-3xl bg-emerald-600 px-8 py-8 text-white shadow-sm hover:bg-emerald-700 active:scale-[0.99] transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200"
          >
            <div className="flex h-18 w-18 sm:h-20 sm:w-20 items-center justify-center rounded-2xl bg-white/15">
              <Users className="h-10 w-10 sm:h-11 sm:w-11" strokeWidth={2} />
            </div>
            <span className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              طالب
            </span>
          </button>
        </div>
      </main>

      <DeveloperFooter variant="home" />
    </div>
  );
}
