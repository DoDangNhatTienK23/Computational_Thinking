import type { LevelId } from "./models";

export function levelForBand(band: number): LevelId {
  if (band >= 7) return "advanced";
  if (band >= 5.5) return "developing";
  return "foundation";
}
