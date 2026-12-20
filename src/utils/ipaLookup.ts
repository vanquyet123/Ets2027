import { IPA_TERM_MAP, IPA_WORD_MAP } from '../data/ipaDictionary';

export function normalizeIpaKey(raw: string): string {
  const cleaned = raw
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\s*\/\s*/g, ' / ')
    .replace(/\.+$/g, (m) => (m === '...' ? m : ''))
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  if (!cleaned || cleaned === '[trống]' || cleaned === 'trống') return '';
  return cleaned;
}

/**
 * Returns a General American IPA transcription enclosed in slashes (e.g. "/ˈbriːfˌkeɪs/")
 * for any TOEIC vocabulary term, Part 1 phrase, or Reading Drill vocabulary note.
 * Falls back to word-by-word lookup for user-filled Sheet 9 blank entries.
 */
export function getTermIpa(rawTerm: string): string | null {
  const key = normalizeIpaKey(rawTerm);
  if (!key) return null;

  const exact = IPA_TERM_MAP[key];
  if (exact) return exact;

  // Handle period-separated sentence alternatives (e.g. "A. / B.")
  if (rawTerm.includes('. / ')) {
    const segs = rawTerm
      .split(/\s*\/\s*/)
      .map((s) => getTermIpa(s))
      .filter((s): s is string => Boolean(s))
      .map((s) => s.slice(1, -1));
    if (segs.length > 0) return `/${segs.join(' / ')}/`;
  }

  // Fallback for custom Sheet 9 blank terms filled by the user
  const segments = key.split(' / ');
  const resolved = segments.map((seg) => {
    const segExact = IPA_TERM_MAP[seg];
    if (segExact) return segExact.slice(1, -1);

    const words = seg
      .replace(/[.,!?;:"()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .filter(Boolean);

    if (words.length === 0) return '';
    const mapped = words.map((w) => {
      if (IPA_WORD_MAP[w]) return IPA_WORD_MAP[w];
      if (w.includes('-')) {
        const sub = w.split('-').map((p) => IPA_WORD_MAP[p] ?? '');
        if (sub.every(Boolean)) return sub.join('-');
      }
      return '';
    });

    return mapped.every(Boolean) ? mapped.join(' ') : '';
  });

  if (resolved.every(Boolean) && resolved.length > 0) {
    return `/${resolved.join(' / ')}/`;
  }

  return null;
}
