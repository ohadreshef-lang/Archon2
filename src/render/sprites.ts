import type { PieceKind, Side } from '../core/types';

/**
 * Vector-drawn piece sprites, rendered once per (kind, size) into offscreen
 * canvases. Light pieces are pale gold/ivory on the dark board squares; Dark
 * pieces are deep violet/charcoal with ember accents. Distinct silhouettes
 * per piece (SPEC §6).
 */

const cache = new Map<string, HTMLCanvasElement>();

const PALETTE = {
  light: { body: '#f3e9c8', shade: '#c9b878', accent: '#7ec8ff', line: '#5c5132' },
  dark: { body: '#4b4168', shade: '#2c2542', accent: '#ff7847', line: '#120e1d' },
};

export function pieceSprite(kind: PieceKind, side: Side, size: number): HTMLCanvasElement {
  const key = `${kind}:${size}`;
  let canvas = cache.get(key);
  if (canvas) return canvas;

  canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  // Draw in a 100×100 design space; Dark pieces are mirrored so both
  // armies face each other across the board.
  ctx.scale(size / 100, size / 100);
  if (side === 'dark') {
    ctx.translate(100, 0);
    ctx.scale(-1, 1);
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const pal = PALETTE[side];
  DRAW[kind](ctx, pal);
  ctx.restore();
  cache.set(key, canvas);
  return canvas;
}

type Pal = (typeof PALETTE)['light'];
type Draw = (ctx: CanvasRenderingContext2D, pal: Pal) => void;

function poly(ctx: CanvasRenderingContext2D, pts: number[], fill: string, line: string) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.lineWidth = 3;
  ctx.stroke();
}

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, line?: string) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.strokeStyle = line;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function eyes(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, color: string, r = 3) {
  disc(ctx, x1, y, r, color);
  disc(ctx, x2, y, r, color);
}

