import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'حدث خطأ غير متوقع أثناء تشغيل التطبيق.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-[100dvh] bg-slate-50 text-slate-900 flex items-center justify-center p-6"
        >
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-sm text-center space-y-4">
            <h1 className="text-xl font-extrabold text-red-700">
              تعذّر عرض التطبيق مؤقتاً
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              لم تُحذف أي بيانات. يمكنك إعادة تحميل الصفحة للمتابعة.
            </p>
            <div
              dir="ltr"
              className="rounded-xl bg-slate-100 p-3 text-left text-xs text-slate-700 break-words font-mono"
            >
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="w-full min-h-[48px] rounded-xl bg-blue-700 px-5 text-base font-bold text-white hover:bg-blue-800"
            >
              إعادة المحاولة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
