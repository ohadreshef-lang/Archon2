import type { Cell, GameState, Piece } from './types';
import { BOARD_SIZE, inBounds } from './types';
import { STATS } from './data';

const DIRS: Cell[] = [
  { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
  { x: 1, y: 1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: -1, y: -1 },
];

export function pieceAt(state: GameState, c: Cell): Piece | undefined {
  return state.pieces.find((p) => p.alive && p.pos.x === c.x && p.pos.y === c.y);
}

/**
 * Legal destinations for a piece.
 * - ground: BFS path of up to N steps (turns allowed), blocked by any piece;
 *   may end on an enemy square (starts combat).
 * - fly / teleport: any square within Chebyshev distance N that is empty or
 *   enemy-occupied; intervening pieces don't block.
 */
export function legalMoves(state: GameState, piece: Piece): Cell[] {
  const stats = STATS[piece.kind];
  const out: Cell[] = [];
  const occupied = new Map<string, Piece>();
  for (const p of state.pieces) {
    if (p.alive) occupied.set(`${p.pos.x},${p.pos.y}`, p);
  }
  const key = (c: Cell) => `${c.x},${c.y}`;

  if (stats.moveType === 'ground') {
    const visited = new Set<string>([key(piece.pos)]);
    let frontier: Cell[] = [piece.pos];
    for (let step = 0; step < stats.moveRange; step++) {
      const next: Cell[] = [];
      for (const c of frontier) {
        for (const d of DIRS) {
          const n = { x: c.x + d.x, y: c.y + d.y };
          if (!inBounds(n) || visited.has(key(n))) continue;
          visited.add(key(n));
          const occ = occupied.get(key(n));
          if (occ) {
            if (occ.side !== piece.side) out.push(n); // can end on enemy, not pass through
            continue;
          }
          out.push(n);
          next.push(n);
        }
      }
      frontier = next;
    }
  } else {
    for (let x = 0; x < BOARD_SIZE; x++) {
      for (let y = 0; y < BOARD_SIZE; y++) {
        const c = { x, y };
        const dist = Math.max(Math.abs(x - piece.pos.x), Math.abs(y - piece.pos.y));
        if (dist === 0 || dist > stats.moveRange) continue;
        const occ = occupied.get(key(c));
        if (occ && occ.side === piece.side) continue;
        out.push(c);
      }
    }
  }
  return out;
}

/**
 * The square-by-square path a ground piece walks for its move (for animation).
 * Fliers/teleporters return [from, to]. Uses the same BFS as legalMoves so the
 * animated path is always a legal one.
 */
export function movePath(state: GameState, piece: Piece, to: Cell): Cell[] {
  const stats = STATS[piece.kind];
  if (stats.moveType !== 'ground') return [piece.pos, to];

  const occupied = new Set<string>();
  for (const p of state.pieces) {
    if (p.alive && p.id !== piece.id) occupied.add(`${p.pos.x},${p.pos.y}`);
  }
  const key = (c: Cell) => `${c.x},${c.y}`;
  const prev = new Map<string, Cell>();
  const visited = new Set<string>([key(piece.pos)]);
  let frontier: Cell[] = [piece.pos];
  for (let step = 0; step < stats.moveRange && frontier.length; step++) {
    const next: Cell[] = [];
    for (const c of frontier) {
      for (const d of DIRS) {
        const n = { x: c.x + d.x, y: c.y + d.y };
        if (!inBounds(n) || visited.has(key(n))) continue;
        visited.add(key(n));
        prev.set(key(n), c);
        if (n.x === to.x && n.y === to.y) {
          const path: Cell[] = [n];
          let cur: Cell | undefined = c;
          while (cur) {
            path.unshift(cur);
            cur = prev.get(key(cur));
          }
          return path;
        }
        if (!occupied.has(key(n))) next.push(n);
      }
    }
    frontier = next;
  }
  return [piece.pos, to];
}

export function sideHasLegalMove(state: GameState, side: GameState['turn']): boolean {
  return state.pieces.some((p) => p.alive && p.side === side && legalMoves(state, p).length > 0);
}
