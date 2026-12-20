import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseToeicDataset } from '../data/toeicParser';
import {
  TOEIC_DATASET,
  createBlankStudyState,
  createInitialStudyState,
} from '../data/dataset';
import {
  buildCategoryBreakdown,
  buildInboxEntries,
  buildModuleChartSeries,
  buildSheetBreakdown,
  computeOverviewMetrics,
  cycleVocabStatus,
  searchDataset,
  toggleFlaggedQuestion,
} from './studyLogic';
import { formatTextForSpeech } from './speechFormat';
import { getTermIpa } from './ipaLookup';
import {
  buildCloudProgressPayload,
  computeStudyRecommendations,
  hydrateStudyStateFromCloud,
  sanitizeResumeState,
} from './resumeLogic';
import {
  formatDurationVi,
  formatQuotaMessageVi,
  isDailyQuotaError,
  parseRetryAfterSeconds,
} from './ttsQuota';
import {
  buildCleanPcmWavBuffer,
  isRiffWavBuffer,
  normalizeToCleanWavBuffer,
  parsePcmMimeParams,
  parsePcmWav,
  wrapPcm16AsWavBuffer,
} from './wavDecoder';

test('parser extracts all 46 TOEIC questions and 800 vocab entries from source file', () => {
  const raw = fs.readFileSync(
    'public/assets/aistudio/Paste_December_18__2026_-_7_35PM_82d5af07',
    'utf8'
  );
  const parsed = parseToeicDataset(raw);

  assert.equal(parsed.questions.length, 46);
  assert.equal(parsed.questions.filter((q) => q.part === 5).length, 30);
  assert.equal(parsed.questions.filter((q) => q.part === 6).length, 16);
  assert.equal(parsed.passages.length, 4);
  assert.equal(parsed.vocab.length, 800);
  assert.equal(parsed.sheets.length, 10);

  for (const sheet of parsed.sheets) {
    assert.equal(sheet.count, 80, `Sheet ${sheet.sheet} should contain 80 terms`);
  }

  for (const q of parsed.questions) {
    assert.ok(['A', 'B', 'C', 'D'].includes(q.answer), `Q${q.id} valid answer`);
    assert.ok(q.options.A && q.options.B && q.options.C && q.options.D, `Q${q.id} has 4 options`);
    assert.ok(q.explanation.length > 5, `Q${q.id} has explanation`);
    assert.ok(q.translation.length > 5, `Q${q.id} has translation`);
    if (q.part === 6) {
      assert.ok(q.passageId, `Q${q.id} links to passage`);
    }
  }

  // Spot check Sheet 1, Sheet 9 blanks, and Sheet 10 end
  assert.equal(parsed.sheets[0].firstTerm, 'gala');
  assert.equal(parsed.sheets[0].lastTerm, 'up-to-date');
  assert.equal(parsed.sheets[8].firstTerm, 'encrypted');
  assert.equal(parsed.sheets[8].lastTerm, 'objective');
  assert.equal(parsed.sheets[8].blankCount, 29);
  assert.equal(parsed.sheets[9].firstTerm, 'merchandise');
  assert.equal(parsed.sheets[9].lastTerm, 'newcomer');

  // Verify bundled dataset combines 800 core terms + 380 Part 1 phrases = 1,180
  assert.equal(TOEIC_DATASET.questions.length, 46);
  assert.equal(TOEIC_DATASET.vocab.length, 1180);
  assert.equal(TOEIC_DATASET.sheets.length, 15);
  assert.equal(TOEIC_DATASET.vocab.filter((v) => v.group === 'part1').length, 380);
  assert.equal(TOEIC_DATASET.vocab.filter((v) => v.group === 'core').length, 800);
});

test('initial study state reports exact 82% accuracy and 12 inbox items', () => {
  const state = createInitialStudyState();
  const metrics = computeOverviewMetrics(TOEIC_DATASET, state);

  assert.equal(metrics.totalQuestions, 46);
  assert.equal(metrics.totalVocab, 1180);
  assert.equal(metrics.answeredCount, 22);
  assert.equal(metrics.correctCount, 18);
  assert.equal(metrics.incorrectCount, 4);
  assert.equal(metrics.accuracyPercent, 82);
  assert.equal(metrics.reviewVocabCount, 8);
  assert.equal(metrics.inboxCount, 12);
  assert.equal(metrics.blankTotal, 29);
  assert.equal(metrics.blankFilledCount, 0);

  // Q101 should be unanswered on first load
  assert.equal(state.answers[101], undefined);

  const inbox = buildInboxEntries(TOEIC_DATASET, state);
  assert.equal(inbox.length, 12);
});

