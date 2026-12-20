import type {
  LastActivityKind,
  NavTab,
  OptionKey,
  ProjectStatus,
  Question,
  ResumeState,
  ScheduleSession,
  StudyPreferences,
  StudyState,
  ToeicDataset,
  TtsVoice,
  VocabGroup,
  VocabItem,
  VocabSheet,
  VocabStatus,
} from '../types/toeic';
import { DEFAULT_PREFERENCES, DEFAULT_RESUME, SCHEDULE_SESSIONS } from '../data/dataset';

const VALID_TABS: NavTab[] = [
  'overview',
  'projects',
  'inbox',
  'clients',
  'schedule',
  'reports',
  'settings',
];
const VALID_GROUPS: ('all' | VocabGroup)[] = ['all', 'core', 'part1'];
const VALID_MODES: ('table' | 'flashcards')[] = ['table', 'flashcards'];
const VALID_ACTIVITY: LastActivityKind[] = ['drill', 'flashcard', 'vocab', 'schedule', 'inbox', 'none'];
const VALID_VOICES: TtsVoice[] = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
const VALID_PROJECT_STATUSES: ProjectStatus[] = ['active', 'archived', 'terminated'];
const VALID_OPTIONS: OptionKey[] = ['A', 'B', 'C', 'D'];

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function safeShortString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.slice(0, maxLen);
}

export function sanitizeResumeState(raw: unknown): ResumeState {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_RESUME };
  const r = raw as Record<string, unknown>;
  return {
    activeTab: VALID_TABS.includes(r.activeTab as NavTab)
      ? (r.activeTab as NavTab)
      : DEFAULT_RESUME.activeTab,
    workbenchTab: r.workbenchTab === 'vocab' ? 'vocab' : 'drill',
    selectedQuestionId: clampInt(r.selectedQuestionId, 101, 146, 101),
    vocabGroup: VALID_GROUPS.includes(r.vocabGroup as 'all' | VocabGroup)
      ? (r.vocabGroup as 'all' | VocabGroup)
      : 'all',
    vocabSheet: clampInt(r.vocabSheet, 0, 15, 0),
    vocabMode: VALID_MODES.includes(r.vocabMode as 'table' | 'flashcards')
      ? (r.vocabMode as 'table' | 'flashcards')
      : 'table',
    vocabPage: clampInt(r.vocabPage, 1, 200, 1),
    lastFlashcardId: safeShortString(r.lastFlashcardId, 32),
    lastVocabId: safeShortString(r.lastVocabId, 32),
    lastActivityKind: VALID_ACTIVITY.includes(r.lastActivityKind as LastActivityKind)
      ? (r.lastActivityKind as LastActivityKind)
      : 'none',
    lastActivityLabel: safeShortString(r.lastActivityLabel, 140),
    lastStudiedAtMs:
      typeof r.lastStudiedAtMs === 'number' && Number.isFinite(r.lastStudiedAtMs) && r.lastStudiedAtMs >= 0
        ? Math.floor(r.lastStudiedAtMs)
        : 0,
  };
}

export function sanitizePreferences(raw: unknown): StudyPreferences {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFERENCES };
  const p = raw as Record<string, unknown>;
  return {
    autoShowExplanation:
      typeof p.autoShowExplanation === 'boolean'
        ? p.autoShowExplanation
        : DEFAULT_PREFERENCES.autoShowExplanation,
    showTranslationInDrill:
      typeof p.showTranslationInDrill === 'boolean'
        ? p.showTranslationInDrill
        : DEFAULT_PREFERENCES.showTranslationInDrill,
    keyboardShortcuts:
      typeof p.keyboardShortcuts === 'boolean'
        ? p.keyboardShortcuts
        : DEFAULT_PREFERENCES.keyboardShortcuts,
    compactVocabRows:
      typeof p.compactVocabRows === 'boolean'
        ? p.compactVocabRows
        : DEFAULT_PREFERENCES.compactVocabRows,
    ttsVoice: VALID_VOICES.includes(p.ttsVoice as TtsVoice)
      ? (p.ttsVoice as TtsVoice)
      : DEFAULT_PREFERENCES.ttsVoice,
    autoPlayAudio:
      typeof p.autoPlayAudio === 'boolean' ? p.autoPlayAudio : DEFAULT_PREFERENCES.autoPlayAudio,
    showIpa: typeof p.showIpa === 'boolean' ? p.showIpa : DEFAULT_PREFERENCES.showIpa,
  };
}

