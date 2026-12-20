/**
 * Pure RIFF/WAVE PCM parser & sanitizer.
 *
 * Gemini 3.8 TTS returns standard 24 kHz mono 16-bit PCM WAV files followed by
 * a trailing C2PA metadata chunk after the `data` chunk. Safari / iOS WebKit's
 * HTMLAudioElement (`new Audio(blobUrl)`) can throw:
 *   NotSupportedError: The operation is not supported.
 * when handed a WAV blob with trailing non-audio chunks or missing MIME type.
 *
 * Parsing strictly the `fmt ` and `data` chunks lets Web Audio API play the
 * exact PCM samples cleanly on every browser (iOS Safari, macOS Safari,
 * Chrome, Edge, Firefox, Android WebView, and sandboxed iframes).
 */

export interface ParsedPcmWav {
  numChannels: number;
  sampleRate: number;
  bitsPerSample: number;
  frameCount: number;
  channels: Float32Array[];
  /** Raw interleaved PCM bytes (slice of the `data` chunk only). */
  dataOffset: number;
  dataByteLength: number;
}

function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += String.fromCharCode(view.getUint8(offset + i));
  }
  return out;
}

export function parsePcmWav(buffer: ArrayBuffer): ParsedPcmWav | null {
  if (buffer.byteLength < 44) return null;
  const view = new DataView(buffer);

  if (readAscii(view, 0, 4) !== 'RIFF' || readAscii(view, 8, 4) !== 'WAVE') {
    return null;
  }

  let audioFormat = 0;
  let numChannels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataByteLength = 0;

  // Walk RIFF subchunks starting at byte 12 (respects word-alignment padding)
  let offset = 12;
  while (offset + 8 <= buffer.byteLength) {
    const chunkId = readAscii(view, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    const bodyStart = offset + 8;

    if (chunkId === 'fmt ' && bodyStart + 16 <= buffer.byteLength) {
      audioFormat = view.getUint16(bodyStart, true);
      numChannels = view.getUint16(bodyStart + 2, true);
      sampleRate = view.getUint32(bodyStart + 4, true);
      bitsPerSample = view.getUint16(bodyStart + 14, true);
    } else if (chunkId === 'data') {
      dataOffset = bodyStart;
      dataByteLength = Math.min(chunkSize, buffer.byteLength - bodyStart);
      break;
    }

    // Subchunks are padded to even byte boundaries in RIFF
    const paddedSize = chunkSize + (chunkSize % 2);
    const nextOffset = bodyStart + paddedSize;
    if (nextOffset <= offset) break; // Guard malformed size
    offset = nextOffset;
  }

  // Only decode uncompressed linear PCM (audioFormat === 1) here
  if (
    audioFormat !== 1 ||
    numChannels < 1 ||
    numChannels > 8 ||
    sampleRate < 4000 ||
    sampleRate > 192000 ||
    dataOffset < 0 ||
    dataByteLength <= 0
  ) {
    return null;
  }

  const bytesPerSample = bitsPerSample / 8;
  if (bytesPerSample !== 1 && bytesPerSample !== 2 && bytesPerSample !== 3) {
    return null;
  }

  const frameSize = numChannels * bytesPerSample;
  const frameCount = Math.floor(dataByteLength / frameSize);
  if (frameCount <= 0) return null;

  const channels = Array.from({ length: numChannels }, () => new Float32Array(frameCount));

  let pos = dataOffset;
  for (let i = 0; i < frameCount; i += 1) {
    for (let ch = 0; ch < numChannels; ch += 1) {
      let sample = 0;
      if (bytesPerSample === 2) {
        sample = view.getInt16(pos, true) / 32768;
      } else if (bytesPerSample === 1) {
        sample = (view.getUint8(pos) - 128) / 128;
      } else {
        // 24-bit signed little-endian PCM
        const b0 = view.getUint8(pos);
        const b1 = view.getUint8(pos + 1);
        const b2 = view.getInt8(pos + 2);
        const val = (b2 << 16) | (b1 << 8) | b0;
        sample = val / 8388608;
      }
      channels[ch][i] = sample;
      pos += bytesPerSample;
    }
  }

  return {
    numChannels,
    sampleRate,
    bitsPerSample,
    frameCount,
    channels,
    dataOffset,
    dataByteLength: frameCount * frameSize,
  };
}

/**
 * Rebuilds a strictly standard 44-byte RIFF/WAVE PCM ArrayBuffer without any
 * trailing metadata chunks (such as C2PA), for maximum <audio> compatibility.
 */
export function buildCleanPcmWavBuffer(buffer: ArrayBuffer): ArrayBuffer | null {
  const parsed = parsePcmWav(buffer);
  if (!parsed) return null;

  const blockAlign = parsed.numChannels * (parsed.bitsPerSample / 8);
  const byteRate = parsed.sampleRate * blockAlign;
  const out = new ArrayBuffer(44 + parsed.dataByteLength);
  const view = new DataView(out);

  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(off + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + parsed.dataByteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, parsed.numChannels, true);
  view.setUint32(24, parsed.sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, parsed.bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, parsed.dataByteLength, true);

  const srcBytes = new Uint8Array(buffer, parsed.dataOffset, parsed.dataByteLength);
  new Uint8Array(out, 44, parsed.dataByteLength).set(srcBytes);
  return out;
}

/**
 * Checks whether a buffer begins with a valid RIFF/WAVE header.
 */
export function isRiffWavBuffer(buffer: ArrayBuffer | Uint8Array): boolean {
  const bytes =
    buffer instanceof Uint8Array
      ? buffer
      : new Uint8Array(buffer);
  if (bytes.byteLength < 44) return false;
  return (
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x41 && // A
    bytes[10] === 0x56 && // V
    bytes[11] === 0x45 // E
  );
}

/**
 * Parses sample rate and channel count from a MIME type such as
 * "audio/l16; rate=24000; channels=1" or "audio/L16;codec=pcm;rate=24000".
 */
export function parsePcmMimeParams(mimeType = ''): { sampleRate: number; numChannels: number } {
  const rateMatch = mimeType.match(/rate\s*=\s*(\d+)/i);
  const chanMatch = mimeType.match(/channels\s*=\s*(\d+)/i);
  const rawRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const rawChan = chanMatch ? Number(chanMatch[1]) : 1;
  return {
    sampleRate: Number.isFinite(rawRate) && rawRate >= 4000 && rawRate <= 192000 ? rawRate : 24000,
    numChannels: Number.isFinite(rawChan) && rawChan >= 1 && rawChan <= 8 ? rawChan : 1,
  };
}

/**
 * Wraps headerless 16-bit signed little-endian PCM bytes in a strictly standard
 * 44-byte RIFF/WAVE PCM header (used for Gemini 3.1 Flash TTS raw L16 output).
 */
export function wrapPcm16AsWavBuffer(
  pcmBytes: Uint8Array,
  sampleRate = 24000,
  numChannels = 1
): ArrayBuffer {
  const bitsPerSample = 16;
  const blockAlign = numChannels * (bitsPerSample / 8);
  const byteRate = sampleRate * blockAlign;
  const usableLength = pcmBytes.byteLength - (pcmBytes.byteLength % blockAlign);
  const out = new ArrayBuffer(44 + usableLength);
  const view = new DataView(out);

  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(off + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + usableLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, usableLength, true);

  new Uint8Array(out, 44, usableLength).set(pcmBytes.subarray(0, usableLength));
  return out;
}

/**
 * Normalizes either a RIFF/WAVE buffer (stripping trailing C2PA metadata chunks)
 * or raw linear 16-bit PCM bytes into a clean 44-byte RIFF/WAVE ArrayBuffer.
 */
export function normalizeToCleanWavBuffer(rawBuffer: ArrayBuffer, mimeType = ''): ArrayBuffer {
  if (isRiffWavBuffer(rawBuffer)) {
    return buildCleanPcmWavBuffer(rawBuffer) ?? rawBuffer;
  }
  const { sampleRate, numChannels } = parsePcmMimeParams(mimeType);
  return wrapPcm16AsWavBuffer(new Uint8Array(rawBuffer), sampleRate, numChannels);
}

