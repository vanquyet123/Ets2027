import React, { useState } from 'react';
import { FiDownload, FiRotateCcw, FiTrash2 } from 'react-icons/fi';
import type { StudyPreferences, StudyState, TtsVoice } from '../types/toeic';
import { KEYBOARD_SHORTCUTS, TTS_VOICES } from '../data/dataset';
import { clearAudioCache } from '../utils/audioPlayer';
import { AudioButton } from './AudioButton';

interface SettingsViewProps {
  state: StudyState;
  onUpdatePreferences: (patch: Partial<StudyPreferences>) => void;
  onResetDemo: () => void;
  onClearAll: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  onUpdatePreferences,
  onResetDemo,
  onClearAll,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'codexr-toeic-progress.json';
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('Exported codexr-toeic-progress.json');
  };

  const toggles: { key: Exclude<keyof StudyPreferences, 'ttsVoice'>; label: string; description: string }[] = [
    {
      key: 'autoShowExplanation',
      label: 'Auto-expand explanation after answering',
      description: 'Displays Vietnamese explanation and vocabulary notes as soon as an option is picked.',
    },
    {
      key: 'showTranslationInDrill',
      label: 'Show sentence translation',
      description: 'Includes the full Vietnamese sentence translation inside the explanation block.',
    },
    {
      key: 'keyboardShortcuts',
      label: 'Enable keyboard shortcuts',
      description: 'Allows A–D option selection, J/K navigation, E explanation, F flag, Space flip, and S audio.',
    },
    {
      key: 'compactVocabRows',
      label: 'Compact vocabulary table rows',
      description: 'Tightens vertical padding to scan more entries per page.',
    },
    {
      key: 'autoPlayAudio',
      label: 'Auto-play natural voice in Flashcards',
      description: 'Automatically pronounces the English term or Part 1 phrase when advancing to a new flashcard.',
    },
    {
      key: 'showIpa',
      label: 'Show IPA phonetic transcription',
      description: 'Displays General American IPA pronunciation under English vocabulary terms, Part 1 phrases, and Flashcards.',
    },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] items-start">
      <div className="space-y-6">
        <section className="workspace-glass divide-y divide-[#ffe8d6]/10 rounded-[24px]">
          <div className="px-6 py-4">
            <h2 className="text-[16px] font-semibold text-[#faf2ea]">Study Preferences</h2>
            <p className="mt-0.5 text-[12.5px] text-[#a9988c]">
              Saved locally in this browser for workspace ST-48213.
            </p>
          </div>
          {toggles.map((item) => {
            const checked = state.preferences[item.key];
            return (
              <div key={item.key} className="flex items-center justify-between gap-4 px-6 py-4">
                <div>
                  <p className="text-[14px] font-medium text-[#f5ece4]">{item.label}</p>
                  <p className="mt-0.5 text-[12.5px] text-[#a9988c]">{item.description}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  aria-label={item.label}
                  onClick={() => onUpdatePreferences({ [item.key]: !checked })}
                  className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${
                    checked
                      ? 'border-[#ffb86c]/70 bg-[#ff8a3d]/35'
                      : 'border-[#ffe8d6]/20 bg-[#120b08]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-4.5 w-4.5 rounded-full transition-transform ${
                      checked ? 'left-[22px] bg-[#ffe6cc]' : 'left-0.5 bg-[#9c8b80]'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </section>

        <section className="workspace-glass rounded-[24px] p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[#faf2ea]">Natural Voice Audio</h2>
              <p className="mt-0.5 text-[12.5px] text-[#a9988c]">
                Choose a studio AI pronunciation voice for all 1,180 terms and phrases. Played clips are cached locally for instant replay.
              </p>
            </div>
            <AudioButton
              text="carrying a briefcase and reviewing a document"
              keyId="settings-voice-preview"
              size="md"
              label="Test voice"
            />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {TTS_VOICES.map((voice) => {
              const active = state.preferences.ttsVoice === voice.id;
              return (
                <button
                  key={voice.id}
                  type="button"
                  onClick={() => onUpdatePreferences({ ttsVoice: voice.id as TtsVoice })}
                  aria-pressed={active}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-[#ffb86c]/60 bg-[#ff8a3d]/18 text-[#fff6ee]'
                      : 'border-[#ffe8d6]/12 bg-[#140c09]/55 text-[#cbb9ac] hover:border-[#ffe8d6]/28 hover:text-white'
                  }`}
                >
                  <div>
                    <p className="text-[13px] font-medium">{voice.label}</p>
                    <p className="text-[11.5px] text-[#a9988c]">{voice.tone}</p>
                  </div>
                  <span
                    className={`h-2 w-2 rounded-full ${active ? 'bg-[#ffb86c]' : 'bg-[#ffe8d6]/15'}`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                void clearAudioCache().then(() => {
                  setFeedback('Cleared cached pronunciation audio clips.');
                });
              }}
              className="rounded-xl border border-[#ffe8d6]/14 px-3.5 py-1.5 text-[12px] font-medium text-[#cbb9ac] hover:border-[#ffe8d6]/28 hover:text-white"
            >
              Clear cached audio clips
            </button>
          </div>
        </section>

        <section className="workspace-glass rounded-[24px] p-6 space-y-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#faf2ea]">Data &amp; Progress</h2>
            <p className="mt-0.5 text-[12.5px] text-[#a9988c]">
              Export a JSON snapshot, restore the initial 12-item review queue, or clear all records.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 rounded-xl border border-[#ffe8d6]/16 bg-[#170f0b]/75 px-4 py-2 text-[12.5px] font-medium text-[#f5ece4] hover:border-[#ffb86c]/45"
            >
              <FiDownload className="h-3.5 w-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => {
                onResetDemo();
                setConfirmClear(false);
                setFeedback('Restored baseline study snapshot (82% accuracy, 12 inbox items).');
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-[#ffe8d6]/14 px-4 py-2 text-[12.5px] font-medium text-[#e8d5c4] hover:border-[#ffb86c]/40"
            >
              <FiRotateCcw className="h-3.5 w-3.5" />
              Restore baseline
            </button>

            {confirmClear ? (
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                    setFeedback('Cleared all answers, flags, and vocabulary statuses.');
                  }}
                  className="rounded-xl border border-[#f87171]/60 bg-[#f87171]/20 px-3.5 py-2 text-[12.5px] font-medium text-[#fee2e2] hover:bg-[#f87171]/30"
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-xl border border-[#ffe8d6]/14 px-3 py-2 text-[12.5px] text-[#cbb9ac] hover:text-white"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#f87171]/30 px-4 py-2 text-[12.5px] font-medium text-[#fca5a5] hover:bg-[#f87171]/12"
              >
                <FiTrash2 className="h-3.5 w-3.5" />
                Clear all progress
              </button>
            )}
          </div>

          {feedback && (
            <p role="status" className="text-[12.5px] text-[#3de0d6]">
              {feedback}
            </p>
          )}
        </section>
      </div>

      <section className="workspace-glass rounded-[24px] p-6">
        <h2 className="text-[16px] font-semibold text-[#faf2ea]">Keyboard Shortcuts</h2>
        <dl className="mt-4 divide-y divide-[#ffe8d6]/[0.07] text-[13px]">
          {KEYBOARD_SHORTCUTS.map((sc) => (
            <div key={sc.keys} className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-[#cbb9ac]">{sc.action}</dt>
              <dd className="rounded-md border border-[#ffe8d6]/16 bg-[#140c09] px-2 py-0.5 font-mono text-[11.5px] text-[#f5ece4]">
                {sc.keys}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
};
