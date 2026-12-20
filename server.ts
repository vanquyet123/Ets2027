import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  formatQuotaMessageVi,
  isDailyQuotaError,
  parseRetryAfterSeconds,
} from './src/utils/ttsQuota.ts';
import { normalizeToCleanWavBuffer } from './src/utils/wavDecoder.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
const ALLOWED_LANGS = new Set(['en-US', 'en-GB']);
const MAX_TEXT_LENGTH = 240;
const MAX_CACHE_ENTRIES = 600;
const TTS_MODELS = [
  'gemini-3.1-flash-tts-preview',
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
] as const;
const DISK_CACHE_DIR = path.join(os.tmpdir(), 'codexr-tts-cache-v2');

try {
  fs.mkdirSync(DISK_CACHE_DIR, { recursive: true });
} catch {
  // Ignore if temp directory is read-only
}

// Module-scope Gemini audio client targeting v1beta (required for Gemini TTS models).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const audioCache = new Map<string, Buffer>();
const inFlightRequests = new Map<string, Promise<Buffer>>();
const modelCooldowns = new Map<string, { untilMs: number; isDaily: boolean; message: string }>();

class TtsQuotaServerError extends Error {
  status = 429;
  retryAfterSeconds: number;
  isDaily: boolean;

  constructor(message: string, retryAfterSeconds: number, isDaily: boolean) {
    super(message);
    this.name = 'TtsQuotaServerError';
    this.retryAfterSeconds = retryAfterSeconds;
    this.isDaily = isDaily;
  }
}

function sanitizeSpeechText(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getDiskCachePath(cacheKey: string): string {
  const hash = crypto.createHash('sha256').update(cacheKey).digest('hex');
  return path.join(DISK_CACHE_DIR, `${hash}.wav`);
}

function readCachedAudio(cacheKey: string): Buffer | null {
  const memHit = audioCache.get(cacheKey);
  if (memHit) {
    audioCache.delete(cacheKey);
    audioCache.set(cacheKey, memHit);
    return memHit;
  }
  try {
    const filePath = getDiskCachePath(cacheKey);
    if (fs.existsSync(filePath)) {
      const buf = fs.readFileSync(filePath);
      if (buf.length > 44) {
        setCacheEntry(cacheKey, buf, false);
        return buf;
      }
    }
  } catch {
    // Ignore disk read errors
  }
  return null;
}

function setCacheEntry(key: string, buffer: Buffer, persistToDisk = true): void {
  if (audioCache.has(key)) {
    audioCache.delete(key);
  }
  audioCache.set(key, buffer);
  while (audioCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey === undefined) break;
    audioCache.delete(oldestKey);
  }
  if (persistToDisk) {
    try {
      fs.writeFileSync(getDiskCachePath(key), buffer);
    } catch {
      // Ignore disk write errors
    }
  }
}

function extractRawErrorText(err: unknown): string {
  if (!err) return '';
  if (err instanceof Error) {
    const causeMsg =
      err.cause && typeof err.cause === 'object' && 'message' in err.cause
        ? String((err.cause as { message: unknown }).message)
        : '';
    return `${err.message} ${causeMsg}`.trim();
  }
  if (typeof err === 'object') {
    try {
      return JSON.stringify(err);
    } catch {
      return String(err);
    }
  }
  return String(err);
}

function extractStatusCode(err: unknown): number {
  if (err instanceof TtsQuotaServerError) return 429;
  if (err && typeof err === 'object') {
    const e = err as {
      status?: number;
      statusCode?: number;
      cause?: { status?: number; statusCode?: number };
    };
    const candidate = e.status ?? e.statusCode ?? e.cause?.status ?? e.cause?.statusCode;
    if (typeof candidate === 'number' && candidate >= 400 && candidate < 600) {
      return candidate;
    }
  }
  const raw = extractRawErrorText(err);
  if (/\b429\b|rate.?limit|too.?many.?requests|quota/i.test(raw)) return 429;
  if (/\b401\b|\b403\b|unauthorized|permission/i.test(raw)) return 403;
  if (/\b404\b|not.?found/i.test(raw)) return 404;
  return 500;
}

function extractRetryHeader(err: unknown): string | null {
  if (!err || typeof err !== 'object') return null;
  const headers = (err as { headers?: { get?: (name: string) => string | null } }).headers;
  if (headers && typeof headers.get === 'function') {
    return headers.get('retry-after');
  }
  return null;
}

function formatErrorMessage(err: unknown, status: number): string {
  if (err instanceof TtsQuotaServerError) return err.message;
  if (status === 429) {
    const raw = extractRawErrorText(err);
    const retrySec = parseRetryAfterSeconds(raw, extractRetryHeader(err));
    return formatQuotaMessageVi(retrySec, isDailyQuotaError(raw));
  }
  if (status === 401 || status === 403) {
    return 'Speech service credentials are invalid or missing. Check Settings > Secrets.';
  }
  if (status === 404) {
    return 'Speech model endpoint was not found. Please verify the TTS model configuration.';
  }
  if (err instanceof Error && err.message) {
    return err.message.slice(0, 180);
  }
  return 'Could not generate natural voice audio right now.';
}

