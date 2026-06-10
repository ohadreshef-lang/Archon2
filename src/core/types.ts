export type Side = 'light' | 'dark';

export type PieceKind =
  // Light
  | 'knight'
  | 'archer'
  | 'valkyrie'
  | 'golem'
  | 'unicorn'
  | 'djinni'
  | 'phoenix'
  | 'wizard'
  // Dark
  | 'goblin'
  | 'manticore'
  | 'banshee'
  | 'troll'
  | 'basilisk'
  | 'shapeshifter'
  | 'dragon'
  | 'sorceress';

export type MoveType = 'ground' | 'fly' | 'teleport';

export interface PieceStats {
  kind: PieceKind;
  side: Side;
  name: string;
  moveType: MoveType;
  moveRange: number;
  maxHp: number;
  damage: number;
  /** Seconds between attacks in the (future) arena; drives the combat resolver. */
  reload: number;
  /** Arena movement speed 1–5; used as a dodge factor by the combat resolver. */
  speed: number;
  /** Relative board value for the AI. */
  value: number;
}

export interface Cell {
  x: number; // column 0..8, Light home = 0
  y: number; // row 0..8
}

export type SquareKind = 'light' | 'dark' | 'lumina';

export interface Piece {
  id: number;
  kind: PieceKind;
  side: Side;
  pos: Cell;
  hp: number;
  alive: boolean;
}

export interface Move {
  pieceId: number;
  to: Cell;
}

/** Outcome of an auto-resolved battle (placeholder for the real-time arena). */
export interface CombatResult {
  attackerId: number;
  defenderId: number;
  winner: 'attacker' | 'defender' | 'both-die';
  attackerHpAfter: number;
  defenderHpAfter: number;
  /** Shade of the contested square at battle time (0 = full light, 1 = full dark). */
  shade: number;
}

export interface TurnResult {
  move: Move;
  from: Cell;
  combat: CombatResult | null;
  winner: Side | 'draw' | null;
}

export interface GameState {
  pieces: Piece[];
  turn: Side;
  turnNumber: number;
  /** Luminosity cycle phase 0..6 (0 = full light, 6 = full dark). */
  cyclePhase: number;
  /** Cycle direction: +1 toward dark, -1 toward light. */
  cycleDir: 1 | -1;
  /** Seed state for the deterministic PRNG used by combat resolution. */
  rngState: number;
  winner: Side | 'draw' | null;
}

export const BOARD_SIZE = 9;
export const CYCLE_STEPS = 7; // phases 0..6

export const POWER_POINTS: Cell[] = [
  { x: 4, y: 4 }, // center
  { x: 0, y: 4 }, // Light home (Wizard start)
  { x: 8, y: 4 }, // Dark home (Sorceress start)
  { x: 4, y: 0 }, // top edge
  { x: 4, y: 8 }, // bottom edge
];

export function isPowerPoint(c: Cell): boolean {
  return POWER_POINTS.some((p) => p.x === c.x && p.y === c.y);
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

export function inBounds(c: Cell): boolean {
  return c.x >= 0 && c.x < BOARD_SIZE && c.y >= 0 && c.y < BOARD_SIZE;
}

export function opponent(side: Side): Side {
  return side === 'light' ? 'dark' : 'light';
}
