import { CurriculumBankItem } from './types';
import { ISLAMIC_1M_F1_MCQ_TF } from './islamic_1m_f1_mcq_tf';
import { ISLAMIC_1M_F2_MCQ_TF } from './islamic_1m_f2_mcq_tf';
import { ISLAMIC_2M_F1_MCQ_TF } from './islamic_2m_f1_mcq_tf';
import { ISLAMIC_2M_F2_MCQ_TF } from './islamic_2m_f2_mcq_tf';
import { ISLAMIC_3M_F1_MCQ_TF } from './islamic_3m_f1_mcq_tf';
import { ISLAMIC_3M_F2_MCQ_TF } from './islamic_3m_f2_mcq_tf';

/**
 * Single JS array BANK built strictly from the attached files:
 * - 1st Middle S1: islamic_1m_f1_mcq_tf.txt (54 lessons, 378 questions)
 * - 1st Middle S2: islamic_1m_f2_mcq_tf.txt (54 lessons, 378 questions)
 * - 2nd Middle S1: islamic_2m_f1_mcq_tf.txt (54 lessons, 378 questions)
 * - 2nd Middle S2: islamic_2m_f2_mcq_tf.txt (54 lessons, 378 questions)
 * - 3rd Middle S1: islamic_3m_f1_mcq_tf.txt (54 lessons, 378 questions)
 * - 3rd Middle S2: islamic_3m_f2_mcq_tf.txt (54 lessons, 378 questions)
 * Total: 324 lessons, 2,268 questions (MCQ & True/False only).
 */
export const BANK: CurriculumBankItem[] = [
  ...ISLAMIC_1M_F1_MCQ_TF,
  ...ISLAMIC_1M_F2_MCQ_TF,
  ...ISLAMIC_2M_F1_MCQ_TF,
  ...ISLAMIC_2M_F2_MCQ_TF,
  ...ISLAMIC_3M_F1_MCQ_TF,
  ...ISLAMIC_3M_F2_MCQ_TF,
];

export * from './types';
export { ISLAMIC_1M_F1_MCQ_TF } from './islamic_1m_f1_mcq_tf';
export { ISLAMIC_1M_F2_MCQ_TF } from './islamic_1m_f2_mcq_tf';
export { ISLAMIC_2M_F1_MCQ_TF } from './islamic_2m_f1_mcq_tf';
export { ISLAMIC_2M_F2_MCQ_TF } from './islamic_2m_f2_mcq_tf';
export { ISLAMIC_3M_F1_MCQ_TF } from './islamic_3m_f1_mcq_tf';
export { ISLAMIC_3M_F2_MCQ_TF } from './islamic_3m_f2_mcq_tf';