export interface SanitizedCloudProgressPayload {
  ownerId: string;
  schemaVersion: number;
  answers: Record<string, OptionKey>;
  flaggedQuestions: number[];
  vocabStatus: Record<string, VocabStatus>;
  practicedVocab: string[];
  customBlankTerms: Record<string, string>;
  completedSessions: string[];
  projectStatuses: Record<'part5-6' | 'vocab-sheets' | 'error-log', ProjectStatus>;
  preferences: StudyPreferences;
  resume: ResumeState;
  userNotes: Record<string, string>;
}

/**
 * Normalizes StudyState so every field matches firebase-blueprint.json & firestore.rules
 * constraints exactly (exact keys, bounded sizes, clean primitives).
 */
export function buildCloudProgressPayload(
  uid: string,
  state: StudyState
): SanitizedCloudProgressPayload {
  const answers: Record<string, OptionKey> = {};
  for (const [k, v] of Object.entries(state.answers ?? {})) {
    const num = Number(k);
    if (Number.isInteger(num) && num >= 101 && num <= 146 && VALID_OPTIONS.includes(v)) {
      answers[String(num)] = v;
    }
  }

  const flaggedQuestions = Array.from(
    new Set(
      (state.flaggedQuestions ?? []).filter(
        (id): id is number => typeof id === 'number' && Number.isInteger(id) && id >= 101 && id <= 146
      )
    )
  ).slice(0, 60);

  const vocabStatus: Record<string, VocabStatus> = {};
  let vsCount = 0;
  for (const [id, st] of Object.entries(state.vocabStatus ?? {})) {
    if (vsCount >= 1300) break;
    if ((st === 'known' || st === 'review') && id.length <= 32) {
      vocabStatus[id] = st;
      vsCount += 1;
    }
  }

  const practicedVocab = Array.from(
    new Set((state.practicedVocab ?? []).filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 32))
  ).slice(0, 1500);

  const customBlankTerms: Record<string, string> = {};
  let cbCount = 0;
  for (const [id, text] of Object.entries(state.customBlankTerms ?? {})) {
    if (cbCount >= 40) break;
    if (typeof text === 'string' && text.trim().length > 0 && id.length <= 32) {
      customBlankTerms[id] = text.trim().slice(0, 120);
      cbCount += 1;
    }
  }

  const completedSessions = Array.from(
    new Set(
      (state.completedSessions ?? []).filter(
        (id) => typeof id === 'string' && id.length > 0 && id.length <= 32
      )
    )
  ).slice(0, 40);

  const ps = state.projectStatuses ?? {
    'part5-6': 'active',
    'vocab-sheets': 'active',
    'error-log': 'active',
  };
  const projectStatuses: Record<'part5-6' | 'vocab-sheets' | 'error-log', ProjectStatus> = {
    'part5-6': VALID_PROJECT_STATUSES.includes(ps['part5-6']) ? ps['part5-6'] : 'active',
    'vocab-sheets': VALID_PROJECT_STATUSES.includes(ps['vocab-sheets']) ? ps['vocab-sheets'] : 'active',
    'error-log': VALID_PROJECT_STATUSES.includes(ps['error-log']) ? ps['error-log'] : 'active',
  };

  const userNotes: Record<string, string> = {};
  let unCount = 0;
  for (const [k, v] of Object.entries(state.userNotes ?? {})) {
    if (unCount >= 200) break;
    if (typeof v === 'string' && k.length <= 40) {
      userNotes[k] = v.slice(0, 500);
      unCount += 1;
    }
  }

  return {
    ownerId: uid,
    schemaVersion: 1,
    answers,
    flaggedQuestions,
    vocabStatus,
    practicedVocab,
    customBlankTerms,
    completedSessions,
    projectStatuses,
    preferences: sanitizePreferences(state.preferences),
    resume: sanitizeResumeState(state.resume),
    userNotes,
  };
}

