import type { Cell, GameState, Piece } from '../core/types';
import { BOARD_SIZE, POWER_POINTS, sameCell } from '../core/types';
import { STATS, squareKind } from '../core/data';
import { pieceSprite } from './sprites';

/** Per-piece visual override while animating (pixel-space center). */
export interface PieceVisual {
  px: number;
  py: number;
  alpha: number;
  scale: number;
}

export interface Effect {
  kind: 'flash' | 'ring' | 'slash';
  cell: Cell;
  /** 0..1 progress */
  t: number;
  color: string;
}

export interface ViewState {
  /** Displayed shade per square (lerped toward the true shade). */
  shades: number[][];
  selectedPieceId: number | null;
  legalTargets: Cell[];
  hoverCell: Cell | null;
  overrides: Map<number, PieceVisual>;
  hidden: Set<number>;
  effects: Effect[];
  shakeX: number;
  shakeY: number;
}

const SQUARE_LIGHT = { r: 232, g: 222, b: 192 };
const SQUARE_DARK = { r: 38, g: 32, b: 54 };

export function shadeColor(shade: number): string {
  const r = Math.round(SQUARE_LIGHT.r + (SQUARE_DARK.r - SQUARE_LIGHT.r) * shade);
  const g = Math.round(SQUARE_LIGHT.g + (SQUARE_DARK.g - SQUARE_LIGHT.g) * shade);
  const b = Math.round(SQUARE_LIGHT.b + (SQUARE_DARK.b - SQUARE_LIGHT.b) * shade);
  return `rgb(${r},${g},${b})`;
}

