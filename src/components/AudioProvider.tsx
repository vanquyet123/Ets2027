import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { FiAlertCircle, FiX } from 'react-icons/fi';
import type { TtsVoice } from '../types/toeic';
import { TtsApiError, fetchNaturalVoiceBlob } from '../utils/audioPlayer';
import { formatTextForSpeech } from '../utils/speechFormat';
import { buildCleanPcmWavBuffer, parsePcmWav } from '../utils/wavDecoder';

export type AudioPlayStatus = 'idle' | 'loading' | 'playing';

interface AudioPlayOptions {
  silentOnBlocked?: boolean;
  isAutoPlay?: boolean;
}

interface AudioContextValue {
  activeKey: string | null;
  status: AudioPlayStatus;
  voice: TtsVoice;
  play: (rawText: string, keyOverride?: string, options?: AudioPlayOptions) => Promise<void>;
  stop: () => void;
}

const AudioContext = createContext<AudioContextValue | null>(null);

interface AudioProviderProps {
  voice: TtsVoice;
  children: React.ReactNode;
}

function getAudioContextConstructor(): typeof window.AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as typeof window & { webkitAudioContext?: typeof window.AudioContext };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function isAutoPlayBlockedError(err: unknown): boolean {
  if (err instanceof DOMException) {
    return err.name === 'NotAllowedError' || err.name === 'AbortError';
  }
  if (err instanceof Error) {
    return /notallowed|abort|user gesture|didn't interact/i.test(err.name + ' ' + err.message);
  }
  return false;
}

function formatFriendlyPlaybackError(err: unknown): string {
  if (err instanceof TtsApiError) return err.message;
  if (err instanceof DOMException) {
    if (err.name === 'NotSupportedError') {
      return 'Trình duyệt này chưa hỗ trợ phát định dạng âm thanh này. Hãy thử nhấn nút nghe lại hoặc cập nhật trình duyệt.';
    }
    if (err.name === 'NotAllowedError') {
      return 'Trình duyệt đang chặn tự động phát âm thanh. Hãy nhấn nút Listen để phát.';
    }
    if (err.name === 'AbortError') {
      return '';
    }
  }
  if (err instanceof Error && /operation is not supported/i.test(err.message)) {
    return 'Trình duyệt này không hỗ trợ phát trực tiếp bản ghi âm. Hãy thử nhấn Listen lần nữa hoặc mở bằng Chrome/Safari mới nhất.';
  }
  return err instanceof Error && err.message
    ? err.message
    : 'Không thể phát âm thanh lúc này.';
}

