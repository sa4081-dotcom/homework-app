import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  Database,
  FileText,
  Lock,
  Plus,
  Save,
  Search,
  Send,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  BankQuestion,
  Classroom,
  Homework,
  Question,
  QuestionBank,
  QuestionType,
} from '../types';
import {
  createId,
  getOptionLetterArabic,
  isTextQuestion,
  normalizeArabicForCompare,
  toAr,
  toLocalDateTimeInput,
} from '../lib/arabic';
import { BANK, getItemStage, GRADE_LABELS, SEMESTER_LABELS, STAGE_LABELS } from '../lib/bank';

const NO_SECTION_LABEL = 'عام';
const NO_UNIT_LABEL = 'بدون وحدة محددة';
const NO_LESSON_LABEL = 'بدون درس محدد';

interface UnifiedBankItem {
  key: string;
  stage: string;
  grade: string;
  semester: string;
  subject: string;
  section: string;
  unit: string;
  lesson: string;
  type: QuestionType;
  text: string;
  options: string[];
  correctIndex: number;
  answerText?: string;
  acceptedAnswers?: string[];
  explanation?: string;
  searchBlob: string;
}

const FILTER_TYPE_OPTIONS: Array<{ value: 'all' | QuestionType; label: string }> = [
  { value: 'all', label: 'الكل' },
  { value: 'mcq', label: 'اختيار من متعدد' },
  { value: 'true_false', label: 'صح وخطأ' },
  { value: 'fill_blank', label: 'أكمل الفراغ' },
  { value: 'short_answer', label: 'سؤال مقالي قصير' },
];

const TYPE_BADGE_LABELS: Record<QuestionType, string> = {
  mcq: 'اختيار من متعدد',
  true_false: 'صح وخطأ',
  fill_blank: 'أكمل الفراغ',
  short_answer: 'سؤال مقالي قصير',
};

function splitSectionAndUnit(
  rawUnit: string,
  fallbackSection: string
): { section: string; unit: string } {
  const trimmed = (rawUnit ?? '').trim();
  if (trimmed.includes('|')) {
    const [left, ...rest] = trimmed.split('|');
    return {
      section: left.trim() || fallbackSection || NO_SECTION_LABEL,
      unit: rest.join('|').trim() || NO_UNIT_LABEL,
    };
  }
  return {
    section: (fallbackSection ?? '').trim() || NO_SECTION_LABEL,
    unit: trimmed || NO_UNIT_LABEL,
  };
}

function questionSignature(q: Pick<Question, 'type' | 'text'>): string {
  return `${q.type}::${normalizeArabicForCompare(q.text)}`;
}

