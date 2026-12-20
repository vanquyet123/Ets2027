import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { FiCheckCircle, FiLayers, FiMenu, FiPlay, FiX } from 'react-icons/fi';
import type {
  NavTab,
  OptionKey,
  ProjectFilter,
  ProjectId,
  ProjectStatus,
  ResumeState,
  ScheduleSession,
  StudyPreferences,
  StudyState,
  VocabGroup,
  VocabStatus,
} from './types/toeic';
import {
  DEFAULT_RESUME,
  PROJECT_MODULES,
  SCHEDULE_SESSIONS,
  TOEIC_DATASET,
  createBlankStudyState,
  createInitialStudyState,
} from './data/dataset';
import {
  computeOverviewMetrics,
  cycleVocabStatus,
  searchDataset,
  toggleFlaggedQuestion,
} from './utils/studyLogic';
import {
  computeStudyRecommendations,
  getDeckShortLabel,
  sanitizePreferences,
  sanitizeResumeState,
} from './utils/resumeLogic';
import {
  auth,
  deleteCloudProgress,
  loadCloudProgress,
  recordUserLoginProfile,
  saveCloudProgress,
  signInWithGoogle,
  signOutFirebase,
} from './firebase';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { CurvedSidebar } from './components/CurvedSidebar';
import { OverviewView } from './components/OverviewView';
import { ProjectsView } from './components/ProjectsView';
import { InboxView } from './components/InboxView';
import { ClientsView } from './components/ClientsView';
import { ScheduleView } from './components/ScheduleView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { SearchResultsView } from './components/SearchResultsView';
import { LockedScreen, LogoutModal, ReleaseNotesModal } from './components/Modals';
import { AudioProvider } from './components/AudioProvider';
import type { SyncStatus } from './components/ContinueBanner';

const STORAGE_KEY = 'codexr-toeic-workspace-v3';
const AUTOPLAY_MIGRATION_KEY = 'codexr-toeic-autoplay-on-v1';

function loadStudyState(): StudyState {
  if (typeof window === 'undefined') return createInitialStudyState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialStudyState();
    const parsed = JSON.parse(raw) as Partial<StudyState>;
    const fallback = createInitialStudyState();
    const mergedPreferences = sanitizePreferences(parsed.preferences ?? fallback.preferences);
    if (!window.localStorage.getItem(AUTOPLAY_MIGRATION_KEY)) {
      mergedPreferences.autoPlayAudio = true;
      window.localStorage.setItem(AUTOPLAY_MIGRATION_KEY, '1');
    }
    return {
      answers:
        parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : fallback.answers,
      flaggedQuestions: Array.isArray(parsed.flaggedQuestions)
        ? parsed.flaggedQuestions
        : fallback.flaggedQuestions,
      vocabStatus:
        parsed.vocabStatus && typeof parsed.vocabStatus === 'object'
          ? parsed.vocabStatus
          : fallback.vocabStatus,
      practicedVocab: Array.isArray(parsed.practicedVocab)
        ? parsed.practicedVocab
        : fallback.practicedVocab,
      customBlankTerms:
        parsed.customBlankTerms && typeof parsed.customBlankTerms === 'object'
          ? parsed.customBlankTerms
          : {},
      completedSessions: Array.isArray(parsed.completedSessions)
        ? parsed.completedSessions
        : fallback.completedSessions,
      projectStatuses:
        parsed.projectStatuses && typeof parsed.projectStatuses === 'object'
          ? { ...fallback.projectStatuses, ...parsed.projectStatuses }
          : fallback.projectStatuses,
      preferences: mergedPreferences,
      resume: sanitizeResumeState(parsed.resume),
      userNotes: parsed.userNotes && typeof parsed.userNotes === 'object' ? parsed.userNotes : {},
    };
  } catch {
    return createInitialStudyState();
  }
}

