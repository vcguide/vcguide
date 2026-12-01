export const DISPLAY_NAME_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
export const USERNAME_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
export const EMAIL_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

export interface CooldownEvaluation {
  allowed: boolean;
  nextAvailableAt: number | null;
  remainingMs: number;
  remainingDays: number;
}

/**
 * Evaluates whether a rate-limited profile field (`displayName`, `@username`, `email`)
 * may be modified again at `nowMs` based on its previous update timestamp.
 */
export function evaluateCooldown(
  lastUpdatedAt: number | null | undefined,
  cooldownMs: number,
  nowMs: number
): CooldownEvaluation {
  if (!lastUpdatedAt || lastUpdatedAt <= 0 || cooldownMs <= 0) {
    return {
      allowed: true,
      nextAvailableAt: null,
      remainingMs: 0,
      remainingDays: 0,
    };
  }

  const elapsed = nowMs - lastUpdatedAt;
  if (elapsed >= cooldownMs) {
    return {
      allowed: true,
      nextAvailableAt: null,
      remainingMs: 0,
      remainingDays: 0,
    };
  }

  const remainingMs = cooldownMs - Math.max(0, elapsed);
  const remainingDays = Math.max(1, Math.ceil(remainingMs / 86_400_000));
  return {
    allowed: false,
    nextAvailableAt: lastUpdatedAt + cooldownMs,
    remainingMs,
    remainingDays,
  };
}
