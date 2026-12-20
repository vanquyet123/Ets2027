import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiEdit3,
  FiFlag,
  FiLayers,
  FiList,
  FiSearch,
  FiShuffle,
  FiVolume2,
} from 'react-icons/fi';
import type {
  ResumeState,
  StudyPreferences,
  TtsVoice,
  VocabGroup,
  VocabItem,
  VocabSheet,
  VocabStatus,
} from '../types/toeic';
import { TTS_VOICES } from '../data/dataset';
import { getTermIpa } from '../utils/ipaLookup';
import { getDeckShortLabel } from '../utils/resumeLogic';
import { AudioButton } from './AudioButton';
import { useVocabAudio } from './AudioProvider';

interface VocabTrainerProps {
  vocab: VocabItem[];
  sheets: VocabSheet[];
  vocabStatus: Record<string, VocabStatus>;
  customBlankTerms: Record<string, string>;
  onSetVocabStatus: (id: string, next: VocabStatus | null) => void;
  onMarkVocabPracticed?: (id: string) => void;
  onSaveBlankTerm: (id: string, value: string) => void;
  onUpdatePreferences: (patch: Partial<StudyPreferences>) => void;
  onUpdateResume?: (patch: Partial<ResumeState>) => void;
  initialSheet?: number;
  initialMode?: 'table' | 'flashcards';
  initialGroup?: 'all' | VocabGroup;
  initialPage?: number;
  initialCardId?: string;
  launchToken?: number;
  preferences: StudyPreferences;
  keyboardActive?: boolean;
}

type StatusFilter = 'all' | 'known' | 'review' | 'unseen' | 'blanks';
type GroupFilter = 'all' | VocabGroup;
const PAGE_SIZE = 40;

