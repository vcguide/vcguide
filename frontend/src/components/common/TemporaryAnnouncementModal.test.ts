import { describe, expect, it } from "vitest";
import type { TemporaryAnnouncementConfigDto } from "@/types/config";
import { isAnnouncementActive } from "./TemporaryAnnouncementModal";

const SAMPLE_ANNOUNCEMENT: TemporaryAnnouncementConfigDto = {
  id: "hosting-migration-2026-12",
  enabled: true,
  startsAt: "2026-12-09T00:00:00Z",
  expiresAt: "2026-12-24T23:59:59Z",
};

describe("isAnnouncementActive", () => {
  it("returns true within the 15-day active window", () => {
    expect(
      isAnnouncementActive(
        SAMPLE_ANNOUNCEMENT,
        Date.parse("2026-12-09T12:00:00Z")
      )
    ).toBe(true);
    expect(
      isAnnouncementActive(
        SAMPLE_ANNOUNCEMENT,
        Date.parse("2026-12-24T23:59:59Z")
      )
    ).toBe(true);
  });

  it("returns false before startsAt and after expiresAt", () => {
    expect(
      isAnnouncementActive(
        SAMPLE_ANNOUNCEMENT,
        Date.parse("2026-12-08T23:59:59Z")
      )
    ).toBe(false);
    expect(
      isAnnouncementActive(
        SAMPLE_ANNOUNCEMENT,
        Date.parse("2026-12-25T00:00:00Z")
      )
    ).toBe(false);
  });

  it("returns false when disabled, missing, or malformed", () => {
    expect(isAnnouncementActive(undefined)).toBe(false);
    expect(isAnnouncementActive(null)).toBe(false);
    expect(
      isAnnouncementActive(
        { ...SAMPLE_ANNOUNCEMENT, enabled: false },
        Date.parse("2026-12-10T00:00:00Z")
      )
    ).toBe(false);
    expect(
      isAnnouncementActive(
        { ...SAMPLE_ANNOUNCEMENT, expiresAt: "invalid-date" },
        Date.parse("2026-12-10T00:00:00Z")
      )
    ).toBe(false);
  });
});
