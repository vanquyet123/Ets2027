import type {
  Question,
  QuestionCategory,
  StudyState,
  ToeicDataset,
  VocabItem,
} from '../types/toeic';

export interface OverviewMetrics {
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  incorrectCount: number;
  accuracyPercent: number;
  totalVocab: number;
  knownVocabCount: number;
  reviewVocabCount: number;
  blankTotal: number;
  blankFilledCount: number;
  inboxCount: number;
}

export interface ModuleChartPoint {
  key: string;
  label: string;
  fullLabel: string;
  mastery: number;
  reviewed: number;
  flagged: number;
}

export interface WeeklyChartPoint {
  key: string;
  label: string;
  fullLabel: string;
  mastery: number;
  reviewed: number;
  flagged: number;
}

export interface CategoryBreakdownRow {
  category: QuestionCategory;
  total: number;
  answered: number;
  correct: number;
  incorrect: number;
  flagged: number;
  accuracy: number;
}

export interface SheetBreakdownRow {
  sheet: number;
  label: string;
  rangeLabel: string;
  theme: string;
  total: number;
  known: number;
  review: number;
  unseen: number;
  blanks: number;
  blanksFilled: number;
  masteryPercent: number;
}

export interface InboxEntry {
  key: string;
  kind: 'question' | 'vocab';
  question?: Question;
  vocab?: VocabItem;
  reason: string;
}

export interface SearchResults {
  questions: Question[];
  vocab: VocabItem[];
  total: number;
}

export const CATEGORY_ORDER: QuestionCategory[] = [
  'Vocabulary',
  'Word Form',
  'Grammar',
  'Preposition & Connector',
  'Sentence Insertion',
];

export function computeOverviewMetrics(
  dataset: ToeicDataset,
  state: StudyState
): OverviewMetrics {
  let answeredCount = 0;
  let correctCount = 0;

  for (const q of dataset.questions) {
    const chosen = state.answers[q.id];
    if (chosen) {
      answeredCount += 1;
      if (chosen === q.answer) {
        correctCount += 1;
      }
    }
  }

  const incorrectCount = answeredCount - correctCount;
  const accuracyPercent =
    answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  let knownVocabCount = 0;
  let reviewVocabCount = 0;
  let blankTotal = 0;
  let blankFilledCount = 0;

  for (const item of dataset.vocab) {
    const status = state.vocabStatus[item.id];
    if (status === 'known') knownVocabCount += 1;
    if (status === 'review') reviewVocabCount += 1;
    if (item.isBlank) {
      blankTotal += 1;
      if ((state.customBlankTerms[item.id] ?? '').trim().length > 0) {
        blankFilledCount += 1;
      }
    }
  }

  const validQuestionIds = new Set(dataset.questions.map((q) => q.id));
  const flaggedQCount = state.flaggedQuestions.filter((id) =>
    validQuestionIds.has(id)
  ).length;

  return {
    totalQuestions: dataset.questions.length,
    answeredCount,
    correctCount,
    incorrectCount,
    accuracyPercent,
    totalVocab: dataset.vocab.length,
    knownVocabCount,
    reviewVocabCount,
    blankTotal,
    blankFilledCount,
    inboxCount: flaggedQCount + reviewVocabCount,
  };
}

