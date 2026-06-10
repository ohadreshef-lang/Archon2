import type { Cell, GameState, Move, Piece } from '../core/types';
import { POWER_POINTS, opponent, sameCell } from '../core/types';
import { STATS } from '../core/data';
import { attackerWinProbability } from '../core/combat';
import { luminanceFavor, squareShade } from '../core/luminance';
import { cloneState } from '../core/game';
import { legalMoves, pieceAt } from '../core/movement';

export type Difficulty = 'easy' | 'normal' | 'hard';

interface ScoredMove {
  move: Move;
  score: number;
}

const NOISE: Record<Difficulty, number> = { easy: 4, normal: 1.2, hard: 0 };

/**
 * One-ply evaluation with a capture-risk model: captures are scored by win
 * probability (the heart of Archon strategy — there are no free captures),
 * and resulting positions are penalized for exposure to favorable enemy
 * attacks. Designed to be replaced by deeper search once the real arena and
 * matchup table exist (SPEC §4).
 */
export function chooseMove(state: GameState, difficulty: Difficulty): Move | null {
  const side = state.turn;
  const moves: ScoredMove[] = [];

  for (const piece of state.pieces) {
    if (!piece.alive || piece.side !== side) continue;
    for (const to of legalMoves(state, piece)) {
      moves.push({ move: { pieceId: piece.id, to }, score: scoreMove(state, piece, to) });
    }
  }
  if (!moves.length) return null;

  const noise = NOISE[difficulty];
  for (const m of moves) m.score += noise * (Math.random() - 0.5) * 2;
  moves.sort((a, b) => b.score - a.score);
  return moves[0].move;
}

function scoreMove(state: GameState, piece: Piece, to: Cell): number {
  const target = pieceAt(state, to);
  let score = 0;

  if (target) {
    const p = attackerWinProbability(state, piece, target);
    const gain = STATS[target.kind].value;
    const loss = STATS[piece.kind].value;
    // Expected material swing; small bias so even fights are taken only with an edge.
    score += p * gain - (1 - p) * loss * 1.1;
    if (p < 0.35) score -= 3; // don't throw pieces away
  }

  // Position the move would produce.
  const after = cloneState(state);
  const moved = after.pieces.find((pp) => pp.id === piece.id)!;
  if (target) {
    const t = after.pieces.find((pp) => pp.id === target.id)!;
    t.alive = false; // optimistic board for the positional terms below
  }
  moved.pos = { ...to };

  score += positionalScore(after, moved);
  score -= exposurePenalty(after, moved);
  return score;
}

function positionalScore(state: GameState, piece: Piece): number {
  const side = piece.side;
  let score = 0;

  // Power point control.
  if (POWER_POINTS.some((pp) => sameCell(pp, piece.pos))) score += 2.5;
  // Progress toward the nearest unheld power point.
  const nearest = Math.min(
    ...POWER_POINTS.map((pp) => Math.max(Math.abs(pp.x - piece.pos.x), Math.abs(pp.y - piece.pos.y))),
  );
  score += (8 - nearest) * 0.08;

  // Stand on favorable shade (defenders fight on their own square).
  score += luminanceFavor(squareShade(state, piece.pos), side) * 0.8;

  // Wounded pieces prefer power points / safety.
  const stats = STATS[piece.kind];
  if (piece.hp < stats.maxHp * 0.5) score -= 0.5;

  return score;
}

/** Penalty if an enemy can attack this piece next turn with good odds. */
function exposurePenalty(state: GameState, piece: Piece): number {
  const enemy = opponent(piece.side);
  let worst = 0;
  for (const e of state.pieces) {
    if (!e.alive || e.side !== enemy) continue;
    if (!legalMoves(state, e).some((c) => sameCell(c, piece.pos))) continue;
    const p = attackerWinProbability(state, e, piece);
    const risk = p * STATS[piece.kind].value - (1 - p) * STATS[e.kind].value;
    if (risk > worst) worst = risk;
  }
  return worst * 0.7;
}
