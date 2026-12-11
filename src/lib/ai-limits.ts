export const AI_LIMITS = { perMinute: 8, perDay: 200 } as const;

/** Returns a user-facing message when the user has hit a limit, else null. */
export function rateLimitMessage(lastMinute: number, lastDay: number): string | null {
  if (lastMinute >= AI_LIMITS.perMinute)
    return "Хэт олон хүсэлт илгээлээ. 1 минутын дараа дахин оролдоно уу.";
  if (lastDay >= AI_LIMITS.perDay)
    return "Өнөөдрийн AI хүсэлтийн хязгаарт хүрлээ. Маргааш дахин оролдоно уу.";
  return null;
}

/** Extracts answer text (not reasoning) from one OpenAI-compatible SSE line. */
export function sseDelta(line: string): { delta?: string; done?: boolean } {
  const trimmed = line.trim();
  if (!trimmed.startsWith("data:")) return {};
  const payload = trimmed.slice(5).trim();
  if (payload === "[DONE]") return { done: true };
  try {
    const json = JSON.parse(payload) as {
      choices?: { delta?: { content?: string | null }; finish_reason?: string | null }[];
    };
    const choice = json.choices?.[0];
    const delta = choice?.delta?.content ?? undefined;
    return {
      ...(delta ? { delta } : {}),
      ...(choice?.finish_reason ? { done: true } : {}),
    };
  } catch {
    return {};
  }
}
