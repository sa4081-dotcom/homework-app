import { CurriculumBankItem } from './types';
import { ISLAMIC_1M_F1_MCQ_TF } from './islamic_1m_f1_mcq_tf';
import { ISLAMIC_1M_F2_MCQ_TF } from './islamic_1m_f2_mcq_tf';
import { ISLAMIC_2M_F1_MCQ_TF } from './islamic_2m_f1_mcq_tf';
import { ISLAMIC_2M_F2_MCQ_TF } from './islamic_2m_f2_mcq_tf';
import { ISLAMIC_3M_F1_MCQ_TF } from './islamic_3m_f1_mcq_tf';
import { ISLAMIC_3M_F2_MCQ_TF } from './islamic_3m_f2_mcq_tf';
import { MATH_1M_F1_MCQ_TF } from './math_1m_f1_mcq_tf';
import { MATH_1M_F2_MCQ_TF } from './math_1m_f2_mcq_tf';
import { MATH_2M_F1_MCQ_TF } from './math_2m_f1_mcq_tf';
import { MATH_2M_F2_MCQ_TF } from './math_2m_f2_mcq_tf';
import { MATH_3M_F1_MCQ_TF } from './math_3m_f1_mcq_tf';
import { MATH_3M_F2_MCQ_TF } from './math_3m_f2_mcq_tf';
import { SCIENCE_1M_F1_MCQ_TF } from './science_1m_f1_mcq_tf';
import { SCIENCE_1M_F2_MCQ_TF } from './science_1m_f2_mcq_tf';
import { SCIENCE_2M_F1_MCQ_TF } from './science_2m_f1_mcq_tf';
import { SCIENCE_2M_F2_MCQ_TF } from './science_2m_f2_mcq_tf';
import { SCIENCE_3M_F1_MCQ_TF } from './science_3m_f1_mcq_tf';
import { SCIENCE_3M_F2_MCQ_TF } from './science_3m_f2_mcq_tf';
import { LUGHATI_1M_F1_MCQ_TF } from './lughati_1m_f1_mcq_tf';
import { LUGHATI_1M_F2_MCQ_TF } from './lughati_1m_f2_mcq_tf';
import { LUGHATI_2M_F1_MCQ_TF } from './lughati_2m_f1_mcq_tf';
import { LUGHATI_2M_F2_MCQ_TF } from './lughati_2m_f2_mcq_tf';
import { LUGHATI_3M_F1_MCQ_TF } from './lughati_3m_f1_mcq_tf';
import { LUGHATI_3M_F2_MCQ_TF } from './lughati_3m_f2_mcq_tf';
import { ENGLISH_1M_F1_MCQ_TF } from './english_1m_f1_mcq_tf';
import { ENGLISH_1M_F2_MCQ_TF } from './english_1m_f2_mcq_tf';
import { ENGLISH_2M_F1_MCQ_TF } from './english_2m_f1_mcq_tf';
import { ENGLISH_2M_F2_MCQ_TF } from './english_2m_f2_mcq_tf';
import { ENGLISH_3M_F1_MCQ_TF } from './english_3m_f1_mcq_tf';
import { ENGLISH_3M_F2_MCQ_TF } from './english_3m_f2_mcq_tf';
import { SOCIAL_1M_F1_AR } from './social_1m_f1_ar';
import { SOCIAL_1M_F2_AR } from './social_1m_f2_ar';
import { SOCIAL_2M_F1_AR } from './social_2m_f1_ar';
import { SOCIAL_2M_F2_AR } from './social_2m_f2_ar';
import { SOCIAL_3M_F1_AR } from './social_3m_f1_ar';
import { SOCIAL_3M_F2_AR } from './social_3m_f2_ar';
import { DIGITAL_1M_F1_AR } from './digital_1m_f1_ar';
import { DIGITAL_1M_F2_AR } from './digital_1m_f2_ar';
import { DIGITAL_2M_F1_AR } from './digital_2m_f1_ar';
import { DIGITAL_2M_F2_AR } from './digital_2m_f2_ar';
import { DIGITAL_3M_F1_AR } from './digital_3m_f1_ar';
import { DIGITAL_3M_F2_AR } from './digital_3m_f2_ar';
import { MATH_3IB_F1_AR } from './math_3ib_f1_ar';
import { MATH_3IB_F2_AR } from './math_3ib_f2_ar';
import { LUGHATI_3IB_F1_AR } from './lughati_3ib_f1_ar';
import { LUGHATI_3IB_F2_AR } from './lughati_3ib_f2_ar';

