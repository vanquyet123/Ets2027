import React from 'react';
import {
  FiArrowRight,
  FiBookOpen,
  FiClock,
  FiCloud,
  FiCloudOff,
  FiLayers,
  FiLogIn,
} from 'react-icons/fi';
import type { StudyRecommendations } from '../utils/resumeLogic';
import { getDeckShortLabel } from '../utils/resumeLogic';
import { getTermIpa } from '../utils/ipaLookup';

export type SyncStatus = 'guest' | 'loading' | 'syncing' | 'synced' | 'error';

interface ContinueBannerProps {
  recommendations: StudyRecommendations;
  syncStatus: SyncStatus;
  userEmail: string | null;
  userDisplayName: string | null;
  showIpa: boolean;
  onSignIn: () => void;
  onResumeLast: () => void;
  onOpenNextLesson: () => void;
  onOpenNextFlashcard: () => void;
}

export const ContinueBanner: React.FC<ContinueBannerProps> = ({
  recommendations,
  syncStatus,
  userEmail,
  userDisplayName,
  showIpa,
  onSignIn,
  onResumeLast,
  onOpenNextLesson,
  onOpenNextFlashcard,
}) => {
  const { resumeSummary, nextQuestion, nextSession, nextFlashcard } = recommendations;
  const flashcardIpa =
    showIpa && nextFlashcard ? getTermIpa(nextFlashcard.item.term) : null;

  const lessonTitle = nextQuestion
    ? `Q${nextQuestion.id} · Part ${nextQuestion.part} (${nextQuestion.category})`
    : nextSession
      ? nextSession.title
      : 'Đã hoàn thành tất cả bài học';

  const lessonDetail = nextQuestion
    ? `Còn ${recommendations.remainingQuestions} câu chưa làm`
    : nextSession
      ? `${nextSession.dayLabel} · ${nextSession.durationMin} phút`
      : 'Sẵn sàng ôn tập lại câu đã đánh dấu';

  const syncChip = (() => {
    switch (syncStatus) {
      case 'synced':
        return {
          icon: <FiCloud className="h-3.5 w-3.5 text-[#3de0d6]" aria-hidden="true" />,
          label: `Đã đồng bộ · ${userDisplayName || userEmail || 'Google'}`,
          tone: 'text-[#b7f5f0]',
        };
      case 'syncing':
      case 'loading':
        return {
          icon: <FiCloud className="h-3.5 w-3.5 text-[#ffb86c]" aria-hidden="true" />,
          label: syncStatus === 'loading' ? 'Đang tải tiến độ…' : 'Đang lưu…',
          tone: 'text-[#ffd8b3]',
        };
      case 'error':
        return {
          icon: <FiCloudOff className="h-3.5 w-3.5 text-[#f87171]" aria-hidden="true" />,
          label: 'Chưa đồng bộ (đã lưu trên máy)',
          tone: 'text-[#fca5a5]',
        };
      default:
        return {
          icon: <FiCloudOff className="h-3.5 w-3.5 text-[#b5a397]" aria-hidden="true" />,
          label: 'Lưu trên máy này',
          tone: 'text-[#cbb9ac]',
        };
    }
  })();

  return (
    <section
      aria-label="Continue studying and next recommendations"
      className="workspace-glass overflow-hidden rounded-[24px]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ffe8d6]/10 px-5 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 text-[12px]">
          {syncChip.icon}
          <span className={`truncate font-medium ${syncChip.tone}`}>{syncChip.label}</span>
        </div>

        {syncStatus === 'guest' && (
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ffb86c]/45 bg-[#ff8a3d]/18 px-2.5 py-1 text-[11.5px] font-medium text-[#fff4ea] transition-colors hover:bg-[#ff8a3d]/30 whitespace-nowrap"
          >
            <FiLogIn className="h-3 w-3" aria-hidden="true" />
            Đăng nhập Google để lưu đám mây
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 divide-y divide-[#ffe8d6]/10 md:grid-cols-3 md:divide-x md:divide-y-0">
        {/* 1. Resume last session */}
        <button
          type="button"
          onClick={onResumeLast}
          className="group flex flex-col justify-between gap-2 px-5 py-3.5 text-left transition-colors hover:bg-[#ffe8d6]/[0.03] sm:px-6"
        >
          <div className="w-full min-w-0">
            <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#a9988c]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <FiClock className="h-3.5 w-3.5 text-[#ffb86c]" aria-hidden="true" />
                Lượt học gần nhất
              </span>
              <span className="font-mono text-[10.5px] text-[#9c8b80] tabular-nums">
                {resumeSummary.timeLabel}
              </span>
            </div>
            <p className="mt-1 truncate text-[13.5px] font-semibold text-[#faf3ec]">
              {resumeSummary.label}
            </p>
            <p className="mt-0.5 truncate text-[12px] text-[#b5a397]">{resumeSummary.detail}</p>
          </div>
          <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#ffb86c] group-hover:text-[#ffd6ad]">
            {resumeSummary.hasHistory ? 'Tiếp tục ngay' : 'Bắt đầu'}
            <FiArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>

        {/* 2. Next recommended lesson */}
        <button
          type="button"
          onClick={onOpenNextLesson}
          className="group flex flex-col justify-between gap-2 px-5 py-3.5 text-left transition-colors hover:bg-[#ffe8d6]/[0.03] sm:px-6"
        >
          <div className="w-full min-w-0">
            <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#a9988c]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <FiBookOpen className="h-3.5 w-3.5 text-[#3de0d6]" aria-hidden="true" />
                Bài học tiếp theo
              </span>
              {nextQuestion && (
                <span className="font-mono text-[10.5px] text-[#7fdcd5] tabular-nums">
                  p. {nextQuestion.page}
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-[13.5px] font-semibold text-[#faf3ec]">
              {lessonTitle}
            </p>
            <p className="mt-0.5 truncate text-[12px] text-[#b5a397]">{lessonDetail}</p>
          </div>
          <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#7fdcd5] group-hover:text-[#baf7f2]">
            Học ngay
            <FiArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>

        {/* 3. Next recommended Flashcard */}
        <button
          type="button"
          onClick={onOpenNextFlashcard}
          disabled={!nextFlashcard}
          className="group flex flex-col justify-between gap-2 px-5 py-3.5 text-left transition-colors hover:bg-[#ffe8d6]/[0.03] disabled:opacity-50 sm:px-6"
        >
          <div className="w-full min-w-0">
            <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#a9988c]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <FiLayers className="h-3.5 w-3.5 text-[#ffb86c]" aria-hidden="true" />
                Flashcard tiếp theo
              </span>
              {nextFlashcard && (
                <span
                  className={`font-mono text-[10.5px] tabular-nums ${
                    nextFlashcard.item.group === 'part1' ? 'text-[#7fdcd5]' : 'text-[#ffb86c]'
                  }`}
                >
                  {getDeckShortLabel(nextFlashcard.item.sheet)}
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-[13.5px] font-semibold text-[#faf3ec]">
              {nextFlashcard ? nextFlashcard.item.term : 'Không có thẻ'}
            </p>
            <p className="mt-0.5 truncate text-[11.5px] text-[#cfa98c]">
              {flashcardIpa || nextFlashcard?.reason || ''}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#ffb86c] group-hover:text-[#ffd6ad]">
            {nextFlashcard?.isResumingLast ? 'Mở lại thẻ' : 'Học thẻ này'}
            <FiArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>
      </div>
    </section>
  );
};
