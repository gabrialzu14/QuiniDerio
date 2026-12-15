/** Season predictions already decided. Only marks hits and misses on the stickers:
 * the points are added by hand when the season ends. */
export const SEASON_RESULTS: Partial<Record<"firstCoach"|"assistantCoachExpulsions"|"firstDelegate"|"dinio", string>> = {
  firstCoach: "Peio Garcia",
  assistantCoachExpulsions: "David Perez",
  dinio: "SI",
};

export type SeasonOutcome = "hit" | "miss" | null;

export function seasonOutcome(field: keyof typeof SEASON_RESULTS, value: string | undefined | null): SeasonOutcome {
  const result = SEASON_RESULTS[field];
  if (!result || !value) return null;
  return value.trim().toLowerCase() === result.toLowerCase() ? "hit" : "miss";
}
