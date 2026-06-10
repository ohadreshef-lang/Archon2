import { describe, expect, it } from 'vitest';
import { newGame, applyMove, checkWinner, cloneState } from '../game';
import { legalMoves, movePath, pieceAt } from '../movement';
import { advanceCycle, squareShade, luminanceFavor } from '../luminance';
import { initialPieces, squareKind } from '../data';
import { BOARD_SIZE, POWER_POINTS, sameCell } from '../types';
import { resolveCombat } from '../combat';

describe('setup', () => {
  it('places 18 pieces per side with correct rosters', () => {
    const pieces = initialPieces();
    const light = pieces.filter((p) => p.side === 'light');
    const dark = pieces.filter((p) => p.side === 'dark');
    expect(light).toHaveLength(18);
    expect(dark).toHaveLength(18);
    expect(light.filter((p) => p.kind === 'knight')).toHaveLength(7);
    expect(dark.filter((p) => p.kind === 'goblin')).toHaveLength(7);
    expect(light.filter((p) => p.kind === 'wizard')).toHaveLength(1);
    expect(dark.filter((p) => p.kind === 'sorceress')).toHaveLength(1);
  });

  it('starts the spellcasters on the home power points', () => {
    const pieces = initialPieces();
    const wizard = pieces.find((p) => p.kind === 'wizard')!;
    const sorceress = pieces.find((p) => p.kind === 'sorceress')!;
    expect(wizard.pos).toEqual({ x: 0, y: 4 });
    expect(sorceress.pos).toEqual({ x: 8, y: 4 });
    expect(POWER_POINTS.some((pp) => sameCell(pp, wizard.pos))).toBe(true);
  });

  it('board layout is mirror-symmetric with a lumina middle file', () => {
    for (let y = 0; y < BOARD_SIZE; y++) {
      expect(squareKind({ x: 4, y })).toBe('lumina');
      const left = squareKind({ x: 1, y });
      const right = squareKind({ x: 7, y });
      expect(left).toBe('light');
      expect(right).toBe('dark');
    }
  });
});

describe('movement', () => {
  it('ground pieces are blocked by pieces and never land on friendly squares', () => {
    const state = newGame(1);
    // Back-file golem starts boxed in behind the solid front file of pawns.
    const golem = state.pieces.find((p) => p.kind === 'golem')!;
    const moves = legalMoves(state, golem);
    expect(moves.length).toBe(0); // both home files are full at game start
    // A knight in the open can move but never onto a friendly square.
    const knight = state.pieces.find((p) => p.kind === 'knight' && p.pos.y === 4)!;
    for (const c of legalMoves(state, knight)) {
      const occ = pieceAt(state, c);
      expect(occ === undefined || occ.side !== 'light').toBe(true);
    }
  });

  it('fliers pass over blockers', () => {
    const state = newGame(1);
    const valkyrie = state.pieces.find((p) => p.kind === 'valkyrie')!; // (0,0) behind the archer wall
    const moves = legalMoves(state, valkyrie);
    expect(moves.some((c) => c.x === 3)).toBe(true); // lands beyond the front file
  });

  it('knights can reach 3 squares away by path', () => {
    const state = newGame(1);
    const knight = state.pieces.find((p) => p.kind === 'knight' && p.pos.y === 4)!;
    const moves = legalMoves(state, knight);
    expect(moves.some((c) => c.x === 4 && c.y === 4)).toBe(true); // straight run to center
    const path = movePath(state, knight, { x: 4, y: 4 });
    expect(path[0]).toEqual(knight.pos);
    expect(path[path.length - 1]).toEqual({ x: 4, y: 4 });
    expect(path.length).toBe(4); // 3 steps
  });
});

describe('luminosity cycle', () => {
  it('oscillates between extremes', () => {
    const state = newGame(1);
    state.cyclePhase = 5;
    state.cycleDir = 1;
    advanceCycle(state);
    expect(state.cyclePhase).toBe(6);
    expect(state.cycleDir).toBe(-1);
    advanceCycle(state);
    expect(state.cyclePhase).toBe(5);
  });

  it('shades fixed and lumina squares correctly', () => {
    const state = newGame(1);
    state.cyclePhase = 6;
    expect(squareShade(state, { x: 0, y: 0 })).toBe(0); // fixed light
    expect(squareShade(state, { x: 8, y: 0 })).toBe(1); // fixed dark
    expect(squareShade(state, { x: 4, y: 0 })).toBe(1); // lumina at full dark
    expect(luminanceFavor(0, 'light')).toBe(1);
    expect(luminanceFavor(1, 'light')).toBe(0);
    expect(luminanceFavor(1, 'dark')).toBe(1);
  });
});

describe('combat & turns', () => {
  it('applyMove resolves a battle and removes the loser', () => {
    const state = newGame(42);
    // Teleport-style direct setup: put a golem next to a goblin and attack.
    const golem = state.pieces.find((p) => p.kind === 'golem')!;
    const goblin = state.pieces.find((p) => p.kind === 'goblin')!;
    golem.pos = { x: 4, y: 4 };
    goblin.pos = { x: 4, y: 5 };
    const result = applyMove(state, { pieceId: golem.id, to: { x: 4, y: 5 } });
    expect(result.combat).not.toBeNull();
    const survivors = [golem, goblin].filter((p) => p.alive);
    expect(survivors.length === 1 || result.combat!.winner === 'both-die').toBe(true);
  });

  it('combat is deterministic for a given rng state', () => {
    const a = newGame(7);
    const b = cloneState(a);
    const golemA = a.pieces.find((p) => p.kind === 'golem')!;
    const goblinA = a.pieces.find((p) => p.kind === 'goblin')!;
    const golemB = b.pieces.find((p) => p.id === golemA.id)!;
    const goblinB = b.pieces.find((p) => p.id === goblinA.id)!;
    const r1 = resolveCombat(a, golemA, goblinA);
    const r2 = resolveCombat(b, golemB, goblinB);
    expect(r1).toEqual(r2);
  });

  it('declares a power-point victory', () => {
    const state = newGame(1);
    const light = state.pieces.filter((p) => p.side === 'light').slice(0, 5);
    POWER_POINTS.forEach((pp, i) => (light[i].pos = { ...pp }));
    expect(checkWinner(state)).toBe('light');
  });

  it('declares annihilation', () => {
    const state = newGame(1);
    for (const p of state.pieces) if (p.side === 'dark') p.alive = false;
    expect(checkWinner(state)).toBe('light');
  });

  it('healing ticks at end of turn, faster on power points', () => {
    const state = newGame(1);
    const knight = state.pieces.find((p) => p.kind === 'knight' && p.pos.y === 1)!;
    const wizard = state.pieces.find((p) => p.kind === 'wizard')!; // on power point
    knight.hp = 1;
    wizard.hp = 1;
    // Make a quiet move elsewhere.
    const other = state.pieces.find((p) => p.kind === 'knight' && p.pos.y === 4)!;
    applyMove(state, { pieceId: other.id, to: { x: 2, y: 4 } });
    expect(knight.hp).toBe(2); // +1
    expect(wizard.hp).toBe(4); // +3 on power point
  });
});
