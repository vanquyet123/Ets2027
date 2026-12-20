import React from 'react';
import { FiArrowRight, FiArchive, FiBook, FiFlag, FiLayers, FiRotateCcw, FiSlash } from 'react-icons/fi';
import type { ProjectFilter, ProjectId, ProjectStatus, StudyState, ToeicDataset } from '../types/toeic';
import { PROJECT_MODULES } from '../data/dataset';
import { buildSheetBreakdown, type OverviewMetrics } from '../utils/studyLogic';

interface ProjectsViewProps {
  dataset: ToeicDataset;
  state: StudyState;
  metrics: OverviewMetrics;
  filter: ProjectFilter;
  onChangeFilter: (filter: ProjectFilter) => void;
  onChangeProjectStatus: (id: ProjectId, status: ProjectStatus) => void;
  onOpenDrill: (questionId?: number) => void;
  onOpenVocab: (sheet?: number, mode?: 'table' | 'flashcards') => void;
  onOpenInbox: () => void;
}

const FILTER_OPTIONS: { id: ProjectFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'archived', label: 'Archived' },
  { id: 'terminated', label: 'Terminated' },
];

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  dataset,
  state,
  metrics,
  filter,
  onChangeFilter,
  onChangeProjectStatus,
  onOpenDrill,
  onOpenVocab,
  onOpenInbox,
}) => {
  const sheetRows = buildSheetBreakdown(dataset, state);

  const enriched = PROJECT_MODULES.map((mod) => {
    const status = state.projectStatuses[mod.id] ?? 'active';
    let progressPercent = 0;
    let countLine = '';
    if (mod.id === 'part5-6') {
      progressPercent =
        metrics.totalQuestions > 0
          ? Math.round((metrics.answeredCount / metrics.totalQuestions) * 100)
          : 0;
      countLine = `${metrics.answeredCount} / ${metrics.totalQuestions} answered · ${metrics.accuracyPercent}% accuracy`;
    } else if (mod.id === 'vocab-sheets') {
      progressPercent =
        metrics.totalVocab > 0
          ? Math.round((metrics.knownVocabCount / metrics.totalVocab) * 100)
          : 0;
      countLine = `${metrics.knownVocabCount} / ${metrics.totalVocab} known · ${metrics.reviewVocabCount} in review`;
    } else {
      progressPercent = Math.min(100, metrics.inboxCount > 0 ? Math.max(8, Math.round((metrics.inboxCount / 20) * 100)) : 100);
      countLine = `${state.flaggedQuestions.length} questions · ${metrics.reviewVocabCount} vocab terms`;
    }
    return { ...mod, status, progressPercent, countLine };
  });

  const visible = enriched.filter((m) => (filter === 'all' ? true : m.status === filter));

  const statusLabel = (s: ProjectStatus) =>
    s === 'active' ? 'Active' : s === 'archived' ? 'Archived' : 'Terminated';

  const statusColor = (s: ProjectStatus) =>
    s === 'active'
      ? 'text-[#3de0d6]'
      : s === 'archived'
        ? 'text-[#ffb86c]'
        : 'text-[#a9988c]';

  const openModule = (id: ProjectId) => {
    if (id === 'part5-6') onOpenDrill();
    else if (id === 'vocab-sheets') onOpenVocab(0, 'table');
    else onOpenInbox();
  };

  return (
    <div className="space-y-6">
      {/* Filter segmented bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter dataset projects"
          className="flex items-center gap-1 rounded-xl border border-[#ffe8d6]/12 bg-[#120b08]/75 p-1"
        >
          {FILTER_OPTIONS.map((opt) => {
            const count =
              opt.id === 'all'
                ? enriched.length
                : enriched.filter((m) => m.status === opt.id).length;
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeFilter(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap tabular-nums ${
                  active
                    ? 'bg-[#e8d5c4]/16 text-white'
                    : 'text-[#a8968a] hover:text-[#f0e3d8]'
                }`}
              >
                {opt.label} <span className="ml-1 font-mono text-[11px] opacity-75">{count}</span>
              </button>
            );
          })}
        </div>

        <p className="text-[12.5px] text-[#a9988c]">
          Move modules between Active, Archived, and Terminated to match your study cycle.
        </p>
      </div>

      {/* Module list */}
      {visible.length === 0 ? (
        <section className="workspace-glass rounded-[24px] px-6 py-14 text-center">
          <p className="text-[15px] font-medium text-[#faf2ea]">
            No {filter} modules right now.
          </p>
          <p className="mt-1.5 text-[13px] text-[#a9988c]">
            All three extracted TOEIC dataset modules can be archived or restored from the main list.
          </p>
          <button
            type="button"
            onClick={() => onChangeFilter('all')}
            className="mt-5 rounded-xl border border-[#ffb86c]/40 bg-[#ff8a3d]/18 px-4 py-2 text-[12.5px] font-medium text-[#fff4ea] hover:bg-[#ff8a3d]/28"
          >
            View all 3 modules
          </button>
        </section>
      ) : (
        <section className="workspace-glass divide-y divide-[#ffe8d6]/10 rounded-[24px]">
          {visible.map((mod) => {
            const Icon = mod.id === 'part5-6' ? FiBook : mod.id === 'vocab-sheets' ? FiLayers : FiFlag;
            return (
              <div key={mod.id} className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#a9988c]">
                      <span className={`font-medium ${statusColor(mod.status)}`}>
                        {statusLabel(mod.status)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{mod.source}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{mod.updatedLabel}</span>
                    </div>

                    <div className="mt-2 flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0 text-[#ffb86c]" aria-hidden="true" />
                      <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-[#faf3ec]">
                        {mod.title}
                      </h3>
                    </div>

                    <p className="mt-1.5 max-w-[66ch] text-[13.5px] leading-relaxed text-[#cbb9ac]">
                      {mod.subtitle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {mod.status !== 'active' && (
                      <button
                        type="button"
                        onClick={() => onChangeProjectStatus(mod.id, 'active')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#ffe8d6]/14 px-3 py-2 text-[12px] font-medium text-[#e8d5c4] hover:border-[#3de0d6]/45 hover:text-white"
                      >
                        <FiRotateCcw className="h-3.5 w-3.5" />
                        Restore
                      </button>
                    )}
                    {mod.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => onChangeProjectStatus(mod.id, 'archived')}
                        aria-label={`Archive ${mod.title}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#ffe8d6]/12 px-3 py-2 text-[12px] text-[#b5a397] hover:border-[#ffe8d6]/28 hover:text-white"
                      >
                        <FiArchive className="h-3.5 w-3.5" />
                        Archive
                      </button>
                    )}
                    {mod.status !== 'terminated' && (
                      <button
                        type="button"
                        onClick={() => onChangeProjectStatus(mod.id, 'terminated')}
                        aria-label={`Mark ${mod.title} as terminated`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#ffe8d6]/12 px-3 py-2 text-[12px] text-[#b5a397] hover:border-[#f87171]/40 hover:text-[#fecaca]"
                      >
                        <FiSlash className="h-3.5 w-3.5" />
                        Terminate
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openModule(mod.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#ffb86c]/45 bg-[#ff8a3d]/20 px-4 py-2 text-[12.5px] font-medium text-[#fff5ec] transition-colors hover:bg-[#ff8a3d]/30"
                    >
                      Open
                      <FiArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#a9988c] tabular-nums">
                  <span>{mod.countLine}</span>
                  <span className="font-mono text-[#e8d5c4]">
                    {mod.id === 'error-log' ? `${metrics.inboxCount} queued` : `${mod.progressPercent}%`}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#ffe8d6]/[0.08]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      mod.id === 'error-log'
                        ? 'bg-[#ff8a3d]'
                        : 'bg-gradient-to-r from-[#ff8a3d] to-[#ffb86c]'
                    }`}
                    style={{ width: `${mod.id === 'error-log' ? Math.min(100, metrics.inboxCount * 5) : mod.progressPercent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* 15 Vocabulary & Part 1 Decks quick index */}
      <section className="workspace-glass rounded-[24px] p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-[15.5px] font-semibold text-[#faf2ea]">
            Vocabulary &amp; Part 1 Decks (1–15)
          </h3>
          <span className="text-[12px] text-[#a9988c] tabular-nums">
            800 core + 380 Part 1 phrases · {metrics.totalVocab.toLocaleString('en-US')} total
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#ffe8d6]/10 text-[11.5px] font-medium text-[#9c8b80]">
                <th className="py-2.5 pr-4">Deck</th>
                <th className="py-2.5 pr-4">Range</th>
                <th className="py-2.5 pr-4">Theme</th>
                <th className="py-2.5 pr-4 text-right">Known</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ffe8d6]/[0.06]">
              {sheetRows.map((row) => (
                <tr key={row.sheet} className="hover:bg-[#ffe8d6]/[0.025]">
                  <td
                    className={`py-2.5 pr-4 font-mono text-[12px] tabular-nums whitespace-nowrap ${
                      row.sheet >= 11 ? 'text-[#7fdcd5]' : 'text-[#ffb86c]'
                    }`}
                  >
                    {row.sheet >= 11 ? `Part 1 · ${row.sheet - 10}` : `Sheet ${String(row.sheet).padStart(2, '0')}`}
                  </td>
                  <td className="py-2.5 pr-4 font-medium text-[#f5ece4] max-w-[26ch] truncate">
                    {row.rangeLabel}
                    {row.blanks > 0 && (
                      <span className="ml-2 font-mono text-[11px] font-normal text-[#a9988c]">
                        · {row.blanksFilled}/{row.blanks} blanks filled
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-4 text-[#b5a397]">{row.theme}</td>
                  <td className="py-2.5 pr-4 text-right font-mono text-[12px] text-[#e8d5c4] tabular-nums">
                    {row.known}/{row.total} ({row.masteryPercent}%)
                  </td>
                  <td className="py-2.5 text-right">
                    <div className="inline-flex items-center gap-3 text-[12px]">
                      <button
                        type="button"
                        onClick={() => onOpenVocab(row.sheet, 'table')}
                        className="font-medium text-[#e8d5c4] hover:text-[#ffb86c]"
                      >
                        List
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenVocab(row.sheet, 'flashcards')}
                        className="font-medium text-[#ffb86c] hover:text-[#ffd9b3]"
                      >
                        Cards
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
