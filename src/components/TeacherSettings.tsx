import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';
import {
  GeminiKeyStatus,
  getStoredGeminiKey,
  getStoredGeminiStatus,
  removeStoredGeminiKey,
  saveStoredGeminiKey,
  testGeminiKey,
} from '../lib/geminiClient';

export function TeacherSettings({
  onBack,
  onNotify,
  onKeyChange,
}: {
  onBack: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onKeyChange?: (status: GeminiKeyStatus) => void;
}) {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [status, setStatus] = useState<GeminiKeyStatus>('missing');
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    const saved = getStoredGeminiKey();
    setApiKey(saved);
    const savedStatus = getStoredGeminiStatus();
    setStatus(saved ? savedStatus : 'missing');
  }, []);

  const updateStatus = (next: GeminiKeyStatus) => {
    setStatus(next);
    onKeyChange?.(next);
  };

  const handleSave = () => {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      removeStoredGeminiKey();
      updateStatus('missing');
      setFeedback('لا يوجد مفتاح محفوظ.');
      onNotify('يرجى لصق مفتاح Gemini أولاً.', 'error');
      return;
    }
    saveStoredGeminiKey(trimmed);
    setApiKey(trimmed);
    setFeedback('تم حفظ المفتاح على جهازك. اضغط "تجربة المفتاح" للتحقق منه.');
    onNotify('تم حفظ مفتاح Gemini على جهازك.', 'success');
  };

  const handleTest = async () => {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      removeStoredGeminiKey();
      updateStatus('missing');
      setFeedback('لا يوجد مفتاح. الصق مفتاح Gemini أولاً.');
      return;
    }
    setTesting(true);
    setFeedback('');
    // Save key first so teacher does not have to press save twice
    saveStoredGeminiKey(trimmed);
    setApiKey(trimmed);

    const result = await testGeminiKey(trimmed);
    setTesting(false);
    updateStatus(result.status);

    if (result.ok) {
      setFeedback('تم ربط المفتاح بنجاح! يمكنك الآن قراءة صفحات الدرس وتوليد الأسئلة.');
      onNotify('تم ربط المفتاح بنجاح!', 'success');
    } else {
      setFeedback(
        result.error || 'المفتاح خطأ، تأكد منه أو احصل على مفتاح جديد'
      );
      onNotify('المفتاح خطأ، تأكد منه أو احصل على مفتاح جديد', 'error');
    }
  };

  const handleDelete = () => {
    removeStoredGeminiKey();
    setApiKey('');
    setFeedback('');
    updateStatus('missing');
    onNotify('تم حذف مفتاح Gemini من هذا الجهاز.', 'info');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50"
        >
          <ArrowRight className="h-4 w-4" />
          <span>رجوع</span>
        </button>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          الإعدادات
        </h1>
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 shrink-0">
              <KeyRound className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                مفتاح Gemini / Gemini API Key
              </h2>
              <p className="text-sm text-slate-600 mt-0.5 leading-relaxed">
                الصق هنا مفتاحك من Google AI Studio لكي يقرأ التطبيق صفحات الدرس ويولد الأسئلة
              </p>
            </div>
          </div>
        </div>

        {/* Status Indicator */}
        {status === 'valid' ? (
          <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800 font-bold text-sm sm:text-base">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>تم ربط المفتاح بنجاح</span>
          </div>
        ) : status === 'invalid' ? (
          <div className="flex items-center gap-2.5 rounded-2xl border border-orange-300 bg-orange-50 px-4 py-3 text-orange-800 font-bold text-sm sm:text-base">
            <AlertTriangle className="h-5 w-5 shrink-0 text-orange-600" />
            <span>المفتاح خطأ</span>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-red-800 font-bold text-sm sm:text-base">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
            <span>لا يوجد مفتاح</span>
          </div>
        )}

        {/* Password Input with Show / Hide Eye Toggle */}
        <div className="space-y-2">
          <label
            htmlFor="gemini-key-input"
            className="block text-sm font-bold text-slate-800"
          >
            أدخل مفتاح Gemini الخاص بك
          </label>
          <div className="relative flex items-center">
            <input
              id="gemini-key-input"
              type={showKey ? 'text' : 'password'}
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="AIza..."
              className="w-full min-h-[52px] rounded-xl border border-slate-300 bg-slate-50 pl-14 pr-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              className="absolute left-2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
              aria-label={showKey ? 'إخفاء المفتاح' : 'إظهار المفتاح'}
              title={showKey ? 'إخفاء المفتاح' : 'إظهار المفتاح'}
            >
              {showKey ? (
                <EyeOff className="h-5 w-5" />
              ) : (
                <Eye className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-sm font-medium ${
              status === 'valid'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : status === 'invalid'
                ? 'bg-orange-50 text-orange-800 border border-orange-200'
                : 'bg-slate-100 text-slate-700 border border-slate-200'
            }`}
          >
            {feedback}
          </div>
        )}

        {/* 3 Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center justify-center gap-2 min-h-[50px] rounded-xl bg-blue-700 px-5 text-base font-bold text-white hover:bg-blue-800 transition-colors"
          >
            <Save className="h-5 w-5" />
            <span>حفظ المفتاح</span>
          </button>

          <button
            type="button"
            disabled={testing}
            onClick={handleTest}
            className="inline-flex items-center justify-center gap-2 min-h-[50px] rounded-xl bg-emerald-600 px-5 text-base font-bold text-white hover:bg-emerald-700 transition-colors disabled:opacity-60"
          >
            {testing ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Sparkles className="h-5 w-5" />
            )}
            <span>{testing ? 'جارٍ التجربة...' : 'تجربة المفتاح'}</span>
          </button>

          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center justify-center gap-2 min-h-[50px] rounded-xl border border-red-200 bg-red-50 px-5 text-base font-bold text-red-700 hover:bg-red-100 transition-colors"
          >
            <Trash2 className="h-5 w-5" />
            <span>حذف المفتاح</span>
          </button>
        </div>

        {/* Link button to Google AI Studio */}
        <div className="pt-2 border-t border-slate-100">
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 min-h-[50px] rounded-xl border border-blue-200 bg-blue-50 px-5 text-sm sm:text-base font-bold text-blue-800 hover:bg-blue-100 transition-colors"
          >
            <span>الحصول على مفتاح مجاني من Google AI Studio</span>
            <ExternalLink className="h-4 w-4 shrink-0" />
          </a>
        </div>

        {/* Privacy & local-only notice */}
        <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
          <ShieldCheck className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
          <p>
            يُحفظ المفتاح محلياً على جهازك فقط داخل متصفحك ولا يُرسل إلى أي خادم وسيط. استخدمه على جهازك الشخصي فقط واحرص على تقييده من إعدادات Google AI Studio.
          </p>
        </div>
      </section>
    </div>
  );
}
