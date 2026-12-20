import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { FiAlertCircle, FiX } from 'react-icons/fi';
import type { TtsVoice } from '../types/toeic';
import { TtsApiError, fetchNaturalVoiceBuffer } from '../utils/audioPlayer';
import { formatTextForSpeech } from '../utils/speechFormat';
import { buildCleanPcmWavBuffer, parsePcmWav } from '../utils/wavDecoder';

export type AudioPlayStatus = 'idle' | 'loading' | 'playing';

interface AudioPlayOptions {
  silentOnBlocked?: boolean;
  isAutoPlay?: boolean;
}

export interface AudioPlayResult {
  started: boolean;
  blocked?: boolean;
}

interface AudioContextValue {
  activeKey: string | null;
  status: AudioPlayStatus;
  voice: TtsVoice;
  unlockAudio: () => void;
  play: (
    rawText: string,
    keyOverride?: string,
    options?: AudioPlayOptions
  ) => Promise<AudioPlayResult>;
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

function enableIosPlaybackAudioSession(): void {
  if (typeof navigator === 'undefined') return;
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Ignore unsupported audioSession API
  }
}

function isAutoPlayBlockedError(err: unknown): boolean {
  if (err instanceof DOMException) {
    return err.name === 'NotAllowedError' || err.name === 'AbortError';
  }
  if (err instanceof Error) {
    return /notallowed|abort|user gesture|didn't interact/i.test(`${err.name} ${err.message}`);
  }
  return false;
}

function isSafariNotFoundError(err: unknown): boolean {
  if (err instanceof DOMException && err.name === 'NotFoundError') return true;
  if (err instanceof Error && /object can not be found here|notfounderror/i.test(`${err.name} ${err.message}`)) {
    return true;
  }
  return false;
}