export default function App() {
  const initialState = useMemo(() => loadStudyState(), []);
  const initialResume = useMemo(
    () => sanitizeResumeState(initialState.resume),
    [initialState.resume]
  );

  const [studyState, setStudyState] = useState<StudyState>(initialState);
  const [activeTab, setActiveTab] = useState<NavTab>(initialResume.activeTab);
  const [projectFilter, setProjectFilter] = useState<ProjectFilter>('all');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [releaseNotesOpen, setReleaseNotesOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [locked, setLocked] = useState(false);

  // Workbench & exact resume cursor state
  const [workbenchTab, setWorkbenchTab] = useState<'drill' | 'vocab'>(initialResume.workbenchTab);
  const [selectedQuestionId, setSelectedQuestionId] = useState<number>(
    initialResume.selectedQuestionId
  );
  const [vocabInitialGroup, setVocabInitialGroup] = useState<'all' | VocabGroup>(
    initialResume.vocabGroup
  );
  const [vocabInitialSheet, setVocabInitialSheet] = useState<number>(initialResume.vocabSheet);
  const [vocabInitialMode, setVocabInitialMode] = useState<'table' | 'flashcards'>(
    initialResume.vocabMode
  );
  const [vocabInitialPage, setVocabInitialPage] = useState<number>(initialResume.vocabPage);
  const [vocabInitialCardId, setVocabInitialCardId] = useState<string>(
    initialResume.lastFlashcardId
  );
  const [vocabLaunchToken, setVocabLaunchToken] = useState<number>(0);

  // Auth & Firestore Cloud Sync state
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('guest');
  const [syncToast, setSyncToast] = useState<{ tone: 'ok' | 'error'; message: string } | null>(
    null
  );

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const workbenchRef = useRef<HTMLDivElement | null>(null);
  const latestStateRef = useRef<StudyState>(studyState);
  latestStateRef.current = studyState;
  const authUserRef = useRef<User | null>(authUser);
  authUserRef.current = authUser;
  const cloudDocExistsRef = useRef(false);
  const isHydratingRef = useRef(false);
  const pendingSaveTimerRef = useRef<number | null>(null);
  const isDirtyCloudRef = useRef(false);

  const showToast = useCallback((tone: 'ok' | 'error', message: string) => {
    setSyncToast({ tone, message });
    window.setTimeout(() => {
      setSyncToast((current) => (current?.message === message ? null : current));
    }, 5200);
  }, []);

  const applyResumeToNavigation = useCallback((rawResume: ResumeState | undefined) => {
    const r = sanitizeResumeState(rawResume);
    setActiveTab(r.activeTab);
    setWorkbenchTab(r.workbenchTab);
    setSelectedQuestionId(r.selectedQuestionId);
    setVocabInitialGroup(r.vocabGroup);
    setVocabInitialSheet(r.vocabSheet);
    setVocabInitialMode(r.vocabMode);
    setVocabInitialPage(r.vocabPage);
    setVocabInitialCardId(r.lastFlashcardId);
    setVocabLaunchToken((t) => t + 1);
  }, []);

  const flushCloudSave = useCallback(async () => {
    const user = authUserRef.current;
    if (!user || isHydratingRef.current || !isDirtyCloudRef.current) return;
    if (pendingSaveTimerRef.current !== null) {
      window.clearTimeout(pendingSaveTimerRef.current);
      pendingSaveTimerRef.current = null;
    }
    try {
      setSyncStatus('syncing');
      isDirtyCloudRef.current = false;
      await saveCloudProgress(user.uid, latestStateRef.current, cloudDocExistsRef.current);
      cloudDocExistsRef.current = true;
      setSyncStatus('synced');
    } catch {
      isDirtyCloudRef.current = true;
      setSyncStatus('error');
    }
  }, []);

  // Persist locally on every change (offline-safe backup for guests and signed-in users)
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(studyState));
    } catch {
      // Ignore storage quota errors in restricted sandboxes
    }
  }, [studyState]);

  // Debounced cloud save when authenticated
  useEffect(() => {
    if (!authUser || isHydratingRef.current || syncStatus === 'loading') return;
    isDirtyCloudRef.current = true;
    if (pendingSaveTimerRef.current !== null) {
      window.clearTimeout(pendingSaveTimerRef.current);
    }
    pendingSaveTimerRef.current = window.setTimeout(() => {
      pendingSaveTimerRef.current = null;
      void flushCloudSave();
    }, 1200);
    return () => {
      if (pendingSaveTimerRef.current !== null) {
        window.clearTimeout(pendingSaveTimerRef.current);
        pendingSaveTimerRef.current = null;
      }
    };
  }, [studyState, authUser, syncStatus, flushCloudSave]);

  // Flush pending cloud writes when closing tab or backgrounding
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void flushCloudSave();
      }
    };
    const handlePageHide = () => {
      void flushCloudSave();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [flushCloudSave]);

  // Listen to Firebase Google Auth state and hydrate/migrate progress cleanly
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      if (!user) {
        setAuthUser(null);
        cloudDocExistsRef.current = false;
        isDirtyCloudRef.current = false;
        setSyncStatus('guest');
        return;
      }

      setAuthUser(user);
      setLocked(false);
      setSyncStatus('loading');
      isHydratingRef.current = true;

      try {
        const profile = await recordUserLoginProfile(user);
        const cloud = await loadCloudProgress(user.uid, createInitialStudyState());
        if (!active) return;

        if (cloud.exists && cloud.state) {
          cloudDocExistsRef.current = true;
          isDirtyCloudRef.current = false;
          setStudyState(cloud.state);
          applyResumeToNavigation(cloud.state.resume);
          setSyncStatus('synced');
          showToast(
            'ok',
            `Đã khôi phục tiến độ của ${profile.displayName || profile.email} (lượt đăng nhập #${profile.loginCount}).`
          );
        } else {
          // First Google sign-in: migrate existing localStorage progress into Firestore
          cloudDocExistsRef.current = false;
          await saveCloudProgress(user.uid, latestStateRef.current, false);
          if (!active) return;
          cloudDocExistsRef.current = true;
          isDirtyCloudRef.current = false;
          setSyncStatus('synced');
          showToast('ok', 'Đã đồng bộ tiến độ trên máy lên tài khoản Google của bạn.');
        }
      } catch {
        if (!active) return;
        setSyncStatus('error');
        showToast(
          'error',
          'Không thể đồng bộ đám mây lúc này. Dữ liệu vẫn được lưu an toàn trên trình duyệt.'
        );
      } finally {
        window.setTimeout(() => {
          isHydratingRef.current = false;
        }, 50);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [applyResumeToNavigation, showToast]);

  const handleSignIn = useCallback(async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code === 'auth/popup-closed-by-user') return;
      showToast(
        'error',
        code === 'auth/popup-blocked'
          ? 'Trình duyệt đã chặn cửa sổ đăng nhập Google. Vui lòng cho phép popup và thử lại.'
          : 'Đăng nhập Google chưa thành công. Bạn vẫn có thể tiếp tục học với bản lưu trên máy.'
      );
    }
  }, [showToast]);

  const handleSignOutOrLock = useCallback(async () => {
    setLogoutOpen(false);
    if (authUserRef.current) {
      await flushCloudSave();
      try {
        await signOutFirebase();
      } catch {
        // Proceed cleanly to locked state even if sign-out hits network issues
      }
    }
    setLocked(true);
  }, [flushCloudSave]);

  const metrics = useMemo(
    () => computeOverviewMetrics(TOEIC_DATASET, studyState),
    [studyState]
  );

  const recommendations = useMemo(
    () => computeStudyRecommendations(TOEIC_DATASET, studyState),
    [studyState]
  );

  const searchResults = useMemo(
    () => searchDataset(TOEIC_DATASET, searchQuery, studyState.customBlankTerms),
    [searchQuery, studyState.customBlankTerms]
  );

  // Global keyboard shortcuts: / to search, Esc to close/clear, [ to toggle sidebar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (locked) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (releaseNotesOpen) {
          setReleaseNotesOpen(false);
        } else if (logoutOpen) {
          setLogoutOpen(false);
        } else if (mobileMenuOpen) {
          setMobileMenuOpen(false);
        } else if (searchQuery) {
          setSearchQuery('');
          searchInputRef.current?.blur();
        }
        return;
      }

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        if (sidebarCollapsed) {
          setSidebarCollapsed(false);
          window.setTimeout(() => searchInputRef.current?.focus(), 120);
        } else {
          searchInputRef.current?.focus();
        }
      } else if (e.key === '[') {
        e.preventDefault();
        setSidebarCollapsed((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [locked, releaseNotesOpen, logoutOpen, mobileMenuOpen, searchQuery, sidebarCollapsed]);

  const handleUpdateResume = useCallback((patch: Partial<ResumeState>) => {
    setStudyState((prev) => {
      const current = sanitizeResumeState(prev.resume);
      const next: ResumeState = sanitizeResumeState({ ...current, ...patch });
      const changed =
        next.activeTab !== current.activeTab ||
        next.workbenchTab !== current.workbenchTab ||
        next.selectedQuestionId !== current.selectedQuestionId ||
        next.vocabGroup !== current.vocabGroup ||
        next.vocabSheet !== current.vocabSheet ||
        next.vocabMode !== current.vocabMode ||
        next.vocabPage !== current.vocabPage ||
        next.lastFlashcardId !== current.lastFlashcardId ||
        next.lastVocabId !== current.lastVocabId ||
        next.lastActivityKind !== current.lastActivityKind ||
        next.lastActivityLabel !== current.lastActivityLabel;
      if (!changed) return prev;
      return { ...prev, resume: next };
    });
  }, []);

  const handleAnswer = (questionId: number, option: OptionKey) => {
    const q = TOEIC_DATASET.questions.find((item) => item.id === questionId);
    setStudyState((prev) => ({
      ...prev,
      answers: { ...prev.answers, [questionId]: option },
      resume: sanitizeResumeState({
        ...prev.resume,
        activeTab: 'overview',
        workbenchTab: 'drill',
        selectedQuestionId: questionId,
        lastActivityKind: 'drill',
        lastActivityLabel: q
          ? `Reading Q${questionId} (Part ${q.part})`
          : `Reading Q${questionId}`,
        lastStudiedAtMs: Date.now(),
      }),
    }));
  };

  const handleClearAnswer = (questionId: number) => {
    setStudyState((prev) => {
      const next = { ...prev.answers };
      delete next[questionId];
      return { ...prev, answers: next };
    });
  };

  const handleToggleFlag = (questionId: number) => {
    setStudyState((prev) => ({
      ...prev,
      flaggedQuestions: toggleFlaggedQuestion(prev.flaggedQuestions, questionId),
      resume: sanitizeResumeState({
        ...prev.resume,
        selectedQuestionId: questionId,
        lastStudiedAtMs: Date.now(),
      }),
    }));
  };

  const handleMarkVocabPracticed = useCallback((id: string) => {
    setStudyState((prev) => {
      if (prev.practicedVocab.includes(id)) return prev;
      return {
        ...prev,
        practicedVocab: [...prev.practicedVocab, id],
      };
    });
  }, []);

  const handleSetVocabStatus = (id: string, next: VocabStatus | null) => {
    const item = TOEIC_DATASET.vocab.find((v) => v.id === id);
    setStudyState((prev) => ({
      ...prev,
      vocabStatus: cycleVocabStatus(prev.vocabStatus, id, next),
      practicedVocab: prev.practicedVocab.includes(id)
        ? prev.practicedVocab
        : [...prev.practicedVocab, id],
      resume: sanitizeResumeState({
        ...prev.resume,
        lastVocabId: id,
        lastActivityKind: prev.resume?.vocabMode === 'flashcards' ? 'flashcard' : 'vocab',
        lastActivityLabel: item
          ? `${getDeckShortLabel(item.sheet)} · ${item.isBlank ? prev.customBlankTerms[item.id] || '[Trống]' : item.term}`.slice(
              0,
              140
            )
          : prev.resume?.lastActivityLabel ?? '',
        lastStudiedAtMs: Date.now(),
      }),
    }));
  };

  const handleResolveVocab = (id: string) => {
    setStudyState((prev) => ({
      ...prev,
      vocabStatus: { ...prev.vocabStatus, [id]: 'known' },
      practicedVocab: prev.practicedVocab.includes(id)
        ? prev.practicedVocab
        : [...prev.practicedVocab, id],
      resume: sanitizeResumeState({
        ...prev.resume,
        lastVocabId: id,
        lastActivityKind: 'inbox',
        lastActivityLabel: 'Đã xử lý từ cần ôn trong Hộp thư',
        lastStudiedAtMs: Date.now(),
      }),
    }));
  };

  const handleSaveBlankTerm = (id: string, value: string) => {
    setStudyState((prev) => {
      const copy = { ...prev.customBlankTerms };
      if (!value) delete copy[id];
      else copy[id] = value;
      return {
        ...prev,
        customBlankTerms: copy,
        practicedVocab:
          value && !prev.practicedVocab.includes(id)
            ? [...prev.practicedVocab, id]
            : prev.practicedVocab,
        resume: sanitizeResumeState({
          ...prev.resume,
          lastVocabId: id,
          lastStudiedAtMs: Date.now(),
        }),
      };
    });
  };

  const handleChangeProjectStatus = (id: ProjectId, status: ProjectStatus) => {
    setStudyState((prev) => ({
      ...prev,
      projectStatuses: { ...prev.projectStatuses, [id]: status },
    }));
  };

  const handleToggleSession = (id: string) => {
    const session = SCHEDULE_SESSIONS.find((s) => s.id === id);
    setStudyState((prev) => {
      const exists = prev.completedSessions.includes(id);
      return {
        ...prev,
        completedSessions: exists
          ? prev.completedSessions.filter((s) => s !== id)
          : [...prev.completedSessions, id],
        resume: sanitizeResumeState({
          ...prev.resume,
          activeTab: 'schedule',
          lastActivityKind: 'schedule',
          lastActivityLabel: session ? `Lộ trình · ${session.title}`.slice(0, 140) : 'Lộ trình học',
          lastStudiedAtMs: Date.now(),
        }),
      };
    });
  };

  const handleUpdatePreferences = (patch: Partial<StudyPreferences>) => {
    setStudyState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  };

  const handleSelectQuestion = (questionId: number) => {
    setSelectedQuestionId(questionId);
    const q = TOEIC_DATASET.questions.find((item) => item.id === questionId);
    handleUpdateResume({
      activeTab: 'overview',
      workbenchTab: 'drill',
      selectedQuestionId: questionId,
      lastActivityKind: 'drill',
      lastActivityLabel: q
        ? `Reading Q${questionId} (Part ${q.part})`
        : `Reading Q${questionId}`,
      lastStudiedAtMs: Date.now(),
    });
  };

  const handleWorkbenchTabChange = (tab: 'drill' | 'vocab') => {
    setWorkbenchTab(tab);
    handleUpdateResume({ activeTab: 'overview', workbenchTab: tab });
  };

  const scrollToWorkbench = () => {
    window.setTimeout(() => {
      document.getElementById('study-workbench')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const openDrill = (questionId?: number) => {
    const targetId = typeof questionId === 'number' ? questionId : selectedQuestionId;
    const q = TOEIC_DATASET.questions.find((item) => item.id === targetId);
    setSearchQuery('');
    setSelectedQuestionId(targetId);
    setWorkbenchTab('drill');
    setActiveTab('overview');
    handleUpdateResume({
      activeTab: 'overview',
      workbenchTab: 'drill',
      selectedQuestionId: targetId,
      lastActivityKind: 'drill',
      lastActivityLabel: q ? `Reading Q${targetId} (Part ${q.part})` : `Reading Q${targetId}`,
      lastStudiedAtMs: Date.now(),
    });
    scrollToWorkbench();
  };

  const openVocab = (
    sheet = 0,
    mode: 'table' | 'flashcards' = 'table',
    options?: { group?: 'all' | VocabGroup; page?: number; cardId?: string }
  ) => {
    const group: 'all' | VocabGroup =
      options?.group ?? (sheet >= 11 ? 'part1' : sheet >= 1 ? 'core' : 'all');
    const page = Math.max(1, options?.page ?? 1);
    const cardId = options?.cardId ?? '';
    setSearchQuery('');
    setVocabInitialGroup(group);
    setVocabInitialSheet(sheet);
    setVocabInitialMode(mode);
    setVocabInitialPage(page);
    setVocabInitialCardId(cardId);
    setVocabLaunchToken((t) => t + 1);
    setWorkbenchTab('vocab');
    setActiveTab('overview');
    handleUpdateResume({
      activeTab: 'overview',
      workbenchTab: 'vocab',
      vocabGroup: group,
      vocabSheet: sheet,
      vocabMode: mode,
      vocabPage: page,
      ...(cardId ? { lastFlashcardId: cardId } : {}),
      lastActivityKind: mode === 'flashcards' ? 'flashcard' : 'vocab',
      lastStudiedAtMs: Date.now(),
    });
    scrollToWorkbench();
  };

  const handleLaunchScheduleTarget = (target: ScheduleSession['target']) => {
    if (target.kind === 'sheet') {
      openVocab(target.sheet, 'flashcards');
    } else if (target.kind === 'questions') {
      openDrill(target.questionId);
    } else {
      setSearchQuery('');
      setActiveTab('inbox');
      handleUpdateResume({ activeTab: 'inbox', lastActivityKind: 'inbox', lastStudiedAtMs: Date.now() });
    }
  };

  const handleResumeLast = () => {
    const r = sanitizeResumeState(studyState.resume);
    if (r.lastActivityKind === 'flashcard') {
      openVocab(r.vocabSheet, 'flashcards', {
        group: r.vocabGroup,
        page: r.vocabPage,
        cardId: r.lastFlashcardId,
      });
    } else if (r.lastActivityKind === 'vocab') {
      openVocab(r.vocabSheet, r.vocabMode, { group: r.vocabGroup, page: r.vocabPage });
    } else if (r.lastActivityKind === 'schedule') {
      handleSelectTab('schedule');
    } else if (r.lastActivityKind === 'inbox') {
      handleSelectTab('inbox');
    } else {
      openDrill(recommendations.nextQuestion?.id ?? r.selectedQuestionId);
    }
  };

  const handleOpenNextLesson = () => {
    if (recommendations.nextQuestion) {
      openDrill(recommendations.nextQuestion.id);
    } else if (recommendations.nextSession) {
      handleLaunchScheduleTarget(recommendations.nextSession.target);
    } else if (recommendations.nextSheet) {
      openVocab(recommendations.nextSheet.sheet, 'table');
    } else {
      openDrill(101);
    }
  };

  const handleOpenNextFlashcard = () => {
    const card = recommendations.nextFlashcard?.item;
    if (card) {
      openVocab(card.sheet, 'flashcards', {
        group: card.group === 'part1' ? 'part1' : 'core',
        cardId: card.id,
      });
    } else {
      openVocab(0, 'flashcards');
    }
  };

  const handleSelectTab = (tab: NavTab) => {
    setSearchQuery('');
    setActiveTab(tab);
    handleUpdateResume({ activeTab: tab });
  };

  const handleSelectProjectFilter = (filter: ProjectFilter) => {
    setSearchQuery('');
    setProjectFilter(filter);
    setActiveTab('projects');
    handleUpdateResume({ activeTab: 'projects' });
  };

  const handleResetDemo = () => {
    const fresh = createInitialStudyState();
    setStudyState(fresh);
    applyResumeToNavigation(fresh.resume);
  };

  const handleClearAll = async () => {
    const blank = createBlankStudyState();
    setStudyState({ ...blank, resume: { ...DEFAULT_RESUME } });
    applyResumeToNavigation(DEFAULT_RESUME);
    if (authUserRef.current && cloudDocExistsRef.current) {
      try {
        await deleteCloudProgress(authUserRef.current.uid);
        cloudDocExistsRef.current = false;
        isDirtyCloudRef.current = false;
        setSyncStatus('synced');
      } catch {
        setSyncStatus('error');
      }
    }
  };

  const pageHeader = (() => {
    if (searchQuery.trim()) {
      return {
        title: 'Search',
        breadcrumb: 'Workspace / Search',
      };
    }
    switch (activeTab) {
      case 'overview':
        return { title: 'Overview', breadcrumb: 'TOEIC Reading & Vocabulary · 19 Nov 2026' };
      case 'projects': {
        const suffix =
          projectFilter === 'all'
            ? 'All Modules'
            : projectFilter.charAt(0).toUpperCase() + projectFilter.slice(1);
        return { title: 'Projects', breadcrumb: `Projects / ${suffix}` };
      }
      case 'inbox':
        return { title: 'Inbox', breadcrumb: `${metrics.inboxCount} flagged items awaiting review` };
      case 'clients':
        return { title: 'Clients', breadcrumb: 'Source packs & featured organizations' };
      case 'schedule':
        return { title: 'Schedule', breadcrumb: 'Spaced repetition cadence · Nov 2026' };
      case 'reports':
        return { title: 'Reports', breadcrumb: 'Question categories & 15-deck mastery' };
      case 'settings':
        return { title: 'Settings', breadcrumb: 'Workspace preferences, voice & progress backup' };
    }
  })();

  const isSearching = searchQuery.trim().length > 0;
  const keyboardActive =
    !locked && !releaseNotesOpen && !logoutOpen && !mobileMenuOpen && !isSearching;

  if (locked) {
    return (
      <div className="relative min-h-screen">
        <AmbientBackdrop />
        <LockedScreen
          onResume={() => setLocked(false)}
          onSignIn={() => void handleSignIn()}
          lastSummary={
            recommendations.resumeSummary.hasHistory
              ? `${recommendations.resumeSummary.label} · ${recommendations.resumeSummary.timeLabel}`
              : undefined
          }
        />
      </div>
    );
  }

  return (
    <AudioProvider voice={studyState.preferences.ttsVoice}>
      <div className="relative min-h-screen overflow-x-clip text-[#f5ece4]">
        <AmbientBackdrop />

        {/* Subtle sync / auth toast */}
        <AnimatePresence>
          {syncToast && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              role="status"
              className={`fixed right-4 top-4 z-50 flex max-w-sm items-start gap-2.5 rounded-2xl border px-4 py-3 text-[12.5px] shadow-2xl backdrop-blur-md ${
                syncToast.tone === 'ok'
                  ? 'border-[#3de0d6]/35 bg-[#0f1d1c]/92 text-[#d4f9f6]'
                  : 'border-[#ff8a3d]/45 bg-[#23120c]/94 text-[#ffd9b3]'
              }`}
            >
              <FiCheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="leading-snug">{syncToast.message}</span>
              <button
                type="button"
                aria-label="Đóng thông báo"
                onClick={() => setSyncToast(null)}
                className="ml-1 opacity-75 hover:opacity-100"
              >
                <FiX className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile compact header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#ffe8d6]/12 bg-[#140c08]/95 px-4 py-2.5 lg:hidden">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#ffe8d6]/22 bg-[#ffe8d6]/[0.09] text-sm font-semibold text-white">
              C
            </span>
            <span className="text-[15px] font-semibold tracking-[-0.015em] text-[#faf3ec]">
              CodeXr
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#ffe8d6]/16 bg-[#241610]/70 px-3.5 text-[13px] font-medium text-[#f5ece4] whitespace-nowrap shrink-0"
          >
            <FiMenu className="h-4 w-4" />
            Menu
            {metrics.inboxCount > 0 && (
              <span className="font-mono text-[11px] text-[#ffb86c] tabular-nums">
                {metrics.inboxCount}
              </span>
            )}
          </button>
        </header>

        {/* Mobile centered phone-like Curved Sidebar drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              className="fixed inset-0 z-40 flex items-center justify-center p-3 lg:hidden"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileMenuOpen(false)}
                className="absolute inset-0 bg-[#070403]/82"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 14 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 w-full"
              >
                <CurvedSidebar
                  activeTab={activeTab}
                  projectFilter={projectFilter}
                  onSelectTab={handleSelectTab}
                  onSelectProjectFilter={handleSelectProjectFilter}
                  collapsed={false}
                  onToggleCollapse={() => {}}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  searchInputRef={searchInputRef}
                  inboxCount={metrics.inboxCount}
                  projectCount={PROJECT_MODULES.length}
                  userDisplayName={authUser?.displayName ?? null}
                  userEmail={authUser?.email ?? null}
                  isSignedIn={Boolean(authUser)}
                  onSignIn={() => {
                    setMobileMenuOpen(false);
                    void handleSignIn();
                  }}
                  onOpenReleaseNotes={() => {
                    setMobileMenuOpen(false);
                    setReleaseNotesOpen(true);
                  }}
                  onOpenLogout={() => {
                    setMobileMenuOpen(false);
                    setLogoutOpen(true);
                  }}
                  isMobileDrawer
                  onCloseMobile={() => setMobileMenuOpen(false)}
                />
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Desktop two-column layout: floating Curved Sidebar + Main Workspace */}
        <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1440px] gap-6 px-4 py-4 sm:px-6 lg:gap-7 lg:px-7 lg:py-[18px]">
          <div className="hidden lg:sticky lg:top-[18px] lg:block lg:self-start">
            <CurvedSidebar
              activeTab={activeTab}
              projectFilter={projectFilter}
              onSelectTab={handleSelectTab}
              onSelectProjectFilter={handleSelectProjectFilter}
              collapsed={sidebarCollapsed}
              onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              searchInputRef={searchInputRef}
              inboxCount={metrics.inboxCount}
              projectCount={PROJECT_MODULES.length}
              userDisplayName={authUser?.displayName ?? null}
              userEmail={authUser?.email ?? null}
              isSignedIn={Boolean(authUser)}
              onSignIn={() => void handleSignIn()}
              onOpenReleaseNotes={() => setReleaseNotesOpen(true)}
              onOpenLogout={() => setLogoutOpen(true)}
            />
          </div>

          <main className="min-w-0 flex-1 pb-10">
            {/* Clean contextual workspace header */}
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3 pt-0.5">
              <div className="min-w-0">
                <p className="text-[12px] text-[#a9988c]">{pageHeader.breadcrumb}</p>
                <h1 className="mt-0.5 text-[24px] font-semibold leading-tight tracking-[-0.025em] text-[#faf3ec] sm:text-[28px]">
                  {pageHeader.title}
                </h1>
              </div>

              {!isSearching && (
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleOpenNextFlashcard}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#ffe8d6]/14 bg-[#19100c]/70 px-3.5 py-2 text-[12.5px] font-medium text-[#e8d5c4] transition-colors hover:border-[#ffe8d6]/30 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <FiLayers className="h-3.5 w-3.5" />
                    Flashcards
                  </button>
                  <button
                    type="button"
                    onClick={() => openDrill(recommendations.nextQuestion?.id)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#ffb86c]/50 bg-[#ff8a3d]/24 px-4 py-2 text-[12.5px] font-medium text-[#fff6ee] shadow-[inset_0_1px_0_rgba(255,244,232,0.22)] transition-colors hover:bg-[#ff8a3d]/34 whitespace-nowrap shrink-0"
                  >
                    <FiPlay className="h-3.5 w-3.5" />
                    Start Drill
                  </button>
                </div>
              )}
            </div>

            <div ref={workbenchRef}>
              {isSearching ? (
                <SearchResultsView
                  query={searchQuery}
                  results={searchResults}
                  state={studyState}
                  onClear={() => setSearchQuery('')}
                  onOpenQuestion={(id) => openDrill(id)}
                  onOpenVocabSheet={(sheet) => openVocab(sheet, 'table')}
                  onSetVocabStatus={handleSetVocabStatus}
                />
              ) : activeTab === 'overview' ? (
                <OverviewView
                  dataset={TOEIC_DATASET}
                  state={studyState}
                  metrics={metrics}
                  workbenchTab={workbenchTab}
                  onWorkbenchTabChange={handleWorkbenchTabChange}
                  selectedQuestionId={selectedQuestionId}
                  onSelectQuestion={handleSelectQuestion}
                  onAnswer={handleAnswer}
                  onClearAnswer={handleClearAnswer}
                  onToggleFlag={handleToggleFlag}
                  vocabInitialSheet={vocabInitialSheet}
                  vocabInitialMode={vocabInitialMode}
                  vocabInitialGroup={vocabInitialGroup}
                  vocabInitialPage={vocabInitialPage}
                  vocabInitialCardId={vocabInitialCardId}
                  vocabLaunchToken={vocabLaunchToken}
                  onSetVocabStatus={handleSetVocabStatus}
                  onMarkVocabPracticed={handleMarkVocabPracticed}
                  onSaveBlankTerm={handleSaveBlankTerm}
                  onUpdatePreferences={handleUpdatePreferences}
                  onUpdateResume={handleUpdateResume}
                  recommendations={recommendations}
                  syncStatus={syncStatus}
                  userEmail={authUser?.email ?? null}
                  userDisplayName={authUser?.displayName ?? null}
                  onSignIn={() => void handleSignIn()}
                  onResumeLast={handleResumeLast}
                  onOpenNextLesson={handleOpenNextLesson}
                  onOpenNextFlashcard={handleOpenNextFlashcard}
                  onOpenReports={() => handleSelectTab('reports')}
                  keyboardActive={keyboardActive}
                />
              ) : activeTab === 'projects' ? (
                <ProjectsView
                  dataset={TOEIC_DATASET}
                  state={studyState}
                  metrics={metrics}
                  filter={projectFilter}
                  onChangeFilter={setProjectFilter}
                  onChangeProjectStatus={handleChangeProjectStatus}
                  onOpenDrill={(id) => openDrill(id)}
                  onOpenVocab={(sheet, mode) => openVocab(sheet, mode)}
                  onOpenInbox={() => handleSelectTab('inbox')}
                />
              ) : activeTab === 'inbox' ? (
                <InboxView
                  dataset={TOEIC_DATASET}
                  state={studyState}
                  onResolveQuestion={handleToggleFlag}
                  onResolveVocab={handleResolveVocab}
                  onOpenQuestion={(id) => openDrill(id)}
                  onOpenVocabSheet={(sheet) => openVocab(sheet, 'table')}
                />
              ) : activeTab === 'clients' ? (
                <ClientsView
                  dataset={TOEIC_DATASET}
                  state={studyState}
                  onOpenQuestion={(id) => openDrill(id)}
                />
              ) : activeTab === 'schedule' ? (
                <ScheduleView
                  completedSessions={studyState.completedSessions}
                  onToggleSession={handleToggleSession}
                  onLaunchTarget={handleLaunchScheduleTarget}
                />
              ) : activeTab === 'reports' ? (
                <ReportsView
                  dataset={TOEIC_DATASET}
                  state={studyState}
                  metrics={metrics}
                  onOpenSheet={(sheet) => openVocab(sheet, 'table')}
                />
              ) : (
                <SettingsView
                  state={studyState}
                  onUpdatePreferences={handleUpdatePreferences}
                  onResetDemo={handleResetDemo}
                  onClearAll={() => void handleClearAll()}
                />
              )}
            </div>
          </main>
        </div>

        <ReleaseNotesModal open={releaseNotesOpen} onClose={() => setReleaseNotesOpen(false)} />
        <LogoutModal
          open={logoutOpen}
          isSignedIn={Boolean(authUser)}
          accountLabel={authUser?.email ?? 'ST-48213 · Local workspace'}
          onCancel={() => setLogoutOpen(false)}
          onConfirm={() => void handleSignOutOrLock()}
        />
      </div>
    </AudioProvider>
  );
}
