import type { TtsVoice } from '../types/toeic';
import { formatTextForSpeech } from './speechFormat';
import { formatQuotaMessageVi } from './ttsQuota';
import { isRiffWavBuffer, normalizeToCleanWavBuffer } from './wavDecoder';

const LEGACY_IDB_NAME = 'codexr-tts-cache-v1';
const IDB_NAME = 'codexr-tts-cache-v2';
const IDB_STORE = 'clips';
const COOLDOWN_KEY = 'codexr-tts-cooldown-v1';
const MAX_MEMORY_CLIPS = 180;

// Store raw ArrayBuffers instead of Blobs to prevent Safari/iOS WebKit's
// NotFoundError: "The object can not be found here." when reading evicted IDB blobs.
const memoryCache = new Map<string, ArrayBuffer>();
const inflightFetches = new Map<string, Promise<ArrayBuffer>>();

let dbPromise: Promise<IDBDatabase | null> | null = null;
let legacyCleaned = false;
let memCooldown: { untilMs: number; isDaily: boolean; message: string } | null = null;

export class TtsApiError extends Error {
  status: number;
  code: string;
  retryAfterSeconds: number;
  isDaily: boolean;

  constructor(
    message: string,
    options?: { status?: number; code?: string; retryAfterSeconds?: number; isDaily?: boolean }
  ) {
    super(message);
    this.name = 'TtsApiError';
    this.status = options?.status ?? 500;
    this.code = options?.code ?? 'tts_error';
    this.retryAfterSeconds = options?.retryAfterSeconds ?? 0;
    this.isDaily = Boolean(options?.isDaily);
  }
}

function readCooldown(): { untilMs: number; isDaily: boolean; message: string } | null {
  const now = Date.now();
  if (memCooldown) {
    if (memCooldown.untilMs > now) return memCooldown;
    memCooldown = null;
  }
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(COOLDOWN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { untilMs?: number; isDaily?: boolean; message?: string };
    if (typeof parsed.untilMs === 'number' && parsed.untilMs > now) {
      memCooldown = {
        untilMs: parsed.untilMs,
        isDaily: Boolean(parsed.isDaily),
        message:
          typeof parsed.message === 'string' && parsed.message
            ? parsed.message
            : formatQuotaMessageVi(Math.ceil((parsed.untilMs - now) / 1000), Boolean(parsed.isDaily)),
      };
      return memCooldown;
    }
    sessionStorage.removeItem(COOLDOWN_KEY);
  } catch {
    // Ignore storage access errors
  }
  return null;
}

function saveCooldown(retryAfterSeconds: number, isDaily: boolean, message: string): void {
  const untilMs = Date.now() + Math.max(5, retryAfterSeconds) * 1000;
  memCooldown = { untilMs, isDaily, message };
  if (typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.setItem(COOLDOWN_KEY, JSON.stringify(memCooldown));
    } catch {
      // Ignore storage access errors
    }
  }
}

export function clearTtsCooldown(): void {
  memCooldown = null;
  if (typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.removeItem(COOLDOWN_KEY);
    } catch {
      // Ignore
    }
  }
}

export function getTtsCooldownRemainingMs(): number {
  const cd = readCooldown();
  return cd ? Math.max(0, cd.untilMs - Date.now()) : 0;
}

function cleanupLegacyIdbOnce(): void {
  if (legacyCleaned || typeof indexedDB === 'undefined') return;
  legacyCleaned = true;
  try {
    indexedDB.deleteDatabase(LEGACY_IDB_NAME);
  } catch {
    // Ignore cleanup errors
  }
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  cleanupLegacyIdbOnce();
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

function toCleanArrayBuffer(val: unknown): ArrayBuffer | null {
  if (val instanceof ArrayBuffer && val.byteLength > 44) {
    return val.slice(0);
  }
  if (ArrayBuffer.isView(val) && val.byteLength > 44) {
    const view = new Uint8Array(val.buffer, val.byteOffset, val.byteLength);
    return view.slice().buffer;
  }
  return null;
}

async function deleteFromIdb(key: string): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(key);
  } catch {
    // Ignore delete errors
  }
}

async function readFromIdb(key: string): Promise<ArrayBuffer | null> {
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        const buf = toCleanArrayBuffer(req.result);
        if (buf && isRiffWavBuffer(buf)) {
          resolve(buf);
          return;
        }
        if (req.result !== undefined) {
          void deleteFromIdb(key);
        }
        resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeToIdb(key: string, buffer: ArrayBuffer): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    // Copy into an owned Uint8Array/ArrayBuffer before storing
    tx.objectStore(IDB_STORE).put(buffer.slice(0), key);
  } catch {
    // Ignore storage quota errors
  }
}