async function synthesizeWithModel(
  model: string,
  text: string,
  voice: string,
  language: string
): Promise<Buffer> {
  // gemini-3.1-flash-tts-preview rejects speech_metadata annotations with HTTP 400;
  // pass plain text directly and wrap its raw L16 PCM output into a clean 44-byte WAV.
  const supportsAnnotations = model.startsWith('gemini-3.8-');
  const interaction = await audioAi.interactions.create({
    model,
    input: supportsAnnotations
      ? [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style:
                  'Clear, natural, studio-quality English pronunciation teacher at a comfortable pace',
              },
            ],
          },
        ]
      : text,
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language,
          voice,
        },
      ],
    },
    store: false,
  });

  const base64Audio = interaction.output_audio?.data;
  if (!base64Audio) {
    throw new Error(`Speech model (${model}) returned an empty audio response.`);
  }
  const rawBuf = Buffer.from(base64Audio, 'base64');
  const mimeType = interaction.output_audio?.mime_type ?? '';
  const rawArrayBuffer = rawBuf.buffer.slice(
    rawBuf.byteOffset,
    rawBuf.byteOffset + rawBuf.byteLength
  );
  const cleanWavArrayBuffer = normalizeToCleanWavBuffer(rawArrayBuffer, mimeType);
  return Buffer.from(cleanWavArrayBuffer);
}

async function synthesizeWavWithFallback(
  text: string,
  voice: string,
  language: string
): Promise<Buffer> {
  const now = Date.now();
  let lastError: unknown;
  let shortestCooldownMs = Infinity;
  let shortestIsDaily = false;
  let shortestMessage = '';

  for (const model of TTS_MODELS) {
    const cooldown = modelCooldowns.get(model);
    if (cooldown && cooldown.untilMs > now) {
      const remaining = cooldown.untilMs - now;
      if (remaining < shortestCooldownMs) {
        shortestCooldownMs = remaining;
        shortestIsDaily = cooldown.isDaily;
        shortestMessage = cooldown.message;
      }
      continue;
    }

    // Retry only once on transient 5xx errors; never retry 429 quota errors.
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        return await synthesizeWithModel(model, text, voice, language);
      } catch (err) {
        lastError = err;
        const status = extractStatusCode(err);
        const raw = extractRawErrorText(err);
        console.warn(`[TTS] ${model} failed (HTTP ${status}): ${raw.slice(0, 180)}`);

        if (status === 429) {
          const isDaily = isDailyQuotaError(raw);
          const retrySec = parseRetryAfterSeconds(raw, extractRetryHeader(err));
          const untilMs = Date.now() + retrySec * 1000;
          const message = formatQuotaMessageVi(retrySec, isDaily);
          modelCooldowns.set(model, { untilMs, isDaily, message });

          const remaining = retrySec * 1000;
          if (remaining < shortestCooldownMs) {
            shortestCooldownMs = remaining;
            shortestIsDaily = isDaily;
            shortestMessage = message;
          }
          break; // Immediately move to fallback model instead of retrying 429
        }
        if (attempt < 2 && status >= 500) {
          await new Promise((resolve) => setTimeout(resolve, 450));
          continue;
        }
        break;
      }
    }
  }

  if (shortestCooldownMs < Infinity) {
    const retryAfterSeconds = Math.max(1, Math.ceil(shortestCooldownMs / 1000));
    throw new TtsQuotaServerError(
      shortestMessage || formatQuotaMessageVi(retryAfterSeconds, shortestIsDaily),
      retryAfterSeconds,
      shortestIsDaily
    );
  }

  throw lastError ?? new Error('Speech generation failed.');
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/tts', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in the server environment.',
      });
      return;
    }

    const body = req.body as { text?: unknown; voice?: unknown; lang?: unknown } | null;
    const rawText = typeof body?.text === 'string' ? body.text : '';
    const text = sanitizeSpeechText(rawText);

    if (!text) {
      res.status(400).json({ error: 'Please provide a valid word or phrase to pronounce.' });
      return;
    }
    if (text.length > MAX_TEXT_LENGTH) {
      res.status(400).json({
        error: `Text is too long (maximum ${MAX_TEXT_LENGTH} characters).`,
      });
      return;
    }

    const requestedVoice = typeof body?.voice === 'string' ? body.voice : 'Kore';
    const voice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Kore';

    const requestedLang = typeof body?.lang === 'string' ? body.lang : 'en-US';
    const language = ALLOWED_LANGS.has(requestedLang) ? requestedLang : 'en-US';

    const cacheKey = `${voice}|${language}|${text.toLowerCase()}`;
    const cached = readCachedAudio(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(cached);
      return;
    }

    try {
      let pending = inFlightRequests.get(cacheKey);
      if (!pending) {
        pending = synthesizeWavWithFallback(text, voice, language);
        inFlightRequests.set(cacheKey, pending);
        pending.finally(() => {
          inFlightRequests.delete(cacheKey);
        });
      }

      const wavBuffer = await pending;
      setCacheEntry(cacheKey, wavBuffer, true);

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(wavBuffer);
    } catch (err) {
      const status = extractStatusCode(err);
      const message = formatErrorMessage(err, status);
      if (err instanceof TtsQuotaServerError) {
        res.setHeader('Retry-After', String(err.retryAfterSeconds));
        res.status(429).json({
          error: message,
          code: 'quota_exceeded',
          isDaily: err.isDaily,
          retryAfterSeconds: err.retryAfterSeconds,
        });
        return;
      }
      res.status(status).json({ error: message });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.use((req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }
      if (req.method === 'GET' && fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
        return;
      }
      next();
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CodeXr server running on http://localhost:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