test('flagging questions and cycling vocab status updates inbox count dynamically', () => {
  const state = createInitialStudyState();

  const flagged = toggleFlaggedQuestion(state.flaggedQuestions, 101);
  assert.equal(flagged[0], 101);
  assert.equal(flagged.length, 5);

  const unflagged = toggleFlaggedQuestion(flagged, 101);
  assert.equal(unflagged.length, 4);

  const updatedVocab = cycleVocabStatus(state.vocabStatus, 's1-01', 'review');
  const nextMetrics = computeOverviewMetrics(TOEIC_DATASET, {
    ...state,
    vocabStatus: updatedVocab,
  });
  assert.equal(nextMetrics.inboxCount, 13);

  const resolvedVocab = cycleVocabStatus(updatedVocab, 's1-01', 'known');
  const resolvedMetrics = computeOverviewMetrics(TOEIC_DATASET, {
    ...state,
    vocabStatus: resolvedVocab,
  });
  assert.equal(resolvedMetrics.inboxCount, 12);
});

test('breakdowns and chart series cover all 46 questions and 17 modules', () => {
  const state = createInitialStudyState();
  const categories = buildCategoryBreakdown(TOEIC_DATASET, state);
  const totalCategorized = categories.reduce((sum, row) => sum + row.total, 0);
  assert.equal(totalCategorized, 46);

  const series = buildModuleChartSeries(TOEIC_DATASET, state);
  assert.equal(series.length, 17);
  assert.equal(series[0].label, 'S1');
  assert.ok(series[0].reviewed > series[0].mastery, 'Reviewed coverage should exceed known mastery');
  assert.equal(series[10].label, 'S11');
  assert.equal(series[14].label, 'S15');
  assert.equal(series[15].label, 'P5');
  assert.equal(series[16].label, 'P6');

  const sheets = buildSheetBreakdown(TOEIC_DATASET, {
    ...createBlankStudyState(),
    customBlankTerms: { 's9-02': 'findings' },
  });
  assert.equal(sheets[8].blanks, 29);
  assert.equal(sheets[8].blanksFilled, 1);
});

test('searchDataset matches English terms, diacritic-less Vietnamese, question IDs, and custom blank entries', () => {
  const gala = searchDataset(TOEIC_DATASET, 'gala');
  assert.ok(gala.vocab.some((v) => v.term === 'gala'));

  const vi = searchDataset(TOEIC_DATASET, 'buu kien');
  assert.ok(vi.questions.some((q) => q.id === 104));

  const q144 = searchDataset(TOEIC_DATASET, 'Q144');
  assert.ok(q144.questions.some((q) => q.id === 144));

  const custom = searchDataset(TOEIC_DATASET, 'withstand', { 's9-06': 'withstand' });
  assert.ok(custom.vocab.some((v) => v.id === 's9-06'));

  const empty = searchDataset(TOEIC_DATASET, '   ');
  assert.equal(empty.total, 0);

  const briefcase = searchDataset(TOEIC_DATASET, 'briefcase');
  assert.ok(briefcase.vocab.some((v) => v.term === 'carrying a briefcase' && v.group === 'part1'));

  const tap = searchDataset(TOEIC_DATASET, 'nuoc dang chay');
  assert.ok(tap.vocab.some((v) => v.term === 'Water is flowing from a tap.'));
});

