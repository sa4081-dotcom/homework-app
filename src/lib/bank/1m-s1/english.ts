import { buildLessonItems, buildReviewItems } from '../builder';
import { CurriculumBankItem } from '../types';

const SUBJECT = 'اللغة الإنجليزية (Get Ready 1)';

const lessons: CurriculumBankItem[] = [
  ...buildLessonItems('1m', 1, SUBJECT, {
    unit: 'Unit 1: Hello & Introductions',
    lesson: 'Greetings & Verb to be (am / is / are)',
    text: 'We use greetings like "Hello", "Good morning", "How are you?" and introduce ourselves with "My name is..." or "I am...". With verb to be: use (am) with I, (is) with He / She / It, and (are) with You / We / They.',
    means:
      'Hello: مرحباً | Good morning: صباح الخير | My name is: اسمي هو | Nice to meet you: سررت بلقائك | Student: طالب | Teacher: معلم | Friend: صديق | Country: بلد.',
    summary:
      '١) استخدم (I am) للحديث عن نفسك.\n٢) استخدم (He/She/It is) للمفرد الغائب.\n٣) استخدم (You/We/They are) للمخاطب والجمع.',
    mcq: [
      {
        q: 'Choose the correct word: "My name ___ Khalid."',
        opts: ['am', 'is', 'are', 'be'],
        ans: 1,
      },
      {
        q: 'Vocabulary — What is the Arabic meaning of "Nice to meet you"?',
        opts: ['وداعاً', 'سررت بلقائك', 'كم عمرك؟', 'أين تسكن؟'],
        ans: 1,
      },
      {
        q: 'Choose the right pronoun: "___ are good students."',
        opts: ['He', 'She', 'It', 'They'],
        ans: 3,
      },
      {
        q: 'What is the polite reply to "How are you?"',
        opts: ['I am fine, thank you.', 'Good night.', 'My pen.', 'Open the door.'],
        ans: 0,
      },
    ],
    tf: [
      {
        q: 'We say "I is a student in Grade 7."',
        isTrue: false,
        correction: 'The correct sentence is: "I am a student in Grade 7."',
      },
      {
        q: '"Good morning" is used as a greeting in the morning.',
        isTrue: true,
        correction: 'Correct — means صباح الخير.',
      },
      {
        q: 'We use "is" with the pronoun "we".',
        isTrue: false,
        correction: 'We use "are" with "we": "We are friends."',
      },
    ],
    essay: [
      {
        q: 'Write 3 simple English sentences to introduce yourself (name, age, country).',
        modelAnswer:
          'Hello! My name is Ahmed. I am 13 years old. I am from Saudi Arabia.',
      },
      {
        q: 'Translate these vocabulary words into Arabic: (Teacher, Friend, Country, Good afternoon).',
        modelAnswer:
          'Teacher: معلم | Friend: صديق | Country: بلد | Good afternoon: مساء الخير (بعد الظهر).',
      },
    ],
    scenario: {
      q: 'You meet a new classmate named Omar on the first day of school. Write a short 4-line dialogue greeting him and asking his name and how he is.',
      modelAnswer:
        'You: Hello! What is your name?\nOmar: Hi! My name is Omar.\nYou: Nice to meet you, Omar. How are you?\nOmar: I am fine, thank you. Nice to meet you too!',
    },
  }),
  ...buildLessonItems('1m', 1, SUBJECT, {
    unit: 'Unit 2: School & Classroom Objects',
    lesson: 'Articles (a / an) & Classroom Vocabulary',
    text: 'We use (a) before singular nouns that start with a consonant sound (a book, a pen, a desk). We use (an) before singular nouns that start with a vowel sound: a, e, i, o, u (an apple, an eraser, an orange). For plurals we usually add -s (books, pencils).',
    means:
      'Book: كتاب | Notebook: دفتر | Pen: قلم حبر | Pencil: قلم رصاص | Eraser: ممحاة | Board: سبورة | Chair: كرسي | Desk: طاولة دراسية | Bag: حقيبة.',
    summary:
      '١) استخدم (an) قبل المفرد الذي يبدأ بحرف علة (a, e, i, o, u).\n٢) استخدم (a) قبل المفرد الذي يبدأ بحرف ساكن.\n٣) نضيف (-s) عادة لجمع الأسماء المفردة.',
    mcq: [
      {
        q: 'Choose the correct article: "It is ___ eraser."',
        opts: ['a', 'an', 'are', 'is'],
        ans: 1,
      },
      {
        q: 'Vocabulary — Which word means "دفتر"?',
        opts: ['Board', 'Chair', 'Notebook', 'Bag'],
        ans: 2,
      },
      {
        q: 'Choose the correct plural: "Three ___"',
        opts: ['pencil', 'pencils', 'a pencil', 'an pencil'],
        ans: 1,
      },
      {
        q: '"This is ___ blue pen."',
        opts: ['an', 'a', 'are', 'am'],
        ans: 1,
      },
    ],
    tf: [
      {
        q: 'We say "an book" because book is singular.',
        isTrue: false,
        correction: 'We say "a book" because "b" is a consonant sound.',
      },
      {
        q: '"Open your book" is a common classroom instruction.',
        isTrue: true,
        correction: 'Correct — means افتح كتابك.',
      },
      {
        q: 'The English word "Eraser" means سبورة.',
        isTrue: false,
        correction: '"Eraser" means ممحاة. "Board" means سبورة.',
      },
    ],
    essay: [
      {
        q: 'List 5 objects you carry inside your school bag in English with their Arabic meanings.',
        modelAnswer:
          'Book (كتاب), Notebook (دفتر), Pen (قلم حبر), Pencil (قلم رصاص), Eraser (ممحاة).',
      },
      {
        q: 'Explain when to use "a" and when to use "an" with two examples for each.',
        modelAnswer:
          'Use "a" before consonant sounds: a desk, a bag. Use "an" before vowel sounds (a,e,i,o,u): an apple, an umbrella.',
      },
    ],
    scenario: {
      q: 'Your friend asks: "What is in your pencil case?" Answer in English using complete sentences with (a / an) and plural (-s).',
      modelAnswer:
        'In my pencil case, I have a blue pen, an eraser, two pencils, and a ruler.',
    },
  }),
  ...buildLessonItems('1m', 1, SUBJECT, {
    unit: 'Unit 3: My Family & Home',
    lesson: 'Family Members & Possessive Adjectives (my / his / her)',
    text: 'We use possessive adjectives to show who owns something or who belongs to a family: "my" (for I), "your" (for you), "his" (for he/boy), "her" (for she/girl), "our" (for we), and "their" (for they). Example: "This is my father. His name is Saeed."',
    means:
      'Father: أب | Mother: أم | Brother: أخ | Sister: أخت | Grandfather: جد | Grandmother: جدة | Family: عائلة | House: منزل | Kitchen: مطبخ | Bedroom: غرفة نوم.',
    summary:
      '١) نستخدم (his) للمذكر و(her) للمؤنث.\n٢) نستخدم (my) للتعبير عن الملكية الشخصية.\n٣) تذكّر مفردات العائلة وغرف المنزل للتعريف بأسرتك بوضوح.',
    mcq: [
      {
        q: '"This is my sister. ___ name is Noura."',
        opts: ['His', 'Her', 'My', 'Their'],
        ans: 1,
      },
      {
        q: 'Vocabulary — What does "Grandfather" mean in Arabic?',
        opts: ['عم', 'أخ', 'جد', 'خال'],
        ans: 2,
      },
      {
        q: '"I love ___ family very much."',
        opts: ['my', 'his', 'her', 'its'],
        ans: 0,
      },
      {
        q: 'Where do we cook food at home?',
        opts: ['Bedroom', 'Kitchen', 'Bathroom', 'Garden'],
        ans: 1,
      },
    ],
    tf: [
      {
        q: 'We use "her" when talking about a boy or a man.',
        isTrue: false,
        correction: 'We use "his" for a boy/man, and "her" for a girl/woman.',
      },
      {
        q: '"Brother" and "Sister" are family members.',
        isTrue: true,
        correction: 'Correct — أخ وأخت.',
      },
      {
        q: '"Bedroom" means غرفة الجلوس.',
        isTrue: false,
        correction: '"Bedroom" means غرفة النوم.',
      },
    ],
    essay: [
      {
        q: 'Write 3 sentences describing your family using (my, his, her).',
        modelAnswer:
          'I live with my family. My father is kind; his name is Abdullah. My mother is a teacher; her name is Fatimah.',
      },
      {
        q: 'Match the English words to Arabic: (Mother, House, Kitchen, Brother).',
        modelAnswer:
          'Mother: أم | House: منزل | Kitchen: مطبخ | Brother: أخ.',
      },
    ],
    scenario: {
      q: 'Show a photo of your family to an English-speaking visitor and write 3 short lines introducing your father, mother, and brother.',
      modelAnswer:
        'Look at this photo. This is my father; his name is Fahad. This is my mother, and this is my brother Ali.',
    },
  }),
];

