import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FiArrowUpRight } from 'react-icons/fi';
import type {
  OptionKey,
  ResumeState,
  StudyPreferences,
  StudyState,
  ToeicDataset,
  VocabStatus,
} from '../types/toeic';
import {
  buildModuleChartSeries,
  buildWeeklyChartSeries,
  type OverviewMetrics,
} from '../utils/studyLogic';
import type { StudyRecommendations } from '../utils/resumeLogic';
import { ContinueBanner, type SyncStatus } from './ContinueBanner';
import { QuestionDrill } from './QuestionDrill';
import { VocabTrainer } from './VocabTrainer';

interface OverviewViewProps {
  dataset: ToeicDataset;
  state: StudyState;
  metrics: OverviewMetrics;
  workbenchTab: 'drill' | 'vocab';
  onWorkbenchTabChange: (tab: 'drill' | 'vocab') => void;
  selectedQuestionId: number;
  onSelectQuestion: (id: number) => void;
  onAnswer: (questionId: number, option: OptionKey) => void;
  onClearAnswer: (questionId: number) => void;
  onToggleFlag: (questionId: number) => void;
  vocabInitialSheet: number;
  vocabInitialMode: 'table' | 'flashcards';
  vocabInitialGroup: 'all' | 'core' | 'part1';
  vocabInitialPage: number;
  vocabInitialCardId: string;
  vocabLaunchToken: number;
  onSetVocabStatus: (id: string, next: VocabStatus | null) => void;
  onMarkVocabPracticed: (id: string) => void;
  onSaveBlankTerm: (id: string, value: string) => void;
  onUpdatePreferences: (patch: Partial<StudyPreferences>) => void;
  onUpdateResume: (patch: Partial<ResumeState>) => void;
  recommendations: StudyRecommendations;
  syncStatus: SyncStatus;
  userEmail: string | null;
  userDisplayName: string | null;
  onSignIn: () => void;
  onResumeLast: () => void;
  onOpenNextLesson: () => void;
  onOpenNextFlashcard: () => void;
  onOpenReports: () => void;
  keyboardActive: boolean;
}

interface ChartTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  payload?: { fullLabel?: string; flagged?: number };
}