export function HomeworkBuilder({
  classes,
  bankQuestions = [],
  questionBanks = [],
  defaultBankId = 'bank_default_islamic',
  onAddBankQuestion,
  initialClassId,
  editingHomework,
  initialDraft,
  onSave,
  onCancel,
  onNotify,
}: {
  classes: Classroom[];
  bankQuestions?: BankQuestion[];
  questionBanks?: QuestionBank[];
  defaultBankId?: string;
  onAddBankQuestion?: (q: BankQuestion) => void;
  initialClassId: string | null;
  editingHomework: Homework | null;
  initialDraft?: {
    title: string;
    subject: string;
    questions: Question[];
  } | null;
  onSave: (hw: Homework) => void;
  onCancel: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const defaultStart = new Date();
  const defaultDeadline = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

  const [classId, setClassId] = useState(
    editingHomework?.classId ?? initialClassId ?? classes[0]?.id ?? ''
  );
  const [title, setTitle] = useState(
    editingHomework?.title ?? initialDraft?.title ?? ''
  );
  const [subject, setSubject] = useState(
    editingHomework?.subject ?? initialDraft?.subject ?? ''
  );
  const [startAt, setStartAt] = useState(
    toLocalDateTimeInput(editingHomework?.startAt ?? defaultStart.toISOString())
  );
  const [deadlineAt, setDeadlineAt] = useState(
    toLocalDateTimeInput(
      editingHomework?.deadlineAt ?? defaultDeadline.toISOString()
    )
  );
  const [performanceGrade, setPerformanceGrade] = useState(
    editingHomework?.performanceGrade ?? 10
  );
  const [questions, setQuestions] = useState<Question[]>(
    editingHomework?.questions ?? initialDraft?.questions ?? []
  );

  // Build unified bank list with every field cleanly separated (no merged unit strings!)
  const allBankItems = useMemo<UnifiedBankItem[]>(() => {
    const bankById = new Map<string, QuestionBank>();
    for (const b of questionBanks) {
      bankById.set(b.id, b);
    }

    const curriculumItems: UnifiedBankItem[] = BANK.map((item, idx) => {
      const mappedType: QuestionType =
        item.type === 'tf'
          ? 'true_false'
          : item.type === 'mcq'
          ? 'mcq'
          : 'short_answer';
      const stageLabel = STAGE_LABELS[getItemStage(item)];
      const gradeLabel = GRADE_LABELS[item.grade];
      const semesterLabel = SEMESTER_LABELS[item.semester];
      const subjValue = (item.subject ?? '').trim() || NO_SECTION_LABEL;
      const { section, unit } = splitSectionAndUnit(item.unit, subjValue);
      const lessonValue = (item.lesson ?? '').trim() || NO_LESSON_LABEL;
      const opts =
        mappedType === 'true_false'
          ? item.options && item.options.length === 2
            ? [...item.options]
            : ['صح', 'خطأ']
          : mappedType === 'mcq'
          ? item.options
          : [];
      const correctIdx =
        mappedType === 'mcq' || mappedType === 'true_false'
          ? Math.max(0, item.answer)
          : 0;
      const searchBlob = normalizeArabicForCompare(
        [
          item.question,
          stageLabel,
          gradeLabel,
          semesterLabel,
          subjValue,
          section,
          unit,
          lessonValue,
          ...opts,
        ].join(' ')
      );
      return {
        key: `curr_${idx}`,
        stage: stageLabel,
        grade: gradeLabel,
        semester: semesterLabel,
        subject: subjValue,
        section,
        unit,
        lesson: lessonValue,
        type: mappedType,
        text: item.question,
        options: opts,
        correctIndex: correctIdx,
        answerText: item.answer_text,
        searchBlob,
      };
    });

    const customItems: UnifiedBankItem[] = bankQuestions.map((bq) => {
      const parent = bankById.get(bq.bankId);
      const gradeLabel = (parent?.grade ?? '').trim() || GRADE_LABELS['1m'];
      const stageLabel = gradeLabel.includes('ابتدائي')
        ? STAGE_LABELS.primary
        : STAGE_LABELS.middle;
      const semesterLabel =
        (parent?.semester ?? '').trim() || SEMESTER_LABELS[1];
      const subjValue = (
        bq.subject ||
        parent?.subject ||
        bq.section ||
        NO_SECTION_LABEL
      ).trim();
      const { section, unit } = splitSectionAndUnit(bq.unit, bq.section);
      const lessonValue = (bq.lesson ?? '').trim() || NO_LESSON_LABEL;
      const searchBlob = normalizeArabicForCompare(
        [
          bq.text,
          stageLabel,
          gradeLabel,
          semesterLabel,
          subjValue,
          section,
          unit,
          lessonValue,
          ...(bq.options ?? []),
          bq.answerText ?? '',
        ].join(' ')
      );
      return {
        key: `custom_${bq.id}`,
        stage: stageLabel,
        grade: gradeLabel,
        semester: semesterLabel,
        subject: subjValue,
        section,
        unit,
        lesson: lessonValue,
        type: bq.type,
        text: bq.text,
        options:
          bq.type === 'true_false'
            ? ['صح', 'خطأ']
            : bq.type === 'mcq'
            ? bq.options
            : [],
        correctIndex: bq.correctIndex ?? 0,
        answerText: bq.answerText,
        acceptedAnswers: bq.acceptedAnswers,
        explanation: bq.explanation,
        searchBlob,
      };
    });

    return [...curriculumItems, ...customItems];
  }, [bankQuestions, questionBanks]);

  // Independent sequential cascading filters: المرحلة -> الصف -> الفصل -> المادة -> القسم -> الوحدة -> الدرس
  const [selectedStage, setSelectedStage] = useState<string>('');
  const [selectedGrade, setSelectedGrade] = useState<string>('');
  const [selectedSemester, setSelectedSemester] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [selectedSection, setSelectedSection] = useState<string>('');
  const [selectedUnit, setSelectedUnit] = useState<string>('');
  const [selectedLesson, setSelectedLesson] = useState<string>('');
  const [filterType, setFilterType] = useState<'all' | QuestionType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal state for "أضف سؤالاً جديداً للبنك"
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [unlockModalFields, setUnlockModalFields] = useState(false);
  const [modalSubject, setModalSubject] = useState('');
  const [modalSection, setModalSection] = useState('');
  const [modalUnit, setModalUnit] = useState('');
  const [modalLesson, setModalLesson] = useState('');
  const [modalType, setModalType] = useState<QuestionType>('mcq');
  const [modalText, setModalText] = useState('');
  const [modalOptions, setModalOptions] = useState<string[]>(['', '', '', '']);
  const [modalCorrectIdx, setModalCorrectIdx] = useState(0);
  const [modalAnswerText, setModalAnswerText] = useState('');
  const [modalExplanation, setModalExplanation] = useState('');
  const [modalError, setModalError] = useState('');

  // 1) Available stages (ابتدائي / متوسط)
  const availableStages = useMemo(() => {
    const order = [STAGE_LABELS.primary, STAGE_LABELS.middle];
    const set = new Set<string>();
    for (const item of allBankItems) {
      if (item.stage) set.add(item.stage);
    }
    return Array.from(set).sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      return a.localeCompare(b, 'ar');
    });
  }, [allBankItems]);

  // 2) Available grades for selectedStage
  const availableGrades = useMemo(() => {
    if (!selectedStage) return [];
    const order = [
      GRADE_LABELS['3ib'],
      GRADE_LABELS['4ib'],
      GRADE_LABELS['5ib'],
      GRADE_LABELS['6ib'],
      GRADE_LABELS['1m'],
      GRADE_LABELS['2m'],
      GRADE_LABELS['3m'],
    ];
    const set = new Set<string>();
    for (const item of allBankItems) {
      if (item.stage === selectedStage && item.grade) set.add(item.grade);
    }
    return Array.from(set).sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b, 'ar');
    });
  }, [allBankItems, selectedStage]);

  // 3) Semesters for selectedStage + selectedGrade
  const availableSemesters = useMemo(() => {
    if (!selectedStage || !selectedGrade) return [];
    const order = [SEMESTER_LABELS[1], SEMESTER_LABELS[2]];
    const set = new Set<string>();
    for (const item of allBankItems) {
      if (
        item.stage === selectedStage &&
        item.grade === selectedGrade &&
        item.semester
      ) {
        set.add(item.semester);
      }
    }
    return Array.from(set).sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      return a.localeCompare(b, 'ar');
    });
  }, [allBankItems, selectedStage, selectedGrade]);

  // 4) Subjects for selectedStage + selectedGrade + selectedSemester
  const availableSubjects = useMemo(() => {
    if (!selectedStage || !selectedGrade || !selectedSemester) return [];
    const set = new Set<string>();
    for (const item of allBankItems) {
      if (
        item.stage === selectedStage &&
        item.grade === selectedGrade &&
        item.semester === selectedSemester &&
        item.subject
      ) {
        set.add(item.subject);
      }
    }
    return Array.from(set);
  }, [allBankItems, selectedStage, selectedGrade, selectedSemester]);

  // 5) Sections (e.g. التوحيد / التفسير / الحديث / الفقه) for selectedStage + selectedGrade + selectedSemester + selectedSubject
  const availableSections = useMemo(() => {
    if (!selectedStage || !selectedGrade || !selectedSemester || !selectedSubject) return [];
    const set = new Set<string>();
    for (const item of allBankItems) {
      if (
        item.stage === selectedStage &&
        item.grade === selectedGrade &&
        item.semester === selectedSemester &&
        item.subject === selectedSubject &&
        item.section
      ) {
        set.add(item.section);
      }
    }
    return Array.from(set);
  }, [allBankItems, selectedStage, selectedGrade, selectedSemester, selectedSubject]);

  // 6) Clean Units ONLY (no branch prefix, no grade suffix, no semester suffix!)
  const availableUnits = useMemo(() => {
    if (
      !selectedStage ||
      !selectedGrade ||
      !selectedSemester ||
      !selectedSubject ||
      !selectedSection
    ) {
      return [];
    }
    const set = new Set<string>();
    for (const item of allBankItems) {
      if (
        item.stage === selectedStage &&
        item.grade === selectedGrade &&
        item.semester === selectedSemester &&
        item.subject === selectedSubject &&
        item.section === selectedSection
      ) {
        set.add(item.unit);
      }
    }
    return Array.from(set);
  }, [
    allBankItems,
    selectedStage,
    selectedGrade,
    selectedSemester,
    selectedSubject,
    selectedSection,
  ]);

  // 7) Clean Lessons ONLY (legacy missing lessons grouped under "بدون درس محدد")
  const availableLessons = useMemo(() => {
    if (
      !selectedStage ||
      !selectedGrade ||
      !selectedSemester ||
      !selectedSubject ||
      !selectedSection ||
      !selectedUnit
    ) {
      return [];
    }
    const set = new Set<string>();
    let hasNoLesson = false;
    for (const item of allBankItems) {
      if (
        item.stage === selectedStage &&
        item.grade === selectedGrade &&
        item.semester === selectedSemester &&
        item.subject === selectedSubject &&
        item.section === selectedSection &&
        item.unit === selectedUnit
      ) {
        if (item.lesson === NO_LESSON_LABEL) {
          hasNoLesson = true;
        } else {
          set.add(item.lesson);
        }
      }
    }
    const ordered = Array.from(set);
    if (hasNoLesson) ordered.push(NO_LESSON_LABEL);
    return ordered;
  }, [
    allBankItems,
    selectedStage,
    selectedGrade,
    selectedSemester,
    selectedSubject,
    selectedSection,
    selectedUnit,
  ]);

  // Questions ONLY for the exact selected lesson
  const lessonAllQuestions = useMemo(() => {
    if (
      !selectedStage ||
      !selectedGrade ||
      !selectedSemester ||
      !selectedSubject ||
      !selectedSection ||
      !selectedUnit ||
      !selectedLesson
    ) {
      return [];
    }
    return allBankItems.filter(
      (item) =>
        item.stage === selectedStage &&
        item.grade === selectedGrade &&
        item.semester === selectedSemester &&
        item.subject === selectedSubject &&
        item.section === selectedSection &&
        item.unit === selectedUnit &&
        item.lesson === selectedLesson
    );
  }, [
    allBankItems,
    selectedStage,
    selectedGrade,
    selectedSemester,
    selectedSubject,
    selectedSection,
    selectedUnit,
    selectedLesson,
  ]);

  const visibleLessonQuestions = useMemo(() => {
    if (!selectedLesson) return [];
    const normQuery = normalizeArabicForCompare(searchQuery);
    return lessonAllQuestions.filter((item) => {
      if (filterType !== 'all' && item.type !== filterType) return false;
      if (normQuery && !item.searchBlob.includes(normQuery)) return false;
      return true;
    });
  }, [lessonAllQuestions, selectedLesson, filterType, searchQuery]);

  const selectedSignatures = useMemo(() => {
    const set = new Set<string>();
    for (const q of questions) {
      set.add(questionSignature(q));
    }
    return set;
  }, [questions]);

  const selectedFromLessonCount = useMemo(() => {
    if (!selectedLesson) return 0;
    const lessonSigs = new Set(
      lessonAllQuestions.map((item) =>
        questionSignature({ type: item.type, text: item.text })
      )
    );
    return questions.filter((q) => lessonSigs.has(questionSignature(q))).length;
  }, [selectedLesson, lessonAllQuestions, questions]);

  // Strict cascading change handlers (every parent change clears children & selected questions)
  const resetAfter = (
    level: 'stage' | 'grade' | 'semester' | 'subject' | 'section' | 'unit' | 'lesson'
  ) => {
    if (level === 'stage') {
      setSelectedGrade('');
      setSelectedSemester('');
      setSelectedSubject('');
      setSelectedSection('');
      setSelectedUnit('');
      setSelectedLesson('');
    } else if (level === 'grade') {
      setSelectedSemester('');
      setSelectedSubject('');
      setSelectedSection('');
      setSelectedUnit('');
      setSelectedLesson('');
    } else if (level === 'semester') {
      setSelectedSubject('');
      setSelectedSection('');
      setSelectedUnit('');
      setSelectedLesson('');
    } else if (level === 'subject') {
      setSelectedSection('');
      setSelectedUnit('');
      setSelectedLesson('');
    } else if (level === 'section') {
      setSelectedUnit('');
      setSelectedLesson('');
    } else if (level === 'unit') {
      setSelectedLesson('');
    }
    setFilterType('all');
    setSearchQuery('');
    setQuestions([]);
  };

  const handleStageChange = (val: string) => {
    setSelectedStage(val);
    resetAfter('stage');
    if (val) {
      const gradesForStage = Array.from(
        new Set(
          allBankItems
            .filter((item) => item.stage === val && item.grade)
            .map((item) => item.grade)
        )
      );
      if (gradesForStage.length === 1) {
        setSelectedGrade(gradesForStage[0]);
      }
    }
  };

  const handleGradeChange = (val: string) => {
    setSelectedGrade(val);
    resetAfter('grade');
  };

  const handleSemesterChange = (val: string) => {
    setSelectedSemester(val);
    resetAfter('semester');
  };

  const handleSubjectChange = (val: string) => {
    setSelectedSubject(val);
    resetAfter('subject');
    if (val) {
      setSubject(val);
      const sectionsForSubject = Array.from(
        new Set(
          allBankItems
            .filter(
              (item) =>
                item.stage === selectedStage &&
                item.grade === selectedGrade &&
                item.semester === selectedSemester &&
                item.subject === val &&
                item.section
            )
            .map((item) => item.section)
        )
      );
      if (sectionsForSubject.length === 1) {
        setSelectedSection(sectionsForSubject[0]);
      }
    }
  };

  const handleSectionChange = (val: string) => {
    setSelectedSection(val);
    resetAfter('section');
  };

  const handleUnitChange = (val: string) => {
    setSelectedUnit(val);
    resetAfter('unit');
  };

  const handleLessonChange = (val: string) => {
    setSelectedLesson(val);
    resetAfter('lesson');
  };

  const toHomeworkQuestion = (item: UnifiedBankItem): Question => {
    const isText = item.type === 'fill_blank' || item.type === 'short_answer';
    return {
      id: createId('q'),
      type: item.type,
      text: item.text,
      options:
        item.type === 'true_false'
          ? item.options && item.options.length === 2
            ? [...item.options]
            : ['صح', 'خطأ']
          : item.type === 'mcq'
          ? [...item.options]
          : [],
      correctIndex:
        item.type === 'mcq' || item.type === 'true_false'
          ? item.correctIndex
          : 0,
      answerText: isText ? item.answerText ?? '' : undefined,
      acceptedAnswers: isText ? item.acceptedAnswers ?? [] : undefined,
      explanation: item.explanation ?? '',
      source: 'bank',
    };
  };

  const toggleBankItem = (item: UnifiedBankItem) => {
    const sig = questionSignature(item);
    setQuestions((prev) => {
      const exists = prev.some((q) => questionSignature(q) === sig);
      if (exists) {
        return prev.filter((q) => questionSignature(q) !== sig);
      }
      return [...prev, toHomeworkQuestion(item)];
    });
  };

  const handleSelectAllInLesson = () => {
    if (!selectedLesson || visibleLessonQuestions.length === 0) return;
    setQuestions((prev) => {
      const existing = new Set(prev.map(questionSignature));
      const added: Question[] = [];
      for (const item of visibleLessonQuestions) {
        const sig = questionSignature(item);
        if (!existing.has(sig)) {
          existing.add(sig);
          added.push(toHomeworkQuestion(item));
        }
      }
      return [...prev, ...added];
    });
  };

  const handleDeselectAllInLesson = () => {
    if (!selectedLesson) return;
    const targetSigs = new Set(
      visibleLessonQuestions.map((item) =>
        questionSignature({ type: item.type, text: item.text })
      )
    );
    setQuestions((prev) =>
      prev.filter((q) => !targetSigs.has(questionSignature(q)))
    );
  };

  const moveQuestion = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= questions.length) return;
    const copy = [...questions];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setQuestions(copy);
  };

  const removeQuestion = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const openAddBankQuestionModal = () => {
    setModalSubject(selectedSubject);
    setModalSection(selectedSection);
    setModalUnit(selectedUnit);
    setModalLesson(selectedLesson);
    setUnlockModalFields(false);
    setModalType('mcq');
    setModalText('');
    setModalOptions(['', '', '', '']);
    setModalCorrectIdx(0);
    setModalAnswerText('');
    setModalExplanation('');
    setModalError('');
    setAddModalOpen(true);
  };

  const handleSaveNewBankQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');

    const cleanSubject = modalSubject.trim();
    const cleanSection = modalSection.trim() || NO_SECTION_LABEL;
    const cleanUnit = modalUnit.trim();
    const cleanLesson = modalLesson.trim();
    const cleanText = modalText.trim();

    if (!cleanSubject) {
      setModalError('يرجى تحديد المادة أولاً.');
      return;
    }
    if (!cleanUnit) {
      setModalError('يرجى تحديد الوحدة أولاً.');
      return;
    }
    if (!cleanLesson) {
      setModalError('لا يمكن حفظ السؤال بدون درس محدد.');
      return;
    }
    if (!cleanText) {
      setModalError('يرجى كتابة نص السؤال.');
      return;
    }
    if (modalType === 'mcq' && modalOptions.some((o) => !o.trim())) {
      setModalError('يرجى إكمال الخيارات الأربعة لسؤال الاختيار من متعدد.');
      return;
    }
    if (
      (modalType === 'fill_blank' || modalType === 'short_answer') &&
      !modalAnswerText.trim()
    ) {
      setModalError('يرجى كتابة الإجابة النموذجية.');
      return;
    }

    const newBankQ: BankQuestion = {
      id: createId('bq'),
      bankId: defaultBankId,
      subject: cleanSubject,
      section: cleanSection,
      unit: cleanUnit,
      lesson: cleanLesson,
      type: modalType,
      text: cleanText,
      options:
        modalType === 'true_false'
          ? ['صح', 'خطأ']
          : modalType === 'mcq'
          ? modalOptions.map((o) => o.trim())
          : [],
      correctIndex:
        modalType === 'mcq' || modalType === 'true_false' ? modalCorrectIdx : 0,
      answerText:
        modalType === 'fill_blank' || modalType === 'short_answer'
          ? modalAnswerText.trim()
          : undefined,
      explanation: modalExplanation.trim() || undefined,
      difficulty: 'medium',
      createdAt: new Date().toISOString(),
    };

    onAddBankQuestion?.(newBankQ);

    if (cleanSubject !== selectedSubject) setSelectedSubject(cleanSubject);
    if (cleanSection !== selectedSection) setSelectedSection(cleanSection);
    if (cleanUnit !== selectedUnit) setSelectedUnit(cleanUnit);
    if (cleanLesson !== selectedLesson) setSelectedLesson(cleanLesson);

    const hwQ: Question = {
      id: createId('q'),
      type: newBankQ.type,
      text: newBankQ.text,
      options: [...newBankQ.options],
      correctIndex: newBankQ.correctIndex,
      answerText: newBankQ.answerText,
      acceptedAnswers: [],
      explanation: newBankQ.explanation ?? '',
      source: 'bank',
    };
    setQuestions((prev) => [...prev, hwQ]);

    setAddModalOpen(false);
    onNotify('تم حفظ السؤال في البنك وإضافته للواجب.', 'success');
  };

  const activeCount = selectedLesson ? selectedFromLessonCount : questions.length;

  const validateAndSave = (status: 'published' | 'draft') => {
    if (!classId) {
      onNotify('يرجى اختيار الفصل الدراسي.', 'error');
      return;
    }
    if (!title.trim()) {
      onNotify('يرجى كتابة عنوان الواجب.', 'error');
      return;
    }
    if (!editingHomework && !selectedLesson) {
      onNotify('يرجى استكمال اختيار الصف والفصل والمادة والقسم والوحدة والدرس.', 'error');
      return;
    }
    if (questions.length === 0) {
      onNotify('يرجى اختيار سؤال واحد على الأقل من هذا الدرس.', 'error');
      return;
    }

    const startIso = startAt
      ? new Date(startAt).toISOString()
      : new Date().toISOString();
    const endIso = deadlineAt
      ? new Date(deadlineAt).toISOString()
      : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();

    if (new Date(endIso).getTime() <= new Date(startIso).getTime()) {
      onNotify('يجب أن يكون موعد التسليم بعد وقت البداية.', 'error');
      return;
    }

    const now = new Date().toISOString();
    const hw: Homework = {
      id: editingHomework?.id ?? createId('hw'),
      classId,
      title: title.trim(),
      subject:
        subject.trim() || selectedSection || selectedSubject || '',
      startAt: startIso,
      deadlineAt: endIso,
      performanceGrade: Math.max(
        1,
        Math.min(100, Number(performanceGrade) || 10)
      ),
      status,
      questions: questions.map((q) => {
        if (q.type === 'true_false') {
          return {
            ...q,
            text: q.text.trim(),
            options: ['صح', 'خطأ'],
            explanation: q.explanation?.trim() ?? '',
          };
        }
        if (isTextQuestion(q)) {
          return {
            ...q,
            text: q.text.trim(),
            options: [],
            correctIndex: 0,
            answerText: (q.answerText ?? '').trim(),
            acceptedAnswers: (q.acceptedAnswers ?? [])
              .map((a) => a.trim())
              .filter(Boolean),
            explanation: q.explanation?.trim() ?? '',
          };
        }
        return {
          ...q,
          text: q.text.trim(),
          options: q.options.map((o) => o.trim()),
          explanation: q.explanation?.trim() ?? '',
        };
      }),
      lessonPageIds: editingHomework?.lessonPageIds,
      lessonPageCount: editingHomework?.lessonPageCount,
      createdAt: editingHomework?.createdAt ?? now,
      updatedAt: now,
    };

    onSave(hw);
  };

  const nextPromptMessage = !selectedStage
    ? 'اختر المرحلة الدراسية أولاً (ابتدائي أو متوسط).'
    : !selectedGrade
    ? 'اختر الصف الدراسي لعرض الفصول الدراسية المتاحة.'
    : !selectedSemester
    ? 'اختر الفصل الدراسي لعرض المواد.'
    : !selectedSubject
    ? 'اختر المادة لعرض الأقسام.'
    : !selectedSection
    ? 'اختر القسم لعرض الوحدات.'
    : !selectedUnit
    ? 'اختر الوحدة لعرض دروسها.'
    : 'اختر الدرس لعرض أسئلة هذا الدرس فقط.';

  return (
    <div dir="rtl" className="space-y-6 pb-28 sm:pb-12">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shrink-0"
            aria-label="العودة"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              {editingHomework ? 'تعديل الواجب' : 'اختر أسئلة الواجب من بنك الأسئلة'}
            </h2>
          </div>
        </div>
      </div>

      {/* Homework Basic Details Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <h3 className="text-lg font-bold text-slate-900">بيانات الواجب الأساسية</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              عنوان الواجب
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: مراجعة درس التوحيد وأقسامه"
              className="w-full min-h-[50px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              الفصل الدراسي
            </label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="w-full min-h-[50px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} ({cls.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              المادة
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="مثال: الدراسات الإسلامية"
              className="w-full min-h-[50px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              وقت البداية
            </label>
            <input
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="w-full min-h-[50px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              وقت النهاية
            </label>
            <input
              type="datetime-local"
              value={deadlineAt}
              onChange={(e) => setDeadlineAt(e.target.value)}
              className="w-full min-h-[50px] rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              درجة الأداء الكاملة (تُمنح لكل طالب يكمل الواجب)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min={1}
                max={100}
                value={performanceGrade}
                onChange={(e) => setPerformanceGrade(Number(e.target.value))}
                className="w-28 min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-base font-bold text-slate-900 text-center tabular-nums focus:border-blue-600 focus:outline-none"
              />
              <span className="text-sm text-slate-600">
                مثال: {toAr(performanceGrade)} من {toAr(performanceGrade)} عند الإنجاز، مع تصحيح تلقائي حسب إجابات البنك.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Single Question Bank Section with 6 Separate Independent Filters */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-blue-700 shrink-0" />
            <h3 className="text-lg font-extrabold text-slate-900">
              أسئلة الواجب من بنك الأسئلة
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5 text-sm font-bold text-blue-800 tabular-nums self-start sm:self-auto">
            <span>المحدد من الدرس: {toAr(activeCount)}</span>
          </span>
        </div>

        {/* 7 Independent Filter Dropdowns (Zero merged strings!) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 rounded-2xl bg-slate-50 border border-slate-200 p-4">
          {/* 1. المرحلة */}
          <div>
            <label
              htmlFor="hw-bank-stage"
              className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
            >
              ١. المرحلة <span className="text-red-600">*</span>
            </label>
            <select
              id="hw-bank-stage"
              value={selectedStage}
              onChange={(e) => handleStageChange(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              <option value="">اختر المرحلة...</option>
              {availableStages.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* 2. الصف */}
          <div>
            <label
              htmlFor="hw-bank-grade"
              className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
            >
              ٢. الصف <span className="text-red-600">*</span>
            </label>
            <select
              id="hw-bank-grade"
              value={selectedGrade}
              disabled={!selectedStage}
              onChange={(e) => handleGradeChange(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
            >
              <option value="">
                {selectedStage ? 'اختر الصف...' : 'اختر المرحلة أولاً'}
              </option>
              {availableGrades.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          {/* 3. الفصل الدراسي */}
          <div>
            <label
              htmlFor="hw-bank-semester"
              className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
            >
              ٣. الفصل الدراسي <span className="text-red-600">*</span>
            </label>
            <select
              id="hw-bank-semester"
              value={selectedSemester}
              disabled={!selectedGrade}
              onChange={(e) => handleSemesterChange(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
            >
              <option value="">
                {selectedGrade ? 'اختر الفصل الدراسي...' : 'اختر الصف أولاً'}
              </option>
              {availableSemesters.map((sem) => (
                <option key={sem} value={sem}>
                  {sem}
                </option>
              ))}
            </select>
          </div>

          {/* 4. المادة */}
          <div>
            <label
              htmlFor="hw-bank-subject"
              className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
            >
              ٤. المادة <span className="text-red-600">*</span>
            </label>
            <select
              id="hw-bank-subject"
              value={selectedSubject}
              disabled={!selectedSemester}
              onChange={(e) => handleSubjectChange(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
            >
              <option value="">
                {selectedSemester ? 'اختر المادة...' : 'اختر الفصل أولاً'}
              </option>
              {availableSubjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* 5. القسم */}
          <div>
            <label
              htmlFor="hw-bank-section"
              className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
            >
              ٥. القسم <span className="text-red-600">*</span>
            </label>
            <select
              id="hw-bank-section"
              value={selectedSection}
              disabled={!selectedSubject}
              onChange={(e) => handleSectionChange(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
            >
              <option value="">
                {selectedSubject ? 'اختر القسم...' : 'اختر المادة أولاً'}
              </option>
              {availableSections.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>
          </div>

          {/* 6. الوحدة (Clean name only!) */}
          <div>
            <label
              htmlFor="hw-bank-unit"
              className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
            >
              ٦. الوحدة <span className="text-red-600">*</span>
            </label>
            <select
              id="hw-bank-unit"
              value={selectedUnit}
              disabled={!selectedSection}
              onChange={(e) => handleUnitChange(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
            >
              <option value="">
                {selectedSection ? 'اختر الوحدة...' : 'اختر القسم أولاً'}
              </option>
              {availableUnits.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          {/* 7. الدرس (Clean name only!) */}
          <div className="sm:col-span-2 lg:col-span-2">
            <label
              htmlFor="hw-bank-lesson"
              className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
            >
              ٧. الدرس <span className="text-red-600">*</span>
            </label>
            <select
              id="hw-bank-lesson"
              value={selectedLesson}
              disabled={!selectedUnit}
              onChange={(e) => handleLessonChange(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
            >
              <option value="">
                {selectedUnit ? 'اختر الدرس...' : 'اختر الوحدة أولاً'}
              </option>
              {availableLessons.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Questions ONLY appear after selecting a lesson */}
        {!selectedLesson ? (
          <div className="rounded-2xl border border-dashed border-blue-200 bg-blue-50/40 px-6 py-10 text-center space-y-2">
            <p className="text-base font-bold text-blue-900">
              {nextPromptMessage}
            </p>
            <p className="text-sm text-slate-600">
              يتم إنشاء الواجب من درس واحد محدد فقط.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* In-lesson quick filter & select/deselect all bar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
                <select
                  aria-label="نوع السؤال"
                  value={filterType}
                  onChange={(e) =>
                    setFilterType(e.target.value as 'all' | QuestionType)
                  }
                  className="min-h-[42px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  {FILTER_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="بحث بنص السؤال داخل هذا الدرس..."
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-slate-50 pr-9 pl-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={visibleLessonQuestions.length === 0}
                  onClick={handleSelectAllInLesson}
                  className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-40 px-4 text-sm font-bold text-white transition-colors"
                >
                  <Check className="h-4 w-4" />
                  <span>تحديد الكل</span>
                </button>
                <button
                  type="button"
                  disabled={selectedFromLessonCount === 0}
                  onClick={handleDeselectAllInLesson}
                  className="min-h-[40px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 px-4 text-sm font-bold text-slate-700 transition-colors"
                >
                  إلغاء تحديد الكل
                </button>
                {onAddBankQuestion && (
                  <button
                    type="button"
                    onClick={openAddBankQuestionModal}
                    className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-3.5 text-sm font-bold text-emerald-800 transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                    <span>أضف سؤالاً</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-slate-700 px-1">
              <span>
                {selectedSection} · {selectedUnit} ·{' '}
                <strong className="text-slate-900">{selectedLesson}</strong>
              </span>
              <span className="tabular-nums text-slate-600">
                المعروض: {toAr(visibleLessonQuestions.length)} · المحدد:{' '}
                {toAr(selectedFromLessonCount)}
              </span>
            </div>

            {lessonAllQuestions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/60 px-6 py-10 text-center space-y-4">
                <p className="text-lg font-extrabold text-amber-950">
                  لا توجد أسئلة في البنك لهذا الدرس
                </p>
                <button
                  type="button"
                  onClick={openAddBankQuestionModal}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl bg-blue-700 hover:bg-blue-800 px-6 text-base font-bold text-white shadow-xs transition-colors"
                >
                  <Plus className="h-5 w-5" />
                  <span>أضف سؤالاً جديداً للبنك</span>
                </button>
              </div>
            ) : visibleLessonQuestions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center text-slate-600 text-base">
                لا توجد أسئلة تطابق البحث أو نوع السؤال داخل هذا الدرس.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleLessonQuestions.map((item) => {
                  const isSelected = selectedSignatures.has(
                    questionSignature(item)
                  );
                  return (
                    <label
                      key={item.key}
                      className={`flex items-start gap-3 rounded-2xl border-2 p-4 cursor-pointer transition-colors ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/40'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleBankItem(item)}
                        className="mt-1 h-5 w-5 rounded border-slate-300 text-blue-700 focus:ring-blue-600 shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                          <span className="rounded-md bg-blue-100 text-blue-800 px-2 py-0.5">
                            {TYPE_BADGE_LABELS[item.type]}
                          </span>
                          <span className="text-slate-500">
                            {item.lesson}
                          </span>
                        </div>

                        <p
                          dir="auto"
                          className="text-base font-bold text-slate-900 leading-relaxed"
                        >
                          {item.text}
                        </p>

                        {item.type === 'mcq' && item.options.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                            {item.options.map((opt, optIdx) => {
                              const isCorrect = optIdx === item.correctIndex;
                              return (
                                <div
                                  key={optIdx}
                                  className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm ${
                                    isCorrect
                                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold'
                                      : 'bg-slate-50 border border-slate-100 text-slate-700'
                                  }`}
                                >
                                  <span className="font-bold shrink-0">
                                    {getOptionLetterArabic(optIdx)})
                                  </span>
                                  <span dir="auto" className="truncate">
                                    {opt}
                                  </span>
                                  {isCorrect && (
                                    <CheckCircle2 className="h-4 w-4 text-emerald-600 mr-auto shrink-0" />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {item.type === 'true_false' && (
                          <div className="text-sm font-bold text-emerald-700 flex items-center gap-1.5">
                            <CheckCircle2 className="h-4 w-4" />
                            <span>
                              الإجابة الصحيحة:{' '}
                              {item.options?.[item.correctIndex] ??
                                (item.correctIndex === 0 ? 'صح' : 'خطأ')}
                            </span>
                          </div>
                        )}

                        {(item.type === 'fill_blank' ||
                          item.type === 'short_answer') &&
                          item.answerText && (
                            <div className="text-sm font-bold text-emerald-700">
                              الإجابة: {item.answerText}
                            </div>
                          )}
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Selected Questions Order Preview */}
      {questions.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-700" />
            <h3 className="text-lg font-extrabold text-slate-900">
              الأسئلة المختارة للواجب ({toAr(questions.length)})
            </h3>
          </div>
          <div className="space-y-2.5">
            {questions.map((q, index) => (
              <div
                key={q.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="inline-flex h-7 min-w-7 px-2 items-center justify-center rounded-lg bg-blue-700 text-white text-xs font-bold tabular-nums shrink-0">
                    {toAr(index + 1)}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {q.text}
                    </div>
                    <div className="text-xs text-slate-500">
                      {TYPE_BADGE_LABELS[q.type]}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveQuestion(index, -1)}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-white disabled:opacity-30"
                    aria-label="تحريك لأعلى"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={index === questions.length - 1}
                    onClick={() => moveQuestion(index, 1)}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-white disabled:opacity-30"
                    aria-label="تحريك لأسفل"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeQuestion(q.id)}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                    aria-label="إزالة السؤال"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Bottom Publish / Save Draft Action Bar */}
      <div className="fixed sm:static bottom-0 left-0 right-0 z-30 bg-white/95 sm:bg-transparent backdrop-blur-md border-t sm:border-t-0 border-slate-200 p-4 sm:p-0 pb-safe">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row gap-3 sm:justify-end">
          <button
            type="button"
            onClick={() => validateAndSave('draft')}
            className="order-2 sm:order-1 inline-flex items-center justify-center gap-2 min-h-[50px] rounded-xl border border-slate-300 bg-white px-6 text-base font-bold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Save className="h-5 w-5" />
            <span>حفظ كمسودة</span>
          </button>
          <button
            type="button"
            onClick={() => validateAndSave('published')}
            className="order-1 sm:order-2 inline-flex items-center justify-center gap-2 min-h-[52px] rounded-xl bg-blue-700 px-8 text-base font-bold text-white hover:bg-blue-800 shadow-sm transition-colors"
          >
            <Send className="h-5 w-5" />
            <span>نشر الواجب للطلاب ({toAr(activeCount)})</span>
          </button>
        </div>
      </div>

      {/* Add New Bank Question Modal (clean separate fields, locked by default) */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4 no-print"
          role="dialog"
          aria-modal="true"
          onClick={() => setAddModalOpen(false)}
        >
          <div
            dir="rtl"
            className="w-full sm:max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <h3 className="text-xl font-extrabold text-slate-900">
                أضف سؤالاً جديداً للبنك
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveNewBankQuestion}
              className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4"
            >
              <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-bold text-blue-900">
                    {unlockModalFields ? (
                      <Unlock className="h-4 w-4" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                    <span>الموقع في بنك الأسئلة (إجباري ومتسلسل)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUnlockModalFields((prev) => !prev)}
                    className="text-xs font-bold text-blue-700 hover:underline"
                  >
                    {unlockModalFields ? 'قفل الحقول' : 'تغيير'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ١. المادة <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!unlockModalFields}
                      value={modalSubject}
                      onChange={(e) => {
                        setModalSubject(e.target.value);
                        setModalSection('');
                        setModalUnit('');
                        setModalLesson('');
                      }}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 disabled:bg-slate-100 disabled:text-slate-600 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ٢. القسم
                    </label>
                    <input
                      type="text"
                      disabled={!unlockModalFields || !modalSubject.trim()}
                      value={modalSection}
                      onChange={(e) => {
                        setModalSection(e.target.value);
                        setModalUnit('');
                        setModalLesson('');
                      }}
                      placeholder="مثال: التوحيد"
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 disabled:bg-slate-100 disabled:text-slate-600 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ٣. الوحدة <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!unlockModalFields || !modalSubject.trim()}
                      value={modalUnit}
                      onChange={(e) => {
                        setModalUnit(e.target.value);
                        setModalLesson('');
                      }}
                      placeholder={
                        modalSubject.trim() ? 'اسم الوحدة' : 'اختر المادة أولاً'
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 disabled:bg-slate-100 disabled:text-slate-600 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ٤. الدرس <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!unlockModalFields || !modalUnit.trim()}
                      value={modalLesson}
                      onChange={(e) => setModalLesson(e.target.value)}
                      placeholder={
                        modalUnit.trim() ? 'اسم الدرس' : 'اختر الوحدة أولاً'
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 disabled:bg-slate-100 disabled:text-slate-600 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1.5">
                  نوع السؤال
                </label>
                <select
                  value={modalType}
                  onChange={(e) => {
                    const next = e.target.value as QuestionType;
                    setModalType(next);
                    setModalCorrectIdx(0);
                  }}
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="mcq">اختيار من متعدد</option>
                  <option value="true_false">صح وخطأ</option>
                  <option value="fill_blank">أكمل الفراغ</option>
                  <option value="short_answer">سؤال مقالي قصير</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1.5">
                  نص السؤال <span className="text-red-600">*</span>
                </label>
                <textarea
                  rows={2}
                  value={modalText}
                  onChange={(e) => setModalText(e.target.value)}
                  placeholder="اكتب نص السؤال بوضوح..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {modalType === 'mcq' ? (
                <div className="space-y-2">
                  <div className="text-sm font-bold text-slate-700">
                    الخيارات (اضغط على الحرف لتحديد الإجابة الصحيحة)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {modalOptions.map((opt, optIdx) => {
                      const isCorrect = optIdx === modalCorrectIdx;
                      return (
                        <div
                          key={optIdx}
                          className={`flex items-center gap-2 rounded-xl border-2 p-2 ${
                            isCorrect
                              ? 'border-emerald-500 bg-emerald-50/60'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setModalCorrectIdx(optIdx)}
                            className={`min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-sm font-bold shrink-0 ${
                              isCorrect
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {isCorrect ? (
                              <CheckCircle2 className="h-4 w-4" />
                            ) : (
                              getOptionLetterArabic(optIdx)
                            )}
                          </button>
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const next = [...modalOptions];
                              next[optIdx] = e.target.value;
                              setModalOptions(next);
                            }}
                            placeholder={`الخيار ${getOptionLetterArabic(optIdx)}`}
                            className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 focus:outline-none"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : modalType === 'true_false' ? (
                <div className="grid grid-cols-2 gap-3">
                  {['صح', 'خطأ'].map((label, idx) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setModalCorrectIdx(idx)}
                      className={`min-h-[48px] rounded-xl border-2 text-base font-bold ${
                        modalCorrectIdx === idx
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-bold text-emerald-800 mb-1.5">
                    الإجابة النموذجية <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={modalAnswerText}
                    onChange={(e) => setModalAnswerText(e.target.value)}
                    placeholder="اكتب الإجابة الصحيحة..."
                    className="w-full min-h-[46px] rounded-xl border-2 border-emerald-300 bg-emerald-50/40 px-4 text-base font-bold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">
                  شرح قصير (اختياري)
                </label>
                <input
                  type="text"
                  value={modalExplanation}
                  onChange={(e) => setModalExplanation(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              {modalError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-800"
                >
                  {modalError}
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="sm:flex-1 min-h-[48px] rounded-xl border border-slate-300 bg-white text-base font-bold text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="sm:flex-2 min-h-[48px] rounded-xl bg-blue-700 text-white text-base font-bold hover:bg-blue-800 transition-colors"
                >
                  حفظ السؤال في البنك
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
