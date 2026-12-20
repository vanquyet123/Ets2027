import React, { useMemo, useState } from 'react';
import { FiArrowUpRight, FiCheckCircle, FiInbox } from 'react-icons/fi';
import type { StudyState, ToeicDataset } from '../types/toeic';
import { buildInboxEntries } from '../utils/studyLogic';
import { getTermIpa } from '../utils/ipaLookup';
import { AudioButton } from './AudioButton';

interface InboxViewProps {
  dataset: ToeicDataset;
  state: StudyState;
  onResolveQuestion: (id: number) => void;
  onResolveVocab: (id: string) => void;
  onOpenQuestion: (id: number) => void;
  onOpenVocabSheet: (sheet: number) => void;
}

type InboxFilter = 'all' | 'question' | 'vocab';

export const InboxView: React.FC<InboxViewProps> = ({
  dataset,
  state,
  onResolveQuestion,
  onResolveVocab,
  onOpenQuestion,
  onOpenVocabSheet,
}) => {
  const [filter, setFilter] = useState<InboxFilter>('all');

  const entries = useMemo(() => buildInboxEntries(dataset, state), [dataset, state]);
  const qCount = entries.filter((e) => e.kind === 'question').length;
  const vCount = entries.filter((e) => e.kind === 'vocab').length;

  const visible = entries.filter((e) => (filter === 'all' ? true : e.kind === filter));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter inbox items"
          className="flex items-center gap-1 rounded-xl border border-[#ffe8d6]/12 bg-[#120b08]/75 p-1"
        >
          {(
            [
              { id: 'all', label: 'All', count: entries.length },
              { id: 'question', label: 'Questions', count: qCount },
              { id: 'vocab', label: 'Vocabulary', count: vCount },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap tabular-nums ${
                filter === tab.id
                  ? 'bg-[#e8d5c4]/16 text-white'
                  : 'text-[#a8968a] hover:text-[#f0e3d8]'
              }`}
            >
              {tab.label} <span className="ml-1 font-mono text-[11px] opacity-75">{tab.count}</span>
            </button>
          ))}
        </div>

        <p className="text-[12.5px] text-[#a9988c]">
          Resolving an item removes it from the queue and marks vocabulary as Known.
        </p>
      </div>

      {visible.length === 0 ? (
        <section className="workspace-glass rounded-[24px] px-6 py-16 text-center">
          <FiInbox className="mx-auto h-7 w-7 text-[#9c8b80]" aria-hidden="true" />
          <p className="mt-3 text-[15px] font-medium text-[#faf2ea]">Review queue is clear.</p>
          <p className="mt-1 text-[13px] text-[#a9988c]">
            Flag any question in the drill or mark a vocabulary term for Review to track it here.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenQuestion(101)}
              className="rounded-xl border border-[#ffb86c]/40 bg-[#ff8a3d]/18 px-4 py-2 text-[12.5px] font-medium text-[#fff4ea] hover:bg-[#ff8a3d]/28"
            >
              Open Question Drill
            </button>
            <button
              type="button"
              onClick={() => onOpenVocabSheet(1)}
              className="rounded-xl border border-[#ffe8d6]/14 px-4 py-2 text-[12.5px] font-medium text-[#e8d5c4] hover:border-[#ffe8d6]/30 hover:text-white"
            >
              Browse Vocabulary
            </button>
          </div>
        </section>
      ) : (
        <section className="workspace-glass divide-y divide-[#ffe8d6]/10 rounded-[24px]">
          {visible.map((entry) => {
            if (entry.kind === 'question' && entry.question) {
              const q = entry.question;
              return (
                <div
                  key={entry.key}
                  className="flex flex-wrap items-start justify-between gap-4 px-6 py-4 transition-colors hover:bg-[#ffe8d6]/[0.02]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#a9988c]">
                      <span className="font-mono font-medium text-[#ffb86c] tabular-nums">
                        Q{q.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Part {q.part}</span>
                      <span aria-hidden="true">·</span>
                      <span>{q.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#fca5a5]">{entry.reason}</span>
                    </div>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-[#f5ece4] max-w-[74ch]">
                      {q.prompt}
                    </p>
                    <p className="mt-1 text-[12.5px] text-[#b5a397]">
                      Key: <span className="text-[#3de0d6]">({q.answer}) {q.options[q.answer]}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenQuestion(q.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#ffe8d6]/14 px-3 py-1.5 text-[12px] font-medium text-[#e8d5c4] hover:border-[#ffb86c]/45 hover:text-white"
                    >
                      Open
                      <FiArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveQuestion(q.id)}
                      aria-label={`Resolve question ${q.id}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#3de0d6]/35 bg-[#3de0d6]/10 px-3 py-1.5 text-[12px] font-medium text-[#bdf7f2] hover:bg-[#3de0d6]/20"
                    >
                      <FiCheckCircle className="h-3.5 w-3.5" />
                      Resolve
                    </button>
                  </div>
                </div>
              );
            }

            if (entry.kind === 'vocab' && entry.vocab) {
              const v = entry.vocab;
              const custom = state.customBlankTerms[v.id];
              const spokenTerm = v.isBlank ? custom ?? '' : v.term;
              const ipa = state.preferences.showIpa && spokenTerm ? getTermIpa(spokenTerm) : null;
              return (
                <div
                  key={entry.key}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-[#ffe8d6]/[0.02]"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    {spokenTerm && (
                      <AudioButton
                        text={spokenTerm}
                        keyId={`inbox-${v.id}`}
                        size="sm"
                        className="mt-0.5"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#a9988c]">
                        <span className="font-mono text-[#e8d5c4] tabular-nums">
                          {v.id.toUpperCase()}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{v.group === 'part1' ? 'Part 1 Phrase' : 'Vocabulary'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.reason}</span>
                      </div>
                      <p className="mt-1 text-[15px] font-medium text-[#faf3ec]">
                        {v.isBlank ? custom || '[Trống]' : v.term}{' '}
                        <span className="ml-2 text-[13.5px] font-normal text-[#cbb9ac]">
                          — {v.meaning}
                        </span>
                      </p>
                      {ipa && (
                        <p className="mt-0.5 font-mono text-[11.5px] leading-snug text-[#cfa98c]/90">
                          {ipa}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenVocabSheet(v.sheet)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#ffe8d6]/14 px-3 py-1.5 text-[12px] font-medium text-[#e8d5c4] hover:border-[#ffb86c]/45 hover:text-white"
                    >
                      Sheet {v.sheet}
                      <FiArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveVocab(v.id)}
                      aria-label={`Resolve vocabulary term ${v.term}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#3de0d6]/35 bg-[#3de0d6]/10 px-3 py-1.5 text-[12px] font-medium text-[#bdf7f2] hover:bg-[#3de0d6]/20"
                    >
                      <FiCheckCircle className="h-3.5 w-3.5" />
                      Resolve
                    </button>
                  </div>
                </div>
              );
            }

            return null;
          })}
        </section>
      )}
    </div>
  );
};