const review: CurriculumBankItem[] = buildReviewItems(
  '1m',
  1,
  SUBJECT,
  {
    text: 'Comprehensive review of Get Ready 1 (Grade 1 Middle, Semester 1): Greetings, verb to be, a/an, plurals, classroom objects, family & possessive adjectives.',
    means: 'am/is/are | a/an | my/his/her | Greetings | Classroom | Family.',
    summary: '٢٠ سؤالاً شاملاً باللغة الإنجليزية مع مفتاح الإجابة والترجمة للمعلم.',
  },
  [
    { type: 'mcq', q: '"I ___ from Riyadh."', opts: ['is', 'are', 'am', 'be'], ans: 2, answerText: 'am — مع الضمير I نستخدم am' },
    { type: 'mcq', q: '"She ___ my teacher."', opts: ['am', 'is', 'are', 'an'], ans: 1, answerText: 'is' },
    { type: 'mcq', q: '"We ___ happy today."', opts: ['am', 'is', 'are', 'a'], ans: 2, answerText: 'are' },
    { type: 'mcq', q: '"It is ___ apple."', opts: ['a', 'an', 'is', 'are'], ans: 1, answerText: 'an — قبل حرف العلة a' },
    { type: 'mcq', q: '"He has ___ notebook."', opts: ['a', 'an', 'are', 'am'], ans: 0, answerText: 'a' },
    { type: 'mcq', q: 'Vocabulary — "Library" means:', opts: ['مكتبة', 'مطبخ', 'شارع', 'حقيبة'], ans: 0, answerText: 'مكتبة' },
    { type: 'mcq', q: '"This is my brother. ___ bag is green."', opts: ['Her', 'His', 'My', 'Our'], ans: 1, answerText: 'His — للمذكر' },
    { type: 'mcq', q: 'Plural of "book":', opts: ['bookes', 'books', 'a book', 'booking'], ans: 1, answerText: 'books' },
    { type: 'tf', q: 'We use "an" before consonant sounds.', isTrue: false, answerText: 'We use "a" before consonant sounds, and "an" before vowel sounds.' },
    { type: 'tf', q: '"Good night" is used when going to sleep.', isTrue: true, answerText: 'تصبح على خير.' },
    { type: 'tf', q: '"Grandmother" means أخت.', isTrue: false, answerText: '"Grandmother" means جدة.' },
    { type: 'tf', q: '"They are students." is grammatically correct.', isTrue: true, answerText: 'Correct.' },
    { type: 'tf', q: 'We use "her" to refer to a father.', isTrue: false, answerText: 'We use "his" for a father/male.' },
    { type: 'tf', q: '"Pencil" means قلم رصاص.', isTrue: true, answerText: 'Correct.' },
    { type: 'essay', q: 'Write the 5 English vowel letters.', answerText: 'a, e, i, o, u.' },
    { type: 'essay', q: 'Write the correct verb to be next to each pronoun: (I, He, They, You).', answerText: 'I am, He is, They are, You are.' },
    { type: 'essay', q: 'Translate into English: «مرحباً، اسمي علي، أنا طالب».', answerText: 'Hello, my name is Ali. I am a student.' },
    { type: 'essay', q: 'List 4 rooms in a house in English.', answerText: 'Kitchen, Bedroom, Bathroom, Living room.' },
    { type: 'scenario', q: 'You want to borrow a pen from your classmate. Write a polite question in English.', answerText: 'Can I borrow a pen, please? / Excuse me, do you have a pen?' },
    { type: 'scenario', q: 'Correct the 3 mistakes in this short note: "Hello! I is Sara. This is an book. My father, her name is Omar."', answerText: '"Hello! I am Sara. This is a book. My father, his name is Omar."' },
  ]
);

export const ENGLISH_1M_S1: CurriculumBankItem[] = [...lessons, ...review];