const GlassChartTooltip: React.FC<{
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const meta = payload[0]?.payload;
  return (
    <div className="rounded-xl border border-[#ffe8d6]/18 bg-[#180f0b]/92 px-3.5 py-2.5 text-[12px] text-[#f5ece4] shadow-xl backdrop-blur-md">
      <p className="font-medium text-[#faf2ea]">{meta?.fullLabel}</p>
      <div className="mt-1.5 space-y-1 tabular-nums">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-5">
            <span className="flex items-center gap-1.5 text-[#cbb9ac]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-medium text-white">{entry.value}%</span>
          </div>
        ))}
        {typeof meta?.flagged === 'number' && meta.flagged > 0 && (
          <div className="flex items-center justify-between gap-5 border-t border-[#ffe8d6]/10 pt-1 text-[#ffb86c]">
            <span>Flagged</span>
            <span className="font-mono">{meta.flagged}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export const OverviewView: React.FC<OverviewViewProps> = ({
  dataset,
  state,
  metrics,
  workbenchTab,
  onWorkbenchTabChange,
  selectedQuestionId,
  onSelectQuestion,
  onAnswer,
  onClearAnswer,
  onToggleFlag,
  vocabInitialSheet,
  vocabInitialMode,
  vocabInitialGroup,
  vocabInitialPage,
  vocabInitialCardId,
  vocabLaunchToken,
  onSetVocabStatus,
  onMarkVocabPracticed,
  onSaveBlankTerm,
  onUpdatePreferences,
  onUpdateResume,
  recommendations,
  syncStatus,
  userEmail,
  userDisplayName,
  onSignIn,
  onResumeLast,
  onOpenNextLesson,
  onOpenNextFlashcard,
  onOpenReports,
  keyboardActive,
}) => {
  const [chartRange, setChartRange] = useState<'module' | 'weekly'>('module');

  const moduleSeries = useMemo(
    () => buildModuleChartSeries(dataset, state),
    [dataset, state]
  );

  const weeklySeries = useMemo(
    () => buildWeeklyChartSeries(metrics, state.completedSessions.length),
    [metrics, state.completedSessions.length]
  );

  const chartData = chartRange === 'module' ? moduleSeries : weeklySeries;

  const stats = [
    {
      label: 'Total Questions',
      value: String(metrics.totalQuestions),
      change: '+12%',
      detail: `${metrics.answeredCount}/${metrics.totalQuestions} answered · pp. 16–22`,
    },
    {
      label: 'Vocabulary Terms',
      value: metrics.totalVocab.toLocaleString('en-US'),
      change: '+380 phrases',
      detail: `${metrics.knownVocabCount} known · ${metrics.blankTotal} blanks in S9`,
    },
    {
      label: 'Accuracy / Mastery',
      value: `${metrics.accuracyPercent}%`,
      change: '+8%',
      detail:
        metrics.answeredCount > 0
          ? `${metrics.correctCount}/${metrics.answeredCount} correct`
          : 'No items answered yet',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Top 3-metric strip (single elevation glass band with hairline dividers) */}
      <section
        aria-label="Workspace summary metrics"
        className="workspace-glass grid grid-cols-1 divide-y divide-[#ffe8d6]/10 rounded-[24px] sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        {stats.map((stat) => (
          <div key={stat.label} className="px-6 py-4">
            <p className="text-[12px] font-medium text-[#b5a397]">{stat.label}</p>
            <div className="mt-1.5 flex items-baseline gap-2.5 tabular-nums">
              <span className="text-[30px] font-semibold leading-none tracking-[-0.025em] text-[#faf3ec]">
                {stat.value}
              </span>
              <span className="font-mono text-[12px] font-medium text-[#ffb86c]">
                {stat.change}
              </span>
            </div>
            <p className="mt-1.5 text-[11.5px] text-[#9c8b80] tabular-nums">{stat.detail}</p>
          </div>
        ))}
      </section>

      {/* Smart Resume & Next Lesson / Flashcard Recommendations */}
      <ContinueBanner
        recommendations={recommendations}
        syncStatus={syncStatus}
        userEmail={userEmail}
        userDisplayName={userDisplayName}
        showIpa={state.preferences.showIpa}
        onSignIn={onSignIn}
        onResumeLast={onResumeLast}
        onOpenNextLesson={onOpenNextLesson}
        onOpenNextFlashcard={onOpenNextFlashcard}
      />

      {/* Recharts AreaChart: Study Activity & Mastery by Module */}
      <section
        aria-label="Study activity and mastery chart"
        className="workspace-glass rounded-[24px] px-5 py-4 sm:px-6 sm:py-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#faf2ea]">
              Study Activity &amp; Mastery
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#a9988c]">
              {chartRange === 'module'
                ? 'Mastery and coverage across Sheets 1–10, Part 1 phrases (P1–P5), and Reading Part 5–6.'
                : 'Seven-day reading accuracy and cumulative vocabulary coverage.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-4 text-[12px] text-[#c7b4a6]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#ff8a3d]" />
                Mastery
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#3de0d6]" />
                Coverage
              </span>
            </div>

            <div className="flex items-center rounded-xl border border-[#ffe8d6]/12 bg-[#120b08]/70 p-1">
              <button
                type="button"
                onClick={() => setChartRange('module')}
                aria-pressed={chartRange === 'module'}
                className={`rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                  chartRange === 'module'
                    ? 'bg-[#e8d5c4]/16 text-white'
                    : 'text-[#a8968a] hover:text-[#f0e3d8]'
                }`}
              >
                By Module
              </button>
              <button
                type="button"
                onClick={() => setChartRange('weekly')}
                aria-pressed={chartRange === 'weekly'}
                className={`rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                  chartRange === 'weekly'
                    ? 'bg-[#e8d5c4]/16 text-white'
                    : 'text-[#a8968a] hover:text-[#f0e3d8]'
                }`}
              >
                7 Days
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenReports}
              className="hidden items-center gap-1 text-[12px] font-medium text-[#cbb9ac] transition-colors hover:text-[#ffb86c] xl:inline-flex whitespace-nowrap"
            >
              Reports
              <FiArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-3.5 h-[184px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="amberMasteryFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ff8a3d" stopOpacity={0.36} />
                  <stop offset="70%" stopColor="#ff8a3d" stopOpacity={0.07} />
                  <stop offset="100%" stopColor="#ff8a3d" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="cyanCoverageFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3de0d6" stopOpacity={0.14} />
                  <stop offset="100%" stopColor="#3de0d6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="rgba(255, 232, 214, 0.07)"
                strokeDasharray="3 4"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#a9988c', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                dy={8}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
                tick={{ fill: '#9c8b80', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
              />
              <Tooltip
                content={<GlassChartTooltip />}
                cursor={{ stroke: 'rgba(255, 184, 108, 0.3)', strokeWidth: 1 }}
              />
              <Area
                type="monotone"
                dataKey="reviewed"
                name="Coverage"
                stroke="#3de0d6"
                strokeWidth={1.6}
                fill="url(#cyanCoverageFill)"
                animationDuration={350}
                activeDot={{ r: 4, fill: '#3de0d6', stroke: '#0c0806', strokeWidth: 1.5 }}
              />
              <Area
                type="monotone"
                dataKey="mastery"
                name="Mastery"
                stroke="#ff8a3d"
                strokeWidth={2.2}
                fill="url(#amberMasteryFill)"
                animationDuration={350}
                activeDot={{ r: 4.5, fill: '#ffb86c', stroke: '#0c0806', strokeWidth: 1.5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Interactive Workbench: Question Drill & Vocabulary Trainer */}
      <section
        id="study-workbench"
        aria-label="Interactive study workbench"
        className="workspace-glass scroll-mt-4 rounded-[24px] p-4 sm:p-5"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Study mode"
            className="grid w-full grid-cols-2 gap-1 rounded-xl border border-[#ffe8d6]/12 bg-[#120b08]/75 p-1 sm:inline-flex sm:w-auto sm:items-center"
          >
            <button
              type="button"
              role="tab"
              aria-selected={workbenchTab === 'drill'}
              onClick={() => onWorkbenchTabChange('drill')}
              className={`rounded-lg px-2.5 py-1.5 text-center text-[12px] font-medium leading-snug transition-colors sm:px-4 sm:text-[13px] sm:whitespace-nowrap ${
                workbenchTab === 'drill'
                  ? 'bg-[#ff8a3d]/22 text-[#fff5ec] shadow-[inset_0_1px_0_rgba(255,232,214,0.18)]'
                  : 'text-[#a8968a] hover:text-[#f0e3d8]'
              }`}
            >
              Question Drill{' '}
              <span className="block font-mono text-[10px] opacity-80 sm:ml-1 sm:inline sm:text-[11px]">
                Q101–146
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={workbenchTab === 'vocab'}
              onClick={() => onWorkbenchTabChange('vocab')}
              className={`rounded-lg px-2.5 py-1.5 text-center text-[12px] font-medium leading-snug transition-colors sm:px-4 sm:text-[13px] sm:whitespace-nowrap ${
                workbenchTab === 'vocab'
                  ? 'bg-[#ff8a3d]/22 text-[#fff5ec] shadow-[inset_0_1px_0_rgba(255,232,214,0.18)]'
                  : 'text-[#a8968a] hover:text-[#f0e3d8]'
              }`}
            >
              Vocabulary Trainer{' '}
              <span className="block font-mono text-[10px] opacity-80 sm:ml-1 sm:inline sm:text-[11px]">
                {metrics.totalVocab.toLocaleString('en-US')}
              </span>
            </button>
          </div>

          <p className="hidden text-[12px] text-[#9c8b80] md:block">
            {workbenchTab === 'drill'
              ? 'Keys: A–D select · J/K navigate · E explanation · F flag'
              : 'Keys: Space flip · S audio · J/K next/previous in Flashcards'}
          </p>
        </div>

        {workbenchTab === 'drill' ? (
          <QuestionDrill
            questions={dataset.questions}
            passages={dataset.passages}
            answers={state.answers}
            flaggedQuestions={state.flaggedQuestions}
            selectedQuestionId={selectedQuestionId}
            onSelectQuestion={onSelectQuestion}
            onAnswer={onAnswer}
            onClearAnswer={onClearAnswer}
            onToggleFlag={onToggleFlag}
            preferences={state.preferences}
            keyboardActive={keyboardActive}
          />
        ) : (
          <VocabTrainer
            vocab={dataset.vocab}
            sheets={dataset.sheets}
            vocabStatus={state.vocabStatus}
            customBlankTerms={state.customBlankTerms}
            onSetVocabStatus={onSetVocabStatus}
            onMarkVocabPracticed={onMarkVocabPracticed}
            onSaveBlankTerm={onSaveBlankTerm}
            onUpdatePreferences={onUpdatePreferences}
            onUpdateResume={onUpdateResume}
            initialSheet={vocabInitialSheet}
            initialMode={vocabInitialMode}
            initialGroup={vocabInitialGroup}
            initialPage={vocabInitialPage}
            initialCardId={vocabInitialCardId}
            launchToken={vocabLaunchToken}
            preferences={state.preferences}
            keyboardActive={keyboardActive}
          />
        )}
      </section>
    </div>
  );
};