function setMemoryClip(key: string, buffer: ArrayBuffer): void {
  if (memoryCache.has(key)) memoryCache.delete(key);
  memoryCache.set(key, buffer.slice(0));
  while (memoryCache.size > MAX_MEMORY_CLIPS) {
    const oldest = memoryCache.keys().next().value;
    if (oldest === undefined) break;
    memoryCache.delete(oldest);
  }
}

export async function fetchNaturalVoiceBuffer(
  rawText: string,
  voice: TtsVoice = 'Kore',
  lang: 'en-US' | 'en-GB' = 'en-US',
  options?: { bypassCache?: boolean }
): Promise<ArrayBuffer> {
  const spokenText = formatTextForSpeech(rawText);
  if (!spokenText) {
    throw new TtsApiError('Không có văn bản hợp lệ để phát âm.', { status: 400 });
  }

  const cacheKey = `${voice}|${lang}|${spokenText.toLowerCase()}`;

  if (options?.bypassCache) {
    memoryCache.delete(cacheKey);
    void deleteFromIdb(cacheKey);
  } else {
    // 1. Always serve cached clips even when the TTS API quota is cooling down.
    const memHit = memoryCache.get(cacheKey);
    if (memHit && isRiffWavBuffer(memHit)) {
      setMemoryClip(cacheKey, memHit);
      return memHit.slice(0);
    }

    const idbHit = await readFromIdb(cacheKey);
    if (idbHit) {
      setMemoryClip(cacheKey, idbHit);
      return idbHit.slice(0);
    }
  }

  // 2. Respect client-side cooldown circuit breaker to avoid spamming 429 requests.
  const activeCooldown = readCooldown();
  if (activeCooldown) {
    const remainingSec = Math.max(1, Math.ceil((activeCooldown.untilMs - Date.now()) / 1000));
    throw new TtsApiError(formatQuotaMessageVi(remainingSec, activeCooldown.isDaily), {
      status: 429,
      code: 'quota_exceeded',
      retryAfterSeconds: remainingSec,
      isDaily: activeCooldown.isDaily,
    });
  }

  const existing = inflightFetches.get(cacheKey);
  if (existing) return existing.then((buf) => buf.slice(0));

  const task = (async () => {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: spokenText, voice, lang }),
    });

    if (!res.ok) {
      let message = 'Unable to generate voice audio right now.';
      let code = res.status === 429 ? 'quota_exceeded' : 'tts_error';
      let retryAfterSeconds = res.status === 429 ? 60 : 0;
      let isDaily = false;
      try {
        const data = (await res.json()) as {
          error?: string;
          code?: string;
          retryAfterSeconds?: number;
          isDaily?: boolean;
        };
        if (typeof data?.error === 'string' && data.error.trim()) {
          message = data.error;
        }
        if (typeof data?.code === 'string' && data.code) {
          code = data.code;
        }
        if (typeof data?.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0) {
          retryAfterSeconds = data.retryAfterSeconds;
        }
        isDaily = Boolean(data?.isDaily);
      } catch {
        // Keep generic message
      }

      if (res.status === 429) {
        saveCooldown(retryAfterSeconds, isDaily, message);
      }
      throw new TtsApiError(message, {
        status: res.status,
        code,
        retryAfterSeconds,
        isDaily,
      });
    }

    const mimeType = res.headers.get('content-type') || '';
    const rawArrayBuffer = await res.arrayBuffer();
    if (!rawArrayBuffer || rawArrayBuffer.byteLength === 0) {
      throw new TtsApiError('Empty audio clip returned from server.', { status: 502 });
    }
    const cleanWavBuffer = normalizeToCleanWavBuffer(rawArrayBuffer, mimeType);
    setMemoryClip(cacheKey, cleanWavBuffer);
    void writeToIdb(cacheKey, cleanWavBuffer);
    return cleanWavBuffer;
  })();

  inflightFetches.set(cacheKey, task);
  task.finally(() => {
    inflightFetches.delete(cacheKey);
  });

  return task.then((buf) => buf.slice(0));
}

export async function clearAudioCache(): Promise<void> {
  memoryCache.clear();
  clearTtsCooldown();
  const db = await openCacheDb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).clear();
  } catch {
    // Ignore
  }
}
