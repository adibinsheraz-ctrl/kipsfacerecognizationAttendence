export const UNLOCK_MAX_FAILURES = 5;
export const UNLOCK_WINDOW_MS = 5 * 60 * 1000;

export type UnlockLimitState = {
  locked: boolean;
  remainingSeconds: number;
  remainingAttempts: number;
};

/**
 * Pure helper: given past failed-attempt timestamps (ms), compute lockout state.
 * The admin is locked for one window after every UNLOCK_MAX_FAILURES failures
 * inside the window.
 */
export function evaluateUnlockFailures(
  failureTimestamps: number[],
  now: number
): UnlockLimitState {
  const recent = failureTimestamps
    .filter((ts) => now - ts < UNLOCK_WINDOW_MS && ts <= now)
    .sort((a, b) => a - b);

  if (recent.length >= UNLOCK_MAX_FAILURES) {
    const trigger = recent[recent.length - UNLOCK_MAX_FAILURES];
    const lockedUntil = trigger + UNLOCK_WINDOW_MS;
    if (now < lockedUntil) {
      return {
        locked: true,
        remainingSeconds: Math.ceil((lockedUntil - now) / 1000),
        remainingAttempts: 0,
      };
    }
  }

  return {
    locked: false,
    remainingSeconds: 0,
    remainingAttempts: Math.max(0, UNLOCK_MAX_FAILURES - recent.length),
  };
}