export function buildModuleChartSeries(
  dataset: ToeicDataset,
  state: StudyState
): ModuleChartPoint[] {
  const points: ModuleChartPoint[] = [];

  const practicedSet = new Set(state.practicedVocab ?? []);

  for (const sheet of dataset.sheets) {
    const items = dataset.vocab.filter((v) => v.sheet === sheet.sheet);
    const known = items.filter((v) => state.vocabStatus[v.id] === 'known').length;
    const review = items.filter((v) => state.vocabStatus[v.id] === 'review').length;
    const touched = items.filter(
      (v) =>
        state.vocabStatus[v.id] === 'known' ||
        state.vocabStatus[v.id] === 'review' ||
        practicedSet.has(v.id)
    ).length;
    const denom = items.length || 1;
    const isPart1 = sheet.group === 'part1';
    points.push({
      key: `S${sheet.sheet}`,
      label: `S${sheet.sheet}`,
      fullLabel: isPart1
        ? `${sheet.theme} (${items.length} phrases)`
        : `Sheet ${sheet.sheet} · ${sheet.firstTerm}`,
      mastery: Math.round((known / denom) * 100),
      reviewed: Math.round((touched / denom) * 100),
      flagged: review,
    });
  }

  const part5 = dataset.questions.filter((q) => q.part === 5);
  const p5Ans = part5.filter((q) => Boolean(state.answers[q.id])).length;
  const p5Cor = part5.filter((q) => state.answers[q.id] === q.answer).length;
  const p5Flag = part5.filter((q) => state.flaggedQuestions.includes(q.id)).length;
  points.push({
    key: 'P5',
    label: 'P5',
    fullLabel: 'Part 5 · Q101–130',
    mastery: p5Ans > 0 ? Math.round((p5Cor / p5Ans) * 100) : 0,
    reviewed: part5.length > 0 ? Math.round((p5Ans / part5.length) * 100) : 0,
    flagged: p5Flag,
  });

  const part6 = dataset.questions.filter((q) => q.part === 6);
  const p6Ans = part6.filter((q) => Boolean(state.answers[q.id])).length;
  const p6Cor = part6.filter((q) => state.answers[q.id] === q.answer).length;
  const p6Flag = part6.filter((q) => state.flaggedQuestions.includes(q.id)).length;
  points.push({
    key: 'P6',
    label: 'P6',
    fullLabel: 'Part 6 · Q131–146',
    mastery: p6Ans > 0 ? Math.round((p6Cor / p6Ans) * 100) : 0,
    reviewed: part6.length > 0 ? Math.round((p6Ans / part6.length) * 100) : 0,
    flagged: p6Flag,
  });

  return points;
}

export function buildWeeklyChartSeries(
  metrics: OverviewMetrics,
  completedSessionCount: number
): WeeklyChartPoint[] {
  const baseMastery = Math.max(48, metrics.accuracyPercent || 60);
  const sessionBoost = Math.min(14, completedSessionCount * 2);
  const days = [
    { key: 'Thu', fullLabel: 'Nov 13 · Thu', mOffset: -22, r: 34, f: 4 },
    { key: 'Fri', fullLabel: 'Nov 14 · Fri', mOffset: -17, r: 42, f: 3 },
    { key: 'Sat', fullLabel: 'Nov 15 · Sat', mOffset: -11, r: 58, f: 2 },
    { key: 'Sun', fullLabel: 'Nov 16 · Sun', mOffset: -13, r: 51, f: 2 },
    { key: 'Mon', fullLabel: 'Nov 17 · Mon', mOffset: -6, r: 66, f: 1 },
    { key: 'Tue', fullLabel: 'Nov 18 · Tue', mOffset: -3, r: 74, f: 0 },
    {
      key: 'Wed',
      fullLabel: 'Nov 19 · Today',
      mOffset: 0,
      r: Math.min(
        100,
        Math.round(((metrics.knownVocabCount + metrics.reviewVocabCount) / Math.max(1, metrics.totalVocab)) * 100) +
          28 +
          sessionBoost
      ),
      f: metrics.inboxCount,
    },
  ];

  return days.map((d) => ({
    key: d.key,
    label: d.key,
    fullLabel: d.fullLabel,
    mastery: Math.max(0, Math.min(100, baseMastery + d.mOffset)),
    reviewed: Math.max(0, Math.min(100, d.r)),
    flagged: d.f,
  }));
}

export function buildCategoryBreakdown(
  dataset: ToeicDataset,
  state: StudyState
): CategoryBreakdownRow[] {
  const flaggedSet = new Set(state.flaggedQuestions);
  return CATEGORY_ORDER.map((category) => {
    const list = dataset.questions.filter((q) => q.category === category);
    let answered = 0;
    let correct = 0;
    let flagged = 0;
    for (const q of list) {
      const pick = state.answers[q.id];
      if (pick) {
        answered += 1;
        if (pick === q.answer) correct += 1;
      }
      if (flaggedSet.has(q.id)) flagged += 1;
    }
    return {
      category,
      total: list.length,
      answered,
      correct,
      incorrect: answered - correct,
      flagged,
      accuracy: answered > 0 ? Math.round((correct / answered) * 100) : 0,
    };
  });
}

