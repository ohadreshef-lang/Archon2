import type { CombatResult, GameState, Piece, PieceStats } from './types';
import { STATS } from './data';
import { luminanceFavor, squareShade } from './luminance';
import { nextRandom } from './rng';

/**
 * PLACEHOLDER combat resolver.
 *
 * Until the real-time arena (SPEC §2.5) is implemented, battles are resolved
 * numerically from the same tuning stats the arena will use: effective HP
 * (base + luminance bonus), sustained damage per second (damage/reload),
 * and a dodge factor from the speed differential. Each side's DPS gets a
 * deterministic-seeded ±20% swing so outcomes aren't fully predictable —
 * exactly the uncertainty the matchup table models for the AI.
 */

const LUMINANCE_HP_BONUS = 0.5; // up to +50% HP at the cycle extreme (SPEC §2.5)
const DODGE_PER_SPEED = 0.06; // 6% incoming-DPS reduction per point of speed advantage
const MUTUAL_KILL_WINDOW = 0.35; // both die if kill times are within this fraction

function effectiveStats(piece: Piece, foe: Piece): PieceStats {
  // The Shapeshifter copies its opponent's form — an even match on paper.
  if (piece.kind === 'shapeshifter') {
    const copied = STATS[foe.kind];
    return { ...copied, side: 'dark', kind: 'shapeshifter' };
  }
  return STATS[piece.kind];
}

export function resolveCombat(state: GameState, attacker: Piece, defender: Piece): CombatResult {
  const shade = squareShade(state, defender.pos);

  const aStats = effectiveStats(attacker, defender);
  const dStats = effectiveStats(defender, attacker);

  // Luminance bonus applies to current HP for the fight (injuries persist).
  const aBonus = Math.round(aStats.maxHp * LUMINANCE_HP_BONUS * luminanceFavor(shade, attacker.side));
  const dBonus = Math.round(dStats.maxHp * LUMINANCE_HP_BONUS * luminanceFavor(shade, defender.side));
  // Shapeshifter enters with the copied form's full HP (even match on paper).
  const aHp = (attacker.kind === 'shapeshifter' ? aStats.maxHp : attacker.hp) + aBonus;
  const dHp = (defender.kind === 'shapeshifter' ? dStats.maxHp : defender.hp) + dBonus;

  let r = nextRandom(state.rngState);
  const aSwing = 0.8 + 0.4 * r.value;
  r = nextRandom(r.state);
  const dSwing = 0.8 + 0.4 * r.value;
  state.rngState = r.state;

  const aDodge = Math.max(0.6, 1 - DODGE_PER_SPEED * (aStats.speed - dStats.speed));
  const dDodge = Math.max(0.6, 1 - DODGE_PER_SPEED * (dStats.speed - aStats.speed));

  const aDps = (aStats.damage / aStats.reload) * aSwing * dDodge; // damage attacker lands
  const dDps = (dStats.damage / dStats.reload) * dSwing * aDodge;

  const timeToKillDefender = dHp / aDps;
  const timeToKillAttacker = aHp / dDps;

  const diff = Math.abs(timeToKillDefender - timeToKillAttacker);
  const both = diff / Math.max(timeToKillDefender, timeToKillAttacker) < MUTUAL_KILL_WINDOW / 2
    && diff < MUTUAL_KILL_WINDOW;

  let winner: CombatResult['winner'];
  let attackerHpAfter = 0;
  let defenderHpAfter = 0;

  if (both) {
    winner = 'both-die';
  } else if (timeToKillDefender < timeToKillAttacker) {
    winner = 'attacker';
    const taken = dDps * timeToKillDefender;
    // Bonus HP is for the fight only; survivors carry at most their base max.
    attackerHpAfter = Math.min(aStats.maxHp, Math.max(1, Math.round(aHp - taken - aBonus)));
    if (attacker.kind === 'shapeshifter') attackerHpAfter = STATS.shapeshifter.maxHp;
  } else {
    winner = 'defender';
    const taken = aDps * timeToKillAttacker;
    defenderHpAfter = Math.min(dStats.maxHp, Math.max(1, Math.round(dHp - taken - dBonus)));
    if (defender.kind === 'shapeshifter') defenderHpAfter = STATS.shapeshifter.maxHp;
  }

  return {
    attackerId: attacker.id,
    defenderId: defender.id,
    winner,
    attackerHpAfter,
    defenderHpAfter,
    shade,
  };
}

/**
 * Deterministic win probability estimate for the AI (no RNG consumed).
 * Mirrors resolveCombat's model with the swing factors at their mean.
 */
export function attackerWinProbability(state: GameState, attacker: Piece, defender: Piece): number {
  const shade = squareShade(state, defender.pos);
  const aStats = effectiveStats(attacker, defender);
  const dStats = effectiveStats(defender, attacker);
  const aHp =
    (attacker.kind === 'shapeshifter' ? aStats.maxHp : attacker.hp) +
    aStats.maxHp * LUMINANCE_HP_BONUS * luminanceFavor(shade, attacker.side);
  const dHp =
    (defender.kind === 'shapeshifter' ? dStats.maxHp : defender.hp) +
    dStats.maxHp * LUMINANCE_HP_BONUS * luminanceFavor(shade, defender.side);
  const aDodge = Math.max(0.6, 1 - DODGE_PER_SPEED * (aStats.speed - dStats.speed));
  const dDodge = Math.max(0.6, 1 - DODGE_PER_SPEED * (dStats.speed - aStats.speed));
  const aDps = (aStats.damage / aStats.reload) * dDodge;
  const dDps = (dStats.damage / dStats.reload) * aDodge;
  const ratio = (dHp / aDps) / (aHp / dDps); // >1 means attacker is slower to kill
  // Logistic on the log-ratio: even match → 0.5.
  return 1 / (1 + Math.pow(ratio, 3.5));
}
