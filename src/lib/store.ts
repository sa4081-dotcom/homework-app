import { AppData, Classroom, Homework, Submission, Reminder } from '../types';
import { computeSubmissionResult, todayIsoDate } from './arabic';
import {
  createDefaultIslamicBank,
  DEFAULT_ISLAMIC_BANK_ID,
} from './islamicBankSeed';

const STORAGE_KEY = 'al_wajib_al_manzili_v1';

/** Hash a password with a per-user random salt using Web Crypto SHA-256. */
export async function hashPassword(
  password: string,
  salt?: string
): Promise<{ salt: string; hash: string }> {
  const chosenSalt =
    salt ??
    Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  const encoder = new TextEncoder();
  const digest = await crypto.subtle.digest(
    'SHA-256',
    encoder.encode(`${chosenSalt}:${password}`)
  );
  const hash = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return { salt: chosenSalt, hash };
}

/** Constant-time string comparison for password hash verification. */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function createDemoData(): AppData {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  const demoClass: Classroom = {
    id: 'cls_demo_3a',
    name: 'الصف الثالث أ',
    code: 'DEMO12',
    createdAt: new Date(now - 10 * dayMs).toISOString(),
    students: [
      { id: 'stu_sara', name: 'سارة عبدالله الحربي' },
      { id: 'stu_ahmed', name: 'أحمد محمد العتيبي' },
      { id: 'stu_omar', name: 'عمر خالد السعيد' },
      { id: 'stu_noura', name: 'نورة فهد القحطاني' },
      { id: 'stu_youssef', name: 'يوسف سعيد الزهراني' },
    ],
  };

  const demoHomework: Homework = {
    id: 'hw_demo_science_1',
    classId: demoClass.id,
    title: 'مراجعة الكائنات الحية وبيئاتها',
    subject: 'العلوم',
    startAt: new Date(now - 2 * dayMs).toISOString(),
    deadlineAt: new Date(now + 4 * dayMs).toISOString(),
    performanceGrade: 10,
    status: 'published',
    createdAt: new Date(now - 2 * dayMs).toISOString(),
    updatedAt: new Date(now - 2 * dayMs).toISOString(),
    questions: [
      {
        id: 'q_1',
        type: 'mcq',
        text: 'أي من الأشياء التالية يُعد كائناً حياً؟',
        options: ['الصخر', 'النبات', 'الكرسي', 'الماء'],
        correctIndex: 1,
        explanation: 'النبات كائن حي لأنه ينمو ويتنفس ويتغذى ويحتاج إلى الماء والضوء.',
        source: 'manual',
      },
      {
        id: 'q_2',
        type: 'true_false',
        text: 'تحتاج الحيوانات إلى الماء والغذاء والهواء لتبقى على قيد الحياة.',
        options: ['صح', 'خطأ'],
        correctIndex: 0,
        explanation: 'نعم، الماء والغذاء والهواء والمأوى حاجات أساسية لجميع الحيوانات.',
        source: 'manual',
      },
      {
        id: 'q_3',
        type: 'mcq',
        text: 'ما الجزء الذي يمتص الماء والأملاح من التربة في النبات؟',
        options: ['الأوراق', 'الأزهار', 'الجذور', 'الثمار'],
        correctIndex: 2,
        explanation: 'الجذور تثبت النبات في التربة وتمتص منها الماء والأملاح المعدنية.',
        source: 'manual',
      },
      {
        id: 'q_4',
        type: 'mcq',
        text: 'في أي بيئة يعيش الجمل غالباً؟',
        options: ['الصحراء', 'البحر', 'القطب المتجمد', 'الغابة المطيرة'],
        correctIndex: 0,
        explanation: 'يتكيف الجمل للعيش في الصحراء الحارة وقلة الماء.',
        source: 'manual',
      },
      {
        id: 'q_5',
        type: 'true_false',
        text: 'تصنع النباتات غذاءها في الأوراق بمساعدة ضوء الشمس.',
        options: ['صح', 'خطأ'],
        correctIndex: 0,
        explanation: 'نعم، تقوم الأوراق بعملية البناء الضوئي لصنع غذاء النبات باستخدام ضوء الشمس.',
        source: 'manual',
      },
      {
        id: 'q_6',
        type: 'mcq',
        text: 'أي حيوان من الحيوانات التالية يتنفس بالخياشيم؟',
        options: ['الأسد', 'السمكة', 'العصفور', 'القط'],
        correctIndex: 1,
        explanation: 'تستخدم الأسماك الخياشيم للتنفس واستخلاص الأكسجين من الماء.',
        source: 'manual',
      },
    ],
  };

  const makeSub = (
    id: string,
    studentId: string,
    answers: Record<string, number>,
    hoursAgo: number
  ): Submission => {
    const submittedAt = new Date(now - hoursAgo * 60 * 60 * 1000).toISOString();
    const res = computeSubmissionResult(demoHomework, answers);
    return {
      id,
      homeworkId: demoHomework.id,
      classId: demoClass.id,
      studentId,
      answers,
      currentIndex: demoHomework.questions.length - 1,
      status: 'submitted',
      startedAt: new Date(now - (hoursAgo + 0.3) * 60 * 60 * 1000).toISOString(),
      updatedAt: submittedAt,
      submittedAt,
      ...res,
    };
  };

  // Sarah: 6/6 (100%) -> Exemplary (Gold star)
  const subSara = makeSub(
    'sub_demo_sara',
    'stu_sara',
    { q_1: 1, q_2: 0, q_3: 2, q_4: 0, q_5: 0, q_6: 1 },
    26
  );

  // Ahmed: 5/6 (83%) -> Excellent
  const subAhmed = makeSub(
    'sub_demo_ahmed',
    'stu_ahmed',
    { q_1: 1, q_2: 0, q_3: 2, q_4: 0, q_5: 1, q_6: 1 },
    18
  );

  // Omar: 3/6 (50%) -> Good
  const subOmar = makeSub(
    'sub_demo_omar',
    'stu_omar',
    { q_1: 1, q_2: 0, q_3: 0, q_4: 2, q_5: 1, q_6: 1 },
    12
  );

  // Noura: 2/6 (33%) -> Needs follow up
  const subNoura = makeSub(
    'sub_demo_noura',
    'stu_noura',
    { q_1: 0, q_2: 0, q_3: 1, q_4: 0, q_5: 1, q_6: 2 },
    8
  );

  // Youssef has not solved yet so the teacher can test "لم يحل" and reminders,
  // and anyone trying the student flow can immediately play as Youssef!

  const demoReminder: Reminder[] = [];
  const defaultIslamic = createDefaultIslamicBank();

  return {
    version: 1,
    teachers: [],
    currentTeacher: null,
    classes: [demoClass],
    homeworks: [demoHomework],
    submissions: [subSara, subAhmed, subOmar, subNoura],
    reminders: demoReminder,
    reportSettings: {
      schoolName: 'مدرسة الأمل الابتدائية',
      teacherName: 'أ. خالد المنصور',
      reportDate: todayIsoDate(),
    },
    questionBanks: [defaultIslamic.bank],
    bankQuestions: defaultIslamic.questions,
  };
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createDemoData();
      saveAppData(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<AppData>;
    if (!parsed || !Array.isArray(parsed.classes) || !Array.isArray(parsed.homeworks)) {
      const seed = createDemoData();
      saveAppData(seed);
      return seed;
    }
    const existingBanks = Array.isArray(parsed.questionBanks)
      ? parsed.questionBanks
      : [];
    const existingBankQuestions = Array.isArray(parsed.bankQuestions)
      ? parsed.bankQuestions
      : [];
    const hasDefaultIslamic = existingBanks.some(
      (b) => b.id === DEFAULT_ISLAMIC_BANK_ID
    );
    const defaultSeed = hasDefaultIslamic ? null : createDefaultIslamicBank();

    const validTeachers = Array.isArray(parsed.teachers)
      ? parsed.teachers.filter(
          (t) =>
            t &&
            typeof t.email === 'string' &&
            typeof t.name === 'string' &&
            typeof t.passwordSalt === 'string' &&
            typeof t.passwordHash === 'string' &&
            t.passwordSalt.length > 0 &&
            t.passwordHash.length > 0
        )
      : [];
    const parsedCurrent =
      typeof parsed.currentTeacher === 'string' &&
      validTeachers.some(
        (t) => t.email.toLowerCase() === parsed.currentTeacher!.toLowerCase()
      )
        ? parsed.currentTeacher
        : null;

    return {
      version: 1,
      teachers: validTeachers,
      currentTeacher: parsedCurrent,
      classes: parsed.classes,
      homeworks: parsed.homeworks,
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
      reportSettings: parsed.reportSettings ?? {
        schoolName: '',
        teacherName: '',
        reportDate: todayIsoDate(),
      },
      questionBanks: defaultSeed
        ? [defaultSeed.bank, ...existingBanks]
        : existingBanks,
      bankQuestions: defaultSeed
        ? [...defaultSeed.questions, ...existingBankQuestions]
        : existingBankQuestions,
    };
  } catch {
    return createDemoData();
  }
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Handle storage quota issues gracefully without crashing the UI
  }
}

export function resetToDemoData(): AppData {
  const seed = createDemoData();
  saveAppData(seed);
  return seed;
}
