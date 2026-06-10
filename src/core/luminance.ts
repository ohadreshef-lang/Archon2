import type { Cell, GameState, Side } from './types';
import { CYCLE_STEPS } from './types';
import { squareKind } from './data';

/** Shade of a square: 0 = full light, 1 = full dark. */
export function squareShade(state: GameState, c: Cell): number {
  const kind = squareKind(c);
  if (kind === 'light') return 0;
  if (kind === 'dark') return 1;
  return state.cyclePhase / (CYCLE_STEPS - 1);
}

/**
 * How strongly a square currently favors a side, 0..1.
 * Full own-color square → 1; neutral mid-shade → 0.
 */
export function luminanceFavor(shade: number, side: Side): number {
  return side === 'light' ? Math.max(0, 1 - 2 * shade) : Math.max(0, 2 * shade - 1);
}

/** Advance the cycle one step, bouncing at the extremes (light↔dark sweep). */
export function advanceCycle(state: GameState): void {
  let phase = state.cyclePhase + state.cycleDir;
  if (phase >= CYCLE_STEPS - 1) {
    phase = CYCLE_STEPS - 1;
    state.cycleDir = -1;
  } else if (phase <= 0) {
    phase = 0;
    state.cycleDir = 1;
  }
  state.cyclePhase = phase;
}
