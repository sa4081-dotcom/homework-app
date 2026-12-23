import { createWorker } from 'tesseract.js';

export interface OcrProgressUpdate {
  pageIndex: number;
  totalPages: number;
  pageProgress: number; // 0..100
  overallProgress: number; // 0..100
  statusText: string;
}

/**
 * Lightly enhances a textbook photo (grayscale + mild contrast stretch)
 * on an offscreen canvas so Tesseract.js reads Arabic/English text more accurately
 * without exhausting iPhone Safari memory.
 */
async function preprocessImageForOcr(srcUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(srcUrl);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Mild grayscale + contrast boost for crisp black text on white pages
        const imgData = ctx.getImageData(0, 0, width, height);
        const d = imgData.data;
        const contrast = 1.25;
        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          const boosted = Math.max(0, Math.min(255, (lum - 128) * contrast + 128));
          d[i] = boosted;
          d[i + 1] = boosted;
          d[i + 2] = boosted;
        }
        ctx.putImageData(imgData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(srcUrl);
      }
    };
    img.onerror = () => resolve(srcUrl);
    img.src = srcUrl;
  });
}

function cleanOcrText(raw: string): string {
  return (raw || '')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function translateStatus(status: string): string {
  const s = (status || '').toLowerCase();
  if (s.includes('loading tesseract')) return 'جارٍ تجهيز محرك القراءة داخل المتصفح...';
  if (s.includes('loading language') || s.includes('traineddata')) {
    return 'جارٍ تحميل بيانات اللغة العربية والإنجليزية (مرة واحدة فقط)...';
  }
  if (s.includes('initializing api') || s.includes('initializing tesseract')) {
    return 'جارٍ تهيئة قارئ النصوص...';
  }
  if (s.includes('recognizing')) return 'جارٍ قراءة النص من الصورة...';
  return 'جارٍ معالجة الصفحة...';
}

/**
 * Extracts Arabic + English text from one or more lesson page images completely
 * in the browser using Tesseract.js (ara+eng). No server, no API key, no quota.
 */
export async function extractTextFromImagesWithOcr(
  imageUrls: string[],
  onProgress?: (info: OcrProgressUpdate) => void
): Promise<Array<{ pageIndex: number; text: string }>> {
  if (imageUrls.length === 0) return [];

  let activePageIdx = 0;
  const totalPages = imageUrls.length;
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;

  try {
    worker = await createWorker('ara+eng', 1, {
      logger: (m) => {
        const pct = Math.round((typeof m.progress === 'number' ? m.progress : 0) * 100);
        const overall = Math.min(
          99,
          Math.round(((activePageIdx + pct / 100) / totalPages) * 100)
        );
        onProgress?.({
          pageIndex: activePageIdx,
          totalPages,
          pageProgress: pct,
          overallProgress: overall,
          statusText: translateStatus(m.status ?? ''),
        });
      },
    });

    const results: Array<{ pageIndex: number; text: string }> = [];

    for (let i = 0; i < totalPages; i++) {
      activePageIdx = i;
      onProgress?.({
        pageIndex: i,
        totalPages,
        pageProgress: 5,
        overallProgress: Math.round((i / totalPages) * 100),
        statusText: `جارٍ تجهيز الصفحة ${i + 1} من ${totalPages}...`,
      });

      const prepared = await preprocessImageForOcr(imageUrls[i]);
      const { data } = await worker.recognize(prepared);
      const cleaned = cleanOcrText(data?.text ?? '');
      results.push({ pageIndex: i, text: cleaned });
    }

    onProgress?.({
      pageIndex: totalPages - 1,
      totalPages,
      pageProgress: 100,
      overallProgress: 100,
      statusText: 'اكتملت قراءة النصوص بنجاح.',
    });

    return results;
  } finally {
    if (worker) {
      await worker.terminate().catch(() => {});
    }
  }
}