/**
 * Single JS array BANK built strictly from the attached files:
 * Middle School (المرحلة المتوسطة — 1m, 2m, 3m):
 * - Islamic Studies (6 files): 324 lessons, 2,268 questions (MCQ & True/False only)
 * - Math (6 files): 180 lessons, 1,260 questions (MCQ & True/False only)
 * - Science (6 files): 180 lessons, 1,260 questions (MCQ & True/False only)
 * - Lughati / لغتي (6 files): 180 lessons, 1,260 questions (MCQ & True/False only)
 * - English (6 files): 180 lessons, 1,260 questions (MCQ & True/False only)
 * - Social Studies / الدراسات الاجتماعية (6 files): 180 lessons, 1,260 questions (MCQ & True/False only)
 * - Digital Skills / المهارات الرقمية (6 files): 180 lessons, 1,260 questions (MCQ & True/False only)
 * Primary School (المرحلة الابتدائية — 3ib):
 * - Math / الرياضيات (2 files): 100 lessons, 2,200 questions (MCQ & True/False only)
 * - Lughati / لغتي (2 files): 100 lessons, 2,200 questions (MCQ & True/False only)
 * Grand Total: 1,604 lessons, 14,228 questions.
 */
export const BANK: CurriculumBankItem[] = [
  ...ISLAMIC_1M_F1_MCQ_TF,
  ...ISLAMIC_1M_F2_MCQ_TF,
  ...ISLAMIC_2M_F1_MCQ_TF,
  ...ISLAMIC_2M_F2_MCQ_TF,
  ...ISLAMIC_3M_F1_MCQ_TF,
  ...ISLAMIC_3M_F2_MCQ_TF,
  ...MATH_1M_F1_MCQ_TF,
  ...MATH_1M_F2_MCQ_TF,
  ...MATH_2M_F1_MCQ_TF,
  ...MATH_2M_F2_MCQ_TF,
  ...MATH_3M_F1_MCQ_TF,
  ...MATH_3M_F2_MCQ_TF,
  ...SCIENCE_1M_F1_MCQ_TF,
  ...SCIENCE_1M_F2_MCQ_TF,
  ...SCIENCE_2M_F1_MCQ_TF,
  ...SCIENCE_2M_F2_MCQ_TF,
  ...SCIENCE_3M_F1_MCQ_TF,
  ...SCIENCE_3M_F2_MCQ_TF,
  ...LUGHATI_1M_F1_MCQ_TF,
  ...LUGHATI_1M_F2_MCQ_TF,
  ...LUGHATI_2M_F1_MCQ_TF,
  ...LUGHATI_2M_F2_MCQ_TF,
  ...LUGHATI_3M_F1_MCQ_TF,
  ...LUGHATI_3M_F2_MCQ_TF,
  ...ENGLISH_1M_F1_MCQ_TF,
  ...ENGLISH_1M_F2_MCQ_TF,
  ...ENGLISH_2M_F1_MCQ_TF,
  ...ENGLISH_2M_F2_MCQ_TF,
  ...ENGLISH_3M_F1_MCQ_TF,
  ...ENGLISH_3M_F2_MCQ_TF,
  ...SOCIAL_1M_F1_AR,
  ...SOCIAL_1M_F2_AR,
  ...SOCIAL_2M_F1_AR,
  ...SOCIAL_2M_F2_AR,
  ...SOCIAL_3M_F1_AR,
  ...SOCIAL_3M_F2_AR,
  ...DIGITAL_1M_F1_AR,
  ...DIGITAL_1M_F2_AR,
  ...DIGITAL_2M_F1_AR,
  ...DIGITAL_2M_F2_AR,
  ...DIGITAL_3M_F1_AR,
  ...DIGITAL_3M_F2_AR,
  ...MATH_3IB_F1_AR,
  ...MATH_3IB_F2_AR,
  ...LUGHATI_3IB_F1_AR,
  ...LUGHATI_3IB_F2_AR,
];