export class BoardRenderer {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  cellSize = 64;
  origin = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  resize(cssSize: number): void {
    const dpr = window.devicePixelRatio || 1;
    this.canvas.style.width = `${cssSize}px`;
    this.canvas.style.height = `${cssSize}px`;
    this.canvas.width = Math.round(cssSize * dpr);
    this.canvas.height = Math.round(cssSize * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const margin = 10;
    this.cellSize = (cssSize - margin * 2) / BOARD_SIZE;
    this.origin = { x: margin, y: margin };
  }

  cellCenter(c: Cell): { x: number; y: number } {
    return {
      x: this.origin.x + (c.x + 0.5) * this.cellSize,
      y: this.origin.y + (c.y + 0.5) * this.cellSize,
    };
  }

  cellAtPixel(px: number, py: number): Cell | null {
    const x = Math.floor((px - this.origin.x) / this.cellSize);
    const y = Math.floor((py - this.origin.y) / this.cellSize);
    if (x < 0 || x >= BOARD_SIZE || y < 0 || y >= BOARD_SIZE) return null;
    return { x, y };
  }

  draw(state: GameState, view: ViewState): void {
    const { ctx, cellSize } = this;
    const cssSize = this.canvas.width / (window.devicePixelRatio || 1);
    ctx.save();
    ctx.clearRect(0, 0, cssSize, cssSize);
    ctx.translate(view.shakeX, view.shakeY);

    // Frame
    ctx.fillStyle = '#0d0b14';
    ctx.fillRect(0, 0, cssSize, cssSize);

    for (let x = 0; x < BOARD_SIZE; x++) {
      for (let y = 0; y < BOARD_SIZE; y++) {
        const cell = { x, y };
        const px = this.origin.x + x * cellSize;
        const py = this.origin.y + y * cellSize;
        ctx.fillStyle = shadeColor(view.shades[x][y]);
        ctx.fillRect(px, py, cellSize - 1, cellSize - 1);

        if (squareKind(cell) === 'lumina') {
          // Subtle inner glow marks flux squares.
          ctx.strokeStyle = 'rgba(150,140,255,0.25)';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 3, py + 3, cellSize - 7, cellSize - 7);
        }
        if (POWER_POINTS.some((p) => sameCell(p, cell))) {
          const c = this.cellCenter(cell);
          ctx.strokeStyle = 'rgba(255,215,90,0.9)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(c.x, c.y, cellSize * 0.38, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,215,90,0.45)';
          ctx.beginPath();
          ctx.arc(c.x, c.y, cellSize * 0.3, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // Legal target hints
    for (const t of view.legalTargets) {
      const c = this.cellCenter(t);
      ctx.fillStyle = 'rgba(110,200,140,0.5)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, cellSize * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hover highlight
    if (view.hoverCell) {
      const px = this.origin.x + view.hoverCell.x * cellSize;
      const py = this.origin.y + view.hoverCell.y * cellSize;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 1, py + 1, cellSize - 3, cellSize - 3);
    }

    // Pieces
    const spriteSize = cellSize * 0.82;
    for (const piece of state.pieces) {
      // Dead pieces are drawn only while an animation override exists
      // (the "ghost" fading out after a lost battle).
      if (view.hidden.has(piece.id)) continue;
      if (!piece.alive && !view.overrides.has(piece.id)) continue;
      const o = view.overrides.get(piece.id);
      const center = o ? { x: o.px, y: o.py } : this.cellCenter(piece.pos);
      const alpha = o?.alpha ?? 1;
      const scale = o?.scale ?? 1;
      this.drawPiece(piece, center.x, center.y, spriteSize * scale, alpha,
        piece.id === view.selectedPieceId);
    }

    // Effects on top
    for (const e of view.effects) {
      const c = this.cellCenter(e.cell);
      if (e.kind === 'flash') {
        ctx.fillStyle = e.color;
        ctx.globalAlpha = 0.7 * (1 - e.t);
        ctx.fillRect(
          this.origin.x + e.cell.x * cellSize,
          this.origin.y + e.cell.y * cellSize,
          cellSize - 1,
          cellSize - 1,
        );
        ctx.globalAlpha = 1;
      } else if (e.kind === 'ring') {
        ctx.strokeStyle = e.color;
        ctx.globalAlpha = 1 - e.t;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(c.x, c.y, cellSize * (0.15 + 0.45 * e.t), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (e.kind === 'slash') {
        ctx.strokeStyle = e.color;
        ctx.globalAlpha = 1 - e.t;
        ctx.lineWidth = 4;
        const r = cellSize * 0.4;
        ctx.beginPath();
        ctx.moveTo(c.x - r, c.y + r * (1 - 2 * e.t));
        ctx.lineTo(c.x + r, c.y - r * (1 - 2 * e.t));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    ctx.restore();
  }

  private drawPiece(piece: Piece, cx: number, cy: number, size: number, alpha: number, selected: boolean): void {
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = alpha;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + size * 0.42, size * 0.32, size * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Contrast rim so pieces stay readable on squares of their own color;
    // stronger glow when selected.
    if (selected) {
      ctx.shadowColor = piece.side === 'light' ? '#ffe27a' : '#c8a8ff';
      ctx.shadowBlur = 18;
    } else {
      ctx.shadowColor = piece.side === 'light' ? 'rgba(20,12,4,0.85)' : 'rgba(196,176,238,0.7)';
      ctx.shadowBlur = 7;
    }
    const sprite = pieceSprite(piece.kind, piece.side, Math.round(size * (window.devicePixelRatio || 1)));
    ctx.drawImage(sprite, cx - size / 2, cy - size / 2, size, size);
    ctx.shadowBlur = 0;

    // HP bar (only when wounded)
    const max = STATS[piece.kind].maxHp;
    if (piece.alive && piece.hp < max) {
      const w = size * 0.7;
      const h = 4;
      const bx = cx - w / 2;
      const by = cy - size * 0.55;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
      const frac = piece.hp / max;
      ctx.fillStyle = frac > 0.5 ? '#6fce6f' : frac > 0.25 ? '#e0c84f' : '#e06550';
      ctx.fillRect(bx, by, w * frac, h);
    }
    ctx.restore();
  }
}
