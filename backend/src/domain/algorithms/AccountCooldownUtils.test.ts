import { describe, expect, it } from "vitest";
import {
  DISPLAY_NAME_COOLDOWN_MS,
  EMAIL_COOLDOWN_MS,
  USERNAME_COOLDOWN_MS,
  evaluateCooldown,
} from "./AccountCooldownUtils.js";

describe("AccountCooldownUtils", () => {
  it("allows updates when there is no previous update timestamp", () => {
    expect(evaluateCooldown(null, DISPLAY_NAME_COOLDOWN_MS, 1_700_000_000_000)).toEqual({
      allowed: true,
      nextAvailableAt: null,
      remainingMs: 0,
      remainingDays: 0,
    });
    expect(evaluateCooldown(undefined, USERNAME_COOLDOWN_MS, 1_700_000_000_000).allowed).toBe(
      true
    );
  });

  it("blocks displayName edits within 7 days and unlocks on exact boundary", () => {
    const t0 = 1_700_000_000_000;
    const afterTwoDays = evaluateCooldown(
      t0,
      DISPLAY_NAME_COOLDOWN_MS,
      t0 + 2 * 86_400_000
    );
    expect(afterTwoDays.allowed).toBe(false);
    expect(afterTwoDays.remainingDays).toBe(5);
    expect(afterTwoDays.nextAvailableAt).toBe(t0 + DISPLAY_NAME_COOLDOWN_MS);

    const exactBoundary = evaluateCooldown(
      t0,
      DISPLAY_NAME_COOLDOWN_MS,
      t0 + DISPLAY_NAME_COOLDOWN_MS
    );
    expect(exactBoundary.allowed).toBe(true);
    expect(exactBoundary.remainingDays).toBe(0);
  });

  it("blocks @username and email edits within 30 days", () => {
    const t0 = 1_700_000_000_000;
    const afterOneHour = evaluateCooldown(t0, USERNAME_COOLDOWN_MS, t0 + 3_600_000);
    expect(afterOneHour.allowed).toBe(false);
    expect(afterOneHour.remainingDays).toBe(30);

    const afterTwentyNineDays = evaluateCooldown(
      t0,
      EMAIL_COOLDOWN_MS,
      t0 + 29 * 86_400_000
    );
    expect(afterTwentyNineDays.allowed).toBe(false);
    expect(afterTwentyNineDays.remainingDays).toBe(1);

    const afterThirtyOneDays = evaluateCooldown(
      t0,
      EMAIL_COOLDOWN_MS,
      t0 + 31 * 86_400_000
    );
    expect(afterThirtyOneDays.allowed).toBe(true);
  });
});