export const VocabTrainer: React.FC<VocabTrainerProps> = ({
  vocab,
  sheets,
  vocabStatus,
  customBlankTerms,
  onSetVocabStatus,
  onMarkVocabPracticed,
  onSaveBlankTerm,
  onUpdatePreferences,
  onUpdateResume,
  initialSheet = 0,
  initialMode = 'table',
  initialGroup,
  initialPage = 1,
  initialCardId = '',
  launchToken = 0,
  preferences,
  keyboardActive = true,
}) => {
  const resolveInitialGroup = (): GroupFilter => {
    if (initialGroup) return initialGroup;
    if (initialSheet >= 11) return 'part1';
    if (initialSheet >= 1 && initialSheet <= 10) return 'core';
    return 'all';
  };

  const { play: playAudio, unlockAudio } = useVocabAudio();
  const [groupFilter, setGroupFilter] = useState<GroupFilter>(resolveInitialGroup);
  const [selectedSheet, setSelectedSheet] = useState<number>(initialSheet);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [localQuery, setLocalQuery] = useState<string>('');
  const [mode, setMode] = useState<'table' | 'flashcards'>(initialMode);
  const [page, setPage] = useState<number>(Math.max(1, initialPage));
  const [editingBlankId, setEditingBlankId] = useState<string | null>(null);
  const [blankDraft, setBlankDraft] = useState<string>('');

  // Flashcard state
  const [cardIndex, setCardIndex] = useState<number>(0);
  const [flipped, setFlipped] = useState<boolean>(false);
  const [shuffledOrder, setShuffledOrder] = useState<string[] | null>(null);
  const lastAutoPlayedIdRef = useRef<string | null>(null);
  const playAudioRef = useRef(playAudio);
  playAudioRef.current = playAudio;
  const lastLaunchTokenRef = useRef<number>(launchToken);
  const pendingRestoreRef = useRef<{
    group: GroupFilter;
    sheet: number;
    page: number;
    cardId: string;
  } | null>(
    initialPage > 1 || initialCardId
      ? {
          group: resolveInitialGroup(),
          sheet: initialSheet,
          page: Math.max(1, initialPage),
          cardId: initialCardId,
        }
      : null
  );
  const lastReportedResumeKeyRef = useRef<string>('');
  const lastMarkedPracticedIdRef = useRef<string>('');
  const onUpdateResumeRef = useRef(onUpdateResume);
  onUpdateResumeRef.current = onUpdateResume;
  const onMarkVocabPracticedRef = useRef(onMarkVocabPracticed);
  onMarkVocabPracticedRef.current = onMarkVocabPracticed;

  useEffect(() => {
    if (lastLaunchTokenRef.current === launchToken) return;
    lastLaunchTokenRef.current = launchToken;
    const nextGroup: GroupFilter =
      initialGroup ?? (initialSheet >= 11 ? 'part1' : initialSheet >= 1 ? 'core' : 'all');
    const nextPage = Math.max(1, initialPage || 1);
    pendingRestoreRef.current = {
      group: nextGroup,
      sheet: initialSheet,
      page: nextPage,
      cardId: initialCardId || '',
    };
    setGroupFilter(nextGroup);
    setSelectedSheet(initialSheet);
    setStatusFilter('all');
    setLocalQuery('');
    setMode(initialMode);
    setPage(nextPage);
    setFlipped(false);
    setShuffledOrder(null);
  }, [launchToken, initialGroup, initialSheet, initialMode, initialPage, initialCardId]);

  const coreCount = useMemo(
    () => vocab.filter((item) => item.group !== 'part1').length,
    [vocab]
  );
  const part1Count = useMemo(
    () => vocab.filter((item) => item.group === 'part1').length,
    [vocab]
  );

  const visibleSheets = useMemo(() => {
    if (groupFilter === 'all') return sheets;
    return sheets.filter((s) => (s.group ?? 'core') === groupFilter);
  }, [sheets, groupFilter]);

  const filteredItems = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    const list = vocab.filter((item) => {
      const itemGroup = item.group ?? 'core';
      if (groupFilter !== 'all' && itemGroup !== groupFilter) return false;
      if (selectedSheet !== 0 && item.sheet !== selectedSheet) return false;
      const st = vocabStatus[item.id];
      if (statusFilter === 'known' && st !== 'known') return false;
      if (statusFilter === 'review' && st !== 'review') return false;
      if (statusFilter === 'unseen' && st !== undefined) return false;
      if (statusFilter === 'blanks' && !item.isBlank) return false;
      if (q) {
        const custom = (customBlankTerms[item.id] ?? '').toLowerCase();
        return (
          item.term.toLowerCase().includes(q) ||
          item.meaning.toLowerCase().includes(q) ||
          custom.includes(q)
        );
      }
      return true;
    });

    if (shuffledOrder) {
      const rank = new Map(shuffledOrder.map((id, i) => [id, i]));
      return [...list].sort((a, b) => (rank.get(a.id) ?? 9999) - (rank.get(b.id) ?? 9999));
    }
    return list;
  }, [
    vocab,
    groupFilter,
    selectedSheet,
    statusFilter,
    localQuery,
    vocabStatus,
    customBlankTerms,
    shuffledOrder,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const safeCardIdx = Math.min(cardIndex, Math.max(0, filteredItems.length - 1));
  const activeCard = filteredItems[safeCardIdx];
  const activeCardSpokenText = activeCard
    ? activeCard.isBlank
      ? customBlankTerms[activeCard.id] ?? ''
      : activeCard.term
    : '';

  const filteredItemsRef = useRef<VocabItem[]>(filteredItems);
  filteredItemsRef.current = filteredItems;
  const skipFirstFilterResetRef = useRef(true);

  useEffect(() => {
    if (pendingRestoreRef.current) {
      const pending = pendingRestoreRef.current;
      // Wait until React commits the matching deck/filter state before resolving cardId
      if (
        groupFilter !== pending.group ||
        selectedSheet !== pending.sheet ||
        statusFilter !== 'all' ||
        localQuery !== ''
      ) {
        return;
      }
      pendingRestoreRef.current = null;
      skipFirstFilterResetRef.current = false;
      setPage(Math.max(1, pending.page));
      if (pending.cardId) {
        const idx = filteredItemsRef.current.findIndex((item) => item.id === pending.cardId);
        setCardIndex(idx >= 0 ? idx : 0);
      } else {
        setCardIndex(0);
      }
      setFlipped(false);
      return;
    }
    if (skipFirstFilterResetRef.current) {
      skipFirstFilterResetRef.current = false;
      return;
    }
    setPage(1);
    setCardIndex(0);
    setFlipped(false);
  }, [groupFilter, selectedSheet, statusFilter, localQuery, launchToken]);

  // Track practiced vocab when viewing a Flashcard and bookmark exact resume position
  useEffect(() => {
    if (mode === 'flashcards' && activeCard) {
      if (lastMarkedPracticedIdRef.current !== activeCard.id) {
        lastMarkedPracticedIdRef.current = activeCard.id;
        onMarkVocabPracticedRef.current?.(activeCard.id);
      }
      const key = `flashcard:${groupFilter}:${selectedSheet}:${safePage}:${activeCard.id}`;
      if (lastReportedResumeKeyRef.current !== key) {
        lastReportedResumeKeyRef.current = key;
        const deckLabel =
          selectedSheet > 0
            ? getDeckShortLabel(selectedSheet)
            : groupFilter === 'part1'
              ? 'Part 1'
              : groupFilter === 'core'
                ? 'Core S1–10'
                : 'Tất cả bộ từ';
        const cardTitle = activeCard.isBlank
          ? customBlankTerms[activeCard.id] || '[Trống]'
          : activeCard.term;
        onUpdateResumeRef.current?.({
          workbenchTab: 'vocab',
          vocabGroup: groupFilter,
          vocabSheet: selectedSheet,
          vocabMode: 'flashcards',
          vocabPage: safePage,
          lastFlashcardId: activeCard.id,
          lastVocabId: activeCard.id,
          lastActivityKind: 'flashcard',
          lastActivityLabel: `Flashcard ${deckLabel} · ${cardTitle}`.slice(0, 140),
          lastStudiedAtMs: Date.now(),
        });
      }
    } else if (mode === 'table') {
      const key = `table:${groupFilter}:${selectedSheet}:${safePage}`;
      if (lastReportedResumeKeyRef.current !== key) {
        lastReportedResumeKeyRef.current = key;
        const deckLabel =
          selectedSheet > 0
            ? getDeckShortLabel(selectedSheet)
            : groupFilter === 'part1'
              ? 'Part 1'
              : groupFilter === 'core'
                ? 'Core S1–10'
                : 'Tất cả bộ từ';
        onUpdateResumeRef.current?.({
          workbenchTab: 'vocab',
          vocabGroup: groupFilter,
          vocabSheet: selectedSheet,
          vocabMode: 'table',
          vocabPage: safePage,
          lastActivityKind: 'vocab',
          lastActivityLabel: `Từ vựng ${deckLabel} · Trang ${safePage}`.slice(0, 140),
          lastStudiedAtMs: Date.now(),
        });
      }
    }
  }, [mode, groupFilter, selectedSheet, safePage, activeCard, customBlankTerms]);

  // Automatically play natural voice whenever the active flashcard changes
  useEffect(() => {
    if (mode !== 'flashcards' || !preferences.autoPlayAudio) {
      lastAutoPlayedIdRef.current = null;
      return;
    }
    if (!activeCard || !activeCardSpokenText) return;
    const playSignature = `${activeCard.id}:${preferences.ttsVoice}`;
    if (lastAutoPlayedIdRef.current === playSignature) return;
    lastAutoPlayedIdRef.current = playSignature;
    void playAudioRef
      .current(activeCardSpokenText, `card-${activeCard.id}`, {
        silentOnBlocked: true,
        isAutoPlay: true,
      })
      .then((res) => {
        if (res?.blocked && lastAutoPlayedIdRef.current === playSignature) {
          lastAutoPlayedIdRef.current = null;
        }
      });
  }, [mode, preferences.autoPlayAudio, preferences.ttsVoice, activeCard, activeCardSpokenText]);

  useEffect(() => {
    if (!keyboardActive || mode !== 'flashcards' || !preferences.keyboardShortcuts || !activeCard) {
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key.toLowerCase() === 's' && activeCardSpokenText) {
        e.preventDefault();
        void playAudio(activeCardSpokenText, `card-${activeCard.id}`);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'j') {
        e.preventDefault();
        unlockAudio();
        setFlipped(false);
        setCardIndex((i) => Math.min(filteredItems.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        unlockAudio();
        setFlipped(false);
        setCardIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
    keyboardActive,
    mode,
    preferences.keyboardShortcuts,
    activeCard,
    activeCardSpokenText,
    filteredItems.length,
    playAudio,
    unlockAudio,
  ]);

  const activeSheetMeta = selectedSheet !== 0 ? sheets.find((s) => s.sheet === selectedSheet) : null;

  const startEditBlank = (item: VocabItem) => {
    setEditingBlankId(item.id);
    setBlankDraft(customBlankTerms[item.id] ?? '');
  };

  const commitBlank = (id: string) => {
    onSaveBlankTerm(id, blankDraft.trim());
    setEditingBlankId(null);
  };

  const handleShuffle = () => {
    const ids = filteredItems.map((i) => i.id);
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledOrder(ids);
    setCardIndex(0);
    setFlipped(false);
  };

  const handleSelectGroup = (next: GroupFilter) => {
    setGroupFilter(next);
    if (next === 'core' && selectedSheet >= 11) setSelectedSheet(0);
    if (next === 'part1' && selectedSheet >= 1 && selectedSheet <= 10) setSelectedSheet(0);
  };

  return (
    <div className="space-y-4">
      {/* Top toolbar: mode toggle, status selector, voice selector, local filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-[#ffe8d6]/12 bg-[#120b08]/70 p-1">
            <button
              type="button"
              onClick={() => setMode('table')}
              aria-pressed={mode === 'table'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
                mode === 'table'
                  ? 'bg-[#e8d5c4]/16 text-[#fff6ee]'
                  : 'text-[#a8968a] hover:text-[#f0e3d8]'
              }`}
            >
              <FiList className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('flashcards');
                setFlipped(false);
              }}
              aria-pressed={mode === 'flashcards'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
                mode === 'flashcards'
                  ? 'bg-[#e8d5c4]/16 text-[#fff6ee]'
                  : 'text-[#a8968a] hover:text-[#f0e3d8]'
              }`}
            >
              <FiLayers className="h-3.5 w-3.5" />
              Flashcards
            </button>
          </div>

          <label htmlFor="vocab-status-filter" className="sr-only">
            Filter vocabulary by status
          </label>
          <select
            id="vocab-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="h-9 rounded-xl border border-[#ffe8d6]/12 bg-[#120b08]/75 px-3 text-[12.5px] text-[#e8d5c4] focus:border-[#ffb86c]/50 focus:outline-none"
          >
            <option value="all">All statuses</option>
            <option value="known">Known</option>
            <option value="review">Review (Inbox)</option>
            <option value="unseen">Unseen</option>
            <option value="blanks">Blanks ([Trống])</option>
          </select>

          <div className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#ffe8d6]/12 bg-[#120b08]/75 px-2.5">
            <FiVolume2 className="h-3.5 w-3.5 shrink-0 text-[#ffb86c]" aria-hidden="true" />
            <label htmlFor="vocab-voice-select" className="sr-only">
              Select pronunciation voice
            </label>
            <select
              id="vocab-voice-select"
              value={preferences.ttsVoice}
              onChange={(e) => onUpdatePreferences({ ttsVoice: e.target.value as TtsVoice })}
              title="Natural studio voice"
              className="bg-transparent pr-1 text-[12px] font-medium text-[#e8d5c4] focus:outline-none"
            >
              {TTS_VOICES.map((v) => (
                <option key={v.id} value={v.id} className="bg-[#1b110d] text-[#f5ece4]">
                  Voice: {v.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="relative flex w-full items-center sm:w-auto">
          <FiSearch className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#9c8b80]" />
          <label htmlFor="vocab-local-search" className="sr-only">
            Filter displayed vocabulary
          </label>
          <input
            id="vocab-local-search"
            type="text"
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            placeholder="Filter word or meaning..."
            className="h-9 w-full rounded-xl border border-[#ffe8d6]/12 bg-[#120b08]/70 pl-8 pr-3 text-[12.5px] text-[#f5ece4] placeholder:text-[#9c8b80] focus:border-[#ffb86c]/50 focus:outline-none sm:w-56"
          />
        </div>
      </div>

      {/* Collection switcher: All (1,180) · Core S1–10 (800) · Part 1 Phrases (380) */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="tablist"
          aria-label="Vocabulary collection"
          className="flex flex-wrap items-center gap-1 rounded-xl border border-[#ffe8d6]/10 bg-[#120b08]/65 p-1"
        >
          {(
            [
              { id: 'all', label: 'All Decks', count: vocab.length },
              { id: 'core', label: 'Core S1–10', count: coreCount },
              { id: 'part1', label: 'Part 1 Phrases', count: part1Count },
            ] as const
          ).map((tab) => {
            const active = groupFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectGroup(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors whitespace-nowrap tabular-nums ${
                  active
                    ? 'bg-[#ff8a3d]/22 text-[#fff5ec]'
                    : 'text-[#a8968a] hover:text-[#f0e3d8]'
                }`}
              >
                {tab.label}{' '}
                <span className="ml-1 font-mono text-[10.5px] opacity-80">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <span className="ml-auto text-[12px] text-[#a9988c] tabular-nums">
          {filteredItems.length} shown
          {activeSheetMeta && (
            <>
              {' '}
              · {activeSheetMeta.label} ({activeSheetMeta.count})
              {activeSheetMeta.blankCount > 0 ? ` · ${activeSheetMeta.blankCount} blanks` : ''}
            </>
          )}
        </span>
      </div>

      {/* Sheet selector strip */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#ffe8d6]/10 pb-3.5">
        <button
          type="button"
          onClick={() => setSelectedSheet(0)}
          aria-pressed={selectedSheet === 0}
          className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium transition-colors whitespace-nowrap ${
            selectedSheet === 0
              ? 'border-[#ffb86c]/55 bg-[#ff8a3d]/20 text-[#fff4ea]'
              : 'border-[#ffe8d6]/10 text-[#a9988c] hover:border-[#ffe8d6]/25 hover:text-[#f5ece4]'
          }`}
        >
          {groupFilter === 'core' ? 'All 10' : groupFilter === 'part1' ? 'All 5' : 'All 15'}
        </button>
        {visibleSheets.map((s) => {
          const active = selectedSheet === s.sheet;
          const shortLabel = s.group === 'part1' ? `P1-${s.sheet - 10}` : `S${s.sheet}`;
          return (
            <button
              key={s.sheet}
              type="button"
              onClick={() => setSelectedSheet(s.sheet)}
              aria-pressed={active}
              title={`${s.theme}: ${s.firstTerm} → ${s.lastTerm} (${s.count})`}
              className={`rounded-lg border px-2.5 py-1 font-mono text-[11.5px] transition-colors whitespace-nowrap tabular-nums ${
                active
                  ? s.group === 'part1'
                    ? 'border-[#3de0d6]/55 bg-[#3de0d6]/16 font-medium text-[#d4f9f6]'
                    : 'border-[#ffb86c]/55 bg-[#ff8a3d]/20 font-medium text-[#fff4ea]'
                  : 'border-[#ffe8d6]/10 text-[#a9988c] hover:border-[#ffe8d6]/25 hover:text-[#f5ece4]'
              }`}
            >
              {shortLabel}
            </button>
          );
        })}

        {activeSheetMeta && (
          <span className="ml-auto hidden truncate max-w-[34ch] text-[11.5px] text-[#9c8b80] sm:inline">
            {activeSheetMeta.theme}
          </span>
        )}
      </div>

      {/* Empty state */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-[#ffe8d6]/10 bg-[#140c09]/45 px-6 py-12 text-center">
          <p className="text-[14px] font-medium text-[#f5ece4]">No vocabulary terms match.</p>
          <p className="mt-1 text-[13px] text-[#a9988c]">
            Adjust the sheet selector, status filter, or search text.
          </p>
          <button
            type="button"
            onClick={() => {
              setGroupFilter('all');
              setSelectedSheet(0);
              setStatusFilter('all');
              setLocalQuery('');
            }}
            className="mt-4 rounded-xl border border-[#ffb86c]/40 bg-[#ff8a3d]/18 px-4 py-2 text-[12.5px] font-medium text-[#fff4ea] hover:bg-[#ff8a3d]/28"
          >
            Reset filters
          </button>
        </div>
      ) : mode === 'table' ? (
        /* Dense Table View (desktop) + Stacked Rows (mobile) */
        <div className="space-y-3">
          {/* Mobile stacked list (< sm) — avoids clipping Vietnamese meaning on narrow viewports */}
          <div className="divide-y divide-[#ffe8d6]/[0.07] rounded-xl border border-[#ffe8d6]/10 bg-[#140c09]/40 sm:hidden">
            {pageItems.map((item) => {
              const st = vocabStatus[item.id];
              const customTerm = customBlankTerms[item.id];
              const isEditing = editingBlankId === item.id;
              const spokenTerm = item.isBlank ? customTerm ?? '' : item.term;
              const ipa = preferences.showIpa && spokenTerm ? getTermIpa(spokenTerm) : null;
              const numLabel =
                item.group === 'part1'
                  ? String(item.sourceNumber ?? item.index).padStart(3, '0')
                  : String(item.index).padStart(2, '0');
              const sheetLabel = item.group === 'part1' ? `P1-${item.sheet - 10}` : `S${item.sheet}`;

              return (
                <div key={`m-${item.id}`} className="space-y-2 p-3.5">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      {spokenTerm ? (
                        <AudioButton
                          text={spokenTerm}
                          keyId={`mtbl-${item.id}`}
                          size="xs"
                          className="mt-0.5"
                        />
                      ) : (
                        <span className="h-6 w-6 shrink-0" aria-hidden="true" />
                      )}
                      <div className="min-w-0 flex-1">
                        {item.isBlank ? (
                          isEditing ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                commitBlank(item.id);
                              }}
                              className="flex flex-wrap items-center gap-1.5"
                            >
                              <input
                                type="text"
                                value={blankDraft}
                                onChange={(e) => setBlankDraft(e.target.value)}
                                placeholder="Type English term..."
                                aria-label={`Fill blank term for ${item.meaning}`}
                                autoFocus
                                className="h-7 w-full max-w-[10rem] rounded-md border border-[#ffb86c]/55 bg-[#0e0806] px-2 text-[12.5px] text-white focus:outline-none"
                              />
                              <button
                                type="submit"
                                className="rounded-md bg-[#ff8a3d]/25 px-2 py-1 text-[11.5px] font-medium text-[#fff4ea]"
                              >
                                Save
                              </button>
                            </form>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              {customTerm ? (
                                <span className="text-[13.5px] font-medium text-[#ffd6ad]">
                                  {customTerm}
                                </span>
                              ) : (
                                <span className="font-mono text-[12px] italic text-[#9c8b80]">
                                  [Trống]
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => startEditBlank(item)}
                                aria-label={`Edit blank entry ${item.id}`}
                                className="inline-flex items-center gap-1 text-[11.5px] text-[#b5a397] hover:text-[#ffb86c]"
                              >
                                <FiEdit3 className="h-3 w-3" />
                                {customTerm ? 'Edit' : 'Fill'}
                              </button>
                            </div>
                          )
                        ) : (
                          <p className="text-[13.5px] font-medium leading-snug text-[#f7efe8]">
                            {item.term}
                          </p>
                        )}
                        {ipa && (
                          <p className="mt-0.5 font-mono text-[11px] leading-snug text-[#cfa98c]/90">
                            {ipa}
                          </p>
                        )}
                        <p className="mt-1 text-[12.5px] leading-snug text-[#cbb9ac]">
                          {item.meaning}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5 font-mono text-[10.5px] tabular-nums">
                      <span className="text-[#9c8b80]">#{numLabel}</span>
                      <span className={item.group === 'part1' ? 'text-[#7fdcd5]' : 'text-[#9c8b80]'}>
                        {sheetLabel}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-1.5 pl-8">
                    <button
                      type="button"
                      onClick={() => onSetVocabStatus(item.id, 'known')}
                      aria-pressed={st === 'known'}
                      aria-label={`Mark ${item.isBlank ? item.id : item.term} as known`}
                      className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                        st === 'known'
                          ? 'border-[#3de0d6]/55 bg-[#3de0d6]/14 text-[#b3f6f1]'
                          : 'border-[#ffe8d6]/10 text-[#9c8b80] hover:border-[#ffe8d6]/25 hover:text-[#f5ece4]'
                      }`}
                    >
                      Known
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetVocabStatus(item.id, 'review')}
                      aria-pressed={st === 'review'}
                      aria-label={`Flag ${item.isBlank ? item.id : item.term} for review`}
                      className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                        st === 'review'
                          ? 'border-[#ff8a3d]/60 bg-[#ff8a3d]/20 text-[#ffd9b3]'
                          : 'border-[#ffe8d6]/10 text-[#9c8b80] hover:border-[#ffe8d6]/25 hover:text-[#f5ece4]'
                      }`}
                    >
                      Review
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop dense table (>= sm) */}
          <div className="hidden overflow-x-auto rounded-xl border border-[#ffe8d6]/10 bg-[#140c09]/40 sm:block">
            <table className="w-full min-w-[600px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#ffe8d6]/10 text-[11.5px] font-medium text-[#9c8b80]">
                  <th className="w-16 px-4 py-2.5 font-mono">#</th>
                  <th className="px-4 py-2.5">English term</th>
                  <th className="px-4 py-2.5">Vietnamese meaning</th>
                  <th className="w-20 px-3 py-2.5">Sheet</th>
                  <th className="w-40 px-4 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ffe8d6]/[0.06] text-[13px]">
                {pageItems.map((item) => {
                  const st = vocabStatus[item.id];
                  const customTerm = customBlankTerms[item.id];
                  const isEditing = editingBlankId === item.id;
                  const spokenTerm = item.isBlank ? customTerm ?? '' : item.term;
                  const ipa = preferences.showIpa && spokenTerm ? getTermIpa(spokenTerm) : null;

                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-[#ffe8d6]/[0.03]"
                    >
                      <td
                        className={`px-4 font-mono text-[11.5px] text-[#9c8b80] tabular-nums ${
                          preferences.compactVocabRows ? 'py-2' : 'py-3'
                        }`}
                      >
                        {item.group === 'part1'
                          ? String(item.sourceNumber ?? item.index).padStart(3, '0')
                          : String(item.index).padStart(2, '0')}
                      </td>
                      <td className={`px-4 ${preferences.compactVocabRows ? 'py-2' : 'py-3'}`}>
                        {item.isBlank ? (
                          isEditing ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                commitBlank(item.id);
                              }}
                              className="flex items-center gap-1.5"
                            >
                              <input
                                type="text"
                                value={blankDraft}
                                onChange={(e) => setBlankDraft(e.target.value)}
                                placeholder="Type English term..."
                                aria-label={`Fill blank term for ${item.meaning}`}
                                autoFocus
                                className="h-7 w-40 rounded-md border border-[#ffb86c]/55 bg-[#0e0806] px-2 text-[12.5px] text-white focus:outline-none"
                              />
                              <button
                                type="submit"
                                className="rounded-md bg-[#ff8a3d]/25 px-2 py-1 text-[11.5px] font-medium text-[#fff4ea] hover:bg-[#ff8a3d]/35"
                              >
                                Save
                              </button>
                            </form>
                          ) : (
                            <div className="flex items-start gap-2">
                              {spokenTerm ? (
                                <AudioButton
                                  text={spokenTerm}
                                  keyId={`tbl-${item.id}`}
                                  size="xs"
                                  className="mt-0.5"
                                />
                              ) : (
                                <span className="h-6 w-6 shrink-0" aria-hidden="true" />
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  {customTerm ? (
                                    <span className="font-medium text-[#ffd6ad]">{customTerm}</span>
                                  ) : (
                                    <span className="font-mono text-[12px] italic text-[#9c8b80]">
                                      [Trống]
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => startEditBlank(item)}
                                    aria-label={`Edit blank entry ${item.id}`}
                                    className="inline-flex items-center gap-1 text-[11.5px] text-[#b5a397] hover:text-[#ffb86c]"
                                  >
                                    <FiEdit3 className="h-3 w-3" />
                                    {customTerm ? 'Edit' : 'Fill'}
                                  </button>
                                </div>
                                {ipa && (
                                  <p className="mt-0.5 font-mono text-[11px] leading-snug text-[#cfa98c]/90">
                                    {ipa}
                                  </p>
                                )}
                              </div>
                            </div>
                          )
                        ) : (
                          <div className="flex items-start gap-2.5">
                            <AudioButton
                              text={item.term}
                              keyId={`tbl-${item.id}`}
                              size="xs"
                              className="mt-0.5"
                            />
                            <div className="min-w-0">
                              <span className="block font-medium leading-snug text-[#f7efe8]">
                                {item.term}
                              </span>
                              {ipa && (
                                <span className="mt-0.5 block font-mono text-[11px] leading-snug text-[#cfa98c]/90">
                                  {ipa}
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </td>
                      <td
                        className={`px-4 text-[#cbb9ac] ${
                          preferences.compactVocabRows ? 'py-2' : 'py-3'
                        }`}
                      >
                        {item.meaning}
                      </td>
                      <td
                        className={`px-3 font-mono text-[11.5px] tabular-nums ${
                          item.group === 'part1' ? 'text-[#7fdcd5]' : 'text-[#9c8b80]'
                        } ${preferences.compactVocabRows ? 'py-2' : 'py-3'}`}
                      >
                        {item.group === 'part1' ? `P1-${item.sheet - 10}` : `S${item.sheet}`}
                      </td>
                      <td
                        className={`px-4 text-right ${
                          preferences.compactVocabRows ? 'py-1.5' : 'py-2.5'
                        }`}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSetVocabStatus(item.id, 'known')}
                            aria-pressed={st === 'known'}
                            aria-label={`Mark ${item.isBlank ? item.id : item.term} as known`}
                            className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                              st === 'known'
                                ? 'border-[#3de0d6]/55 bg-[#3de0d6]/14 text-[#b3f6f1]'
                                : 'border-[#ffe8d6]/10 text-[#9c8b80] hover:border-[#ffe8d6]/25 hover:text-[#f5ece4]'
                            }`}
                          >
                            Known
                          </button>
                          <button
                            type="button"
                            onClick={() => onSetVocabStatus(item.id, 'review')}
                            aria-pressed={st === 'review'}
                            aria-label={`Flag ${item.isBlank ? item.id : item.term} for review`}
                            className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                              st === 'review'
                                ? 'border-[#ff8a3d]/60 bg-[#ff8a3d]/20 text-[#ffd9b3]'
                                : 'border-[#ffe8d6]/10 text-[#9c8b80] hover:border-[#ffe8d6]/25 hover:text-[#f5ece4]'
                            }`}
                          >
                            Review
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-[12px] text-[#a9988c] tabular-nums">
              <span>
                Page {safePage} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#ffe8d6]/12 px-2.5 py-1.5 text-[#e8d5c4] hover:border-[#ffe8d6]/26 disabled:opacity-40"
                >
                  <FiChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#ffe8d6]/12 px-2.5 py-1.5 text-[#e8d5c4] hover:border-[#ffe8d6]/26 disabled:opacity-40"
                >
                  Next
                  <FiChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Flashcard Mode */
        activeCard && (
          <div className="mx-auto max-w-xl space-y-5 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#a9988c] tabular-nums">
              <span>
                Card {safeCardIdx + 1} of {filteredItems.length} ·{' '}
                {activeCard.group === 'part1'
                  ? `Part 1 · #${activeCard.sourceNumber}`
                  : `Sheet ${activeCard.sheet} · #${activeCard.index}`}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {activeCardSpokenText && (
                  <AudioButton
                    text={activeCardSpokenText}
                    keyId={`card-${activeCard.id}`}
                    size="md"
                    label="Listen"
                    className="h-8 px-3 text-[12px]"
                  />
                )}
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePreferences({ autoPlayAudio: !preferences.autoPlayAudio })
                  }
                  aria-pressed={preferences.autoPlayAudio}
                  title="Automatically pronounce each new flashcard"
                  className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
                    preferences.autoPlayAudio
                      ? 'border-[#ffb86c]/55 bg-[#ff8a3d]/18 text-[#ffe6cc]'
                      : 'border-[#ffe8d6]/12 text-[#a8968a] hover:border-[#ffe8d6]/26 hover:text-[#f5ece4]'
                  }`}
                >
                  <FiVolume2 className="h-3 w-3" aria-hidden="true" />
                  Auto-play {preferences.autoPlayAudio ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={handleShuffle}
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#ffe8d6]/12 px-2.5 text-[12px] text-[#cbb9ac] hover:border-[#ffb86c]/40 hover:text-white"
                >
                  <FiShuffle className="h-3 w-3" />
                  Shuffle
                </button>
              </div>
            </div>

            {/* Flip Card */}
            <div className="perspective-1000">
              <motion.button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                animate={{ rotateY: flipped ? 180 : 0 }}
                transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                aria-label={flipped ? 'Show front of flashcard' : 'Flip flashcard to see meaning'}
                className="preserve-3d relative block min-h-[16.5rem] h-[17rem] w-full rounded-2xl border border-[#ffe8d6]/16 bg-[#170f0b]/80 text-center shadow-[inset_0_1px_0_rgba(255,244,232,0.12)]"
              >
                {/* Front */}
                <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center p-6 sm:p-8">
                  <span className="text-[11.5px] font-medium text-[#9c8b80]">
                    {activeCard.isBlank
                      ? 'Recall missing English term'
                      : activeCard.group === 'part1'
                        ? 'TOEIC Part 1 phrase'
                        : 'English term'}
                  </span>
                  <p
                    className={`mt-3 font-semibold tracking-[-0.02em] text-[#faf3ec] ${
                      (activeCard.term?.length ?? 0) > 32
                        ? 'text-[20px] leading-snug sm:text-[23px]'
                        : 'text-[26px] leading-tight sm:text-[28px]'
                    }`}
                  >
                    {activeCard.isBlank
                      ? customBlankTerms[activeCard.id] || '[Trống]'
                      : activeCard.term}
                  </p>
                  {preferences.showIpa && activeCardSpokenText && getTermIpa(activeCardSpokenText) && (
                    <p className="mt-2 max-w-[46ch] font-mono text-[13px] leading-snug text-[#ddb594] sm:text-[14px]">
                      {getTermIpa(activeCardSpokenText)}
                    </p>
                  )}
                  {activeCard.isBlank && !customBlankTerms[activeCard.id] && (
                    <p className="mt-2 text-[14px] text-[#cbb9ac]">{activeCard.meaning}</p>
                  )}
                  <span className="mt-5 text-[11.5px] text-[#9c8b80]">
                    Click card or press Space to flip · Press S to listen
                  </span>
                </div>

                {/* Back */}
                <div
                  className="backface-hidden absolute inset-0 flex flex-col items-center justify-center p-6 sm:p-8"
                  style={{ transform: 'rotateY(180deg)' }}
                >
                  <span className="text-[11.5px] font-medium text-[#ffb86c]">
                    Vietnamese meaning
                  </span>
                  <p className="mt-3 text-[20px] font-medium leading-snug text-[#faf3ec] sm:text-[22px]">
                    {activeCard.meaning}
                  </p>
                  <p className="mt-3 max-w-[44ch] font-mono text-[12px] text-[#a9988c]">
                    {activeCard.isBlank
                      ? customBlankTerms[activeCard.id] || 'Blank slot · Sheet 9'
                      : activeCard.term}
                  </p>
                  {preferences.showIpa && activeCardSpokenText && getTermIpa(activeCardSpokenText) && (
                    <p className="mt-1 max-w-[44ch] font-mono text-[11.5px] text-[#cfa98c]/90">
                      {getTermIpa(activeCardSpokenText)}
                    </p>
                  )}
                </div>
              </motion.button>
            </div>

            {activeCard.isBlank && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSaveBlankTerm(activeCard.id, blankDraft.trim());
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={editingBlankId === activeCard.id ? blankDraft : customBlankTerms[activeCard.id] ?? ''}
                  onFocus={() => {
                    setEditingBlankId(activeCard.id);
                    setBlankDraft(customBlankTerms[activeCard.id] ?? '');
                  }}
                  onChange={(e) => {
                    setEditingBlankId(activeCard.id);
                    setBlankDraft(e.target.value);
                  }}
                  placeholder="Enter recalled English word for Sheet 9..."
                  aria-label="Enter recalled English word"
                  className="h-9 flex-1 rounded-xl border border-[#ffe8d6]/14 bg-[#120b08]/80 px-3 text-[13px] text-white placeholder:text-[#9c8b80] focus:border-[#ffb86c]/50 focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-9 rounded-xl border border-[#ffb86c]/40 bg-[#ff8a3d]/18 px-4 text-[12.5px] font-medium text-[#fff4ea] hover:bg-[#ff8a3d]/28"
                >
                  Save
                </button>
              </form>
            )}

            {/* Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  setFlipped(false);
                  setCardIndex((i) => Math.max(0, i - 1));
                }}
                disabled={safeCardIdx <= 0}
                className="inline-flex items-center gap-1 rounded-xl border border-[#ffe8d6]/14 px-3.5 py-2 text-[12.5px] font-medium text-[#e8d5c4] hover:border-[#ffe8d6]/28 disabled:opacity-40"
              >
                <FiChevronLeft className="h-4 w-4" />
                Prev
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    const willLeaveFilter =
                      (statusFilter === 'unseen' || statusFilter === 'known') &&
                      vocabStatus[activeCard.id] !== 'review';
                    onSetVocabStatus(activeCard.id, 'review');
                    setFlipped(false);
                    if (!willLeaveFilter && safeCardIdx < filteredItems.length - 1) {
                      setCardIndex(safeCardIdx + 1);
                    } else if (willLeaveFilter && safeCardIdx >= filteredItems.length - 1) {
                      setCardIndex(Math.max(0, filteredItems.length - 2));
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-[12.5px] font-medium transition-colors ${
                    vocabStatus[activeCard.id] === 'review'
                      ? 'border-[#ff8a3d]/65 bg-[#ff8a3d]/22 text-[#ffd9b3]'
                      : 'border-[#ffe8d6]/14 text-[#e8d5c4] hover:border-[#ff8a3d]/50'
                  }`}
                >
                  <FiFlag className="h-3.5 w-3.5" />
                  Review
                </button>
                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    const willLeaveFilter =
                      (statusFilter === 'unseen' || statusFilter === 'review') &&
                      vocabStatus[activeCard.id] !== 'known';
                    onSetVocabStatus(activeCard.id, 'known');
                    setFlipped(false);
                    if (!willLeaveFilter && safeCardIdx < filteredItems.length - 1) {
                      setCardIndex(safeCardIdx + 1);
                    } else if (willLeaveFilter && safeCardIdx >= filteredItems.length - 1) {
                      setCardIndex(Math.max(0, filteredItems.length - 2));
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-[12.5px] font-medium transition-colors ${
                    vocabStatus[activeCard.id] === 'known'
                      ? 'border-[#3de0d6]/65 bg-[#3de0d6]/18 text-[#c2f8f4]'
                      : 'border-[#3de0d6]/30 text-[#d4f6f3] hover:bg-[#3de0d6]/12'
                  }`}
                >
                  <FiCheck className="h-3.5 w-3.5" />
                  Known
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  setFlipped(false);
                  setCardIndex((i) => Math.min(filteredItems.length - 1, i + 1));
                }}
                disabled={safeCardIdx >= filteredItems.length - 1}
                className="inline-flex items-center gap-1 rounded-xl border border-[#ffe8d6]/14 px-3.5 py-2 text-[12.5px] font-medium text-[#e8d5c4] hover:border-[#ffe8d6]/28 disabled:opacity-40"
              >
                Next
                <FiChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )
      )}
    </div>
  );
};
