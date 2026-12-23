import { CurriculumBankItem } from '../types';
import { S1_TAWHID_FULL } from './s1-tawhid';
import { S1_TAFSIR_FULL } from './s1-tafsir';
import { S1_HADITH_FULL } from './s1-hadith';
import { S1_FIQH_FULL } from './s1-fiqh';
import { S1_ISLAMIC_REVIEW } from './s1-review';
import { S2_TAWHID_FULL } from './s2-tawhid';
import { S2_TAFSIR_FULL } from './s2-tafsir';
import { S2_HADITH_FULL } from './s2-hadith';
import { S2_FIQH_FULL } from './s2-fiqh';
import { S2_ISLAMIC_REVIEW } from './s2-review';

/**
 * Complete Grade 1st Middle (1m) Islamic Studies Question Bank — Semester 1 & Semester 2
 * Ordered strictly unit by unit, lesson by lesson:
 *   Semester 1: التوحيد (3u/12l) -> التفسير (7u/16l) -> الحديث (4u/13l) -> الفقه (2u/11l) + 20 review
 *   Semester 2: التوحيد (3u/5l)  -> التفسير (4u/11l) -> الحديث (2u/5l)  -> الفقه (6u/11l) + 20 review
 * Total: 31 units, 84 lessons × 10 = 840 lesson questions + 40 review = 880 items.
 */
export const BATCH_1M_ISLAMIC_FULL: CurriculumBankItem[] = [
  // Semester 1
  ...S1_TAWHID_FULL,
  ...S1_TAFSIR_FULL,
  ...S1_HADITH_FULL,
  ...S1_FIQH_FULL,
  ...S1_ISLAMIC_REVIEW,
  // Semester 2
  ...S2_TAWHID_FULL,
  ...S2_TAFSIR_FULL,
  ...S2_HADITH_FULL,
  ...S2_FIQH_FULL,
  ...S2_ISLAMIC_REVIEW,
];
