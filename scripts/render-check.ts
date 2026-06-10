/**
 * Headless verification harness (dev-only).
 *
 * 1. Renders real frames through src/render/renderer.ts + sprites.ts using
 *    @napi-rs/canvas standing in for the DOM canvas, and writes PNGs.
 * 2. Plays full AI-vs-AI games through src/core + src/ai to exercise the
 *    rules end-to-end (movement, combat, cycle, healing, win conditions).
 */
import { writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';

// ---- minimal DOM shims so renderer/sprites run under Node ----
(globalThis as any).window = { devicePixelRatio: 1, addEventListener() {} };
(globalThis as any).document = {
  createElement(tag: string) {
    if (tag !== 'canvas') throw new Error('only canvas supported');
    const c = createCanvas(1, 1) as any;
    c.style = {};
    return c;
  },
};

const { newGame, applyMove } = await import('../src/core/game');
const { legalMoves, pieceAt } = await import('../src/core/movement');
const { squareShade } = await import('../src/core/luminance');
const { chooseMove } = await import('../src/ai/boardAi');
const { BoardRenderer } = await import('../src/render/renderer');
const { BOARD_SIZE } = await import('../src/core/types');

function makeRenderer(size: number) {
  const canvas = createCanvas(size, size) as any;
  canvas.style = {};
  const r = new BoardRenderer(canvas);
  r.resize(size);
  return { r, canvas };
}

function shades(state: any) {
  const s: number[][] = [];
  for (let x = 0; x < BOARD_SIZE; x++) {
    s.push([]);
    for (let y = 0; y < BOARD_SIZE; y++) s[x].push(squareShade(state, { x, y }));
  }
  return s;
}

function view(state: any, extra: Partial<any> = {}) {
  return {
    shades: shades(state),
    selectedPieceId: null,
    legalTargets: [],
    hoverCell: null,
    overrides: new Map(),
    hidden: new Set(),
    effects: [],
    shakeX: 0,
    shakeY: 0,
    ...extra,
  };
}

// ---- 1. render the opening position ----
const state = newGame(12345);
{
  const { r, canvas } = makeRenderer(720);
  r.draw(state, view(state));
  writeFileSync('/tmp/archon-opening.png', canvas.toBuffer('image/png'));
  console.log('wrote /tmp/archon-opening.png');
}

// ---- 2. render a selection with legal-move highlights ----
{
  const knight = state.pieces.find((p: any) => p.kind === 'knight' && p.pos.y === 4)!;
  const { r, canvas } = makeRenderer(720);
  r.draw(state, view(state, {
    selectedPieceId: knight.id,
    legalTargets: legalMoves(state, knight),
    hoverCell: { x: 4, y: 4 },
  }));
  writeFileSync('/tmp/archon-selection.png', canvas.toBuffer('image/png'));
  console.log('wrote /tmp/archon-selection.png');
}

// ---- 3. play AI-vs-AI games to exercise the full rule set ----
let battles = 0;
const results: string[] = [];
for (let g = 0; g < 5; g++) {
  const s = newGame(1000 + g);
  let turns = 0;
  while (!s.winner && turns < 400) {
    const move = chooseMove(s, 'normal');
    if (!move) break;
    const target = pieceAt(s, move.to);
    if (target) battles++;
    applyMove(s, move);
    turns++;
  }
  results.push(`game ${g}: ${s.winner ?? 'unfinished'} after ${turns} turns`);
}
console.log(results.join('\n'));
console.log(`battles fought across games: ${battles}`);

// ---- 4. render a mid-game frame from the last simulation ----
{
  const s = newGame(2024);
  for (let i = 0; i < 30 && !s.winner; i++) {
    const m = chooseMove(s, 'normal');
    if (!m) break;
    applyMove(s, m);
  }
  const { r, canvas } = makeRenderer(720);
  r.draw(s, view(s));
  writeFileSync('/tmp/archon-midgame.png', canvas.toBuffer('image/png'));
  console.log('wrote /tmp/archon-midgame.png');
}
