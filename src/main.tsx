import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

let appMounted = false;

function renderBootError(message: string) {
  try {
    const rootEl = document.getElementById('root');
    if (!rootEl) return;

    const wrapper = document.createElement('div');
    wrapper.dir = 'rtl';
    wrapper.style.cssText =
      'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f8fafc;color:#0f172a;font-family:system-ui,-apple-system,sans-serif;';

    const card = document.createElement('div');
    card.style.cssText =
      'max-width:440px;width:100%;background:#fff;border:1px solid #fecaca;border-radius:16px;padding:24px;text-align:center;';

    const title = document.createElement('h1');
    title.textContent = 'حدث خطأ أثناء تحميل التطبيق';
    title.style.cssText = 'margin:0 0 8px;font-size:20px;color:#b91c1c;';

    const desc = document.createElement('p');
    desc.textContent = 'لم تُحذف بياناتك. أعد المحاولة لتشغيل التطبيق.';
    desc.style.cssText = 'margin:0 0 12px;font-size:14px;color:#475569;';

    const detail = document.createElement('pre');
    detail.dir = 'ltr';
    detail.textContent = message;
    detail.style.cssText =
      'margin:0 0 16px;padding:10px;background:#f1f5f9;border-radius:10px;font-size:12px;white-space:pre-wrap;word-break:break-word;text-align:left;';

    const btn = document.createElement('button');
    btn.textContent = 'إعادة المحاولة';
    btn.style.cssText =
      'width:100%;min-height:46px;border:none;border-radius:12px;background:#1d4ed8;color:#fff;font-size:15px;font-weight:700;cursor:pointer;';
    btn.onclick = () => window.location.reload();

    card.append(title, desc, detail, btn);
    wrapper.appendChild(card);
    rootEl.replaceChildren(wrapper);
  } catch {
    // Final safety guard
  }
}

function MountedMarker() {
  useEffect(() => {
    appMounted = true;
  }, []);
  return null;
}

if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    if (!appMounted) {
      renderBootError(event.message || 'خطأ غير معروف أثناء التحميل.');
    }
  });
  window.addEventListener('unhandledrejection', (event) => {
    if (!appMounted) {
      const reason =
        event.reason instanceof Error
          ? event.reason.message
          : String(event.reason || 'خطأ غير متوقع أثناء التحميل.');
      renderBootError(reason);
    }
  });
}

try {
  const rootEl = document.getElementById('root');
  if (!rootEl) {
    throw new Error('Root element #root was not found.');
  }
  createRoot(rootEl).render(
    <ErrorBoundary>
      <MountedMarker />
      <App />
    </ErrorBoundary>
  );
} catch (err) {
  const msg = err instanceof Error ? err.message : String(err);
  renderBootError(msg);
}
