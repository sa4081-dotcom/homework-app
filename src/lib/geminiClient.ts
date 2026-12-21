export const GEMINI_API_KEY_STORAGE_KEY = 'gemini_api_key';
const GEMINI_STATUS_STORAGE_KEY = 'gemini_api_key_status';
const GEMINI_INTERACTIONS_URL =
  'https://generativelanguage.googleapis.com/v1beta/interactions';
const GEMINI_MODEL = 'gemini-helium';

export type GeminiKeyStatus = 'valid' | 'invalid' | 'missing';

export class GeminiClientError extends Error {
  code: 'missing_key' | 'invalid_key' | 'quota' | 'network' | 'bad_response';

  constructor(
    code: 'missing_key' | 'invalid_key' | 'quota' | 'network' | 'bad_response',
    message: string
  ) {
    super(message);
    this.name = 'GeminiClientError';
    this.code = code;
  }
}

export interface GeneratedQuestionOutput {
  type: 'mcq' | 'true_false';
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export function getStoredGeminiKey(): string {
  try {
    return (localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY) ?? '').trim();
  } catch {
    return '';
  }
}

export function saveStoredGeminiKey(key: string): void {
  const cleaned = key.trim();
  try {
    if (!cleaned) {
      localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
      localStorage.setItem(GEMINI_STATUS_STORAGE_KEY, 'missing');
    } else {
      localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, cleaned);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

export function removeStoredGeminiKey(): void {
  try {
    localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
    localStorage.setItem(GEMINI_STATUS_STORAGE_KEY, 'missing');
  } catch {
    // Ignore storage errors gracefully
  }
}

export function getStoredGeminiStatus(): GeminiKeyStatus {
  const key = getStoredGeminiKey();
  if (!key) return 'missing';
  try {
    const saved = localStorage.getItem(GEMINI_STATUS_STORAGE_KEY);
    if (saved === 'valid' || saved === 'invalid') return saved;
  } catch {
    // Ignore
  }
  return 'missing';
}

export function setStoredGeminiStatus(status: GeminiKeyStatus): void {
  try {
    localStorage.setItem(GEMINI_STATUS_STORAGE_KEY, status);
  } catch {
    // Ignore
  }
}

function extractOutputText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const data = payload as {
    output_text?: unknown;
    steps?: Array<{
      type?: string;
      content?: Array<{ type?: string; text?: string }>;
    }>;
  };
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }
  if (Array.isArray(data.steps)) {
    const texts: string[] = [];
    for (const step of data.steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const block of step.content) {
          if (block?.type === 'text' && typeof block.text === 'string') {
            texts.push(block.text);
          }
        }
      }
    }
    return texts.join('').trim();
  }
  return '';
}

function sanitizeQuestions(raw: unknown): GeneratedQuestionOutput[] {
  if (!Array.isArray(raw)) return [];
  const sanitized: GeneratedQuestionOutput[] = [];

  for (const item of raw.slice(0, 15)) {
    if (!item || typeof item !== 'object') continue;
    const q = item as {
      type?: string;
      text?: string;
      options?: string[];
      correctIndex?: number;
      explanation?: string;
    };
    const text = typeof q.text === 'string' ? q.text.trim() : '';
    if (!text) continue;

    if (q.type === 'true_false') {
      sanitized.push({
        type: 'true_false',
        text,
        options: ['صح', 'خطأ'],
        correctIndex: q.correctIndex === 1 ? 1 : 0,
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
      sanitized.push({
        type: 'mcq',
        text,
        options,
        correctIndex: Math.max(0, Math.min(3, rawIdx)),
        explanation:
          typeof q.explanation === 'string' ? q.explanation.trim() : '',
      });
    }
  }

  return sanitized;
}

async function callGeminiInteractions(
  apiKey: string,
  body: Record<string, unknown>
): Promise<string> {
  const key = apiKey.trim();
  if (!key) {
    throw new GeminiClientError('missing_key', 'أضف مفتاح Gemini أولاً');
  }

  let res: Response;
  try {
    res = await fetch(GEMINI_INTERACTIONS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': key,
      },
      body: JSON.stringify({
        model: GEMINI_MODEL,
        store: false,
        ...body,
      }),
    });
  } catch {
    throw new GeminiClientError(
      'network',
      'تعذّر الاتصال بخدمة Gemini. تأكد من الاتصال بالإنترنت وحاول مجدداً.'
    );
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const lower = errText.toLowerCase();
    if (
      res.status === 400 ||
      res.status === 401 ||
      res.status === 403 ||
      lower.includes('api_key_invalid') ||
      lower.includes('api key not valid') ||
      lower.includes('permission_denied')
    ) {
      if (
        res.status === 401 ||
        res.status === 403 ||
        lower.includes('api_key') ||
        lower.includes('api key') ||
        lower.includes('invalid')
      ) {
        setStoredGeminiStatus('invalid');
        throw new GeminiClientError(
          'invalid_key',
          'المفتاح خطأ، تأكد منه أو احصل على مفتاح جديد'
        );
      }
    }
    if (res.status === 429) {
      throw new GeminiClientError(
        'quota',
        'تم تجاوز حد الاستخدام المؤقت لمفتاح Gemini. انتظر قليلاً ثم حاول مجدداً.'
      );
    }
    throw new GeminiClientError(
      'bad_response',
      'تعذّر إتمام الطلب عبر Gemini. تأكد من صحة المفتاح وحاول مرة أخرى.'
    );
  }

  let payload: unknown;
  try {
    payload = await res.json();
  } catch {
    throw new GeminiClientError(
      'bad_response',
      'تعذّر تحليل استجابة Gemini. حاول مرة أخرى.'
    );
  }

  const text = extractOutputText(payload);
  return text;
}

