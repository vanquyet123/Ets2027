import React from 'react';
import { FiArrowUpRight, FiCheck } from 'react-icons/fi';
import type { ScheduleSession } from '../types/toeic';
import { SCHEDULE_SESSIONS } from '../data/dataset';

interface ScheduleViewProps {
  completedSessions: string[];
  onToggleSession: (id: string) => void;
  onLaunchTarget: (target: ScheduleSession['target']) => void;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  completedSessions,
  onToggleSession,
  onLaunchTarget,
}) => {
  const doneSet = new Set(completedSessions);
  const doneCount = SCHEDULE_SESSIONS.filter((s) => doneSet.has(s.id)).length;
  const pct = Math.round((doneCount / SCHEDULE_SESSIONS.length) * 100);
  const totalMin = SCHEDULE_SESSIONS.reduce((acc, s) => acc + s.durationMin, 0);
  const nextSessionId = SCHEDULE_SESSIONS.find((s) => !doneSet.has(s.id))?.id ?? null;

  return (
    <div className="space-y-6">
      <section className="workspace-glass rounded-[24px] p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[#faf2ea]">
              {SCHEDULE_SESSIONS.length}-Session Spaced Repetition Plan
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#a9988c]">
              Covers Sheets 1–10, Part 1 phrases (P1–P5), Part 5–6 drills, and recall checkpoints.
            </p>
          </div>
          <div className="text-right font-mono text-[13px] text-[#e8d5c4] tabular-nums">
            {doneCount}/{SCHEDULE_SESSIONS.length} completed · {totalMin} min total
          </div>
        </div>
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#ffe8d6]/[0.08]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#ff8a3d] to-[#3de0d6] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </section>

      <section className="workspace-glass divide-y divide-[#ffe8d6]/10 rounded-[24px]">
        {SCHEDULE_SESSIONS.map((session) => {
          const isDone = doneSet.has(session.id);
          const isNext = session.id === nextSessionId;
          const isToday = session.dateLabel === '19 Nov';
          return (
            <div
              key={session.id}
              className={`flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition-colors ${
                isNext
                  ? 'bg-[#ff8a3d]/[0.08]'
                  : isToday
                    ? 'bg-[#ff8a3d]/[0.04]'
                    : 'hover:bg-[#ffe8d6]/[0.02]'
              }`}
            >
              <div className="flex items-start gap-4 min-w-0 flex-1">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isDone}
                  aria-label={`Mark ${session.title} as ${isDone ? 'incomplete' : 'complete'}`}
                  onClick={() => onToggleSession(session.id)}
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                    isDone
                      ? 'border-[#3de0d6] bg-[#3de0d6]/25 text-[#d6fbf8]'
                      : 'border-[#ffe8d6]/28 bg-transparent hover:border-[#ffb86c]'
                  }`}
                >
                  {isDone && <FiCheck className="h-3.5 w-3.5" />}
                </button>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#a9988c] tabular-nums">
                    <span className="font-mono text-[#e8d5c4]">{session.dayLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className={isToday ? 'font-medium text-[#ffb86c]' : ''}>
                      {session.dateLabel}
                      {isToday ? ' (Today)' : ''}
                    </span>
                    {isNext && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#3de0d6]">Tiếp theo</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{session.cadence}</span>
                    <span aria-hidden="true">·</span>
                    <span>{session.durationMin} min</span>
                  </div>
                  <p
                    className={`mt-1 text-[14px] font-medium ${
                      isDone ? 'text-[#9c8b80] line-through' : 'text-[#faf3ec]'
                    }`}
                  >
                    {session.title}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onLaunchTarget(session.target)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#ffe8d6]/14 px-3 py-1.5 text-[12px] font-medium text-[#e8d5c4] transition-colors hover:border-[#ffb86c]/45 hover:text-white shrink-0"
              >
                Launch
                <FiArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </section>
    </div>
  );
};
