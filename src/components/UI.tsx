import React from 'react';
import {
  Star,
  Award,
  CheckCircle2,
  AlertCircle,
  BookOpenCheck,
  Mail,
  X,
} from 'lucide-react';
import { QualityTier } from '../types';
import { QUALITY_META } from '../lib/arabic';

export function BrandMark({
  compact = false,
  onClick,
}: {
  compact?: boolean;
  onClick?: () => void;
}) {
  const content = (
    <span className="inline-flex items-center gap-2 sm:gap-2.5 shrink-0 text-right">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-700 text-white shadow-sm shrink-0">
        <BookOpenCheck className="h-5 w-5" strokeWidth={2.2} />
      </span>
      <span
        className={`font-extrabold tracking-tight text-slate-900 leading-[1.2] ${
          compact
            ? 'text-[13px] sm:text-base'
            : 'text-[14px] sm:text-lg md:text-xl'
        }`}
        style={{ fontFamily: 'var(--font-display)' }}
      >
        <span className="block sm:inline">المنصة الذكية</span>{' '}
        <span className="block sm:inline">للواجبات المنزلية</span>
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 shrink-0"
      >
        {content}
      </button>
    );
  }
  return content;
}

export function QualityBadge({
  tier,
  size = 'sm',
}: {
  tier: QualityTier;
  size?: 'sm' | 'md' | 'lg';
}) {
  const meta = QUALITY_META[tier];
  const Icon =
    tier === 'exemplary'
      ? Star
      : tier === 'excellent'
      ? Award
      : tier === 'good'
      ? CheckCircle2
      : AlertCircle;

  const sizeClass =
    size === 'lg'
      ? 'px-4 py-2 text-base gap-2 font-bold'
      : size === 'md'
      ? 'px-3 py-1.5 text-sm gap-1.5 font-semibold'
      : 'px-2.5 py-1 text-xs gap-1 font-semibold';

  const iconSize = size === 'lg' ? 'h-5 w-5' : size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';

  return (
    <span
      className={`inline-flex items-center rounded-full border whitespace-nowrap shrink-0 ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${sizeClass}`}
    >
      <Icon
        className={`${iconSize} ${tier === 'exemplary' ? 'fill-amber-400 text-amber-500' : ''}`}
      />
      <span>{meta.label}</span>
    </span>
  );
}

export function StatusLabel({ solved, inProgress }: { solved: boolean; inProgress?: boolean }) {
  if (solved) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 whitespace-nowrap shrink-0">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>تم الحل</span>
      </span>
    );
  }
  if (inProgress) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700 whitespace-nowrap shrink-0">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>قيد الحل</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 whitespace-nowrap shrink-0">
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span>لم يحل</span>
    </span>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'تأكيد',
  cancelLabel = 'إلغاء',
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h3 id="confirm-dialog-title" className="text-lg font-bold text-slate-900">
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-2 text-base leading-relaxed text-slate-600">{message}</p>
        <div className="mt-6 flex flex-col-reverse sm:flex-row gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 min-h-[48px] rounded-xl border border-slate-200 bg-white px-5 text-base font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`flex-1 min-h-[48px] rounded-xl px-5 text-base font-semibold text-white transition-colors ${
              danger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-blue-700 hover:bg-blue-800'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: { id: string; message: string; tone?: 'success' | 'error' | 'info' } | null;
  onDismiss: () => void;
}) {
  if (!toast) return null;
  const styles =
    toast.tone === 'error'
      ? 'bg-red-700 text-white'
      : toast.tone === 'info'
      ? 'bg-slate-900 text-white'
      : 'bg-emerald-700 text-white';

  return (
    <div className="fixed top-4 left-4 right-4 z-50 flex justify-center pointer-events-none no-print">
      <div
        role="status"
        className={`pointer-events-auto flex items-center gap-3 rounded-2xl px-5 py-3.5 shadow-lg max-w-md w-full sm:w-auto ${styles}`}
      >
        <span className="text-sm sm:text-base font-medium flex-1">{toast.message}</span>
        <button
          type="button"
          onClick={onDismiss}
          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/15"
          aria-label="إغلاق التنبيه"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
        {icon}
      </div>
      <h3 className="text-lg font-bold text-slate-900">{title}</h3>
      <p className="mt-2 max-w-sm text-base text-slate-600 leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function DeveloperFooter({
  variant = 'compact',
  className = '',
}: {
  variant?: 'home' | 'compact';
  className?: string;
}) {
  if (variant === 'home') {
    return (
      <footer className={`w-full px-5 sm:px-8 pb-6 sm:pb-8 pt-2 no-print ${className}`}>
        <div className="mx-auto max-w-2xl rounded-2xl border-2 border-blue-200 bg-white px-6 py-5 shadow-sm text-center space-y-1.5">
          <p
            dir="rtl"
            className="text-lg sm:text-xl font-extrabold text-blue-700 leading-snug"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            تطوير الأستاذ سليمان علي المحمودي
          </p>
          <p
            dir="ltr"
            className="text-base sm:text-lg font-bold text-slate-800 leading-snug"
          >
            Developed by Sulaiman Ali Al-Mahmoudi
          </p>
          <div className="pt-1">
            <a
              href="mailto:SA4081@gmail.com"
              dir="ltr"
              className="inline-flex items-center justify-center gap-2 text-base font-bold text-blue-700 hover:text-blue-800 hover:underline underline-offset-4 transition-colors"
            >
              <Mail className="h-4 w-4 shrink-0" />
              <span>SA4081@gmail.com</span>
            </a>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer
      className={`w-full border-t border-slate-200 bg-white px-4 py-4 text-center no-print ${className}`}
    >
      <div className="mx-auto max-w-5xl flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-3 flex-wrap">
        <span
          dir="rtl"
          className="text-sm sm:text-base font-extrabold text-blue-700"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          تطوير الأستاذ سليمان علي المحمودي
        </span>
        <span aria-hidden="true" className="hidden sm:inline text-slate-300 font-bold">
          |
        </span>
        <span dir="ltr" className="text-sm font-semibold text-slate-800">
          Developed by Sulaiman Ali Al-Mahmoudi
        </span>
        <span aria-hidden="true" className="hidden sm:inline text-slate-300 font-bold">
          |
        </span>
        <a
          href="mailto:SA4081@gmail.com"
          dir="ltr"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-700 hover:text-blue-800 hover:underline underline-offset-4"
        >
          <Mail className="h-3.5 w-3.5 shrink-0" />
          <span>SA4081@gmail.com</span>
        </a>
      </div>
    </footer>
  );
}
