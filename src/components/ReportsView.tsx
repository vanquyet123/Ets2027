import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { StudyState, ToeicDataset } from '../types/toeic';
import {
  buildCategoryBreakdown,
  buildSheetBreakdown,
  type OverviewMetrics,
} from '../utils/studyLogic';

interface ReportsViewProps {
  dataset: ToeicDataset;
  state: StudyState;
  metrics: OverviewMetrics;
  onOpenSheet: (sheet: number) => void;
}

const CategoryTooltip: React.FC<{
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string; payload?: { category?: string; total?: number } }[];
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  return (
    <div className="rounded-xl border border-[#ffe8d6]/18 bg-[#180f0b]/94 px-3.5 py-2.5 text-[12px] text-[#f5ece4] shadow-xl">
      <p className="font-medium text-[#faf2ea]">
        {row?.category} ({row?.total})
      </p>
      <div className="mt-1.5 space-y-1 tabular-nums">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-5">
            <span className="flex items-center gap-1.5 text-[#cbb9ac]">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
              {entry.name}
            </span>
            <span className="font-mono text-white">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ReportsView: React.FC<ReportsViewProps> = ({
  dataset,
  state,
  metrics,
  onOpenSheet,
}) => {
  const categories = useMemo(
    () => buildCategoryBreakdown(dataset, state),
    [dataset, state]
  );
  const sheets = useMemo(
    () => buildSheetBreakdown(dataset, state),
    [dataset, state]
  );

  return (
    <div className="space-y-6">
      {/* Summary row */}
      <section className="workspace-glass grid grid-cols-2 divide-y divide-[#ffe8d6]/10 rounded-[24px] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <p className="text-[12px] text-[#a9988c]">Reading accuracy</p>
          <p className="mt-1.5 font-mono text-[24px] font-semibold text-[#faf3ec] tabular-nums">
            {metrics.accuracyPercent}%
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-[12px] text-[#a9988c]">Vocab known</p>
          <p className="mt-1.5 font-mono text-[24px] font-semibold text-[#faf3ec] tabular-nums">
            {metrics.knownVocabCount}/{metrics.totalVocab}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-[12px] text-[#a9988c]">Sheet 9 blanks filled</p>
          <p className="mt-1.5 font-mono text-[24px] font-semibold text-[#ffb86c] tabular-nums">
            {metrics.blankFilledCount}/{metrics.blankTotal}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-[12px] text-[#a9988c]">Active inbox queue</p>
          <p className="mt-1.5 font-mono text-[24px] font-semibold text-[#3de0d6] tabular-nums">
            {metrics.inboxCount}
          </p>
        </div>
      </section>

      {/* Question Type Breakdown */}
      <section className="workspace-glass rounded-[24px] p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold text-[#faf2ea]">
              Reading Breakdown by Question Type
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#a9988c]">
              Distribution across all 46 Part 5 &amp; 6 items (Q101–146).
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] text-[#c7b4a6]">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#3de0d6]" />
              Correct
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#ff8a3d]" />
              Incorrect
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#6d594d]" />
              Total
            </span>
          </div>
        </div>

        <div className="mt-5 h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categories} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
              <CartesianGrid stroke="rgba(255,232,214,0.07)" strokeDasharray="3 4" vertical={false} />
              <XAxis
                dataKey="category"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#cbb9ac', fontSize: 11 }}
                tickFormatter={(v: string) =>
                  v === 'Preposition & Connector'
                    ? 'Prep / Conn.'
                    : v === 'Sentence Insertion'
                      ? 'Insertion'
                      : v
                }
                dy={6}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#9c8b80', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
              />
              <Tooltip content={<CategoryTooltip />} cursor={{ fill: 'rgba(255,232,214,0.04)' }} />
              <Bar dataKey="total" name="Total" fill="#5e4b40" radius={[6, 6, 0, 0]} maxBarSize={26} isAnimationActive={false} />
              <Bar dataKey="correct" name="Correct" fill="#3de0d6" radius={[6, 6, 0, 0]} maxBarSize={26} isAnimationActive={false} />
              <Bar dataKey="incorrect" name="Incorrect" fill="#ff8a3d" radius={[6, 6, 0, 0]} maxBarSize={26} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-5 overflow-x-auto border-t border-[#ffe8d6]/10 pt-4">
          <table className="w-full min-w-[540px] border-collapse text-left text-[13px] tabular-nums">
            <thead>
              <tr className="text-[11.5px] font-medium text-[#9c8b80]">
                <th className="py-2 pr-4">Category</th>
                <th className="py-2 pr-4 text-right">Total</th>
                <th className="py-2 pr-4 text-right">Answered</th>
                <th className="py-2 pr-4 text-right">Correct</th>
                <th className="py-2 pr-4 text-right">Flagged</th>
                <th className="py-2 text-right">Accuracy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ffe8d6]/[0.06]">
              {categories.map((row) => (
                <tr key={row.category}>
                  <td className="py-2.5 pr-4 font-medium text-[#f5ece4]">{row.category}</td>
                  <td className="py-2.5 pr-4 text-right font-mono text-[#cbb9ac]">{row.total}</td>
                  <td className="py-2.5 pr-4 text-right font-mono text-[#cbb9ac]">{row.answered}</td>
                  <td className="py-2.5 pr-4 text-right font-mono text-[#3de0d6]">{row.correct}</td>
                  <td className="py-2.5 pr-4 text-right font-mono text-[#ffb86c]">{row.flagged}</td>
                  <td className="py-2.5 text-right font-mono text-[#faf3ec]">
                    {row.answered > 0 ? `${row.accuracy}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 15-Deck Vocabulary & Part 1 Progress Bars */}
      <section className="workspace-glass rounded-[24px] p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[16px] font-semibold text-[#faf2ea]">
            Vocabulary &amp; Part 1 Progress by Deck
          </h2>
          <span className="text-[12px] text-[#a9988c] tabular-nums">
            Click any deck to drill its entries
          </span>
        </div>

        <div className="mt-4 divide-y divide-[#ffe8d6]/[0.07]">
          {sheets.map((row) => {
            const knownPct = (row.known / row.total) * 100;
            const reviewPct = (row.review / row.total) * 100;
            const isPart1 = row.sheet >= 11;
            return (
              <button
                key={row.sheet}
                type="button"
                onClick={() => onOpenSheet(row.sheet)}
                className="block w-full py-3.5 text-left transition-colors hover:bg-[#ffe8d6]/[0.02]"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13px]">
                  <div className="min-w-0">
                    <span
                      className={`font-mono text-[12px] tabular-nums ${
                        isPart1 ? 'text-[#7fdcd5]' : 'text-[#ffb86c]'
                      }`}
                    >
                      {isPart1 ? `Part 1 · ${row.sheet - 10}` : `Sheet ${String(row.sheet).padStart(2, '0')}`}
                    </span>
                    <span className="ml-2.5 font-medium text-[#f5ece4]">
                      {isPart1 ? row.theme.replace(/^Part 1 ·\s*/, '') : row.rangeLabel}
                    </span>
                    {row.blanks > 0 && (
                      <span className="ml-2 text-[12px] text-[#a9988c]">
                        · {row.blanksFilled}/{row.blanks} blanks
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[12px] text-[#cbb9ac] tabular-nums">
                    {row.known} known · {row.review} review · {row.masteryPercent}%
                  </span>
                </div>
                <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-[#ffe8d6]/[0.08]">
                  <div className="h-full bg-[#3de0d6]" style={{ width: `${knownPct}%` }} />
                  <div className="h-full bg-[#ff8a3d]" style={{ width: `${reviewPct}%` }} />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
