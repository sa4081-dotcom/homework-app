import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  RefreshCw,
  Edit3,
  Eye,
  X,
  ListChecks,
} from 'lucide-react';
import { Question } from '../types';
import { getOptionLetterArabic, toAr } from '../lib/arabic';
import {
  createRuleMcqQuestion,
  createRuleTrueFalseQuestion,
  generateRuleQuestionPack,
  GeneratedRulePack,
  ParsedSentence,
  pickDistractorsFromLesson,
  splitIntoSentences,
} from '../lib/ruleQuestionGenerator';

export function RuleQuestionPanel({
  lessonText,
  onChangeLessonText,
  onAddQuestions,
  onNotify,
}: {
  lessonText: string;
  onChangeLessonText: (next: string) => void;
  onAddQuestions: (items: Question[]) => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [editMode, setEditMode] = useState(false);
  const [selected, setSelected] = useState<{
    sentence: ParsedSentence;
    tokenIndex: number;
  } | null>(null);
  const [pack, setPack] = useState<GeneratedRulePack | null>(null);
  const [tfVariant, setTfVariant] = useState<'true' | 'false'>('true');
  const [selectedForBulk, setSelectedForBulk] = useState({
    fillBlank: true,
    mcq: true,
    trueFalse: true,
  });

  const sentences = useMemo(() => splitIntoSentences(lessonText), [lessonText]);

  const handleTapWord = (sentence: ParsedSentence, tokenIndex: number) => {
    const token = sentence.tokens[tokenIndex];
    if (!token || !token.selectable) return;
    const generated = generateRuleQuestionPack(
      sentence,
      tokenIndex,
      lessonText,
      tfVariant
    );
    setSelected({ sentence, tokenIndex });
    setPack(generated);
  };

  const handleReshuffleMcq = () => {
    if (!selected || !pack) return;
    const nextMcq = createRuleMcqQuestion(
      selected.sentence,
      selected.tokenIndex,
      lessonText
    );
    setPack({ ...pack, mcq: nextMcq });
  };

  const handleSwitchTfVariant = (variant: 'true' | 'false') => {
    setTfVariant(variant);
    if (!pack) return;
    setPack({
      ...pack,
      trueFalse: variant === 'true' ? pack.trueVariant : pack.falseVariant,
    });
  };

  const handleSwapFalseWord = () => {
    if (!selected || !pack) return;
    const candidates = pickDistractorsFromLesson(pack.answerWord, lessonText, 8).filter(
      (w) => w !== pack.swappedWord
    );
    const nextSwap =
      candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : pack.swappedWord;
    const nextFalse = createRuleTrueFalseQuestion(
      selected.sentence,
      selected.tokenIndex,
      lessonText,
      'false',
      nextSwap
    );
    setTfVariant('false');
    setPack({
      ...pack,
      swappedWord: nextSwap,
      falseVariant: nextFalse,
      trueFalse: nextFalse,
    });
  };

  const addSingle = (q: Question, label: string) => {
    onAddQuestions([{ ...q }]);
    onNotify(`تمت إضافة سؤال "${label}" بنجاح.`, 'success');
  };

  const addSelectedPack = () => {
    if (!pack) return;
    const batch: Question[] = [];
    if (selectedForBulk.fillBlank) batch.push(pack.fillBlank);
    if (selectedForBulk.mcq) batch.push(pack.mcq);
    if (selectedForBulk.trueFalse) batch.push(pack.trueFalse);
    if (batch.length === 0) {
      onNotify('اختر نوع سؤال واحداً على الأقل.', 'info');
      return;
    }
    onAddQuestions(batch);
    onNotify(`تمت إضافة ${toAr(batch.length)} أسئلة من الكلمة "${pack.answerWord}".`, 'success');
    setSelected(null);
    setPack(null);
  };

  return (
    <div className="space-y-4 pt-2 border-t border-slate-100">
      {/* Header + Edit / Tap mode switch */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-base font-extrabold text-slate-900">
            نص الدرس — اضغط على أي كلمة أو رقم لتوليد الأسئلة
          </h4>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            بدون ذكاء اصطناعي أو مفتاح: اختر كلمة فتتولد ٣ صيغ فوراً (أكمل الفراغ، اختيار متعدد، صح أو خطأ).
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditMode((prev) => !prev);
            setSelected(null);
            setPack(null);
          }}
          className="inline-flex items-center gap-1.5 min-h-[42px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-bold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
        >
          {editMode ? (
            <>
              <Eye className="h-4 w-4 text-blue-700" />
              <span>وضع اختيار الكلمات</span>
            </>
          ) : (
            <>
              <Edit3 className="h-4 w-4 text-slate-600" />
              <span>تعديل أو لصق النص</span>
            </>
          )}
        </button>
      </div>

      {/* Edit / Manual Paste Textarea */}
      {editMode || sentences.length === 0 ? (
        <div className="space-y-2.5">
          <textarea
            rows={7}
            dir="auto"
            value={lessonText}
            onChange={(e) => {
              onChangeLessonText(e.target.value);
              if (selected) {
                setSelected(null);
                setPack(null);
              }
            }}
            placeholder={
              'الصق هنا نص الدرس يدوياً أو استخدم زر "قراءة النص من الصور" أعلاه...\nمثال:\nتدور الأرض حول الشمس كل ٣٦٥ يوماً.\nيتنفس الإنسان الأكسجين من الهواء.'
            }
            className="w-full rounded-2xl border border-slate-300 bg-slate-50 p-4 text-base text-slate-900 leading-relaxed focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
          {editMode && sentences.length > 0 && (
            <button
              type="button"
              onClick={() => setEditMode(false)}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] rounded-xl bg-blue-700 px-5 text-sm sm:text-base font-bold text-white hover:bg-blue-800"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>اعتماد النص والبدء باختيار الكلمات ({toAr(sentences.length)} جمل)</span>
            </button>
          )}
        </div>
      ) : (
        /* Interactive Tappable Sentences View */
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3 max-h-[420px] overflow-y-auto">
          {sentences.map((sentence, sIdx) => {
            const isActiveSentence = selected?.sentence.id === sentence.id;
            return (
              <div
                key={sentence.id}
                className={`rounded-xl border p-3 sm:p-3.5 transition-colors ${
                  isActiveSentence
                    ? 'border-blue-300 bg-white shadow-xs'
                    : 'border-slate-200 bg-white/90'
                }`}
              >
                <div className="text-xs font-bold text-slate-400 mb-2 tabular-nums">
                  جملة {toAr(sIdx + 1)}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 leading-loose">
                  {sentence.tokens.map((token, tIdx) => {
                    const isPicked =
                      isActiveSentence && selected?.tokenIndex === tIdx;
                    if (!token.selectable) {
                      return (
                        <span
                          key={token.id}
                          className="text-base sm:text-lg text-slate-500 px-0.5"
                        >
                          {token.raw}
                        </span>
                      );
                    }
                    return (
                      <button
                        key={token.id}
                        type="button"
                        onClick={() => handleTapWord(sentence, tIdx)}
                        className={`min-h-[38px] px-2.5 py-1 rounded-lg text-base sm:text-lg font-semibold border transition-all active:scale-95 ${
                          isPicked
                            ? 'bg-blue-700 text-white border-blue-700 shadow-xs'
                            : token.isNumber
                            ? 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                            : 'bg-slate-50 text-slate-900 border-slate-200 hover:border-blue-400 hover:bg-blue-50'
                        }`}
                      >
                        {token.raw}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Auto-generated 3-question preview card for selected word */}
      {selected && pack && !editMode && (
        <div className="rounded-2xl border-2 border-blue-600 bg-blue-50/40 p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-blue-700">
                الإجابة المختارة من الجملة
              </div>
              <div className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
                «{pack.answerWord}»
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                setPack(null);
              }}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-white"
              aria-label="إغلاق المعاينة"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-3">
            {/* 1. Fill Blank Preview */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedForBulk.fillBlank}
                    onChange={(e) =>
                      setSelectedForBulk((p) => ({ ...p, fillBlank: e.target.checked }))
                    }
                    className="h-4 w-4 accent-blue-700"
                  />
                  <span>١. أكمل الفراغ</span>
                </label>
                <button
                  type="button"
                  onClick={() => addSingle(pack.fillBlank, 'أكمل الفراغ')}
                  className="inline-flex items-center gap-1 min-h-[36px] rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-800 hover:bg-blue-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>إضافة هذا فقط</span>
                </button>
              </div>
              <p className="text-sm sm:text-base font-semibold text-slate-800 leading-relaxed">
                {pack.fillBlank.text}
              </p>
              <div className="text-xs sm:text-sm font-bold text-emerald-700">
                الإجابة الصحيحة: {pack.fillBlank.answerText}
              </div>
            </div>

            {/* 2. MCQ Preview */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedForBulk.mcq}
                    onChange={(e) =>
                      setSelectedForBulk((p) => ({ ...p, mcq: e.target.checked }))
                    }
                    className="h-4 w-4 accent-blue-700"
                  />
                  <span>٢. اختيار من متعدد (من كلمات الدرس)</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleReshuffleMcq}
                    className="inline-flex items-center gap-1 min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>تغيير الخيارات</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addSingle(pack.mcq, 'اختيار من متعدد')}
                    className="inline-flex items-center gap-1 min-h-[36px] rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-800 hover:bg-blue-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>إضافة هذا فقط</span>
                  </button>
                </div>
              </div>
              <p className="text-sm sm:text-base font-semibold text-slate-800 leading-relaxed">
                {pack.mcq.text}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {pack.mcq.options.map((opt, idx) => {
                  const isCorrect = idx === pack.mcq.correctIndex;
                  return (
                    <div
                      key={idx}
                      className={`rounded-lg border px-2.5 py-2 text-xs sm:text-sm font-bold flex items-center gap-1.5 ${
                        isCorrect
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="shrink-0">
                        {isCorrect ? '✓' : getOptionLetterArabic(idx)}
                      </span>
                      <span className="truncate">{opt}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. True / False Preview */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedForBulk.trueFalse}
                    onChange={(e) =>
                      setSelectedForBulk((p) => ({ ...p, trueFalse: e.target.checked }))
                    }
                    className="h-4 w-4 accent-blue-700"
                  />
                  <span>٣. صح أو خطأ</span>
                </label>
                <div className="flex items-center gap-1.5">
                  {tfVariant === 'false' && (
                    <button
                      type="button"
                      onClick={handleSwapFalseWord}
                      className="inline-flex items-center gap-1 min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>تبديل الكلمة</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => addSingle(pack.trueFalse, 'صح أو خطأ')}
                    className="inline-flex items-center gap-1 min-h-[36px] rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-800 hover:bg-blue-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>إضافة هذا فقط</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSwitchTfVariant('true')}
                  className={`min-h-[40px] rounded-lg border text-xs sm:text-sm font-bold transition-colors ${
                    tfVariant === 'true'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  الجملة كما هي (صح)
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchTfVariant('false')}
                  className={`min-h-[40px] rounded-lg border text-xs sm:text-sm font-bold transition-colors ${
                    tfVariant === 'false'
                      ? 'border-red-500 bg-red-50 text-red-900'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  استبدال كلمة (خطأ)
                </button>
              </div>

              <p className="text-sm sm:text-base font-semibold text-slate-800 leading-relaxed">
                {pack.trueFalse.text}
              </p>
              <div
                className={`text-xs sm:text-sm font-bold ${
                  pack.trueFalse.correctIndex === 0
                    ? 'text-emerald-700'
                    : 'text-red-700'
                }`}
              >
                الإجابة الصحيحة:{' '}
                {pack.trueFalse.correctIndex === 0 ? 'صح' : 'خطأ'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={addSelectedPack}
            className="w-full min-h-[50px] rounded-xl bg-blue-700 text-white text-base font-bold hover:bg-blue-800 transition-colors flex items-center justify-center gap-2 shadow-xs"
          >
            <ListChecks className="h-5 w-5" />
            <span>
              إضافة الأسئلة المحددة للواجب (
              {toAr(
                (selectedForBulk.fillBlank ? 1 : 0) +
                  (selectedForBulk.mcq ? 1 : 0) +
                  (selectedForBulk.trueFalse ? 1 : 0)
              )}
              )
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
