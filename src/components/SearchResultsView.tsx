import React from 'react';
import { FiArrowUpRight, FiX } from 'react-icons/fi';
import type { StudyState, VocabStatus } from '../types/toeic';
import type { SearchResults } from '../utils/studyLogic';
import { getTermIpa } from '../utils/ipaLookup';
import { AudioButton } from './AudioButton';

interface SearchResultsViewProps {
  query: string;
  results: SearchResults;
  state: StudyState;
  onClear: () => void;
  onOpenQuestion: (id: number) => void;
  onOpenVocabSheet: (sheet: number) => void;
  onSetVocabStatus: (id: string, next: VocabStatus | null) => void;
}

export const SearchResultsView: React.FC<SearchResultsViewProps> = ({
  query,
  results,
  state,
  onClear,
  onOpenQuestion,
  onOpenVocabSheet,
  onSetVocabStatus,
}) => {
  const shownQuestions = results.questions.slice(0, 20);
  const shownVocab = results.vocab.slice(0, 60);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13.5px] text-[#cbb9ac] tabular-nums">
          <span className="font-mono font-medium text-[#faf3ec]">{results.total}</span> matches for{' '}
          <span className="font-medium text-[#ffb86c]">&ldquo;{query}&rdquo;</span>
          <span className="ml-2 text-[#9c8b80]">
            · {results.questions.length} questions · {results.vocab.length} vocab terms
          </span>
        </p>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#ffe8d6]/14 px-3 py-1.5 text-[12px] font-medium text-[#e8d5c4] hover:border-[#ffb86c]/45 hover:text-white"
        >
          <FiX className="h-3.5 w-3.5" />
          Clear search
        </button>
      </div>

      {results.total === 0 ? (
        <section className="workspace-glass rounded-[24px] px-6 py-16 text-center">
          <p className="text-[15px] font-medium text-[#faf2ea]">No matches found.</p>
          <p className="mt-1 text-[13px] text-[#a9988c]">
            Try searching an English term, Vietnamese meaning, question number (e.g. Q144), or sheet (e.g. S9, S11).
          </p>
          <button
            type="button"
            onClick={onClear}
            className="mt-4 rounded-xl border border-[#ffb86c]/40 bg-[#ff8a3d]/18 px-4 py-2 text-[12.5px] font-medium text-[#fff4ea] hover:bg-[#ff8a3d]/28"
          >
            Return to workspace
          </button>
        </section>
      ) : (
        <>
          {shownQuestions.length > 0 && (
            <section className="workspace-glass divide-y divide-[#ffe8d6]/10 rounded-[24px]">
              <div className="px-6 py-3.5 text-[12.5px] font-semibold text-[#faf2ea] tabular-nums">
                Reading Questions ({results.questions.length})
              </div>
              {shownQuestions.map((q) => (
                <div
                  key={q.id}
                  className="flex flex-wrap items-start justify-between gap-4 px-6 py-3.5 hover:bg-[#ffe8d6]/[0.02]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[12px] text-[#a9988c]">
                      <span className="font-mono text-[#ffb86c] tabular-nums">Q{q.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>Part {q.part}</span>
                      <span aria-hidden="true">·</span>
                      <span>{q.category}</span>
                    </div>
                    <p className="mt-1 text-[13.5px] text-[#f5ece4]">{q.prompt}</p>
                    <p className="mt-0.5 text-[12px] text-[#a9988c]">{q.translation}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenQuestion(q.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#ffe8d6]/14 px-3 py-1.5 text-[12px] font-medium text-[#e8d5c4] hover:border-[#ffb86c]/45 hover:text-white shrink-0"
                  >
                    Open
                    <FiArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </section>
          )}

          {shownVocab.length > 0 && (
            <section className="workspace-glass divide-y divide-[#ffe8d6]/10 rounded-[24px]">
              <div className="flex items-center justify-between px-6 py-3.5 text-[12.5px] font-semibold text-[#faf2ea] tabular-nums">
                <span>Vocabulary ({results.vocab.length})</span>
                {results.vocab.length > shownVocab.length && (
                  <span className="text-[11.5px] font-normal text-[#9c8b80]">
                    Showing first {shownVocab.length}
                  </span>
                )}
              </div>
              {shownVocab.map((item) => {
                const st = state.vocabStatus[item.id];
                const custom = state.customBlankTerms[item.id];
                const spokenTerm = item.isBlank ? custom ?? '' : item.term;
                const ipa = state.preferences.showIpa && spokenTerm ? getTermIpa(spokenTerm) : null;
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 hover:bg-[#ffe8d6]/[0.02]"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      {spokenTerm ? (
                        <AudioButton
                          text={spokenTerm}
                          keyId={`search-${item.id}`}
                          size="xs"
                          className="mt-0.5"
                        />
                      ) : (
                        <span className="h-6 w-6 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div>
                          <span className="mr-2 font-mono text-[11.5px] text-[#9c8b80] tabular-nums">
                            {item.group === 'part1'
                              ? `P1·${item.sourceNumber}`
                              : `S${item.sheet}·${String(item.index).padStart(2, '0')}`}
                          </span>
                          <span className="text-[14px] font-medium text-[#faf3ec]">
                            {item.isBlank ? custom || '[Trống]' : item.term}
                          </span>
                          <span className="ml-2 text-[13px] text-[#cbb9ac]">— {item.meaning}</span>
                        </div>
                        {ipa && (
                          <p className="mt-0.5 font-mono text-[11px] leading-snug text-[#cfa98c]/90">
                            {ipa}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSetVocabStatus(item.id, 'known')}
                        aria-pressed={st === 'known'}
                        className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                          st === 'known'
                            ? 'border-[#3de0d6]/55 bg-[#3de0d6]/14 text-[#b3f6f1]'
                            : 'border-[#ffe8d6]/12 text-[#a9988c] hover:text-white'
                        }`}
                      >
                        Known
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetVocabStatus(item.id, 'review')}
                        aria-pressed={st === 'review'}
                        className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                          st === 'review'
                            ? 'border-[#ff8a3d]/60 bg-[#ff8a3d]/20 text-[#ffd9b3]'
                            : 'border-[#ffe8d6]/12 text-[#a9988c] hover:text-white'
                        }`}
                      >
                        Review
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenVocabSheet(item.sheet)}
                        className="ml-1 inline-flex items-center gap-0.5 text-[12px] text-[#cbb9ac] hover:text-[#ffb86c]"
                      >
                        Sheet {item.sheet}
                        <FiArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>
          )}
        </>
      )}
    </div>
  );
};
