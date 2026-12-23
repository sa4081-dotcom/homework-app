export type QuestionType = 'mcq' | 'true_false' | 'fill_blank' | 'short_answer';

export interface Question {
  id: string;
  type: QuestionType;
  text: string;
  options: string[];
  correctIndex: number;
  answerText?: string; // canonical answer for fill_blank & short_answer
  acceptedAnswers?: string[]; // optional alternative accepted answers
  explanation?: string;
  source?: 'bank' | 'ocr' | 'rule' | 'manual' | 'ai';
}

export type QuestionDifficulty = 'easy' | 'medium' | 'hard';

export interface QuestionBank {
  id: string;
  subject: string; // مثال: الدراسات الإسلامية
  grade: string; // مثال: الأول المتوسط
  semester: string; // مثال: الفصل الدراسي الأول
  sections: string[]; // مثال: ['التوحيد', 'التفسير', 'الحديث', 'الفقه']
  isDefault?: boolean;
  createdAt: string;
}

export interface BankQuestion {
  id: string;
  bankId: string;
  subject?: string;
  section: string;
  unit: string;
  lesson: string;
  type: QuestionType;
  text: string;
  options: string[];
  correctIndex: number;
  answerText?: string;
  acceptedAnswers?: string[];
  difficulty: QuestionDifficulty;
  explanation?: string;
  createdAt: string;
}

export interface Student {
  id: string;
  name: string;
}

export interface Classroom {
  id: string;
  name: string;
  code: string;
  students: Student[];
  createdAt: string;
}

export interface Homework {
  id: string;
  classId: string;
  title: string;
  subject?: string;
  startAt: string; // ISO datetime string
  deadlineAt: string; // ISO datetime string
  performanceGrade: number; // default 10
  status: 'published' | 'draft';
  questions: Question[];
  lessonPageIds?: string[];
  lessonPageCount?: number;
  createdAt: string;
  updatedAt: string;
}

export type QualityTier = 'exemplary' | 'excellent' | 'good' | 'needs_followup';

export interface Submission {
  id: string;
  homeworkId: string;
  classId: string;
  studentId: string;
  answers: Record<string, number>; // questionId -> selected option index (mcq / true_false)
  textAnswers?: Record<string, string>; // questionId -> typed answer (fill_blank / short_answer)
  currentIndex: number; // last viewed question for resume
  status: 'in_progress' | 'submitted';
  startedAt: string;
  updatedAt: string;
  submittedAt?: string;
  // Computed on submission
  correctCount?: number;
  totalQuestions?: number;
  accuracyPercent?: number;
  performanceScore?: number; // full grade when completed
  qualityTier?: QualityTier;
}

export interface Reminder {
  id: string;
  homeworkId: string;
  classId: string;
  studentIds: string[];
  message: string;
  sentAt: string;
}

export interface TeacherProfile {
  name: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
}

export interface ReportSettings {
  schoolName: string;
  teacherName: string;
  reportDate: string;
}

export interface AppData {
  version: number;
  teachers: TeacherProfile[];
  currentTeacher: string | null;
  classes: Classroom[];
  homeworks: Homework[];
  submissions: Submission[];
  reminders: Reminder[];
  reportSettings: ReportSettings;
  questionBanks?: QuestionBank[];
  bankQuestions?: BankQuestion[];
}
