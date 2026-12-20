import React, { useMemo, useState } from 'react';
import { FiArrowUpRight } from 'react-icons/fi';
import type { StudyState, ToeicDataset } from '../types/toeic';
import { SOURCE_CLIENTS } from '../data/dataset';

interface ClientsViewProps {
  dataset: ToeicDataset;
  state: StudyState;
  onOpenQuestion: (id: number) => void;
}

export const ClientsView: React.FC<ClientsViewProps> = ({
  dataset,
  state,
  onOpenQuestion,
}) => {
  const [selectedId, setSelectedId] = useState<string>(SOURCE_CLIENTS[1].id);
  const questionMap = useMemo(
    () => new Map(dataset.questions.map((q) => [q.id, q])),
    [dataset.questions]
  );

  const selected = SOURCE_CLIENTS.find((c) => c.id === selectedId) ?? SOURCE_CLIENTS[0];
  const linkedQuestions = selected.questionIds
    .map((id) => questionMap.get(id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] items-start">
      <section className="workspace-glass divide-y divide-[#ffe8d6]/10 rounded-[24px]">
        <div className="px-6 py-4">
          <h2 className="text-[15.5px] font-semibold text-[#faf2ea]">
            Source Packs &amp; Featured Entities
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[#a9988c]">
            Organizations and source booklets extracted from Reading pages 16–22.
          </p>
        </div>

        {SOURCE_CLIENTS.map((client) => {
          const active = client.id === selected.id;
          const answered = client.questionIds.filter((id) => Boolean(state.answers[id])).length;
          return (
            <button
              key={client.id}
              type="button"
              onClick={() => setSelectedId(client.id)}
              aria-current={active ? 'true' : undefined}
              className={`block w-full px-6 py-4 text-left transition-colors ${
                active ? 'bg-[#ff8a3d]/[0.11]' : 'hover:bg-[#ffe8d6]/[0.03]'
              }`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[14.5px] font-medium text-[#faf3ec]">{client.name}</span>
                <span className="font-mono text-[11.5px] text-[#a9988c] tabular-nums">
                  {answered}/{client.questionIds.length}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-[12px] text-[#a9988c]">
                <span>{client.role}</span>
                <span aria-hidden="true">·</span>
                <span>{client.pages}</span>
              </div>
            </button>
          );
        })}
      </section>

      <section className="workspace-glass rounded-[24px] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ffe8d6]/10 pb-4">
          <div>
            <p className="text-[12px] text-[#ffb86c]">
              {selected.role} · {selected.pages}
            </p>
            <h3 className="mt-1 text-[20px] font-semibold tracking-[-0.015em] text-[#faf3ec]">
              {selected.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onOpenQuestion(selected.questionIds[0])}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#ffb86c]/45 bg-[#ff8a3d]/20 px-3.5 py-2 text-[12.5px] font-medium text-[#fff4ea] hover:bg-[#ff8a3d]/30"
          >
            Drill Q{selected.questionIds[0]}
            <FiArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="text-[14px] leading-relaxed text-[#d6c6b9]">{selected.summary}</p>

        <div>
          <p className="text-[12px] font-medium text-[#a9988c]">Tested areas</p>
          <p className="mt-1 text-[13.5px] text-[#f2e6dc]">
            {selected.focusAreas.join(' · ')}
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-[12px] text-[#a9988c] tabular-nums">
            <span>Linked questions</span>
            <span>{linkedQuestions.length} items</span>
          </div>
          <div className="thin-scroll max-h-[340px] divide-y divide-[#ffe8d6]/[0.07] overflow-y-auto border-t border-[#ffe8d6]/10">
            {linkedQuestions.map((q) => {
              const pick = state.answers[q.id];
              const status = !pick
                ? 'Unanswered'
                : pick === q.answer
                  ? 'Correct'
                  : 'Incorrect';
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onOpenQuestion(q.id)}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-[13px] transition-colors hover:text-[#ffb86c]"
                >
                  <span className="truncate text-[#e8d5c4]">
                    <span className="mr-2 font-mono text-[11.5px] text-[#ffb86c] tabular-nums">
                      Q{q.id}
                    </span>
                    {q.prompt}
                  </span>
                  <span
                    className={`shrink-0 text-[11.5px] font-medium ${
                      status === 'Correct'
                        ? 'text-[#3de0d6]'
                        : status === 'Incorrect'
                          ? 'text-[#fca5a5]'
                          : 'text-[#9c8b80]'
                    }`}
                  >
                    {status}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