export function hydrateStudyStateFromCloud(
  data: Partial<SanitizedCloudProgressPayload>,
  fallback: StudyState
): StudyState {
  const answers: Record<number, OptionKey> = {};
  if (data.answers && typeof data.answers === 'object') {
    for (const [k, v] of Object.entries(data.answers)) {
      const id = Number(k);
      if (Number.isInteger(id) && VALID_OPTIONS.includes(v)) {
        answers[id] = v;
      }
    }
  }

  return {
    answers,
    flaggedQuestions: Array.isArray(data.flaggedQuestions)
      ? data.flaggedQuestions.filter((n): n is number => typeof n === 'number' && Number.isInteger(n))
      : [...fallback.flaggedQuestions],
    vocabStatus:
      data.vocabStatus && typeof data.vocabStatus === 'object'
        ? { ...data.vocabStatus }
        : { ...fallback.vocabStatus },
    practicedVocab: Array.isArray(data.practicedVocab)
      ? data.practicedVocab.filter((s): s is string => typeof s === 'string')
      : [...fallback.practicedVocab],
    customBlankTerms:
      data.customBlankTerms && typeof data.customBlankTerms === 'object'
        ? { ...data.customBlankTerms }
        : {},
    completedSessions: Array.isArray(data.completedSessions)
      ? data.completedSessions.filter((s): s is string => typeof s === 'string')
      : [...fallback.completedSessions],
    projectStatuses:
      data.projectStatuses && typeof data.projectStatuses === 'object'
        ? { ...fallback.projectStatuses, ...data.projectStatuses }
        : { ...fallback.projectStatuses },
    preferences: sanitizePreferences(data.preferences),
    resume: sanitizeResumeState(data.resume),
    userNotes:
      data.userNotes && typeof data.userNotes === 'object' ? { ...data.userNotes } : {},
  };
}

export interface NextFlashcardRecommendation {
  item: VocabItem;
  sheetMeta: VocabSheet | undefined;
  isResumingLast: boolean;
  reason: string;
  deckRemaining: number;
}

export interface StudyRecommendations {
  nextQuestion: Question | null;
  remainingQuestions: number;
  nextSession: ScheduleSession | null;
  nextFlashcard: NextFlashcardRecommendation | null;
  nextSheet: VocabSheet | null;
  resumeSummary: {
    hasHistory: boolean;
    label: string;
    detail: string;
    kind: LastActivityKind;
    timeLabel: string;
  };
}

