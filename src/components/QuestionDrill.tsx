import React, { useEffect, useMemo, useState } from 'react';
import {
  FiBookOpen,
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiFlag,
  FiRotateCcw,
  FiX,
} from 'react-icons/fi';
import type { OptionKey, Passage, Question, StudyPreferences } from '../types/toeic';
import { getTermIpa } from '../utils/ipaLookup';
import { AudioButton } from './AudioButton';

interface QuestionDrillProps {
  questions: Question[];
  passages: Passage[];
  answers: Record<number, OptionKey>;
  flaggedQuestions: number[];
  selectedQuestionId: number;
  onSelectQuestion: (id: number) => void;
  onAnswer: (questionId: number, option: OptionKey) => void;
  onClearAnswer: (questionId: number) => void;
  onToggleFlag: (questionId: number) => void;
  preferences: StudyPreferences;
  keyboardActive?: boolean;
}

type DrillFilter = 'all' | 'part5' | 'part6' | 'unanswered' | 'flagged';

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

function renderPromptWithBlank(text: string) {
  const parts = text.split(/(-------(?:\d+\.)?)/g);
  return parts.map((part, idx) => {
    if (/^-------(?:\d+\.)?$/.test(part)) {
      const num = part.match(/\d+/)?.[0];
      const isLeading = idx === 0 || (idx === 1 && parts[0] === '');
      return (
        <span
          key={idx}
          className={`${isLeading ? 'mr-1.5' : 'mx-1'} inline-flex min-w-[64px] items-center justify-center rounded-md border-b-2 border-[#ffb86c]/75 bg-[#ff8a3d]/12 px-2 py-0.5 font-mono text-[13px] font-medium text-[#ffd8b0] tabular-nums`}
        >
          {num ? `[${num}]` : 'blank'}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderPassageParagraph(
  text: string,
  activeId: number,
  answers: Record<number, OptionKey>,
  questionMap: Map<number, Question>,
  onSelectQuestion: (id: number) => void
) {
  const parts = text.split(/(-------\d+\.)/g);
  return parts.map((part, idx) => {
    const match = part.match(/^-------(\d+)\.$/);
    if (!match) return <React.Fragment key={idx}>{part}</React.Fragment>;
    const qId = Number(match[1]);
    const isCurrent = qId === activeId;
    const chosen = answers[qId];
    const q = questionMap.get(qId);
    const isCorrect = chosen && q && chosen === q.answer;
    const isWrong = chosen && q && chosen !== q.answer;
    const filledWord =
      chosen && q && q.category !== 'Sentence Insertion' ? q.options[chosen] : null;

    return (
      <button
        key={idx}
        type="button"
        onClick={() => onSelectQuestion(qId)}
        aria-label={`Jump to blank ${qId}`}
        className={`mx-1 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[12px] transition-colors tabular-nums ${
          isCurrent
            ? 'border-[#ffb86c] bg-[#ff8a3d]/24 text-[#fff3e6]'
            : isCorrect
              ? 'border-[#3de0d6]/55 bg-[#3de0d6]/12 text-[#a8f5ef]'
              : isWrong
                ? 'border-[#f87171]/60 bg-[#f87171]/14 text-[#fecaca]'
                : 'border-[#ffe8d6]/25 bg-white/[0.05] text-[#e8d5c4] hover:border-[#ffb86c]/60'
        }`}
      >
        <span>{qId}</span>
        {filledWord && <span className="font-sans text-[12px] font-medium">{filledWord}</span>}
        {chosen && !filledWord && <span>({chosen})</span>}
      </button>
    );
  });
}

export const QuestionDrill: React.FC<QuestionDrillProps> = ({
  questions,
  passages,
  answers,
  flaggedQuestions,
  selectedQuestionId,
  onSelectQuestion,
  onAnswer,
  onClearAnswer,
  onToggleFlag,
  preferences,
  keyboardActive = true,
}) => {
  const [filter, setFilter] = useState<DrillFilter>('all');
  const [showExplanation, setShowExplanation] = useState<boolean>(false);

  const flaggedSet = useMemo(() => new Set(flaggedQuestions), [flaggedQuestions]);
  const questionMap = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const passageMap = useMemo(() => new Map(passages.map((p) => [p.id, p])), [passages]);

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (filter === 'part5') return q.part === 5;
      if (filter === 'part6') return q.part === 6;
      if (filter === 'unanswered') return !answers[q.id];
      if (filter === 'flagged') return flaggedSet.has(q.id);
      return true;
    });
  }, [questions, filter, answers, flaggedSet]);

  const activeQuestion = useMemo(() => {
    const inFiltered = filteredQuestions.find((q) => q.id === selectedQuestionId);
    if (inFiltered) return inFiltered;
    return filteredQuestions[0] ?? questionMap.get(selectedQuestionId) ?? questions[0];
  }, [filteredQuestions, selectedQuestionId, questionMap, questions]);

  const currentIdx = filteredQuestions.findIndex((q) => q.id === activeQuestion?.id);
  const chosenOption = activeQuestion ? answers[activeQuestion.id] : undefined;
  const isFlagged = activeQuestion ? flaggedSet.has(activeQuestion.id) : false;
  const activePassage = activeQuestion?.passageId
    ? passageMap.get(activeQuestion.passageId)
    : undefined;

  useEffect(() => {
    if (!activeQuestion) return;
    if (chosenOption && preferences.autoShowExplanation) {
      setShowExplanation(true);
    } else if (!chosenOption) {
      setShowExplanation(false);
    }
  }, [activeQuestion?.id, chosenOption, preferences.autoShowExplanation]);

  const goPrev = () => {
    if (currentIdx > 0) {
      onSelectQuestion(filteredQuestions[currentIdx - 1].id);
    }
  };

  const goNext = () => {
    if (currentIdx >= 0 && currentIdx < filteredQuestions.length - 1) {
      onSelectQuestion(filteredQuestions[currentIdx + 1].id);
    }
  };

  useEffect(() => {
    if (!keyboardActive || !preferences.keyboardShortcuts || !activeQuestion) return;

    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 'a' || key === 'b' || key === 'c' || key === 'd') {
        e.preventDefault();
        onAnswer(activeQuestion.id, key.toUpperCase() as OptionKey);
      } else if (key === 'j' || key === 'arrowright') {
        e.preventDefault();
        goNext();
      } else if (key === 'k' || key === 'arrowleft') {
        e.preventDefault();
        goPrev();
      } else if (key === 'e') {
        e.preventDefault();
        setShowExplanation((prev) => !prev);
      } else if (key === 'f') {
        e.preventDefault();
        onToggleFlag(activeQuestion.id);
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  const filterTabs: { id: DrillFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: questions.length },
    { id: 'part5', label: 'Part 5', count: questions.filter((q) => q.part === 5).length },
    { id: 'part6', label: 'Part 6', count: questions.filter((q) => q.part === 6).length },
    {
      id: 'unanswered',
      label: 'Unanswered',
      count: questions.filter((q) => !answers[q.id]).length,
    },
    { id: 'flagged', label: 'Flagged', count: flaggedQuestions.length },
  ];

  return (
    <div className="space-y-5">
      {/* Filter bar + question navigator */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ffe8d6]/10 pb-4">
        <div
          role="tablist"
          aria-label="Filter reading questions"
          className="flex flex-wrap items-center gap-1 rounded-xl bg-[#120b08]/70 p-1 border border-[#ffe8d6]/10"
        >
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setFilter(tab.id);
                }}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-[#e8d5c4]/16 text-[#fff6ee]'
                    : 'text-[#a8968a] hover:text-[#f0e3d8]'
                }`}
              >
                {tab.label} <span className="ml-1 font-mono text-[11px] opacity-75">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-[12px] text-[#a9988c] tabular-nums">
          <span>
            {Object.keys(answers).length} / {questions.length} answered
          </span>
        </div>
      </div>

      {/* Compact numbered jump matrix */}
      {filteredQuestions.length > 0 && (
        <div
          aria-label="Question numbers"
          className="thin-scroll flex flex-wrap gap-1.5"
        >
          {filteredQuestions.map((q) => {
            const isCurrent = activeQuestion?.id === q.id;
            const pick = answers[q.id];
            const isRight = pick && pick === q.answer;
            const isWrong = pick && pick !== q.answer;
            const flagged = flaggedSet.has(q.id);
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => onSelectQuestion(q.id)}
                aria-label={`Question ${q.id}${flagged ? ', flagged' : ''}${
                  isRight ? ', correct' : isWrong ? ', incorrect' : ''
                }`}
                aria-current={isCurrent ? 'true' : undefined}
                className={`relative flex h-7 w-9 items-center justify-center rounded-lg border font-mono text-[11px] transition-colors tabular-nums ${
                  isCurrent
                    ? 'border-[#ffb86c] bg-[#ff8a3d]/24 font-medium text-[#fff6ee]'
                    : isRight
                      ? 'border-[#3de0d6]/30 bg-[#3de0d6]/[0.08] text-[#9deee8] hover:border-[#3de0d6]/55'
                      : isWrong
                        ? 'border-[#f87171]/35 bg-[#f87171]/[0.1] text-[#fca5a5] hover:border-[#f87171]/60'
                        : 'border-[#ffe8d6]/10 bg-[#140c09]/55 text-[#a9988c] hover:border-[#ffe8d6]/25 hover:text-[#f5ece4]'
                }`}
              >
                {q.id}
                {flagged && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-[#ff8a3d]"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {filteredQuestions.length === 0 || !activeQuestion ? (
        <div className="rounded-2xl border border-[#ffe8d6]/10 bg-[#140c09]/45 px-6 py-12 text-center">
          <p className="text-[14px] font-medium text-[#f5ece4]">No questions match this filter.</p>
          <p className="mt-1 text-[13px] text-[#a9988c]">
            Switch back to view all 46 Part 5 &amp; 6 items.
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="mt-4 rounded-xl border border-[#ffb86c]/40 bg-[#ff8a3d]/18 px-4 py-2 text-[12.5px] font-medium text-[#fff3e6] hover:bg-[#ff8a3d]/28"
          >
            Show all questions
          </button>
        </div>
      ) : (
        <div
          className={`grid gap-6 ${
            activePassage ? 'xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] items-start' : 'grid-cols-1'
          }`}
        >
          {/* Part 6 Reading Passage */}
          {activePassage && (
            <article className="rounded-2xl border border-[#ffe8d6]/12 bg-[#140c09]/60 p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#a9988c]">
                <span className="font-mono text-[#e8d5c4] tabular-nums">
                  Q{activePassage.range[0]}–{activePassage.range[1]}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activePassage.kind}</span>
                <span aria-hidden="true">·</span>
                <span>Page {activePassage.page}</span>
              </div>

              <h3 className="mt-2.5 text-[16px] font-semibold tracking-[-0.01em] text-[#faf2ea]">
                {activePassage.title}
              </h3>

              {activePassage.headerLines && (
                <div className="mt-3 space-y-0.5 border-b border-[#ffe8d6]/10 pb-3 font-mono text-[12px] text-[#c7b4a6]">
                  {activePassage.headerLines.map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </div>
              )}

              <div className="mt-3.5 space-y-3 text-[14px] leading-[1.75] text-[#e6d8cc]">
                {activePassage.paragraphs.map((para, i) => (
                  <p key={i}>
                    {renderPassageParagraph(
                      para,
                      activeQuestion.id,
                      answers,
                      questionMap,
                      onSelectQuestion
                    )}
                  </p>
                ))}
              </div>

              {activePassage.signOff && (
                <div className="mt-4 text-[13.5px] leading-relaxed text-[#cbb9ac]">
                  {activePassage.signOff.map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </div>
              )}
            </article>
          )}

          {/* Question & Options Column */}
          <div className="space-y-5">
            {/* Unboxed metadata header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#b5a397]">
                <span className="font-mono font-medium text-[#ffb86c] tabular-nums">
                  Q{activeQuestion.id}
                </span>
                <span aria-hidden="true">·</span>
                <span>Part {activeQuestion.part}</span>
                <span aria-hidden="true">·</span>
                <span>{activeQuestion.category}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">p. {activeQuestion.page}</span>
              </div>

              <div className="flex items-center gap-2">
                {chosenOption && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearAnswer(activeQuestion.id);
                      setShowExplanation(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#ffe8d6]/12 px-2.5 py-1.5 text-[12px] text-[#c7b4a6] transition-colors hover:border-[#ffe8d6]/26 hover:text-white"
                  >
                    <FiRotateCcw className="h-3.5 w-3.5" />
                    Retry
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleFlag(activeQuestion.id)}
                  aria-pressed={isFlagged}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                    isFlagged
                      ? 'border-[#ff8a3d]/55 bg-[#ff8a3d]/18 text-[#ffd9b3]'
                      : 'border-[#ffe8d6]/12 text-[#c7b4a6] hover:border-[#ffe8d6]/26 hover:text-white'
                  }`}
                >
                  <FiFlag className="h-3.5 w-3.5" />
                  {isFlagged ? 'In Inbox' : 'Flag'}
                </button>
              </div>
            </div>

            {/* Prompt */}
            <p className="text-[16px] font-medium leading-[1.65] text-[#faf3ec] max-w-[70ch]">
              {renderPromptWithBlank(activeQuestion.prompt)}
            </p>

            {/* Options A–D */}
            <div className="grid gap-2.5 sm:grid-cols-2">
              {OPTION_KEYS.map((key) => {
                const value = activeQuestion.options[key];
                const isSelected = chosenOption === key;
                const isAnswerKey = activeQuestion.answer === key;
                const revealCorrect = Boolean(chosenOption) && isAnswerKey;
                const revealWrong = isSelected && !isAnswerKey;
                const isLongSentence = activeQuestion.category === 'Sentence Insertion';

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onAnswer(activeQuestion.id, key)}
                    aria-pressed={isSelected}
                    className={`group flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-150 ${
                      isLongSentence ? 'sm:col-span-2' : ''
                    } ${
                      revealCorrect
                        ? 'border-[#3de0d6]/65 bg-[#3de0d6]/[0.11] text-[#e9fbfa]'
                        : revealWrong
                          ? 'border-[#f87171]/65 bg-[#f87171]/[0.12] text-[#fee2e2]'
                          : chosenOption
                            ? 'border-[#ffe8d6]/08 bg-[#140c09]/35 text-[#9c8b80] hover:border-[#ffe8d6]/18 hover:text-[#e6d8cc]'
                            : 'border-[#ffe8d6]/13 bg-[#160e0a]/65 text-[#f2e7dd] hover:border-[#ffb86c]/50 hover:bg-[#23150e]/85'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border font-mono text-[11.5px] font-medium ${
                        revealCorrect
                          ? 'border-[#3de0d6]/70 bg-[#3de0d6]/25 text-[#d7faf7]'
                          : revealWrong
                            ? 'border-[#f87171]/70 bg-[#f87171]/25 text-[#fecaca]'
                            : 'border-[#ffe8d6]/18 bg-white/[0.04] text-[#cbb9ac] group-hover:border-[#ffb86c]/45 group-hover:text-white'
                      }`}
                    >
                      {key}
                    </span>
                    <span className="flex-1 text-[14px] leading-snug">{value}</span>
                    {revealCorrect && (
                      <FiCheck aria-label="Correct answer" className="mt-1 h-4 w-4 shrink-0 text-[#3de0d6]" />
                    )}
                    {revealWrong && (
                      <FiX aria-label="Incorrect choice" className="mt-1 h-4 w-4 shrink-0 text-[#f87171]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Footer controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowExplanation((prev) => !prev)}
                aria-expanded={showExplanation}
                className="inline-flex items-center gap-2 rounded-xl border border-[#ffe8d6]/14 bg-[#160e0a]/60 px-3.5 py-2 text-[12.5px] font-medium text-[#e8d5c4] transition-colors hover:border-[#ffb86c]/40 hover:text-white"
              >
                <FiBookOpen className="h-3.5 w-3.5" />
                {showExplanation ? 'Hide explanation' : 'Show explanation'}
              </button>

              <div className="flex items-center gap-2">
                {chosenOption && (
                  <span
                    className={`mr-2 text-[12.5px] font-medium ${
                      chosenOption === activeQuestion.answer ? 'text-[#3de0d6]' : 'text-[#fca5a5]'
                    }`}
                  >
                    {chosenOption === activeQuestion.answer
                      ? `Correct · (${activeQuestion.answer})`
                      : `Incorrect · Key (${activeQuestion.answer})`}
                  </span>
                )}
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={currentIdx <= 0}
                  aria-label="Previous question"
                  className="inline-flex items-center gap-1 rounded-xl border border-[#ffe8d6]/14 px-3 py-2 text-[12.5px] font-medium text-[#e8d5c4] transition-colors hover:border-[#ffe8d6]/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <FiChevronLeft className="h-4 w-4" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  disabled={currentIdx === -1 || currentIdx >= filteredQuestions.length - 1}
                  aria-label="Next question"
                  className="inline-flex items-center gap-1 rounded-xl border border-[#ffb86c]/40 bg-[#ff8a3d]/18 px-3 py-2 text-[12.5px] font-medium text-[#fff4ea] transition-colors hover:bg-[#ff8a3d]/28 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <FiChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Explanation, Translation & Key Vocab */}
            {showExplanation && (
              <div className="space-y-4 border-t border-[#ffe8d6]/12 pt-4">
                <div>
                  <h4 className="text-[12px] font-semibold text-[#ffb86c]">Explanation</h4>
                  <p className="mt-1 text-[13.5px] leading-[1.65] text-[#ebe0d6]">
                    {activeQuestion.explanation}
                  </p>
                </div>

                {preferences.showTranslationInDrill && (
                  <div>
                    <h4 className="text-[12px] font-semibold text-[#c7b4a6]">Translation</h4>
                    <p className="mt-1 text-[13.5px] leading-[1.6] text-[#d6c6b9]">
                      {activeQuestion.translation}
                    </p>
                  </div>
                )}

                {activeQuestion.vocab.length > 0 && (
                  <div>
                    <h4 className="text-[12px] font-semibold text-[#c7b4a6]">Key vocabulary</h4>
                    <dl className="mt-2 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
                      {activeQuestion.vocab.map((note, idx) => {
                        const ipa = preferences.showIpa ? getTermIpa(note.term) : null;
                        return (
                          <div
                            key={idx}
                            className="flex items-start justify-between gap-2.5 border-b border-[#ffe8d6]/07 py-1.5 text-[13px]"
                          >
                            <dt className="flex min-w-0 items-start gap-2 font-medium text-[#f5ece4]">
                              <AudioButton
                                text={note.term}
                                keyId={`drill-q${activeQuestion.id}-v${idx}`}
                                size="xs"
                                className="mt-0.5"
                              />
                              <div className="min-w-0">
                                <span className="block truncate">{note.term}</span>
                                {ipa && (
                                  <span className="block font-mono text-[10.5px] font-normal leading-snug text-[#cfa98c]/90">
                                    {ipa}
                                  </span>
                                )}
                              </div>
                            </dt>
                            <dd className="shrink-0 pt-0.5 text-right text-[#b5a397]">
                              {note.meaning}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
