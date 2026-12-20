import type {
  ProjectModule,
  ScheduleSession,
  SourceClient,
  StudyState,
  ToeicDataset,
  TtsVoice,
  VocabStatus,
} from '../types/toeic';
import { TOEIC_DATASET as CORE_TOEIC_DATASET } from './toeicDataset';
import { PART1_VOCAB_ITEMS, PART1_VOCAB_SHEETS } from './part1Phrases';

export const TTS_VOICES: ReadonlyArray<{ id: TtsVoice; label: string; tone: string }> = [
  { id: 'Kore', label: 'Kore', tone: 'Warm · clear US female' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Bright · crisp neutral' },
  { id: 'Puck', label: 'Puck', tone: 'Friendly · conversational' },
  { id: 'Charon', label: 'Charon', tone: 'Calm · measured male' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Steady · deep articulate' },
];

export const TOEIC_DATASET: ToeicDataset = {
  questions: CORE_TOEIC_DATASET.questions,
  passages: CORE_TOEIC_DATASET.passages,
  vocab: [
    ...CORE_TOEIC_DATASET.vocab.map((item) => ({ ...item, group: 'core' as const })),
    ...PART1_VOCAB_ITEMS,
  ],
  sheets: [
    ...CORE_TOEIC_DATASET.sheets.map((sheet) => ({ ...sheet, group: 'core' as const })),
    ...PART1_VOCAB_SHEETS,
  ],
};

export const PROJECT_MODULES: ProjectModule[] = [
  {
    id: 'part5-6',
    title: 'TOEIC Part 5 & 6 (Q101–146)',
    subtitle: 'Incomplete sentences and text completion with Vietnamese explanations and vocab notes.',
    source: 'PH Windy TOEIC · pp. 16–22',
    totalItems: TOEIC_DATASET.questions.length,
    unit: 'questions',
    updatedLabel: '19 Nov 2026',
  },
  {
    id: 'vocab-sheets',
    title: 'Vocabulary & Part 1 Phrases (1,180 terms)',
    subtitle:
      'Ten core business decks (800 terms, 29 recall blanks in S9) plus 380 TOEIC Part 1 action & scene phrases with studio AI voice audio.',
    source: 'Sheets 1–10 · Part 1 (S11–15)',
    totalItems: TOEIC_DATASET.vocab.length,
    unit: 'terms',
    updatedLabel: '19 Nov 2026',
  },
  {
    id: 'error-log',
    title: 'Mock Error Log',
    subtitle: 'Flagged reading questions and vocabulary entries synced directly with the Inbox queue.',
    source: 'Active review queue',
    totalItems: 12,
    unit: 'flagged',
    updatedLabel: 'Live sync',
  },
];

export const SOURCE_CLIENTS: SourceClient[] = [
  {
    id: 'ph-windy',
    name: 'PH Windy TOEIC',
    role: 'Primary Reading Pack',
    pages: 'pp. 16–22',
    questionIds: TOEIC_DATASET.questions.map((q) => q.id),
    summary: 'Complete extracted Reading Part 5 & 6 section plus the 10 companion vocabulary sheets.',
    focusAreas: ['Word Form', 'Vocabulary', 'Grammar', 'Sentence Insertion'],
  },
  {
    id: 'raiun',
    name: 'Raiun Soft Drink Co.',
    role: 'Part 6 · Notice',
    pages: 'p. 19',
    questionIds: [131, 132, 133, 134],
    summary: 'Overnight maintenance memo regarding Akimoto Pump replacement and conveyor belt upkeep.',
    focusAreas: ['Pronouns', 'Sentence Insertion', 'Determiners', 'Modal Verbs'],
  },
  {
    id: 'caradine',
    name: 'Caradine Chocolate',
    role: 'Part 6 · Information',
    pages: 'p. 20',
    questionIds: [135, 136, 137, 138],
    summary: 'Visitor guide for the Zurich factory tour covering interactive exhibits and cocoa sourcing.',
    focusAreas: ['Collocations', 'Sentence Insertion', 'Adjectives', 'Transitions'],
  },
  {
    id: 'joumbly',
    name: 'Joumbly',
    role: 'Part 6 · E-mail',
    pages: 'p. 21',
    questionIds: [139, 140, 141, 142],
    summary: 'Customer support promotion offering Mr. Sadler a 30-day premium task management trial.',
    focusAreas: ['Reflexive Pronouns', 'Business Verbs', 'Participles', 'Sentence Insertion'],
  },
  {
    id: 'sepp',
    name: 'Sepp Rental Cars',
    role: 'Part 6 · Policy',
    pages: 'p. 22',
    questionIds: [143, 144, 145, 146],
    summary: 'Late return terms outlining the 30-minute grace period, hourly fees, and rental extensions.',
    focusAreas: ['Sentence Insertion', 'Prepositions', 'Participles', 'Policy Nouns'],
  },
  {
    id: 'part5-firms',
    name: 'Part 5 Featured Firms',
    role: 'Part 5 · 30 Standalone Items',
    pages: 'pp. 16–18',
    questionIds: Array.from({ length: 30 }, (_, i) => 101 + i),
    summary:
      'Deltacore Enterprises, Brower Tech, Galaxy Gym, Rainier Travel, Mesa Clothing, Pappas Financial, Hazelwood Museum, Kesawani Packaging, and Starling Industries.',
    focusAreas: ['Word Form', 'Collocations', 'Prepositions', 'Passive Voice'],
  },
];

export const SCHEDULE_SESSIONS: ScheduleSession[] = [
  {
    id: 'sess-01',
    dayLabel: 'Day 01',
    dateLabel: '16 Nov',
    title: 'Sheet 1 · gala → up-to-date',
    cadence: 'New',
    durationMin: 20,
    target: { kind: 'sheet', sheet: 1 },
  },
  {
    id: 'sess-02',
    dayLabel: 'Day 02',
    dateLabel: '17 Nov',
    title: 'Sheet 2 · correction → attendant',
    cadence: 'New',
    durationMin: 20,
    target: { kind: 'sheet', sheet: 2 },
  },
  {
    id: 'sess-03',
    dayLabel: 'Day 03',
    dateLabel: '18 Nov',
    title: 'Part 5 Drill · Q101–115 (pp. 16–17)',
    cadence: 'Drill',
    durationMin: 15,
    target: { kind: 'questions', questionId: 101, label: 'Q101–115' },
  },
  {
    id: 'sess-04',
    dayLabel: 'Day 04',
    dateLabel: '19 Nov',
    title: 'Sheet 3 · minutes → in regard to',
    cadence: 'New',
    durationMin: 20,
    target: { kind: 'sheet', sheet: 3 },
  },
  {
    id: 'sess-05',
    dayLabel: 'Day 04',
    dateLabel: '19 Nov',
    title: 'Inbox Error Log Checkpoint',
    cadence: 'Review +1d',
    durationMin: 12,
    target: { kind: 'inbox' },
  },
  {
    id: 'sess-06',
    dayLabel: 'Day 05',
    dateLabel: '20 Nov',
    title: 'Sheet 4 · caution → tenacity',
    cadence: 'New',
    durationMin: 20,
    target: { kind: 'sheet', sheet: 4 },
  },
  {
    id: 'sess-07',
    dayLabel: 'Day 06',
    dateLabel: '21 Nov',
    title: 'Part 5 Drill · Q116–130 (pp. 17–18)',
    cadence: 'Drill',
    durationMin: 15,
    target: { kind: 'questions', questionId: 116, label: 'Q116–130' },
  },
  {
    id: 'sess-08',
    dayLabel: 'Day 07',
    dateLabel: '22 Nov',
    title: 'Sheet 5 & 6 · knowledgeable → commission',
    cadence: 'New',
    durationMin: 30,
    target: { kind: 'sheet', sheet: 5 },
  },
  {
    id: 'sess-09',
    dayLabel: 'Day 08',
    dateLabel: '23 Nov',
    title: 'Sheets 1–3 Spaced Recall',
    cadence: 'Review +3d',
    durationMin: 18,
    target: { kind: 'sheet', sheet: 1 },
  },
  {
    id: 'sess-10',
    dayLabel: 'Day 09',
    dateLabel: '24 Nov',
    title: 'Part 6 Passages · Q131–146 (pp. 19–22)',
    cadence: 'Drill',
    durationMin: 20,
    target: { kind: 'questions', questionId: 131, label: 'Q131–146' },
  },
  {
    id: 'sess-11',
    dayLabel: 'Day 10',
    dateLabel: '25 Nov',
    title: 'Sheet 7 & 8 · applicant → take into consideration',
    cadence: 'New',
    durationMin: 30,
    target: { kind: 'sheet', sheet: 7 },
  },
  {
    id: 'sess-12',
    dayLabel: 'Day 11',
    dateLabel: '26 Nov',
    title: 'Sheet 9 Recall Blanks · encrypted → objective',
    cadence: 'Review +3d',
    durationMin: 25,
    target: { kind: 'sheet', sheet: 9 },
  },
  {
    id: 'sess-13',
    dayLabel: 'Day 12',
    dateLabel: '27 Nov',
    title: 'Sheet 10 Core Review · merchandise → newcomer',
    cadence: 'Review +7d',
    durationMin: 22,
    target: { kind: 'sheet', sheet: 10 },
  },
  {
    id: 'sess-14',
    dayLabel: 'Day 13',
    dateLabel: '28 Nov',
    title: 'Part 1 Phrases · Actions & Indoors (S11–12)',
    cadence: 'New',
    durationMin: 25,
    target: { kind: 'sheet', sheet: 11 },
  },
  {
    id: 'sess-15',
    dayLabel: 'Day 14',
    dateLabel: '29 Nov',
    title: 'Part 1 Phrases · Transit, Retail & Dining (S13–15)',
    cadence: 'New',
    durationMin: 28,
    target: { kind: 'sheet', sheet: 13 },
  },
];

// Deterministic initial 8 flagged vocabulary entries (4 questions + 8 vocab = 12 Inbox)
export const SEEDED_REVIEW_VOCAB_IDS = [
  's1-77', // defray
  's2-54', // prefabricated
  's3-51', // curate
  's4-29', // expedite
  's5-71', // procurement
  's6-50', // consortium
  's7-37', // liaison
  's8-76', // alleviate
] as const;

// 4 pre-answered incorrect questions flagged in Inbox
export const SEEDED_FLAGGED_QUESTIONS = [113, 123, 130, 144];

// 22 answered (18 correct, 4 incorrect -> 18/22 = 81.8% -> 82%)
// Q101, Q102, Q103 remain unanswered so the drill opens ready for immediate interaction.
const SEEDED_ANSWERS: StudyState['answers'] = {
  104: 'A',
  105: 'C',
  106: 'C',
  107: 'A',
  108: 'D',
  109: 'A',
  110: 'D',
  111: 'A',
  113: 'C', // incorrect (key B)
  114: 'B',
  115: 'D',
  116: 'A',
  118: 'D',
  119: 'C',
  121: 'B',
  123: 'C', // incorrect (key B)
  125: 'C',
  126: 'C',
  130: 'B', // incorrect (key D)
  131: 'A',
  135: 'D',
  144: 'B', // incorrect (key A)
};

// Known counts per sheet (skipping Sheet 9 blanks and the 8 review entries)
const SEEDED_KNOWN_TARGETS: Record<number, number> = {
  1: 68,
  2: 62,
  3: 56,
  4: 50,
  5: 46,
  6: 44,
  7: 38,
  8: 34,
  9: 24,
  10: 58,
};

function buildSeededVocabStatus(): Record<string, VocabStatus> {
  const status: Record<string, VocabStatus> = {};
  const reviewSet = new Set<string>(SEEDED_REVIEW_VOCAB_IDS);

  for (const id of SEEDED_REVIEW_VOCAB_IDS) {
    status[id] = 'review';
  }

  for (let sheet = 1; sheet <= 10; sheet += 1) {
    const target = SEEDED_KNOWN_TARGETS[sheet] ?? 0;
    let added = 0;
    const items = TOEIC_DATASET.vocab.filter((v) => v.sheet === sheet);
    for (const item of items) {
      if (added >= target) break;
      if (reviewSet.has(item.id) || item.isBlank) continue;
      status[item.id] = 'known';
      added += 1;
    }
  }

  return status;
}

function buildSeededPracticedVocab(status: Record<string, VocabStatus>): string[] {
  const extraTargets: Record<number, number> = {
    1: 9,
    2: 11,
    3: 13,
    4: 15,
    5: 14,
    6: 12,
    7: 16,
    8: 15,
    9: 18,
    10: 12,
  };
  const practiced: string[] = [];
  for (let sheet = 1; sheet <= 10; sheet += 1) {
    let added = 0;
    const extra = extraTargets[sheet] ?? 0;
    const items = TOEIC_DATASET.vocab.filter((v) => v.sheet === sheet);
    for (const item of items) {
      if (added >= extra) break;
      if (status[item.id]) continue;
      practiced.push(item.id);
      added += 1;
    }
  }
  return practiced;
}

export const DEFAULT_PREFERENCES: StudyState['preferences'] = {
  autoShowExplanation: true,
  showTranslationInDrill: true,
  keyboardShortcuts: true,
  compactVocabRows: true,
  ttsVoice: 'Kore',
  autoPlayAudio: true,
  showIpa: true,
};

export const DEFAULT_RESUME: NonNullable<StudyState['resume']> = {
  activeTab: 'overview',
  workbenchTab: 'drill',
  selectedQuestionId: 101,
  vocabGroup: 'all',
  vocabSheet: 0,
  vocabMode: 'table',
  vocabPage: 1,
  lastFlashcardId: '',
  lastVocabId: '',
  lastActivityKind: 'none',
  lastActivityLabel: '',
  lastStudiedAtMs: 0,
};

export function createInitialStudyState(): StudyState {
  const vocabStatus = buildSeededVocabStatus();
  return {
    answers: { ...SEEDED_ANSWERS },
    flaggedQuestions: [...SEEDED_FLAGGED_QUESTIONS],
    vocabStatus,
    practicedVocab: buildSeededPracticedVocab(vocabStatus),
    customBlankTerms: {},
    completedSessions: ['sess-01', 'sess-02', 'sess-03'],
    projectStatuses: {
      'part5-6': 'active',
      'vocab-sheets': 'active',
      'error-log': 'active',
    },
    preferences: { ...DEFAULT_PREFERENCES },
    resume: { ...DEFAULT_RESUME },
    userNotes: {},
  };
}

export function createBlankStudyState(): StudyState {
  return {
    answers: {},
    flaggedQuestions: [],
    vocabStatus: {},
    practicedVocab: [],
    customBlankTerms: {},
    completedSessions: [],
    projectStatuses: {
      'part5-6': 'active',
      'vocab-sheets': 'active',
      'error-log': 'active',
    },
    preferences: { ...DEFAULT_PREFERENCES },
    resume: { ...DEFAULT_RESUME },
    userNotes: {},
  };
}

export const RELEASE_NOTES_3_0 = {
  version: '3.0',
  date: '19 NOV 2026',
  summary:
    'Complete import of the TOEIC Reading Part 5–6 pack (pp. 16–22), 10 core vocabulary sheets (800 terms), and 380 TOEIC Part 1 action & scene phrases with natural studio AI voice playback.',
  highlights: [
    '46 Reading questions (Q101–146) with Part 6 passage context, Vietnamese explanations, translations, and clickable audio vocabulary notes.',
    '1,180 vocabulary entries: 800 core terms (Sheets 1–10) plus 380 Part 1 action & scene phrases (Sheets 11–15).',
    'Natural studio AI voice audio (non-robotic) with 5 voice options and instant browser caching across table, flashcards, search, and inbox.',
    'Sheet 9 recall blank support (29 [Trống] entries) with editable local-saved answers.',
    'Dynamic Inbox badge linking missed or flagged questions and "Review" vocabulary terms.',
  ],
};

export const KEYBOARD_SHORTCUTS = [
  { keys: '/', action: 'Focus global search' },
  { keys: 'Esc', action: 'Clear search or close modal' },
  { keys: '[', action: 'Collapse or expand sidebar' },
  { keys: 'A – D', action: 'Select option in Question Drill' },
  { keys: 'J / K', action: 'Next / previous item' },
  { keys: 'E', action: 'Toggle explanation panel' },
  { keys: 'F', action: 'Flag or unflag current question' },
  { keys: 'Space', action: 'Flip active flashcard' },
  { keys: 'S', action: 'Play audio in Flashcards' },
];
