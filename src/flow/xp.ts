/**
 * Bonus XP earned inside subject lessons (exploring steps, correct answers, extra practice).
 * Kept per profile in this browser's storage; the home HUD adds it to the XP from mastered
 * lessons. It rewards effort, never speed.
 */
const key = (profileId: number | string) => `fm_bonus_xp_${profileId}`;

export function bonusXp(profileId: number | string | undefined): number {
  if (profileId === undefined) return 0;
  try { return Math.max(0, Number(localStorage.getItem(key(profileId)) || 0)); } catch { return 0; }
}

export function addXp(profileId: number | string | undefined, n: number): number {
  if (profileId === undefined || !n) return bonusXp(profileId);
  const v = bonusXp(profileId) + n;
  try { localStorage.setItem(key(profileId), String(v)); } catch { /* storage off: XP just isn't kept */ }
  return v;
}

/** XP rules for subject lessons. */
export const XP = { step: 5, correct: 10, correctFirstTry: 15, mastery: 50, extraRound: 20 } as const;
