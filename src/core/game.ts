import type { GameState, Move, Side, TurnResult } from './types';
import { POWER_POINTS, isPowerPoint, opponent, sameCell } from './types';
import { STATS, initialPieces } from './data';
import { advanceCycle } from './luminance';
import { legalMoves, pieceAt, sideHasLegalMove } from './movement';
import { resolveCombat } from './combat';

const HEAL_PER_TURN = 1;
const POWER_POINT_HEAL = 3;

export function newGame(seed: number): GameState {
  return {
    pieces: initialPieces(),
    turn: 'light',
    turnNumber: 1,
    cyclePhase: 3, // neutral mid-shade, sweeping toward dark (original starts mid-cycle)
    cycleDir: 1,
    rngState: seed | 0,
    winner: null,
  };
}

export function isLegalMove(state: GameState, move: Move): boolean {
  const piece = state.pieces.find((p) => p.id === move.pieceId);
  if (!piece || !piece.alive || piece.side !== state.turn || state.winner) return false;
  return legalMoves(state, piece).some((c) => sameCell(c, move.to));
}

/** Apply a move in place. Returns what happened, for the renderer/log. */
export function applyMove(state: GameState, move: Move): TurnResult {
  const piece = state.pieces.find((p) => p.id === move.pieceId)!;
  const from = { ...piece.pos };
  const target = pieceAt(state, move.to);

  let combat = null;
  if (target) {
    combat = resolveCombat(state, piece, target);
    if (combat.winner === 'attacker') {
      target.alive = false;
      piece.hp = combat.attackerHpAfter;
      piece.pos = { ...move.to };
    } else if (combat.winner === 'defender') {
      piece.alive = false;
      target.hp = combat.defenderHpAfter;
    } else {
      piece.alive = false;
      target.alive = false;
    }
  } else {
    piece.pos = { ...move.to };
  }

  endTurn(state);
  return { move, from, combat, winner: state.winner };
}

function endTurn(state: GameState): void {
  // Healing: wounded pieces recover a little each turn, faster on power points.
  for (const p of state.pieces) {
    if (!p.alive) continue;
    const max = STATS[p.kind].maxHp;
    if (p.hp < max) {
      p.hp = Math.min(max, p.hp + (isPowerPoint(p.pos) ? POWER_POINT_HEAL : HEAL_PER_TURN));
    }
  }

  state.winner = checkWinner(state);
  if (state.winner) return;

  advanceCycle(state);
  state.turn = opponent(state.turn);
  state.turnNumber++;

  // No legal move → turn is forfeited (SPEC §2.3).
  if (!sideHasLegalMove(state, state.turn)) {
    advanceCycle(state);
    state.turn = opponent(state.turn);
    state.turnNumber++;
  }
}

export function checkWinner(state: GameState): Side | 'draw' | null {
  const lightAlive = state.pieces.some((p) => p.alive && p.side === 'light');
  const darkAlive = state.pieces.some((p) => p.alive && p.side === 'dark');
  if (!lightAlive && !darkAlive) return 'draw';
  if (!lightAlive) return 'dark';
  if (!darkAlive) return 'light';

  for (const side of ['light', 'dark'] as const) {
    const holdsAll = POWER_POINTS.every((pp) =>
      state.pieces.some((p) => p.alive && p.side === side && sameCell(p.pos, pp)),
    );
    if (holdsAll) return side;
  }
  return null;
}

/** Deep-ish clone for AI lookahead (pieces are plain data). */
export function cloneState(state: GameState): GameState {
  return {
    ...state,
    pieces: state.pieces.map((p) => ({ ...p, pos: { ...p.pos } })),
  };
}