test('all 380 Part 1 phrases have non-empty meanings and clean speech formatting', () => {
  const part1 = TOEIC_DATASET.vocab.filter((v) => v.group === 'part1');
  assert.equal(part1.length, 380);
  assert.equal(part1[0].sourceNumber, 1);
  assert.equal(part1[0].term, 'holding some containers');
  assert.equal(part1[379].sourceNumber, 380);
  assert.equal(part1[379].term, 'Water is flowing from a tap.');

  for (const item of part1) {
    assert.ok(item.term.trim().length > 0, `Part 1 #${item.sourceNumber} has English phrase`);
    assert.ok(item.meaning.trim().length > 0, `Part 1 #${item.sourceNumber} has Vietnamese meaning`);
    assert.equal(item.isBlank, false);
  }

  assert.equal(formatTextForSpeech('allow (v)'), 'allow');
  assert.equal(formatTextForSpeech('wiping off / scrubbing a table'), 'wiping off or scrubbing a table');
  assert.equal(formatTextForSpeech('taking off /removing his hat'), 'taking off or removing his hat');
  assert.equal(formatTextForSpeech('[Trống]'), '');
});

test('100% of non-blank vocabulary, Part 1 phrases, and drill notes have valid IPA transcriptions', () => {
  const missing: string[] = [];

  for (const item of TOEIC_DATASET.vocab) {
    if (item.isBlank) {
      assert.equal(getTermIpa('[Trống]'), null);
      continue;
    }
    const ipa = getTermIpa(item.term);
    if (!ipa || !ipa.startsWith('/') || !ipa.endsWith('/') || ipa.length < 3) {
      missing.push(`${item.id}: ${item.term} -> ${String(ipa)}`);
    }
  }

  for (const q of TOEIC_DATASET.questions) {
    for (const note of q.vocab) {
      const ipa = getTermIpa(note.term);
      if (!ipa || !ipa.startsWith('/') || !ipa.endsWith('/') || ipa.length < 3) {
        missing.push(`Q${q.id}: ${note.term} -> ${String(ipa)}`);
      }
    }
  }

  assert.deepEqual(missing, [], `Missing IPA entries:\n${missing.join('\n')}`);

  // Key TOEIC sense & pronunciation accuracy checks
  assert.equal(getTermIpa('gala'), '/ˈɡeɪlə/');
  assert.equal(getTermIpa('carrying a briefcase'), '/ˈkæriɪŋ ə ˈbriːfˌkeɪs/');
  assert.equal(getTermIpa('wear and tear'), '/wɛr ənd tɛr/');
  assert.equal(getTermIpa('A path winds through a garden.'), '/ə pæθ waɪndz θruː ə ˈɡɑːrdən/');
  assert.equal(getTermIpa('produce (v)'), '/prəˈduːs/');
  assert.equal(
    getTermIpa('Some produce has been put on display outside the storefront'),
    '/səm ˈproʊduːs həz bɪn pʊt ɑːn dɪˈspleɪ ˌaʊtˈsaɪd ðə ˈstɔːrˌfrʌnt/'
  );
  assert.equal(getTermIpa('permit'), '/ˈpɜːrmɪt/');
  assert.equal(getTermIpa('resume'), '/rɪˈzuːm/');
  assert.equal(getTermIpa('estimate'), '/ˈɛstɪmət/');
  assert.ok(getTermIpa('working on a vehicle')?.includes('ˈviːəkəl'));
  assert.ok(getTermIpa('stowing/putting her luggage in the overhead compartment')?.includes('ˈpʊtɪŋ'));
});

test('sanitizeResumeState clamps invalid cursors and preserves valid bookmarks', () => {
  const sanitized = sanitizeResumeState({
    activeTab: 'bogus',
    workbenchTab: 'vocab',
    selectedQuestionId: 999,
    vocabGroup: 'part1',
    vocabSheet: 25,
    vocabMode: 'flashcards',
    vocabPage: -3,
    lastFlashcardId: 'p1-003',
    lastActivityKind: 'flashcard',
    lastActivityLabel: 'Flashcard P1-1 · carrying some boxes',
    lastStudiedAtMs: 1700000000000,
  });

  assert.equal(sanitized.activeTab, 'overview');
  assert.equal(sanitized.workbenchTab, 'vocab');
  assert.equal(sanitized.selectedQuestionId, 146);
  assert.equal(sanitized.vocabGroup, 'part1');
  assert.equal(sanitized.vocabSheet, 15);
  assert.equal(sanitized.vocabMode, 'flashcards');
  assert.equal(sanitized.vocabPage, 1);
  assert.equal(sanitized.lastFlashcardId, 'p1-003');
  assert.equal(sanitized.lastActivityKind, 'flashcard');
});