export const AudioProvider: React.FC<AudioProviderProps> = ({ voice, children }) => {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [status, setStatus] = useState<AudioPlayStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const webAudioCtxRef = useRef<AudioContext | null>(null);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const requestTokenRef = useRef(0);
  const errorTimerRef = useRef<number | null>(null);
  const hasShownAutoQuotaNoticeRef = useRef(false);
  const hasShownAutoBlockedRef = useRef(false);

  const getOrCreateAudioContext = useCallback((): AudioContext | null => {
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return null;
    if (!webAudioCtxRef.current || webAudioCtxRef.current.state === 'closed') {
      try {
        webAudioCtxRef.current = new Ctor();
      } catch {
        return null;
      }
    }
    return webAudioCtxRef.current;
  }, []);

  const unlockAudioContext = useCallback(() => {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    // Play a 1-sample silent buffer once to unlock iOS Safari Web Audio permanently
    try {
      const silent = ctx.createBuffer(1, 1, ctx.sampleRate || 24000);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Ignore unlock failures
    }
  }, [getOrCreateAudioContext]);

  // Unlock AudioContext on the first user gesture so Flashcard auto-play works on iOS/Safari
  useEffect(() => {
    const onFirstGesture = () => {
      unlockAudioContext();
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('touchstart', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('touchstart', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('touchstart', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, [unlockAudioContext]);

  const cleanupPlayback = useCallback(() => {
    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.onended = null;
        activeSourceRef.current.stop();
        activeSourceRef.current.disconnect();
      } catch {
        // Already stopped
      }
      activeSourceRef.current = null;
    }
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.onended = null;
        audioElRef.current.onerror = null;
        audioElRef.current.removeAttribute('src');
        audioElRef.current.load();
      } catch {
        // Ignore teardown errors
      }
      audioElRef.current = null;
    }
    if (objectUrlRef.current) {
      try {
        URL.revokeObjectURL(objectUrlRef.current);
      } catch {
        // Ignore
      }
      objectUrlRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    requestTokenRef.current += 1;
    cleanupPlayback();
    setActiveKey(null);
    setStatus('idle');
  }, [cleanupPlayback]);

  const showError = useCallback((msg: string) => {
    if (!msg) return;
    setErrorMessage(msg);
    if (errorTimerRef.current !== null) {
      window.clearTimeout(errorTimerRef.current);
    }
    errorTimerRef.current = window.setTimeout(() => {
      setErrorMessage(null);
      errorTimerRef.current = null;
    }, 6500);
  }, []);

  const playViaHtmlAudio = useCallback(
    async (rawBuffer: ArrayBuffer, token: number): Promise<void> => {
      const cleanBuffer = buildCleanPcmWavBuffer(rawBuffer) ?? rawBuffer;
      const wavBlob = new Blob([cleanBuffer], { type: 'audio/wav' });
      const url = URL.createObjectURL(wavBlob);
      objectUrlRef.current = url;

      const audio = document.createElement('audio');
      audio.setAttribute('playsinline', '');
      audio.setAttribute('webkit-playsinline', '');
      audio.preload = 'auto';
      audio.src = url;
      audioElRef.current = audio;

      audio.onended = () => {
        if (requestTokenRef.current === token) {
          cleanupPlayback();
          setActiveKey(null);
          setStatus('idle');
        }
      };

      audio.onerror = () => {
        if (requestTokenRef.current === token) {
          cleanupPlayback();
          setActiveKey(null);
          setStatus('idle');
          showError('Không thể phát âm thanh trên thiết bị này.');
        }
      };

      setStatus('playing');
      await audio.play();
    },
    [cleanupPlayback, showError]
  );

  const playViaWebAudio = useCallback(
    async (rawBuffer: ArrayBuffer, token: number, isAutoPlay: boolean): Promise<boolean> => {
      const ctx = getOrCreateAudioContext();
      if (!ctx) return false;

      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          // Will check state below
        }
      }
      if (requestTokenRef.current !== token) return true;

      // On auto-play before any user gesture, stay silent instead of throwing/falling back into NotSupportedError
      if (ctx.state === 'suspended') {
        if (isAutoPlay) {
          throw new DOMException('Playback paused until user gesture.', 'NotAllowedError');
        }
        return false;
      }

      let audioBuffer: AudioBuffer | null = null;
      const parsed = parsePcmWav(rawBuffer);
      if (parsed) {
        try {
          const buf = ctx.createBuffer(parsed.numChannels, parsed.frameCount, parsed.sampleRate);
          for (let ch = 0; ch < parsed.numChannels; ch += 1) {
            if (typeof buf.copyToChannel === 'function') {
              const channelCopy = new Float32Array(parsed.channels[ch]);
              buf.copyToChannel(channelCopy, ch);
            } else {
              buf.getChannelData(ch).set(parsed.channels[ch]);
            }
          }
          audioBuffer = buf;
        } catch {
          audioBuffer = null;
        }
      }

      if (!audioBuffer) {
        try {
          const clean = buildCleanPcmWavBuffer(rawBuffer) ?? rawBuffer;
          audioBuffer = await ctx.decodeAudioData(clean.slice(0));
        } catch {
          return false;
        }
      }
      if (requestTokenRef.current !== token) return true;

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      activeSourceRef.current = source;

      source.onended = () => {
        if (requestTokenRef.current === token) {
          cleanupPlayback();
          setActiveKey(null);
          setStatus('idle');
        }
      };

      setStatus('playing');
      source.start(0);
      return true;
    },
    [getOrCreateAudioContext, cleanupPlayback]
  );

  const play = useCallback(
    async (rawText: string, keyOverride?: string, options?: AudioPlayOptions) => {
      const cleaned = formatTextForSpeech(rawText);
      if (!cleaned) return;

      const key = keyOverride ?? cleaned.toLowerCase();

      // Clicking the active playing/loading item stops playback cleanly
      if (activeKey === key && status !== 'idle') {
        stop();
        return;
      }

      // On manual click, unlock Web Audio synchronously within the user gesture stack
      if (!options?.isAutoPlay) {
        unlockAudioContext();
        setErrorMessage(null);
      }

      const token = requestTokenRef.current + 1;
      requestTokenRef.current = token;
      cleanupPlayback();
      setActiveKey(key);
      setStatus('loading');

      try {
        const blob = await fetchNaturalVoiceBlob(cleaned, voice, 'en-US');
        if (requestTokenRef.current !== token) return;

        // Reset quota toast guard once live audio succeeds again
        hasShownAutoQuotaNoticeRef.current = false;

        const arrayBuffer = await blob.arrayBuffer();
        if (requestTokenRef.current !== token) return;

        const playedByWebAudio = await playViaWebAudio(
          arrayBuffer,
          token,
          Boolean(options?.isAutoPlay)
        );
        if (!playedByWebAudio && requestTokenRef.current === token) {
          await playViaHtmlAudio(arrayBuffer, token);
        }
      } catch (err) {
        if (requestTokenRef.current !== token) return;
        cleanupPlayback();
        setActiveKey(null);
        setStatus('idle');

        if (isAutoPlayBlockedError(err)) {
          if (options?.silentOnBlocked || options?.isAutoPlay) {
            return;
          }
          if (!hasShownAutoBlockedRef.current) {
            hasShownAutoBlockedRef.current = true;
            showError(formatFriendlyPlaybackError(err));
          }
          return;
        }
        if (err instanceof TtsApiError && err.status === 429) {
          if (options?.isAutoPlay && hasShownAutoQuotaNoticeRef.current) {
            return;
          }
          hasShownAutoQuotaNoticeRef.current = true;
          showError(err.message);
          return;
        }
        if (options?.isAutoPlay && err instanceof DOMException && err.name === 'NotSupportedError') {
          return;
        }
        showError(formatFriendlyPlaybackError(err));
      }
    },
    [
      activeKey,
      status,
      stop,
      unlockAudioContext,
      cleanupPlayback,
      voice,
      playViaWebAudio,
      playViaHtmlAudio,
      showError,
    ]
  );

  useEffect(() => {
    return () => {
      stop();
      if (errorTimerRef.current !== null) {
        window.clearTimeout(errorTimerRef.current);
      }
      if (webAudioCtxRef.current && webAudioCtxRef.current.state !== 'closed') {
        void webAudioCtxRef.current.close().catch(() => {});
        webAudioCtxRef.current = null;
      }
    };
  }, [stop]);

  return (
    <AudioContext.Provider value={{ activeKey, status, voice, play, stop }}>
      {children}
      {errorMessage && (
        <div
          role="alert"
          className="fixed right-4 bottom-4 z-50 flex max-w-sm items-start gap-2.5 rounded-2xl border border-[#ffb86c]/45 bg-[#1b100c]/95 px-4 py-3 text-[12.5px] text-[#ffe9d6] shadow-2xl"
        >
          <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#ffb86c]" aria-hidden="true" />
          <span className="flex-1 leading-snug">{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Dismiss audio error"
            className="rounded-md p-0.5 text-[#ddb594] hover:bg-white/10 hover:text-white"
          >
            <FiX className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </AudioContext.Provider>
  );
};

export function useVocabAudio(): AudioContextValue {
  const ctx = useContext(AudioContext);
  if (!ctx) {
    throw new Error('useVocabAudio must be used within AudioProvider');
  }
  return ctx;
}