export function formatRelativeTimeVi(timestampMs: number, nowMs = Date.now()): string {
  if (!timestampMs || timestampMs <= 0) return 'Chưa có lượt học trước';
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} ngày trước`;
  return new Date(timestampMs).toLocaleDateString('vi-VN');
}

export function getDeckShortLabel(sheet: number): string {
  if (sheet >= 11) return `P1-${sheet - 10}`;
  return `S${sheet}`;
}

export function computeStudyRecommendations(
  dataset: ToeicDataset,
  state: StudyState,
  nowMs = Date.now()
): StudyRecommendations {
  const resume = sanitizeResumeState(state.resume);
  const doneSessions = new Set(state.completedSessions ?? []);

  // 1. Next unanswered Reading question starting from current resume cursor, wrapping around
  const unanswered = dataset.questions.filter((q) => !state.answers[q.id]);
  const nextQuestion =
    unanswered.find((q) => q.id >= resume.selectedQuestionId) ?? unanswered[0] ?? null;

  // 2. Next incomplete scheduled session
  const nextSession = SCHEDULE_SESSIONS.find((s) => !doneSessions.has(s.id)) ?? null;

  // 3. Smart next Flashcard recommendation
  const vocabById = new Map(dataset.vocab.map((v) => [v.id, v]));
  const sheetByNum = new Map(dataset.sheets.map((s) => [s.sheet, s]));
  const nonBlankVocab = dataset.vocab.filter((v) => !v.isBlank);

  let chosenItem: VocabItem | null = null;
  let isResumingLast = false;
  let reason = '';

  // Priority A: resume the exact last flashcard if still not marked 'known'
  if (resume.lastFlashcardId) {
    const lastItem = vocabById.get(resume.lastFlashcardId);
    if (lastItem && !lastItem.isBlank && state.vocabStatus[lastItem.id] !== 'known') {
      chosenItem = lastItem;
      isResumingLast = true;
      reason =
        state.vocabStatus[lastItem.id] === 'review'
          ? 'Thẻ bạn đánh dấu cần ôn lại'
          : 'Tiếp tục thẻ đang học dở';
    }
  }

  // Priority B: next unseen or review card in the user's last active sheet
  if (!chosenItem && resume.vocabSheet > 0) {
    const sheetCards = nonBlankVocab.filter((v) => v.sheet === resume.vocabSheet);
    const lastIdx = resume.lastFlashcardId
      ? sheetCards.findIndex((v) => v.id === resume.lastFlashcardId)
      : -1;
    const ordered =
      lastIdx >= 0 ? [...sheetCards.slice(lastIdx + 1), ...sheetCards.slice(0, lastIdx + 1)] : sheetCards;
    const reviewPick = ordered.find((v) => state.vocabStatus[v.id] === 'review');
    const unseenPick = ordered.find((v) => !state.vocabStatus[v.id]);
    if (reviewPick) {
      chosenItem = reviewPick;
      reason = `Cần ôn trong ${getDeckShortLabel(reviewPick.sheet)}`;
    } else if (unseenPick) {
      chosenItem = unseenPick;
      reason = `Từ tiếp theo trong ${getDeckShortLabel(unseenPick.sheet)}`;
    }
  }

  // Priority C: any 'review' card across the dataset (Inbox spaced repetition)
  if (!chosenItem) {
    const reviewAny = nonBlankVocab.find((v) => state.vocabStatus[v.id] === 'review');
    if (reviewAny) {
      chosenItem = reviewAny;
      reason = `Ôn lại từ trong Hộp thư (${getDeckShortLabel(reviewAny.sheet)})`;
    }
  }

  // Priority D: first unseen card overall (preferring Part 1 if user was in Part 1)
  if (!chosenItem) {
    const preferredOrder =
      resume.vocabGroup === 'part1'
        ? [
            ...nonBlankVocab.filter((v) => v.group === 'part1'),
            ...nonBlankVocab.filter((v) => v.group !== 'part1'),
          ]
        : nonBlankVocab;
    const nextUnseen = preferredOrder.find((v) => !state.vocabStatus[v.id]);
    if (nextUnseen) {
      chosenItem = nextUnseen;
      reason =
        nextUnseen.group === 'part1'
          ? `Cụm từ Part 1 chưa học (${getDeckShortLabel(nextUnseen.sheet)})`
          : `Từ mới tiếp theo (${getDeckShortLabel(nextUnseen.sheet)})`;
    }
  }

  // Priority E: all cards known — restart from first card for maintenance review
  if (!chosenItem && nonBlankVocab.length > 0) {
    chosenItem = nonBlankVocab[0];
    reason = 'Ôn tập lại từ đầu (đã thuộc hết)';
  }

  let nextFlashcard: NextFlashcardRecommendation | null = null;
  if (chosenItem) {
    const deckItems = nonBlankVocab.filter((v) => v.sheet === chosenItem!.sheet);
    const deckRemaining = deckItems.filter((v) => state.vocabStatus[v.id] !== 'known').length;
    nextFlashcard = {
      item: chosenItem,
      sheetMeta: sheetByNum.get(chosenItem.sheet),
      isResumingLast,
      reason,
      deckRemaining,
    };
  }

  // 4. Next unfinished vocabulary sheet
  const incompleteSheets = dataset.sheets.filter((s) => {
    const items = dataset.vocab.filter((v) => v.sheet === s.sheet && !v.isBlank);
    return items.some((v) => state.vocabStatus[v.id] !== 'known');
  });
  const nextSheet =
    incompleteSheets.find((s) => s.sheet === resume.vocabSheet) ??
    incompleteSheets[0] ??
    dataset.sheets[0] ??
    null;

  // 5. Resume summary copy
  const hasHistory = resume.lastStudiedAtMs > 0 && resume.lastActivityKind !== 'none';
  let summaryLabel = 'Bắt đầu buổi học hôm nay';
  let summaryDetail = nextQuestion
    ? `Câu đọc tiếp theo: Q${nextQuestion.id} (Part ${nextQuestion.part})`
    : 'Đã hoàn thành cả 46 câu Reading';

  if (hasHistory) {
    summaryLabel = resume.lastActivityLabel || 'Buổi học gần nhất';
    summaryDetail =
      resume.lastActivityKind === 'flashcard'
        ? 'Nhấn để mở lại đúng thẻ Flashcard bạn đang dừng'
        : resume.lastActivityKind === 'drill'
          ? `Tiếp tục luyện Reading từ Q${resume.selectedQuestionId}`
          : resume.lastActivityKind === 'vocab'
            ? `Quay lại ${resume.vocabSheet > 0 ? getDeckShortLabel(resume.vocabSheet) : 'kho từ vựng'} trang ${resume.vocabPage}`
            : 'Tiếp tục từ mục bạn vừa xem';
  }

  return {
    nextQuestion,
    remainingQuestions: unanswered.length,
    nextSession,
    nextFlashcard,
    nextSheet,
    resumeSummary: {
      hasHistory,
      label: summaryLabel,
      detail: summaryDetail,
      kind: resume.lastActivityKind,
      timeLabel: formatRelativeTimeVi(resume.lastStudiedAtMs, nowMs),
    },
  };
}