test('buildCloudProgressPayload matches firestore.rules exact keys and round-trips cleanly', () => {
  const state = createInitialStudyState();
  state.answers[101] = 'B';
  state.customBlankTerms['s9-02'] = 'findings';
  state.resume = {
    activeTab: 'overview',
    workbenchTab: 'vocab',
    selectedQuestionId: 105,
    vocabGroup: 'part1',
    vocabSheet: 11,
    vocabMode: 'flashcards',
    vocabPage: 1,
    lastFlashcardId: 'p1-003',
    lastVocabId: 'p1-003',
    lastActivityKind: 'flashcard',
    lastActivityLabel: 'Flashcard P1-1 · carrying some boxes',
    lastStudiedAtMs: 1766100000000,
  };

  const payload = buildCloudProgressPayload('uid-123', state);
  assert.deepEqual(Object.keys(payload).sort(), [
    'answers',
    'completedSessions',
    'customBlankTerms',
    'flaggedQuestions',
    'ownerId',
    'practicedVocab',
    'preferences',
    'projectStatuses',
    'resume',
    'schemaVersion',
    'userNotes',
    'vocabStatus',
  ]);
  assert.deepEqual(Object.keys(payload.resume).sort(), [
    'activeTab',
    'lastActivityKind',
    'lastActivityLabel',
    'lastFlashcardId',
    'lastStudiedAtMs',
    'lastVocabId',
    'selectedQuestionId',
    'vocabGroup',
    'vocabMode',
    'vocabPage',
    'vocabSheet',
    'workbenchTab',
  ]);
  assert.equal(Object.keys(payload.preferences).length, 7);
  assert.equal(payload.ownerId, 'uid-123');
  assert.equal(payload.answers['101'], 'B');

  const hydrated = hydrateStudyStateFromCloud(payload, createBlankStudyState());
  assert.equal(hydrated.answers[101], 'B');
  assert.equal(hydrated.customBlankTerms['s9-02'], 'findings');
  assert.equal(hydrated.resume?.lastFlashcardId, 'p1-003');
  assert.equal(hydrated.resume?.vocabSheet, 11);
  assert.equal(hydrated.preferences.showIpa, true);
});

test('computeStudyRecommendations resumes unfinished flashcard, advances next question, and handles completion', () => {
  const state = createInitialStudyState();
  state.resume = {
    activeTab: 'overview',
    workbenchTab: 'vocab',
    selectedQuestionId: 101,
    vocabGroup: 'part1',
    vocabSheet: 11,
    vocabMode: 'flashcards',
    vocabPage: 1,
    lastFlashcardId: 's11-03',
    lastVocabId: 's11-03',
    lastActivityKind: 'flashcard',
    lastActivityLabel: 'Flashcard P1-1 · carrying some boxes',
    lastStudiedAtMs: Date.now() - 120_000,
  };

  const rec = computeStudyRecommendations(TOEIC_DATASET, state);
  assert.equal(rec.nextQuestion?.id, 101);
  assert.equal(rec.nextFlashcard?.item.id, 's11-03');
  assert.equal(rec.nextFlashcard?.isResumingLast, true);
  assert.ok(rec.nextSession !== null);
  assert.equal(rec.resumeSummary.hasHistory, true);
  assert.equal(rec.resumeSummary.timeLabel, '2 phút trước');

  // Once s11-03 is marked known, recommend next unseen card in sheet 11 (s11-04)
  state.vocabStatus['s11-03'] = 'known';
  const recAfter = computeStudyRecommendations(TOEIC_DATASET, state);
  assert.equal(recAfter.nextFlashcard?.item.id, 's11-04');
  assert.equal(recAfter.nextFlashcard?.isResumingLast, false);

  // Answer Q101..Q146 and verify nextQuestion becomes null cleanly
  for (const q of TOEIC_DATASET.questions) {
    state.answers[q.id] = q.answer;
  }
  const recDone = computeStudyRecommendations(TOEIC_DATASET, state);
  assert.equal(recDone.nextQuestion, null);
  assert.equal(recDone.remainingQuestions, 0);
});

