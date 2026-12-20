/**
 * Normalizes vocabulary terms and Part 1 phrases into clean spoken English text.
 * Removes grammar markers like (v), (n), (adj) and expands slash alternatives.
 */
export function formatTextForSpeech(raw: string): string {
  return raw
    .replace(/\(\s*(?:n|v|adj|adv|prep|conj|pron|phr|idiom|n\/v|v\/n|adj\/adv|sg|pl)\s*(?:,\s*(?:n|v|adj|adv|prep|conj|pron|phr))?\s*\)/gi, ' ')
    .replace(/\s*\/\s*/g, ' or ')
    .replace(/\[Trống\]/gi, '')
    .replace(/\s+([.,;!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}
