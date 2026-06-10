/**
 * Mulberry32 — small deterministic PRNG. The state lives in GameState so the
 * whole game is reproducible from a seed (required for AI lookahead, replays
 * and, later, networked play).
 */
export function nextRandom(state: number): { value: number; state: number } {
  let s = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, state: s };
}