test('ttsQuota parses compound Gemini 429 retry messages and formats Vietnamese guidance', () => {
  const sample =
    '429 Rate limit exceeded for model gemini-3.8-flash-lite-tts (limit: 10 requests per day on Free Tier). Please retry in 2h11m18s or upgrade your tier.';
  assert.equal(isDailyQuotaError(sample), true);
  assert.equal(parseRetryAfterSeconds(sample), 2 * 3600 + 11 * 60 + 18);
  assert.equal(formatDurationVi(2 * 3600 + 11 * 60 + 18), '2 giờ 12 phút');
  assert.ok(formatQuotaMessageVi(7878, true).includes('2 giờ 12 phút'));

  assert.equal(isDailyQuotaError('Rate limit exceeded: retry in 42s'), false);
  assert.equal(parseRetryAfterSeconds('Rate limit exceeded: retry in 42s'), 42);
  assert.equal(parseRetryAfterSeconds('generic error', '120'), 120);
  assert.equal(parseRetryAfterSeconds('daily limit reached'), 900);
});

test('wavDecoder parses 24kHz mono 16-bit PCM WAV and strips trailing C2PA chunks cleanly', () => {
  // Build a synthetic 24kHz mono 16-bit WAV with 4 PCM samples + trailing C2PA bytes
  const pcmBytes = 8;
  const c2paBytes = 12;
  const buf = new ArrayBuffer(44 + pcmBytes + c2paBytes);
  const view = new DataView(buf);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcmBytes + c2paBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 24000, true);
  view.setUint32(28, 48000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, pcmBytes, true);
  view.setInt16(44, 0, true);
  view.setInt16(46, 16384, true);
  view.setInt16(48, -16384, true);
  view.setInt16(50, 32767, true);
  writeStr(52, 'C2PAtestjunk');

  const parsed = parsePcmWav(buf);
  assert.ok(parsed);
  assert.equal(parsed.numChannels, 1);
  assert.equal(parsed.sampleRate, 24000);
  assert.equal(parsed.bitsPerSample, 16);
  assert.equal(parsed.frameCount, 4);
  assert.equal(parsed.channels[0][0], 0);
  assert.ok(Math.abs(parsed.channels[0][1] - 0.5) < 1e-4);
  assert.ok(Math.abs(parsed.channels[0][2] + 0.5) < 1e-4);

  const clean = buildCleanPcmWavBuffer(buf);
  assert.ok(clean);
  assert.equal(clean.byteLength, 44 + pcmBytes);
  assert.equal(new DataView(clean).getUint32(4, true), 36 + pcmBytes);

  // Invalid buffer returns null safely
  assert.equal(parsePcmWav(new ArrayBuffer(12)), null);
});

test('wavDecoder wraps raw Gemini 3.1 L16 PCM bytes into standard 44-byte RIFF/WAVE buffers', () => {
  const params = parsePcmMimeParams('audio/l16; rate=24000; channels=1');
  assert.deepEqual(params, { sampleRate: 24000, numChannels: 1 });
  assert.deepEqual(parsePcmMimeParams('audio/L16;codec=pcm;rate=16000'), {
    sampleRate: 16000,
    numChannels: 1,
  });

  const pcm = new Uint8Array(8);
  const pcmView = new DataView(pcm.buffer);
  pcmView.setInt16(0, 0, true);
  pcmView.setInt16(2, 16384, true);
  pcmView.setInt16(4, -16384, true);
  pcmView.setInt16(6, 32767, true);

  assert.equal(isRiffWavBuffer(pcm), false);
  const wrapped = wrapPcm16AsWavBuffer(pcm, 24000, 1);
  assert.equal(wrapped.byteLength, 44 + 8);
  assert.equal(isRiffWavBuffer(wrapped), true);

  const normalized = normalizeToCleanWavBuffer(pcm.buffer, 'audio/l16; rate=24000; channels=1');
  assert.equal(normalized.byteLength, 44 + 8);
  const parsed = parsePcmWav(normalized);
  assert.ok(parsed);
  assert.equal(parsed.sampleRate, 24000);
  assert.equal(parsed.numChannels, 1);
  assert.equal(parsed.frameCount, 4);
  assert.ok(Math.abs(parsed.channels[0][1] - 0.5) < 1e-4);
});


