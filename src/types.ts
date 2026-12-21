export type QuestionType = 'mcq' | 'true_false';

export interface Question {
  id: string;
  type: QuestionType;
  text: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  source?: 'ai' | 'manual';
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
  answers: Record<string, number>; // questionId -> selected option index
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
  email: string;
  name: string;
  schoolName: string;
  passwordSalt?: string;
  passwordHash?: string;
}

export interface ReportSettings {
  schoolName: string;
  teacherName: string;
  reportDate: string;
}

export interface AppData {
  version: number;
  teachers: TeacherProfile[];
  currentTeacherEmail: string | null;
  classes: Classroom[];
  homeworks: Homework[];
  submissions: Submission[];
  reminders: Reminder[];
  reportSettings: ReportSettings;
  lastStudentSession?: {
    classCode: string;
    studentId: string;
  } | null;
}