export async function testGeminiKey(
  apiKey?: string
): Promise<{ ok: boolean; status: GeminiKeyStatus; error?: string }> {
  const key = (apiKey ?? getStoredGeminiKey()).trim();
  if (!key) {
    setStoredGeminiStatus('missing');
    return {
      ok: false,
      status: 'missing',
      error: 'لا يوجد مفتاح. الصق مفتاح Gemini أولاً.',
    };
  }

  try {
    const text = await callGeminiInteractions(key, {
      input: 'أجب بكلمة واحدة فقط: تم',
      generation_config: { thinking_level: 'minimal' },
    });
    if (!text) {
      setStoredGeminiStatus('invalid');
      return {
        ok: false,
        status: 'invalid',
        error: 'المفتاح خطأ، تأكد منه أو احصل على مفتاح جديد',
      };
    }
    setStoredGeminiStatus('valid');
    return { ok: true, status: 'valid' };
  } catch (err) {
    if (err instanceof GeminiClientError) {
      if (err.code === 'invalid_key') {
        setStoredGeminiStatus('invalid');
        return {
          ok: false,
          status: 'invalid',
          error: 'المفتاح خطأ، تأكد منه أو احصل على مفتاح جديد',
        };
      }
      if (err.code === 'missing_key') {
        setStoredGeminiStatus('missing');
        return { ok: false, status: 'missing', error: err.message };
      }
      setStoredGeminiStatus('invalid');
      return { ok: false, status: 'invalid', error: err.message };
    }
    setStoredGeminiStatus('invalid');
    return {
      ok: false,
      status: 'invalid',
      error: 'المفتاح خطأ، تأكد منه أو احصل على مفتاح جديد',
    };
  }
}

export async function readLessonPageWithGemini(params: {
  imageBase64: string;
  mimeType: string;
  pageNumber: number;
  totalPages: number;
}): Promise<string> {
  const key = getStoredGeminiKey();
  if (!key) {
    throw new GeminiClientError('missing_key', 'أضف مفتاح Gemini أولاً');
  }

  const normalizedMime = (params.mimeType || 'image/jpeg').toLowerCase().trim();
  const safeMime = normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime;
  const cleanBase64 = params.imageBase64.replace(/^data:[^;]+;base64,/, '').trim();

  const text = await callGeminiInteractions(key, {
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
        text: `هذه الصفحة رقم ${params.pageNumber} من أصل ${params.totalPages} من درس واحد. استخرج كل المحتوى التعليمي المفيد والمعلومات والتعريفات والأرقام والأمثلة الموجودة فيها باللغة العربية بدقة لتجميعها لاحقاً مع بقية صفحات الدرس.`,
      },
    ],
  });

  setStoredGeminiStatus('valid');
  return text.trim();
}

export async function generateQuestionsFromLessonWithGemini(params: {
  pages: Array<{ pageNumber: number; content: string }>;
  questionCount: number;
  subjectHint?: string;
}): Promise<{ suggestedTitle: string; questions: GeneratedQuestionOutput[] }> {
  const key = getStoredGeminiKey();
  if (!key) {
    throw new GeminiClientError('missing_key', 'أضف مفتاح Gemini أولاً');
  }

  const normalizedPages = params.pages
    .slice(0, 15)
    .map((p, idx) => {
      const content = (p.content || '').trim().slice(0, 8000);
      if (!content) return null;
      return `--- صفحة ${p.pageNumber || idx + 1} ---\n${content}`;
    })
    .filter((x): x is string => Boolean(x));

  if (normalizedPages.length === 0) {
    throw new GeminiClientError(
      'bad_response',
      'لم يُعثر على نص كافٍ في صفحات الدرس المرفوعة.'
    );
  }

  const countNum = Math.max(5, Math.min(15, Math.round(params.questionCount || 8)));
  const cleanHint = (params.subjectHint || '').trim().slice(0, 150);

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
    normalizedPages.join('\n\n'),
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const rawText = await callGeminiInteractions(key, {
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

  if (!rawText) {
    throw new GeminiClientError(
      'bad_response',
      'لم تُولَّد أسئلة من صفحات الدرس. جرّب صوراً أوضح.'
    );
  }

  let parsed: { suggestedTitle?: string; questions?: unknown };
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new GeminiClientError(
      'bad_response',
      'تعذّر تحليل الأسئلة المستخرجة. حاول مرة أخرى.'
    );
  }

  setStoredGeminiStatus('valid');
  return {
    suggestedTitle:
      typeof parsed.suggestedTitle === 'string'
        ? parsed.suggestedTitle.trim()
        : '',
    questions: sanitizeQuestions(parsed.questions),
  };
}

export async function extractStudentsFromPdfWithGemini(
  pdfBase64: string
): Promise<string[]> {
  const key = getStoredGeminiKey();
  if (!key) {
    throw new GeminiClientError('missing_key', 'أضف مفتاح Gemini أولاً');
  }

  const cleanBase64 = pdfBase64.replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleanBase64) {
    throw new GeminiClientError('bad_response', 'بيانات ملف PDF غير صالحة.');
  }

  const rawText = await callGeminiInteractions(key, {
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

  if (!rawText) {
    throw new GeminiClientError(
      'bad_response',
      'تعذّر قراءة الأسماء من ملف PDF. جرّب ملفاً أوضح أو استخدم لصق النص.'
    );
  }

  let parsed: { names?: unknown };
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new GeminiClientError(
      'bad_response',
      'تعذّر تحليل الأسماء المستخرجة من ملف PDF.'
    );
  }

  setStoredGeminiStatus('valid');
  return Array.isArray(parsed.names)
    ? parsed.names.filter((n): n is string => typeof n === 'string')
    : [];
}