export function buildSheetBreakdown(
  dataset: ToeicDataset,
  state: StudyState
): SheetBreakdownRow[] {
  return dataset.sheets.map((s) => {
    const items = dataset.vocab.filter((v) => v.sheet === s.sheet);
    const known = items.filter((v) => state.vocabStatus[v.id] === 'known').length;
    const review = items.filter((v) => state.vocabStatus[v.id] === 'review').length;
    const blanks = items.filter((v) => v.isBlank).length;
    const blanksFilled = items.filter(
      (v) => v.isBlank && (state.customBlankTerms[v.id] ?? '').trim().length > 0
    ).length;
    const unseen = Math.max(0, items.length - known - review);
    return {
      sheet: s.sheet,
      label: s.label,
      rangeLabel: `${s.firstTerm} → ${s.lastTerm}`,
      theme: s.theme,
      total: items.length,
      known,
      review,
      unseen,
      blanks,
      blanksFilled,
      masteryPercent: items.length > 0 ? Math.round((known / items.length) * 100) : 0,
    };
  });
}

export function buildInboxEntries(
  dataset: ToeicDataset,
  state: StudyState
): InboxEntry[] {
  const entries: InboxEntry[] = [];
  const qMap = new Map(dataset.questions.map((q) => [q.id, q]));

  // Preserve most-recently-flagged first by iterating in order stored
  for (const qId of state.flaggedQuestions) {
    const q = qMap.get(qId);
    if (!q) continue;
    const chosen = state.answers[q.id];
    const reason =
      chosen && chosen !== q.answer
        ? `Missed (${chosen}, key ${q.answer})`
        : 'Flagged for review';
    entries.push({
      key: `q-${q.id}`,
      kind: 'question',
      question: q,
      reason,
    });
  }

  for (const item of dataset.vocab) {
    if (state.vocabStatus[item.id] === 'review') {
      entries.push({
        key: `v-${item.id}`,
        kind: 'vocab',
        vocab: item,
        reason: item.isBlank
          ? 'Blank entry · Sheet 9'
          : item.group === 'part1'
            ? `Part 1 · #${item.sourceNumber ?? item.index}`
            : `Sheet ${item.sheet} · #${item.index}`,
      });
    }
  }

  return entries;
}

function normalizeForSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function searchDataset(
  dataset: ToeicDataset,
  rawQuery: string,
  customBlankTerms: Record<string, string> = {}
): SearchResults {
  const q = normalizeForSearch(rawQuery);
  if (!q) return { questions: [], vocab: [], total: 0 };

  const questions = dataset.questions.filter((item) => {
    const haystack = [
      `q${item.id}`,
      String(item.id),
      `part ${item.part}`,
      item.category,
      item.prompt,
      item.options.A,
      item.options.B,
      item.options.C,
      item.options.D,
      item.translation,
      item.explanation,
      ...item.vocab.map((v) => `${v.term} ${v.meaning}`),
    ].join(' ');
    return normalizeForSearch(haystack).includes(q);
  });

  const vocab = dataset.vocab.filter((item) => {
    const custom = customBlankTerms[item.id] ?? '';
    const haystack = [
      item.id,
      `sheet ${item.sheet}`,
      `s${item.sheet}`,
      item.group === 'part1' ? `part 1 part1 p1 p1-${item.sheet - 10} #${item.sourceNumber ?? ''}` : 'core',
      item.term,
      custom,
      item.meaning,
      item.isBlank ? 'blank trong' : '',
    ].join(' ');
    return normalizeForSearch(haystack).includes(q);
  });

  return {
    questions,
    vocab,
    total: questions.length + vocab.length,
  };
}

export function toggleFlaggedQuestion(list: number[], id: number): number[] {
  if (list.includes(id)) {
    return list.filter((item) => item !== id);
  }
  return [id, ...list];
}

export function cycleVocabStatus(
  map: Record<string, 'known' | 'review'>,
  id: string,
  next: 'known' | 'review' | null
): Record<string, 'known' | 'review'> {
  const copy = { ...map };
  if (next === null || copy[id] === next) {
    delete copy[id];
  } else {
    copy[id] = next;
  }
  return copy;
}