const DRAW: Record<PieceKind, Draw> = {
  // ---- LIGHT ----
  knight(ctx, pal) {
    // Helmed footman with sword and shield.
    poly(ctx, [38, 92, 38, 55, 30, 50, 30, 38, 40, 28, 55, 28, 62, 38, 62, 50, 56, 55, 56, 92], pal.body, pal.line);
    poly(ctx, [35, 28, 47, 12, 52, 28], pal.shade, pal.line); // helm crest
    // Sword
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(70, 85);
    ctx.lineTo(70, 30);
    ctx.stroke();
    poly(ctx, [63, 40, 77, 40, 70, 30], pal.accent, pal.line);
    // Shield
    poly(ctx, [18, 50, 34, 50, 34, 72, 26, 80, 18, 72], pal.shade, pal.line);
  },
  archer(ctx, pal) {
    poly(ctx, [42, 92, 42, 50, 36, 44, 38, 32, 50, 26, 58, 34, 58, 44, 54, 50, 54, 92], pal.body, pal.line);
    // Bow
    ctx.strokeStyle = pal.shade;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(64, 56, 28, -Math.PI / 2.2, Math.PI / 2.2);
    ctx.stroke();
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64 + 28 * Math.cos(-Math.PI / 2.2), 56 + 28 * Math.sin(-Math.PI / 2.2));
    ctx.lineTo(64 + 28 * Math.cos(Math.PI / 2.2), 56 + 28 * Math.sin(Math.PI / 2.2));
    ctx.stroke();
    // Arrow
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(40, 56);
    ctx.lineTo(86, 56);
    ctx.stroke();
    poly(ctx, [86, 56, 78, 51, 78, 61], pal.accent, pal.line);
  },
  valkyrie(ctx, pal) {
    // Winged figure with spear.
    poly(ctx, [20, 70, 36, 40, 40, 62], pal.shade, pal.line); // left wing
    poly(ctx, [80, 70, 64, 40, 60, 62], pal.shade, pal.line); // right wing
    poly(ctx, [42, 92, 42, 52, 36, 46, 38, 32, 50, 26, 60, 32, 62, 46, 56, 52, 56, 92], pal.body, pal.line);
    poly(ctx, [36, 30, 50, 18, 62, 30], pal.accent, pal.line); // winged helm
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(50, 90);
    ctx.lineTo(50, 60);
    ctx.stroke();
  },
  golem(ctx, pal) {
    // Massive blocky stone figure.
    poly(ctx, [22, 92, 22, 52, 30, 44, 28, 30, 40, 22, 60, 22, 72, 30, 70, 44, 78, 52, 78, 92], pal.body, pal.line);
    poly(ctx, [38, 30, 62, 30, 60, 44, 40, 44], pal.shade, pal.line); // head plate
    eyes(ctx, 45, 55, 37, pal.accent, 3.5);
    // Cracks
    ctx.strokeStyle = pal.shade;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(34, 60); ctx.lineTo(42, 70); ctx.lineTo(38, 82);
    ctx.moveTo(66, 56); ctx.lineTo(60, 68);
    ctx.stroke();
  },
  unicorn(ctx, pal) {
    // Rearing horse head profile with horn.
    poly(ctx, [30, 92, 30, 60, 38, 42, 52, 32, 70, 30, 78, 36, 64, 42, 58, 52, 56, 66, 52, 92], pal.body, pal.line);
    poly(ctx, [62, 32, 88, 10, 70, 38], pal.accent, pal.line); // horn
    poly(ctx, [38, 44, 30, 30, 46, 36], pal.shade, pal.line); // ear
    disc(ctx, 58, 40, 3, pal.line); // eye
    // Mane
    ctx.strokeStyle = pal.shade;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(42, 44); ctx.quadraticCurveTo(34, 60, 38, 80);
    ctx.stroke();
  },
  djinni(ctx, pal) {
    // Genie torso dissolving into a whirl.
    ctx.beginPath();
    ctx.moveTo(50, 92);
    ctx.quadraticCurveTo(20, 80, 38, 62);
    ctx.quadraticCurveTo(52, 50, 40, 46);
    ctx.lineTo(40, 46);
    ctx.quadraticCurveTo(34, 32, 50, 24);
    ctx.quadraticCurveTo(68, 32, 62, 46);
    ctx.quadraticCurveTo(76, 54, 66, 66);
    ctx.quadraticCurveTo(56, 76, 50, 92);
    ctx.closePath();
    ctx.fillStyle = pal.body;
    ctx.fill();
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 3;
    ctx.stroke();
    eyes(ctx, 45, 55, 34, pal.accent);
    // Crossed arms band
    ctx.strokeStyle = pal.shade;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(38, 52); ctx.quadraticCurveTo(50, 60, 62, 52);
    ctx.stroke();
  },
  phoenix(ctx, pal) {
    // Bird with raised flame wings.
    poly(ctx, [14, 64, 34, 30, 42, 56], pal.accent, pal.line);
    poly(ctx, [86, 64, 66, 30, 58, 56], pal.accent, pal.line);
    poly(ctx, [42, 90, 42, 56, 36, 44, 50, 30, 64, 44, 58, 56, 58, 90], pal.body, pal.line);
    poly(ctx, [50, 30, 46, 18, 54, 22], pal.shade, pal.line); // head flame
    poly(ctx, [40, 90, 50, 78, 60, 90], pal.accent, pal.line); // tail
    disc(ctx, 50, 42, 3, pal.line);
  },
  wizard(ctx, pal) {
    poly(ctx, [34, 92, 38, 50, 30, 48, 50, 14, 70, 48, 62, 50, 66, 92], pal.body, pal.line); // robe + hat
    poly(ctx, [40, 48, 60, 48, 58, 58, 42, 58], pal.shade, pal.line); // face shadow
    eyes(ctx, 46, 54, 53, pal.accent);
    // Staff with orb
    ctx.strokeStyle = pal.shade;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(76, 90);
    ctx.lineTo(76, 36);
    ctx.stroke();
    disc(ctx, 76, 30, 7, pal.accent, pal.line);
  },

  // ---- DARK ----
  goblin(ctx, pal) {
    // Hunched imp with club.
    poly(ctx, [36, 92, 32, 60, 38, 46, 34, 40, 40, 30, 56, 28, 64, 38, 60, 48, 64, 60, 58, 92], pal.body, pal.line);
    poly(ctx, [34, 36, 22, 24, 40, 30], pal.shade, pal.line); // ear
    poly(ctx, [62, 34, 76, 24, 60, 40], pal.shade, pal.line); // ear
    eyes(ctx, 44, 56, 38, pal.accent);
    // Club
    ctx.strokeStyle = pal.shade;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(70, 88);
    ctx.lineTo(78, 50);
    ctx.stroke();
    disc(ctx, 80, 44, 9, pal.shade, pal.line);
  },
  manticore(ctx, pal) {
    // Lion body, barbed scorpion tail.
    poly(ctx, [22, 90, 22, 66, 30, 52, 50, 48, 64, 54, 70, 66, 70, 90], pal.body, pal.line);
    disc(ctx, 34, 48, 14, pal.shade, pal.line); // maned head
    disc(ctx, 34, 48, 7, pal.body, pal.line);
    eyes(ctx, 31, 37, 47, pal.accent, 2);
    // Tail arcing over the back
    ctx.strokeStyle = pal.shade;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(68, 70);
    ctx.quadraticCurveTo(92, 50, 78, 28);
    ctx.stroke();
    poly(ctx, [78, 28, 70, 22, 82, 18], pal.accent, pal.line); // sting
  },
  banshee(ctx, pal) {
    // Wailing spirit with trailing shroud.
    ctx.beginPath();
    ctx.moveTo(28, 92);
    ctx.quadraticCurveTo(36, 76, 32, 60);
    ctx.quadraticCurveTo(28, 34, 50, 24);
    ctx.quadraticCurveTo(72, 34, 68, 60);
    ctx.quadraticCurveTo(64, 76, 72, 92);
    ctx.quadraticCurveTo(60, 84, 50, 92);
    ctx.quadraticCurveTo(40, 84, 28, 92);
    ctx.closePath();
    ctx.fillStyle = pal.body;
    ctx.fill();
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 3;
    ctx.stroke();
    eyes(ctx, 43, 57, 44, pal.accent, 4);
    // Open wailing mouth
    ctx.beginPath();
    ctx.ellipse(50, 58, 6, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = pal.shade;
    ctx.fill();
  },
  troll(ctx, pal) {
    // Hulking brute, knuckles down.
    poly(ctx, [18, 92, 18, 60, 28, 44, 36, 40, 34, 28, 48, 20, 64, 26, 64, 40, 76, 50, 82, 92], pal.body, pal.line);
    eyes(ctx, 44, 56, 34, pal.accent);
    poly(ctx, [42, 42, 58, 42, 54, 48, 46, 48], pal.shade, pal.line); // jaw
    // Tusks
    poly(ctx, [44, 44, 40, 36, 47, 42], pal.shade, pal.line);
    poly(ctx, [56, 44, 60, 36, 53, 42], pal.shade, pal.line);
    // Arm line
    ctx.strokeStyle = pal.shade;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(70, 54); ctx.lineTo(74, 80);
    ctx.stroke();
  },
  basilisk(ctx, pal) {
    // Coiled serpent, raised head with deadly gaze.
    ctx.strokeStyle = pal.body;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(24, 86);
    ctx.quadraticCurveTo(60, 92, 70, 74);
    ctx.quadraticCurveTo(78, 58, 52, 58);
    ctx.quadraticCurveTo(32, 58, 40, 42);
    ctx.stroke();
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 2;
    ctx.stroke();
    poly(ctx, [32, 40, 44, 24, 56, 38, 46, 48], pal.body, pal.line); // head
    poly(ctx, [42, 24, 46, 12, 52, 26], pal.shade, pal.line); // crest
    disc(ctx, 44, 34, 3.5, pal.accent); // the eye
    // Gaze rays
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(50, 30); ctx.lineTo(62, 22);
    ctx.moveTo(52, 36); ctx.lineTo(66, 34);
    ctx.stroke();
  },
  shapeshifter(ctx, pal) {
    // Unstable mirrored blob.
    ctx.beginPath();
    ctx.moveTo(50, 90);
    ctx.bezierCurveTo(18, 84, 24, 56, 34, 48);
    ctx.bezierCurveTo(22, 36, 36, 18, 50, 26);
    ctx.bezierCurveTo(64, 14, 80, 34, 66, 48);
    ctx.bezierCurveTo(78, 58, 80, 84, 50, 90);
    ctx.closePath();
    ctx.fillStyle = pal.body;
    ctx.fill();
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Two half-formed faces
    eyes(ctx, 38, 46, 44, pal.accent, 3);
    eyes(ctx, 56, 64, 56, pal.shade, 3);
    ctx.strokeStyle = pal.shade;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(50, 30); ctx.quadraticCurveTo(46, 56, 52, 82);
    ctx.stroke();
  },
  dragon(ctx, pal) {
    // Winged serpent breathing toward the foe.
    poly(ctx, [12, 70, 36, 36, 44, 62], pal.shade, pal.line); // wing
    poly(ctx, [88, 74, 64, 40, 56, 64], pal.shade, pal.line); // wing
    poly(ctx, [34, 92, 38, 64, 34, 50, 46, 38, 62, 40, 70, 50, 62, 60, 66, 92], pal.body, pal.line);
    poly(ctx, [46, 38, 40, 22, 56, 30, 70, 28, 60, 40], pal.body, pal.line); // horned head
    disc(ctx, 54, 33, 3, pal.accent);
    // Flame breath
    poly(ctx, [68, 30, 88, 22, 84, 32, 92, 36, 72, 38], pal.accent, pal.line);
    // Tail
    ctx.strokeStyle = pal.body;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(40, 88);
    ctx.quadraticCurveTo(24, 92, 18, 84);
    ctx.stroke();
  },
  sorceress(ctx, pal) {
    poly(ctx, [32, 92, 40, 52, 34, 46, 44, 26, 56, 26, 66, 46, 60, 52, 68, 92], pal.body, pal.line); // robe
    poly(ctx, [40, 30, 36, 14, 48, 24], pal.shade, pal.line); // swept hair
    poly(ctx, [60, 30, 64, 14, 52, 24], pal.shade, pal.line);
    eyes(ctx, 46, 54, 40, pal.accent);
    // Staff with crescent
    ctx.strokeStyle = pal.shade;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(24, 90);
    ctx.lineTo(24, 36);
    ctx.stroke();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(24, 28, 8, Math.PI * 0.15, Math.PI * 1.85);
    ctx.stroke();
  },
};
