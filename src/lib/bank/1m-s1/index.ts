import { CurriculumBankItem } from '../types';
import { ISLAMIC_STUDIES_1M_S1 } from './islamicStudies';
import { QURAN_1M_S1 } from './quran';
import { ARABIC_1M_S1 } from './arabic';
import { ENGLISH_1M_S1 } from './english';
import { MATH_1M_S1 } from './math';
import { SCIENCE_1M_S1 } from './science';
import { SOCIAL_STUDIES_1M_S1 } from './socialStudies';
import { DIGITAL_SKILLS_1M_S1 } from './digitalSkills';
import { ART_1M_S1 } from './art';
import { PE_1M_S1 } from './pe';
import { LIFE_SKILLS_1M_S1 } from './lifeSkills';

/**
 * First batch: Grade 1st Middle (1m), Semester 1 (1448هـ / 2026) — ALL 11 subjects.
 */
export const BATCH_1M_S1: CurriculumBankItem[] = [
  ...ISLAMIC_STUDIES_1M_S1,
  ...QURAN_1M_S1,
  ...ARABIC_1M_S1,
  ...ENGLISH_1M_S1,
  ...MATH_1M_S1,
  ...SCIENCE_1M_S1,
  ...SOCIAL_STUDIES_1M_S1,
  ...DIGITAL_SKILLS_1M_S1,
  ...ART_1M_S1,
  ...PE_1M_S1,
  ...LIFE_SKILLS_1M_S1,
];

export const SUBJECTS_1M_S1: string[] = [
  'الدراسات الإسلامية',
  'القرآن الكريم',
  'اللغة العربية (لغتي الخالدة)',
  'اللغة الإنجليزية (Get Ready 1)',
  'الرياضيات',
  'العلوم',
  'الدراسات الاجتماعية',
  'المهارات الرقمية',
  'التربية الفنية',
  'التربية البدنية والدفاع عن النفس',
  'المهارات الحياتية والأسرية',
];
