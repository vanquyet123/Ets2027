export type OptionKey = 'A' | 'B' | 'C' | 'D';

export type QuestionCategory =
  | 'Word Form'
  | 'Vocabulary'
  | 'Grammar'
  | 'Preposition & Connector'
  | 'Sentence Insertion';

export interface QuestionVocabNote {
  term: string;
  meaning: string;
}

export interface Passage {
  id: string;
  page: number;
  range: [number, number];
  kind: string;
  title: string;
  company: string;
  headerLines?: string[];
  paragraphs: string[];
  signOff?: string[];
}

export interface Question {
  id: number;
  part: 5 | 6;
  page: number;
  passageId?: string;
  prompt: string;
  options: Record<OptionKey, string>;
  answer: OptionKey;
  explanation: string;
  translation: string;
  vocab: QuestionVocabNote[];
  category: QuestionCategory;
}

export type VocabGroup = 'core' | 'part1';

export type TtsVoice = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export interface VocabItem {
  id: string;
  sheet: number;
  index: number;
  term: string;
  meaning: string;
  isBlank: boolean;
  group?: VocabGroup;
  sourceNumber?: number;
}

export interface VocabSheet {
  sheet: number;
  label: string;
  firstTerm: string;
  lastTerm: string;
  count: number;
  blankCount: number;
  theme: string;
  group?: VocabGroup;
}

export interface ToeicDataset {
  questions: Question[];
  passages: Passage[];
  vocab: VocabItem[];
  sheets: VocabSheet[];
}

export type VocabStatus = 'known' | 'review';

export type ProjectStatus = 'active' | 'archived' | 'terminated';

export type ProjectId = 'part5-6' | 'vocab-sheets' | 'error-log';

export interface ProjectModule {
  id: ProjectId;
  title: string;
  subtitle: string;
  source: string;
  totalItems: number;
  unit: string;
  updatedLabel: string;
}

export interface StudyPreferences {
  autoShowExplanation: boolean;
  showTranslationInDrill: boolean;
  keyboardShortcuts: boolean;
  compactVocabRows: boolean;
  ttsVoice: TtsVoice;
  autoPlayAudio: boolean;
  showIpa: boolean;
}

export type LastActivityKind = 'drill' | 'flashcard' | 'vocab' | 'schedule' | 'inbox' | 'none';

export interface ResumeState {
  activeTab: NavTab;
  workbenchTab: 'drill' | 'vocab';
  selectedQuestionId: number;
  vocabGroup: 'all' | VocabGroup;
  vocabSheet: number;
  vocabMode: 'table' | 'flashcards';
  vocabPage: number;
  lastFlashcardId: string;
  lastVocabId: string;
  lastActivityKind: LastActivityKind;
  lastActivityLabel: string;
  lastStudiedAtMs: number;
}

export interface StudyState {
  answers: Record<number, OptionKey>;
  flaggedQuestions: number[];
  vocabStatus: Record<string, VocabStatus>;
  practicedVocab: string[];
  customBlankTerms: Record<string, string>;
  completedSessions: string[];
  projectStatuses: Record<ProjectId, ProjectStatus>;
  preferences: StudyPreferences;
  resume?: ResumeState;
  userNotes: Record<string, string>;
}

export type NavTab =
  | 'overview'
  | 'projects'
  | 'inbox'
  | 'clients'
  | 'schedule'
  | 'reports'
  | 'settings';

export type ProjectFilter = 'all' | ProjectStatus;

export interface ScheduleSession {
  id: string;
  dayLabel: string;
  dateLabel: string;
  title: string;
  cadence: 'New' | 'Review +1d' | 'Review +3d' | 'Review +7d' | 'Drill';
  durationMin: number;
  target:
    | { kind: 'sheet'; sheet: number }
    | { kind: 'questions'; questionId: number; label: string }
    | { kind: 'inbox' };
}

export interface SourceClient {
  id: string;
  name: string;
  role: string;
  pages: string;
  questionIds: number[];
  summary: string;
  focusAreas: string[];
}