function formatFriendlyPlaybackError(err: unknown): string {
  if (err instanceof TtsApiError) return err.message;
  if (isSafariNotFoundError(err)) {
    return 'Dữ liệu âm thanh tạm thời không tìm thấy trong bộ nhớ đệm. Hãy nhấn Listen để tải lại.';
  }
  if (err instanceof DOMException) {
    if (err.name === 'NotSupportedError') {
      return 'Trình duyệt này chưa hỗ trợ phát định dạng âm thanh này. Hãy nhấn Listen để thử lại hoặc mở bằng Chrome/Safari mới nhất.';
    }
    if (err.name === 'NotAllowedError') {
      return 'Trình duyệt đang chặn tự động phát âm thanh. Hãy nhấn nút Listen để phát.';
    }
    if (err.name === 'AbortError') {
      return '';
    }
  }
  if (err instanceof Error && /operation is not supported/i.test(err.message)) {
    return 'Trình duyệt này chưa hỗ trợ phát trực tiếp bản ghi âm. Hãy nhấn Listen lại hoặc mở bằng Chrome/Safari mới nhất.';
  }
  return err instanceof Error && err.message ? err.message : 'Không thể phát âm thanh lúc này.';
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
  const hasPlayedSilentBufferRef = useRef(false);

  const getOrCreateAudioContext = useCallback((): AudioContext | null => {
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return null;
    if (!webAudioCtxRef.current || webAudioCtxRef.current.state === 'closed') {
      try {
        enableIosPlaybackAudioSession();
        webAudioCtxRef.current = new Ctor();
        hasPlayedSilentBufferRef.current = false;
      } catch {
        return null;
      }
    }
    return webAudioCtxRef.current;
  }, []);

  const unlockAudio = useCallback(() => {
    enableIosPlaybackAudioSession();
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;
    if (ctx.state !== 'running') {
      void ctx.resume().catch(() => {});
    }
    if (!hasPlayedSilentBufferRef.current) {
      try {
        const silent = ctx.createBuffer(1, 1, ctx.sampleRate || 24000);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
        hasPlayedSilentBufferRef.current = true;
      } catch {
        // Will retry on next user gesture
      }
    }
  }, [getOrCreateAudioContext]);

  // Keep lightweight unlock listeners active whenever AudioContext is suspended or interrupted (iOS/Safari)
  useEffect(() => {
    const onGesture = () => {
      const ctx = webAudioCtxRef.current;
      if (!ctx || ctx.state !== 'running' || !hasPlayedSilentBufferRef.current) {
        unlockAudio();
      }
    };
    window.addEventListener('pointerup', onGesture, { passive: true });
    window.addEventListener('touchend', onGesture, { passive: true });
    window.addEventListener('click', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerup', onGesture);
      window.removeEventListener('touchend', onGesture);
      window.removeEventListener('click', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
  }, [unlockAudio]);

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
      enableIosPlaybackAudioSession();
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
    async (rawBuffer: ArrayBuffer, token: number): Promise<'played' | 'unavailable' | 'blocked'> => {
      const ctx = getOrCreateAudioContext();
      if (!ctx) return 'unavailable';

      if (ctx.state !== 'running') {
        try {
          await ctx.resume();
        } catch {
          // Will inspect state right below
        }
      }
      if (requestTokenRef.current !== token) return 'played';

      if (ctx.state !== 'running') {
        return 'blocked';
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
          return 'unavailable';
        }
      }
      if (requestTokenRef.current !== token) return 'played';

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
      return 'played';
    },
    [getOrCreateAudioContext, cleanupPlayback]
  );

  const play = useCallback(
    async (
      rawText: string,
      keyOverride?: string,
      options?: AudioPlayOptions
    ): Promise<AudioPlayResult> => {
      const cleaned = formatTextForSpeech(rawText);
      if (!cleaned) return { started: false };

      const key = keyOverride ?? cleaned.toLowerCase();

      // Clicking the active playing/loading item stops playback cleanly;
      // auto-play should never accidentally cancel an active request for the same card.
      if (activeKey === key && status !== 'idle') {
        if (options?.isAutoPlay) {
          return { started: true };
        }
        stop();
        return { started: false };
      }

      // On manual click, unlock Web Audio synchronously within the user gesture stack
      if (!options?.isAutoPlay) {
        unlockAudio();
        setErrorMessage(null);
      }

      const token = requestTokenRef.current + 1;
      requestTokenRef.current = token;
      cleanupPlayback();
      setActiveKey(key);
      setStatus('loading');

      const attemptPlay = async (bypassCache: boolean): Promise<AudioPlayResult> => {
        const arrayBuffer = await fetchNaturalVoiceBuffer(cleaned, voice, 'en-US', {
          bypassCache,
        });
        if (requestTokenRef.current !== token) return { started: false };

        // Reset quota toast guard once live audio succeeds again
        hasShownAutoQuotaNoticeRef.current = false;

        const webAudioResult = await playViaWebAudio(arrayBuffer, token);
        if (webAudioResult === 'played') {
          return { started: true };
        }

        if (webAudioResult === 'blocked' && options?.isAutoPlay) {
          // Stay silent before first user gesture instead of triggering NotSupportedError from <audio>
          cleanupPlayback();
          setActiveKey(null);
          setStatus('idle');
          return { started: false, blocked: true };
        }

        if (requestTokenRef.current === token) {
          await playViaHtmlAudio(arrayBuffer, token);
          return { started: true };
        }
        return { started: false };
      };

      try {
        try {
          return await attemptPlay(false);
        } catch (firstErr) {
          if (requestTokenRef.current === token && isSafariNotFoundError(firstErr)) {
            return await attemptPlay(true);
          }
          throw firstErr;
        }
      } catch (err) {
        if (requestTokenRef.current !== token) return { started: false };
        cleanupPlayback();
        setActiveKey(null);
        setStatus('idle');

        if (isAutoPlayBlockedError(err)) {
          if (options?.silentOnBlocked || options?.isAutoPlay) {
            return { started: false, blocked: true };
          }
          if (!hasShownAutoBlockedRef.current) {
            hasShownAutoBlockedRef.current = true;
            showError(formatFriendlyPlaybackError(err));
          }
          return { started: false, blocked: true };
        }
        if (err instanceof TtsApiError && err.status === 429) {
          if (options?.isAutoPlay && hasShownAutoQuotaNoticeRef.current) {
            return { started: false };
          }
          hasShownAutoQuotaNoticeRef.current = true;
          showError(err.message);
          return { started: false };
        }
        if (options?.isAutoPlay && err instanceof DOMException && err.name === 'NotSupportedError') {
          return { started: false, blocked: true };
        }
        showError(formatFriendlyPlaybackError(err));
        return { started: false };
      }
    },
    [
      activeKey,
      status,
      stop,
      unlockAudio,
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
    <AudioContext.Provider value={{ activeKey, status, voice, unlockAudio, play, stop }}>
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
