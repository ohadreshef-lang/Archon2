import type { Cell, Piece, PieceKind, PieceStats, Side, SquareKind } from './types';
import { BOARD_SIZE } from './types';

/** Tuning tables from SPEC.md §2.2. Reload labels mapped to seconds. */
const S = (
  kind: PieceKind,
  side: Side,
  name: string,
  moveType: PieceStats['moveType'],
  moveRange: number,
  maxHp: number,
  damage: number,
  reload: number,
  speed: number,
  value: number,
): PieceStats => ({ kind, side, name, moveType, moveRange, maxHp, damage, reload, speed, value });

export const STATS: Record<PieceKind, PieceStats> = {
  // Light
  knight: S('knight', 'light', 'Knight', 'ground', 3, 5, 5, 0.7, 4, 1),
  archer: S('archer', 'light', 'Archer', 'ground', 3, 5, 5, 1.1, 3, 2),
  valkyrie: S('valkyrie', 'light', 'Valkyrie', 'fly', 3, 8, 7, 1.1, 3, 3),
  golem: S('golem', 'light', 'Golem', 'ground', 3, 15, 10, 2.0, 2, 4),
  unicorn: S('unicorn', 'light', 'Unicorn', 'ground', 4, 9, 7, 1.1, 4, 3),
  djinni: S('djinni', 'light', 'Djinni', 'fly', 4, 15, 6, 1.1, 4, 5),
  phoenix: S('phoenix', 'light', 'Phoenix', 'fly', 5, 12, 8, 1.5, 4, 5),
  wizard: S('wizard', 'light', 'Wizard', 'teleport', 3, 10, 10, 1.5, 3, 8),
  // Dark
  goblin: S('goblin', 'dark', 'Goblin', 'ground', 3, 5, 5, 0.7, 4, 1),
  manticore: S('manticore', 'dark', 'Manticore', 'ground', 3, 8, 4, 1.1, 3, 2),
  banshee: S('banshee', 'dark', 'Banshee', 'fly', 3, 8, 4, 1.0, 3, 3),
  troll: S('troll', 'dark', 'Troll', 'ground', 3, 14, 10, 2.0, 2, 4),
  basilisk: S('basilisk', 'dark', 'Basilisk', 'ground', 3, 6, 9, 1.1, 4, 3),
  shapeshifter: S('shapeshifter', 'dark', 'Shapeshifter', 'fly', 5, 12, 7, 1.2, 4, 5),
  dragon: S('dragon', 'dark', 'Dragon', 'fly', 4, 17, 11, 1.5, 3, 6),
  sorceress: S('sorceress', 'dark', 'Sorceress', 'teleport', 3, 10, 10, 1.5, 3, 8),
};

/**
 * Initial setup, mirroring the original:
 * back file holds the major pieces with the spellcaster centered on the home
 * power point; front file holds the seven pawns with archers/manticores at
 * the corners.
 */
const LIGHT_BACK: PieceKind[] = [
  'valkyrie', 'golem', 'unicorn', 'djinni', 'wizard', 'phoenix', 'unicorn', 'golem', 'valkyrie',
];
const LIGHT_FRONT: PieceKind[] = [
  'archer', 'knight', 'knight', 'knight', 'knight', 'knight', 'knight', 'knight', 'archer',
];
const DARK_BACK: PieceKind[] = [
  'banshee', 'troll', 'basilisk', 'shapeshifter', 'sorceress', 'dragon', 'basilisk', 'troll', 'banshee',
];
const DARK_FRONT: PieceKind[] = [
  'manticore', 'goblin', 'goblin', 'goblin', 'goblin', 'goblin', 'goblin', 'goblin', 'manticore',
];

export function initialPieces(): Piece[] {
  const pieces: Piece[] = [];
  let id = 1;
  const place = (kind: PieceKind, x: number, y: number) => {
    const stats = STATS[kind];
    pieces.push({ id: id++, kind, side: stats.side, pos: { x, y }, hp: stats.maxHp, alive: true });
  };
  for (let y = 0; y < BOARD_SIZE; y++) place(LIGHT_BACK[y], 0, y);
  for (let y = 0; y < BOARD_SIZE; y++) place(LIGHT_FRONT[y], 1, y);
  for (let y = 0; y < BOARD_SIZE; y++) place(DARK_FRONT[y], 7, y);
  for (let y = 0; y < BOARD_SIZE; y++) place(DARK_BACK[y], 8, y);
  return pieces;
}

/**
 * Board square kinds: home files are solid own-color, the middle file is all
 * lumina, and the files in between checker fixed color with lumina —
 * mirror-symmetric, matching the original's "flux concentrated in the middle".
 */
export function squareKind(c: Cell): SquareKind {
  if (c.x === 4) return 'lumina';
  if (c.x <= 1) return 'light';
  if (c.x >= 7) return 'dark';
  const fixed: SquareKind = c.x < 4 ? 'light' : 'dark';
  return (c.x + c.y) % 2 === 0 ? fixed : 'lumina';
}
