import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const MAX_BASE64_LENGTH = 8 * 1024 * 1024; // ~6MB decoded image

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

interface GeneratedQuestionRaw {
  type?: string;
  text?: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
}

function sanitizeQuestions(raw: unknown): Array<{
  type: 'mcq' | 'true_false';
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}> {
  if (!Array.isArray(raw)) {
    return [];
  }

  const sanitized: Array<{
    type: 'mcq' | 'true_false';
    text: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }> = [];

  for (const item of raw.slice(0, 12)) {
    if (!item || typeof item !== 'object') continue;
    const q = item as GeneratedQuestionRaw;
    const text = typeof q.text === 'string' ? q.text.trim() : '';
    if (!text) continue;

    const isTrueFalse = q.type === 'true_false';
    if (isTrueFalse) {
      const correctIdx = q.correctIndex === 1 ? 1 : 0;
      sanitized.push({
        type: 'true_false',
        text,
        options: ['صح', 'خطأ'],
        correctIndex: correctIdx,
        explanation:
          typeof q.explanation === 'string' ? q.explanation.trim() : '',
      });
    } else {
      const options = Array.isArray(q.options)
        ? q.options
            .map((opt) => (typeof opt === 'string' ? opt.trim() : ''))
            .filter(Boolean)
            .slice(0, 4)
        : [];
      while (options.length < 4) {
        options.push(`خيار ${options.length + 1}`);
      }
      const rawIdx =
        typeof q.correctIndex === 'number' && Number.isFinite(q.correctIndex)
          ? Math.floor(q.correctIndex)
          : 0;
      const correctIdx = Math.max(0, Math.min(3, rawIdx));
      sanitized.push({
        type: 'mcq',
        text,
        options,
        correctIndex: correctIdx,
        explanation:
          typeof q.explanation === 'string' ? q.explanation.trim() : '',
      });
    }
  }

  return sanitized;
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '18mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/generate-questions', async (req, res) => {
    if (!ai) {
      res.status(503).json({
        error:
          'خدمة قراءة صور الكتاب غير مهيأة حالياً. يرجى التحقق من إعداد مفتاح الخدمة في لوحة الإعدادات أو إضافة الأسئلة يدوياً.',
      });
      return;
    }

    const { imageBase64, mimeType, questionCount, subjectHint } =
      (req.body ?? {}) as {
        imageBase64?: unknown;
        mimeType?: unknown;
        questionCount?: unknown;
        subjectHint?: unknown;
      };

    if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
      res.status(400).json({ error: 'يرجى اختيار صورة لصفحة الكتاب أولاً.' });
      return;
    }

    if (imageBase64.length > MAX_BASE64_LENGTH) {
      res
        .status(413)
        .json({ error: 'حجم الصورة كبير جداً. يرجى اختيار صورة أصغر.' });
      return;
    }

    const normalizedMime =
      typeof mimeType === 'string' ? mimeType.toLowerCase().trim() : 'image/jpeg';
    const safeMime = ALLOWED_IMAGE_MIME_TYPES.has(normalizedMime)
      ? normalizedMime === 'image/jpg'
        ? 'image/jpeg'
        : normalizedMime
      : null;

    if (!safeMime) {
      res.status(400).json({
        error: 'صيغة الصورة غير مدعومة. يرجى رفع صورة JPG أو PNG أو WebP.',
      });
      return;
    }

    // Strip optional data URL prefix if present
    const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '').trim();
    if (!/^[A-Za-z0-9+/=\s]+$/.test(cleanBase64)) {
      res.status(400).json({ error: 'بيانات الصورة غير صالحة.' });
      return;
    }

    const countNum =
      typeof questionCount === 'number' && Number.isFinite(questionCount)
        ? Math.max(5, Math.min(10, Math.round(questionCount)))
        : 6;

    const cleanHint =
      typeof subjectHint === 'string' ? subjectHint.trim().slice(0, 120) : '';

    const promptText = [
      `اقرأ صفحة الكتاب المدرسي المرفقة بدقة واستخرج منها ${countNum} أسئلة تعليمية مناسبة للطلاب باللغة العربية الفصحى السهلة الواضحة.`,
      cleanHint ? `ملاحظة إضافية من المعلم: ${cleanHint}` : '',
      'نوّع بين أسئلة الاختيار من متعدد (4 خيارات واضحة ومحددة) وأسئلة الصح والخطأ.',
      'اجعل نحو ثلثي الأسئلة اختيار من متعدد وثلثها صح أو خطأ.',
      'بالنسبة لأسئلة صح أو خطأ: اجعل الخيار الأول دائماً "صح" والخيار الثاني "خطأ"، فيكون correctIndex = 0 للإجابة الصحيحة "صح" و 1 للإجابة "خطأ".',
      'بالنسبة لأسئلة الاختيار من متعدد: قدم 4 خيارات بالضبط بدون ترقيم، وحدد correctIndex من 0 إلى 3.',
      'أضف لكل سؤال شرحاً قصيراً ومشجعاً يوضح سبب صحة الإجابة للطالب.',
      'اقترح عنواناً مناسباً للواجب بناءً على محتوى الصفحة.',
      'إذا كانت الصورة لا تحتوي على نص واضح أو كانت غير مقروءة، أعد قائمة أسئلة فارغة.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'أنت معلم خبير في إعداد الواجبات المدرسية الواضحة والدقيقة للأطفال وطلاب المدارس الابتدائية والمتوسطة باللغة العربية. التزم بمحتوى صفحة الكتاب فقط دون اختلاق معلومات غير موجودة.',
        input: [
          {
            type: 'image',
            mime_type: safeMime,
            data: cleanBase64,
          },
          {
            type: 'text',
            text: promptText,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              suggestedTitle: {
                type: 'string',
                description: 'عنوان قصير ومناسب للواجب باللغة العربية.',
              },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    type: {
                      type: 'string',
                      enum: ['mcq', 'true_false'],
                    },
                    text: {
                      type: 'string',
                      description: 'نص السؤال باللغة العربية.',
                    },
                    options: {
                      type: 'array',
                      items: { type: 'string' },
                      description:
                        '4 خيارات لاختيار من متعدد، أو ["صح", "خطأ"] لسؤال صح أو خطأ.',
                    },
                    correctIndex: {
                      type: 'integer',
                      description: 'فهرس الإجابة الصحيحة بدءاً من 0.',
                    },
                    explanation: {
                      type: 'string',
                      description: 'تفسير مختصر وواضح للإجابة الصحيحة.',
                    },
                  },
                  required: ['type', 'text', 'options', 'correctIndex'],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'تعذّر استخراج الأسئلة من الصورة. يرجى المحاولة بصورة أوضح.',
        });
        return;
      }

      let parsed: { suggestedTitle?: string; questions?: unknown };
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: 'تعذّر قراءة مخرجات الذكاء الاصطناعي. يرجى المحاولة مرة أخرى.',
        });
        return;
      }

      const questions = sanitizeQuestions(parsed.questions);
      if (questions.length === 0) {
        res.status(422).json({
          error:
            'لم نتمكن من قراءة نص كافٍ من هذه الصورة. تأكد من وضوح الإضاءة وتصوير الصفحة بشكل مستقيم.',
        });
        return;
      }

      res.json({
        suggestedTitle:
          typeof parsed.suggestedTitle === 'string'
            ? parsed.suggestedTitle.trim()
            : '',
        questions,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unexpected server error';
      console.error('[generate-questions] Error:', message);
      const status =
        typeof err === 'object' &&
        err !== null &&
        'status' in err &&
        typeof (err as { status?: unknown }).status === 'number'
          ? (err as { status: number }).status
          : 500;

      if (status === 429) {
        res.status(429).json({
          error:
            'تم بلوغ الحد المؤقت للطلبات. يرجى الانتظار قليلاً والمحاولة مرة أخرى.',
        });
        return;
      }

      if (status === 400 || status === 403) {
        res.status(502).json({
          error:
            'تعذّر الاتصال بخدمة الذكاء الاصطناعي. يرجى التحقق من مفتاح الخدمة في لوحة الإعدادات.',
        });
        return;
      }

      res.status(500).json({
        error: 'حدث خطأ أثناء تحليل صورة الصفحة. يرجى المحاولة مرة أخرى.',
      });
    }
  });

  // 1) Extract student names accurately from Arabic/English PDF (text or scanned)
  app.post('/api/extract-students-pdf', async (req, res) => {
    if (!ai) {
      res.status(503).json({
        error: 'خدمة قراءة ملفات PDF غير مهيأة حالياً. يمكنك استخدام خيار لصق النص.',
      });
      return;
    }

    const { pdfBase64 } = (req.body ?? {}) as { pdfBase64?: unknown };
    if (typeof pdfBase64 !== 'string' || !pdfBase64.trim()) {
      res.status(400).json({ error: 'يرجى اختيار ملف PDF أولاً.' });
      return;
    }

    if (pdfBase64.length > 14 * 1024 * 1024) {
      res
        .status(413)
        .json({ error: 'حجم ملف PDF كبير جداً. يرجى اختيار ملف أصغر من ١٠ ميجابايت.' });
      return;
    }

    const cleanBase64 = pdfBase64.replace(/^data:[^;]+;base64,/, '').trim();
    if (!/^[A-Za-z0-9+/=\s]+$/.test(cleanBase64)) {
      res.status(400).json({ error: 'بيانات ملف PDF غير صالحة.' });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'أنت مساعد دقيق لاستخراج أسماء الطلاب من كشوف وبيانات المدارس العربية والإنجليزية بصيغة PDF. استخرج أسماء الطلاب فقط كما هي بدقة كاملة دون أرقام تسلسل، ودون أرقام هويات، ودون عناوين الجداول أو اسم المدرسة أو المعلم.',
        input: [
          {
            type: 'document',
            mime_type: 'application/pdf',
            data: cleanBase64,
          },
          {
            type: 'text',
            text: [
              'استخرج جميع أسماء الطلاب الموجودة في ملف PDF المرفق.',
              'اتبع القواعد التالية بدقة:',
              '- استخرج اسم الطالب الكامل فقط (بدون رقم التسلسل مثل 1. أو ٢- أو أرقام الهوية أو الصف أو التوقيعات).',
              '- تجاهل عناوين الأعمدة والترويسات (مثل: الاسم، م، بيان أسماء الطلاب، الفصل، المدرسة).',
              '- حافظ على كتابة الأسماء العربية بدقة دون أخطاء إملائية أو أحرف مقطعة.',
              '- تجاهل الأسطر الفارغة والأسماء المكررة.',
            ].join('\n'),
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              names: {
                type: 'array',
                items: { type: 'string' },
                description: 'قائمة أسماء الطلاب المستخرجة فقط بدون أرقام.',
              },
            },
            required: ['names'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'تعذّر قراءة الأسماء من ملف PDF. جرّب ملفاً أوضح أو استخدم لصق النص.',
        });
        return;
      }

      let parsed: { names?: unknown };
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: 'تعذّر تحليل البيانات المستخرجة من ملف PDF.',
        });
        return;
      }

      const rawNames = Array.isArray(parsed.names) ? parsed.names : [];
      const seen = new Set<string>();
      const cleanedNames: string[] = [];
      for (const item of rawNames) {
        if (typeof item !== 'string') continue;
        const cleaned = item
          .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
          .replace(/^[(\[•·▪◦\-–—*#]*\s*[\d٠-٩۰-۹]+\s*[.)\-–—:/\\\]\)]*\s*/, '')
          .replace(/\s{2,}/g, ' ')
          .trim();
        if (!cleaned || cleaned.length < 2) continue;
        const key = cleaned.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        cleanedNames.push(cleaned);
      }

      if (cleanedNames.length === 0) {
        res.status(422).json({
          error: 'لم يُعثر على أسماء طلاب واضحة في ملف PDF. يمكنك لصق الأسماء يدوياً.',
        });
        return;
      }

      res.json({ names: cleanedNames });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unexpected PDF error';
      console.error('[extract-students-pdf] Error:', msg);
      res.status(500).json({
        error: 'حدث خطأ أثناء قراءة ملف PDF. تأكد من أن الملف سليم وحاول مرة أخرى.',
      });
    }
  });

  // 2) Read a single lesson book page so UI can show truthful progress (Page 1 of N, 2 of N...)
  app.post('/api/read-lesson-page', async (req, res) => {
    if (!ai) {
      res.status(503).json({
        error: 'خدمة قراءة صور الكتاب غير مهيأة حالياً. يمكنك إضافة الأسئلة يدوياً.',
      });
      return;
    }

    const { imageBase64, mimeType, pageNumber, totalPages } = (req.body ?? {}) as {
      imageBase64?: unknown;
      mimeType?: unknown;
      pageNumber?: unknown;
      totalPages?: unknown;
    };

    if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
      res.status(400).json({ error: 'بيانات صورة الصفحة مفقودة.' });
      return;
    }

    if (imageBase64.length > MAX_BASE64_LENGTH) {
      res.status(413).json({ error: 'حجم صورة الصفحة كبير جداً.' });
      return;
    }

    const normalizedMime =
      typeof mimeType === 'string' ? mimeType.toLowerCase().trim() : 'image/jpeg';
    const safeMime = ALLOWED_IMAGE_MIME_TYPES.has(normalizedMime)
      ? normalizedMime === 'image/jpg'
        ? 'image/jpeg'
        : normalizedMime
      : null;

    if (!safeMime) {
      res.status(400).json({ error: 'صيغة الصورة غير مدعومة.' });
      return;
    }

    const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '').trim();
    if (!/^[A-Za-z0-9+/=\s]+$/.test(cleanBase64)) {
      res.status(400).json({ error: 'بيانات الصورة غير صالحة.' });
      return;
    }

    const pageIdx =
      typeof pageNumber === 'number' && Number.isFinite(pageNumber)
        ? Math.max(1, Math.round(pageNumber))
        : 1;
    const total =
      typeof totalPages === 'number' && Number.isFinite(totalPages)
        ? Math.max(pageIdx, Math.round(totalPages))
        : pageIdx;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'أنت مساعد تعليمي دقيق لقراءة صفحات الكتب المدرسية العربية والإنجليزية. استخرج عنوان الدرس إن وجد وجميع النصوص والمفاهيم والحقائق والتعريفات والأمثلة الموجودة في الصفحة بدقة وأمانة بدون اختلاق.',
        input: [
          {
            type: 'image',
            mime_type: safeMime,
            data: cleanBase64,
          },
          {
            type: 'text',
            text: `هذه الصفحة رقم ${pageIdx} من أصل ${total} من درس واحد. استخرج كل المحتوى التعليمي المفيد والمعلومات والتعريفات والأرقام والأمثلة الموجودة فيها باللغة العربية بدقة لتجميعها لاحقاً مع بقية صفحات الدرس.`,
          },
        ],
      });

      const content = interaction.output_text?.trim() ?? '';
      res.json({ pageNumber: pageIdx, content });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unexpected page read error';
      console.error(`[read-lesson-page] Page ${pageIdx} error:`, msg);
      res.status(500).json({
        error: `تعذّر قراءة الصفحة رقم ${pageIdx}. يرجى المحاولة مرة أخرى.`,
      });
    }
  });

  // 3) Generate cohesive questions covering ALL lesson pages together as ONE lesson
  app.post('/api/generate-questions-from-lesson', async (req, res) => {
    if (!ai) {
      res.status(503).json({
        error: 'خدمة توليد الأسئلة غير مهيأة حالياً.',
      });
      return;
    }

    const { pages, questionCount, subjectHint } = (req.body ?? {}) as {
      pages?: unknown;
      questionCount?: unknown;
      subjectHint?: unknown;
    };

    if (!Array.isArray(pages) || pages.length === 0) {
      res.status(400).json({ error: 'لا توجد صفحات مقروءة لتوليد الأسئلة منها.' });
      return;
    }

    const normalizedPages = pages
      .slice(0, 15)
      .map((p, idx) => {
        if (!p || typeof p !== 'object') return null;
        const obj = p as { pageNumber?: unknown; content?: unknown };
        const text = typeof obj.content === 'string' ? obj.content.trim().slice(0, 8000) : '';
        if (!text) return null;
        const num =
          typeof obj.pageNumber === 'number' && Number.isFinite(obj.pageNumber)
            ? Math.round(obj.pageNumber)
            : idx + 1;
        return `--- صفحة ${num} ---\n${text}`;
      })
      .filter((x): x is string => Boolean(x));

    if (normalizedPages.length === 0) {
      res.status(422).json({
        error: 'لم نتمكن من قراءة نص كافٍ من صفحات الدرس المرفوعة. تأكد من وضوح الصور.',
      });
      return;
    }

    const countNum =
      typeof questionCount === 'number' && Number.isFinite(questionCount)
        ? Math.max(5, Math.min(15, Math.round(questionCount)))
        : 8;

    const cleanHint =
      typeof subjectHint === 'string' ? subjectHint.trim().slice(0, 150) : '';

    const combinedText = normalizedPages.join('\n\n');
    const promptText = [
      `أمامك محتوى درس كامل مكون من ${normalizedPages.length} صفحة من الكتاب المدرسي.`,
      `اقرأ جميع الصفحات معاً كدرس واحد متكامل، وأنشئ ${countNum} أسئلة تعليمية شاملة تغطي جميع الصفحات بتوازن (لا تكتفِ بالصفحة الأولى فقط).`,
      cleanHint ? `ملاحظة إضافية من المعلم: ${cleanHint}` : '',
      'نوّع بين أسئلة الاختيار من متعدد (4 خيارات واضحة ومحددة) وأسئلة الصح والخطأ.',
      'بالنسبة لأسئلة صح أو خطأ: اجعل الخيار الأول دائماً "صح" والخيار الثاني "خطأ"، و correctIndex = 0 لـ "صح" و 1 لـ "خطأ".',
      'بالنسبة لأسئلة الاختيار من متعدد: قدم 4 خيارات بالضبط بدون ترقيم، وحدد correctIndex من 0 إلى 3.',
      'أضف لكل سؤال شرحاً قصيراً ومشجعاً يوضح سبب صحة الإجابة للطالب (واذكر رقم الصفحة إن كان مناسباً).',
      'اقترح عنواناً مناسباً للدرس/الواجب يشمل جميع الصفحات.',
      '',
      'محتوى الدرس الكامل:',
      combinedText,
    ]
      .filter((line) => line !== undefined)
      .join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'أنت معلم خبير في إعداد الواجبات المدرسية الواضحة والدقيقة للأطفال وطلاب المدارس الابتدائية والمتوسطة باللغة العربية. اقرأ جميع صفحات الدرس المرفقة معاً واكتب أسئلة متوازنة تغطي كل الصفحات دون اختلاق معلومات خارج النص.',
        input: promptText,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              suggestedTitle: {
                type: 'string',
                description: 'عنوان شامل ومختصر للدرس باللغة العربية.',
              },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    type: { type: 'string', enum: ['mcq', 'true_false'] },
                    text: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    correctIndex: { type: 'integer' },
                    explanation: { type: 'string' },
                  },
                  required: ['type', 'text', 'options', 'correctIndex'],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'تعذّر توليد الأسئلة من الدرس.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        suggestedTitle?: string;
        questions?: unknown;
      };
      const questions = sanitizeQuestions(parsed.questions);
      if (questions.length === 0) {
        res.status(422).json({
          error: 'لم تُولَّد أسئلة كافية من محتوى الصفحات. جرّب صوراً أوضح.',
        });
        return;
      }

      res.json({
        suggestedTitle:
          typeof parsed.suggestedTitle === 'string'
            ? parsed.suggestedTitle.trim()
            : '',
        questions,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unexpected lesson synthesis error';
      console.error('[generate-questions-from-lesson] Error:', msg);
      res.status(500).json({
        error: 'حدث خطأ أثناء توليد الأسئلة من صفحات الدرس. يرجى المحاولة مرة أخرى.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use('/homework-app', express.static(distPath));
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Al-Wajib Al-Manzili server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
