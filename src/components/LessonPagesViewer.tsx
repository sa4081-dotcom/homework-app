import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, Loader2, BookOpen } from 'lucide-react';
import { getLessonPages } from '../lib/mediaStore';
import { toAr } from '../lib/arabic';

export function LessonPagesViewer({
  open,
  title,
  pageIds,
  initialUrls,
  initialIndex = 0,
  onClose,
}: {
  open: boolean;
  title: string;
  pageIds?: string[];
  initialUrls?: string[];
  initialIndex?: number;
  onClose: () => void;
}) {
  const [urls, setUrls] = useState<string[]>(initialUrls ?? []);
  const [loading, setLoading] = useState(false);
  const [index, setIndex] = useState(initialIndex);

  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setIndex(initialIndex);
    if (initialUrls && initialUrls.length > 0) {
      setUrls(initialUrls);
      return;
    }
    if (!pageIds || pageIds.length === 0) {
      setUrls([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    getLessonPages(pageIds)
      .then((items) => {
        if (!cancelled) setUrls(items.map((it) => it.url));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, pageIds, initialUrls, initialIndex]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') {
        setIndex((i) => Math.min(Math.max(0, urls.length - 1), i + 1));
      }
      if (e.key === 'ArrowRight') {
        setIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, urls.length, onClose]);

  if (!open) return null;

  const canPrev = index > 0;
  const canNext = index < urls.length - 1;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchEndX.current = null;
    touchStartX.current = e.targetTouches[0]?.clientX ?? null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0]?.clientX ?? null;
  };

  const handleTouchEnd = () => {
    if (touchStartX.current === null || touchEndX.current === null) return;
    const diff = touchStartX.current - touchEndX.current;
    // RTL friendly swipe: swiping right advances to next page, swiping left goes back
    if (Math.abs(diff) > 45) {
      if (diff < 0 && canNext) {
        setIndex((i) => i + 1);
      } else if (diff > 0 && canPrev) {
        setIndex((i) => i - 1);
      }
    }
    touchStartX.current = null;
    touchEndX.current = null;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/95 text-white flex flex-col no-print"
      role="dialog"
      aria-modal="true"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 pt-safe">
        <div className="min-w-0 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-blue-300 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold truncate">{title}</h3>
            {urls.length > 0 && (
              <p className="text-xs text-slate-300 tabular-nums">
                صفحة {toAr(index + 1)} من {toAr(urls.length)} — اسحب يميناً أو يساراً للتقليب
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white shrink-0"
          aria-label="إغلاق"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Swipeable Image Area */}
      <div
        className="flex-1 relative flex items-center justify-center overflow-hidden p-3 sm:p-6 select-none"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {loading ? (
          <div className="flex flex-col items-center gap-3 text-slate-200">
            <Loader2 className="h-9 w-9 animate-spin" />
            <span className="text-base font-semibold">جارٍ تحميل صفحات الدرس...</span>
          </div>
        ) : urls.length === 0 ? (
          <div className="text-center text-slate-300 space-y-2">
            <p className="text-lg font-bold">لا توجد صور محفوظة لهذا الدرس.</p>
          </div>
        ) : (
          <>
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              className="hidden sm:flex absolute right-4 z-10 min-h-[48px] min-w-[48px] items-center justify-center rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-25 text-white"
              aria-label="الصفحة السابقة"
            >
              <ChevronRight className="h-6 w-6" />
            </button>

            <img
              src={urls[index]}
              alt={`صفحة ${toAr(index + 1)} من الدرس`}
              className="max-h-full max-w-full object-contain rounded-xl bg-white shadow-2xl"
              draggable={false}
            />

            <button
              type="button"
              disabled={!canNext}
              onClick={() => setIndex((i) => Math.min(urls.length - 1, i + 1))}
              className="hidden sm:flex absolute left-4 z-10 min-h-[48px] min-w-[48px] items-center justify-center rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-25 text-white"
              aria-label="الصفحة التالية"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          </>
        )}
      </div>

      {/* Bottom Thumbnail Strip + Mobile Nav */}
      {urls.length > 1 && (
        <div className="px-4 py-3 border-t border-white/10 bg-slate-950/90 space-y-2.5 pb-safe">
          <div className="flex items-center justify-center gap-2 overflow-x-auto py-1">
            {urls.map((u, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setIndex(idx)}
                className={`relative h-14 w-11 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                  idx === index
                    ? 'border-blue-400 scale-105'
                    : 'border-white/20 opacity-65'
                }`}
              >
                <img
                  src={u}
                  alt={`مصغّرة صفحة ${toAr(idx + 1)}`}
                  className="h-full w-full object-cover"
                />
                <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[10px] font-bold text-white text-center tabular-nums">
                  {toAr(idx + 1)}
                </span>
              </button>
            ))}
          </div>
          <div className="flex sm:hidden items-center justify-between gap-3">
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              className="flex-1 min-h-[44px] rounded-xl bg-white/15 text-white text-sm font-bold disabled:opacity-30"
            >
              الصفحة السابقة
            </button>
            <span className="text-sm font-bold tabular-nums px-2">
              {toAr(index + 1)} / {toAr(urls.length)}
            </span>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => setIndex((i) => Math.min(urls.length - 1, i + 1))}
              className="flex-1 min-h-[44px] rounded-xl bg-white/15 text-white text-sm font-bold disabled:opacity-30"
            >
              الصفحة التالية
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