export * from './types';
export { ISLAMIC_1M_F1_MCQ_TF } from './islamic_1m_f1_mcq_tf';
export { ISLAMIC_1M_F2_MCQ_TF } from './islamic_1m_f2_mcq_tf';
export { ISLAMIC_2M_F1_MCQ_TF } from './islamic_2m_f1_mcq_tf';
export { ISLAMIC_2M_F2_MCQ_TF } from './islamic_2m_f2_mcq_tf';
export { ISLAMIC_3M_F1_MCQ_TF } from './islamic_3m_f1_mcq_tf';
export { ISLAMIC_3M_F2_MCQ_TF } from './islamic_3m_f2_mcq_tf';
export { MATH_1M_F1_MCQ_TF } from './math_1m_f1_mcq_tf';
export { MATH_1M_F2_MCQ_TF } from './math_1m_f2_mcq_tf';
export { MATH_2M_F1_MCQ_TF } from './math_2m_f1_mcq_tf';
export { MATH_2M_F2_MCQ_TF } from './math_2m_f2_mcq_tf';
export { MATH_3M_F1_MCQ_TF } from './math_3m_f1_mcq_tf';
export { MATH_3M_F2_MCQ_TF } from './math_3m_f2_mcq_tf';
export { SCIENCE_1M_F1_MCQ_TF } from './science_1m_f1_mcq_tf';
export { SCIENCE_1M_F2_MCQ_TF } from './science_1m_f2_mcq_tf';
export { SCIENCE_2M_F1_MCQ_TF } from './science_2m_f1_mcq_tf';
export { SCIENCE_2M_F2_MCQ_TF } from './science_2m_f2_mcq_tf';
export { SCIENCE_3M_F1_MCQ_TF } from './science_3m_f1_mcq_tf';
export { SCIENCE_3M_F2_MCQ_TF } from './science_3m_f2_mcq_tf';
export { LUGHATI_1M_F1_MCQ_TF } from './lughati_1m_f1_mcq_tf';
export { LUGHATI_1M_F2_MCQ_TF } from './lughati_1m_f2_mcq_tf';
export { LUGHATI_2M_F1_MCQ_TF } from './lughati_2m_f1_mcq_tf';
export { LUGHATI_2M_F2_MCQ_TF } from './lughati_2m_f2_mcq_tf';
export { LUGHATI_3M_F1_MCQ_TF } from './lughati_3m_f1_mcq_tf';
export { LUGHATI_3M_F2_MCQ_TF } from './lughati_3m_f2_mcq_tf';
export { ENGLISH_1M_F1_MCQ_TF } from './english_1m_f1_mcq_tf';
export { ENGLISH_1M_F2_MCQ_TF } from './english_1m_f2_mcq_tf';
export { ENGLISH_2M_F1_MCQ_TF } from './english_2m_f1_mcq_tf';
export { ENGLISH_2M_F2_MCQ_TF } from './english_2m_f2_mcq_tf';
export { ENGLISH_3M_F1_MCQ_TF } from './english_3m_f1_mcq_tf';
export { ENGLISH_3M_F2_MCQ_TF } from './english_3m_f2_mcq_tf';
export { SOCIAL_1M_F1_AR } from './social_1m_f1_ar';
export { SOCIAL_1M_F2_AR } from './social_1m_f2_ar';
export { SOCIAL_2M_F1_AR } from './social_2m_f1_ar';
export { SOCIAL_2M_F2_AR } from './social_2m_f2_ar';
export { SOCIAL_3M_F1_AR } from './social_3m_f1_ar';
export { SOCIAL_3M_F2_AR } from './social_3m_f2_ar';
export { DIGITAL_1M_F1_AR } from './digital_1m_f1_ar';
export { DIGITAL_1M_F2_AR } from './digital_1m_f2_ar';
export { DIGITAL_2M_F1_AR } from './digital_2m_f1_ar';
export { DIGITAL_2M_F2_AR } from './digital_2m_f2_ar';
export { DIGITAL_3M_F1_AR } from './digital_3m_f1_ar';
export { DIGITAL_3M_F2_AR } from './digital_3m_f2_ar';
export { MATH_3IB_F1_AR } from './math_3ib_f1_ar';
export { MATH_3IB_F2_AR } from './math_3ib_f2_ar';
export { LUGHATI_3IB_F1_AR } from './lughati_3ib_f1_ar';
export { LUGHATI_3IB_F2_AR } from './lughati_3ib_f2_ar';

