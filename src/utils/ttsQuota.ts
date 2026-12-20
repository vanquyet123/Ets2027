/**
 * Pure helpers for parsing Gemini TTS rate-limit / quota responses and
 * formatting user-facing Vietnamese recovery messages.
 */

export function parseRetryAfterSeconds(rawMessage: string, headerValue?: string | null): number {
  if (headerValue) {
    const asNum = Number(headerValue.trim());
    if (Number.isFinite(asNum) && asNum > 0) {
      return Math.min(86400, Math.ceil(asNum));
    }
  }

  // Match patterns like "Please retry in 2h11m18s", "retry in 45s", "retry in 12m30s"
  const compound = rawMessage.match(
    /retry\s+in\s+(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?\s*(?:(\d+(?:\.\d+)?)\s*s)?/i
  );
  if (compound) {
    const hours = Number(compound[1] || 0);
    const mins = Number(compound[2] || 0);
    const secs = Number(compound[3] || 0);
    const total = Math.ceil(hours * 3600 + mins * 60 + secs);
    if (total > 0) {
      return Math.min(86400, total);
    }
  }

  // Daily free-tier quota without explicit duration: default to 15 minutes cooldown
  if (isDailyQuotaError(rawMessage)) {
    return 900;
  }

  // Transient per-minute limit: short 45-second cooldown
  return 45;
}

export function isDailyQuotaError(rawMessage: string): boolean {
  return /per\s+day|daily|rpd|requests\s+per\s+day/i.test(rawMessage);
}

export function formatDurationVi(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  if (safe < 60) return `${safe} giây`;
  const totalMins = Math.ceil(safe / 60);
  if (totalMins < 60) return `${totalMins} phút`;
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hours} giờ ${mins} phút` : `${hours} giờ`;
}

export function formatQuotaMessageVi(retryAfterSeconds: number, isDaily: boolean): string {
  const wait = formatDurationVi(retryAfterSeconds);
  if (isDaily) {
    return `Đã hết lượt tạo giọng đọc AI miễn phí hôm nay. Bạn thử lại sau ${wait} hoặc nâng cấp gói API. Các từ đã tải trước vẫn phát bình thường.`;
  }
  return `Giọng đọc AI đang tạm chạm giới hạn tốc độ. Vui lòng thử lại sau ${wait}.`;
}
