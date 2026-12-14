export const durations = [5, 15, 25, 45] as const;

export function remainingUntil(deadline: number, now: number): number {
  return Math.max(0, deadline - now);
}

export function displayTime(ms: number): string {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
}

export type SavedClock = { minutes: number; remaining: number; deadline: number | null };

export function restoreClock(raw: string | null, now: number): SavedClock | null {
  try {
    const clock = JSON.parse(raw || "null");
    if (!clock || !durations.some(duration => duration === clock.minutes)) return null;
    const { minutes, remaining, deadline } = clock;
    const max = minutes * 60_000;
    if (deadline === null) {
      return Number.isSafeInteger(remaining) && remaining >= 0 && remaining <= max
        ? { minutes, remaining, deadline } : null;
    }
    if (!Number.isSafeInteger(deadline) || deadline <= 0 || deadline > now + max) return null;
    const left = remainingUntil(deadline, now);
    return { minutes, remaining: left, deadline: left ? deadline : null };
  } catch {
    return null;
  }
}
