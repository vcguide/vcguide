export const GENERIC_PIN_DESC_REGEX = /localizado em .+ no mapa do gta 6\.?$/i;
export const MIN_SUBSTANTIAL_PIN_DESC_CHARS = 140;
export const MIN_SUBSTANTIAL_HOW_TO_REACH_CHARS = 40;

export interface PinSeoQualityCandidate {
  descriptionPt?: string | null;
  howToReachPt?: string | null;
}

/**
 * Determines whether a map pin page has enough unique editorial guidance
 * (description + how-to-reach directions) to merit search engine indexing
 * instead of being flagged as thin/auto-generated content.
 */
export function isSubstantialPinGuide(pin: PinSeoQualityCandidate): boolean {
  const desc = (pin.descriptionPt ?? "").trim();
  const howToReach = (pin.howToReachPt ?? "").trim();

  if (desc.length < MIN_SUBSTANTIAL_PIN_DESC_CHARS) {
    return false;
  }
  if (GENERIC_PIN_DESC_REGEX.test(desc)) {
    return false;
  }
  if (howToReach.length < MIN_SUBSTANTIAL_HOW_TO_REACH_CHARS) {
    return false;
  }
  return true;
}
