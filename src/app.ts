import type { Cell, GameState, Move, Piece, Side, TurnResult } from './core/types';
import { BOARD_SIZE } from './core/types';
import { STATS } from './core/data';
import { squareShade } from './core/luminance';
import { applyMove, isLegalMove, newGame } from './core/game';
import { legalMoves, movePath, pieceAt } from './core/movement';
import { chooseMove, type Difficulty } from './ai/boardAi';
import { BoardRenderer, shadeColor, type ViewState } from './render/renderer';

type Phase = 'menu' | 'human-turn' | 'animating' | 'ai-turn' | 'game-over';

const SEG_MS = 150; // ground-walk time per square
const AI_THINK_MS = 650;

export class App {
  private state: GameState;
  private renderer: BoardRenderer;
  private view: ViewState;
  private phase: Phase = 'menu';
  private humanSide: Side = 'light';
  private difficulty: Difficulty = 'normal';
  private selected: Piece | null = null;

  private logEl = document.getElementById('log')!;
  private statusEl = document.getElementById('status')!;
  private bannerEl = document.getElementById('turn-banner')!;
  private overlayEl = document.getElementById('overlay')!;
  private dialogEl = document.getElementById('dialog')!;
  private cycleMarkerEl = document.getElementById('cycle-marker')!;
  private cycleTrackEl = document.getElementById('cycle-track')!;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new BoardRenderer(canvas);
    this.state = newGame(Date.now() & 0x7fffffff);
    this.view = {
      shades: this.currentShades(),
      selectedPieceId: null,
      legalTargets: [],
      hoverCell: null,
      overrides: new Map(),
      hidden: new Set(),
      effects: [],
      shakeX: 0,
      shakeY: 0,
    };

    window.addEventListener('resize', () => this.layout());
    canvas.addEventListener('click', (e) => this.onClick(e));
    canvas.addEventListener('mousemove', (e) => this.onHover(e));
    canvas.addEventListener('mouseleave', () => (this.view.hoverCell = null));
    document.getElementById('new-game-btn')!.addEventListener('click', () => this.showMenu());

    this.layout();
    this.paintCycleTrack();
    this.showMenu();
    requestAnimationFrame((t) => this.frame(t));
  }

  // ---------- layout & loop ----------

  private layout(): void {
    const main = document.querySelector('main')!;
    const size = Math.min(main.clientWidth - 280, main.clientHeight) - 16;
    this.renderer.resize(Math.max(360, size));
  }

  private frame(_t: number): void {
    // Lerp displayed square shades toward the true shades (cycle animation).
    const target = this.currentShades();
    for (let x = 0; x < BOARD_SIZE; x++) {
      for (let y = 0; y < BOARD_SIZE; y++) {
        const cur = this.view.shades[x][y];
        this.view.shades[x][y] = cur + (target[x][y] - cur) * 0.12;
      }
    }
    this.renderer.draw(this.state, this.view);
    requestAnimationFrame((t) => this.frame(t));
  }

  private currentShades(): number[][] {
    const s: number[][] = [];
    for (let x = 0; x < BOARD_SIZE; x++) {
      s.push([]);
      for (let y = 0; y < BOARD_SIZE; y++) s[x].push(squareShade(this.state, { x, y }));
    }
    return s;
  }

  // ---------- menu / game lifecycle ----------

  private showMenu(): void {
    this.phase = 'menu';
    this.overlayEl.classList.remove('hidden');
    this.dialogEl.innerHTML = `
      <h2>Archon — The Light and the Dark</h2>
      <p>Board milestone: battles are auto-resolved from piece stats and the
         luminosity cycle until the real-time arena arrives.</p>
      <div class="row"><span>Play as</span>
        <button data-side="light" class="primary">Light</button>
        <button data-side="dark">Dark</button>
      </div>
      <div class="row"><span>AI difficulty</span>
        <select id="difficulty">
          <option value="easy">Easy</option>
          <option value="normal" selected>Normal</option>
          <option value="hard">Hard</option>
        </select>
      </div>`;
    this.dialogEl.querySelectorAll<HTMLButtonElement>('button[data-side]').forEach((b) =>
      b.addEventListener('click', () => {
        const diff = (this.dialogEl.querySelector('#difficulty') as HTMLSelectElement).value as Difficulty;
        this.startGame(b.dataset.side as Side, diff);
      }),
    );
  }

  private startGame(side: Side, difficulty: Difficulty): void {
    this.humanSide = side;
    this.difficulty = difficulty;
    this.state = newGame(Date.now() & 0x7fffffff);
    this.view.shades = this.currentShades();
    this.view.overrides.clear();
    this.view.hidden.clear();
    this.view.effects = [];
    this.selected = null;
    this.logEl.innerHTML = '';
    this.overlayEl.classList.add('hidden');
    this.log(`New game — you play ${side === 'light' ? 'Light' : 'Dark'} (${difficulty} AI).`);
    this.refreshHud();
    this.nextTurn();
  }

  private nextTurn(): void {
    if (this.state.winner) {
      this.gameOver();
      return;
    }
    if (this.state.turn === this.humanSide) {
      this.phase = 'human-turn';
    } else {
      this.phase = 'ai-turn';
      window.setTimeout(() => this.aiMove(), AI_THINK_MS);
    }
    this.refreshHud();
  }

  private gameOver(): void {
    this.phase = 'game-over';
    this.refreshHud();
    const w = this.state.winner!;
    const headline =
      w === 'draw' ? 'Mutual destruction — a draw.'
      : w === this.humanSide ? 'Victory!'
      : 'Defeat.';
    const detail = w === 'draw' ? '' : `${w === 'light' ? 'Light' : 'Dark'} prevails.`;
    this.log(`<b>${headline}</b> ${detail}`);
    this.overlayEl.classList.remove('hidden');
    this.dialogEl.innerHTML = `
      <h2>${headline}</h2>
      <p>${detail}</p>
      <div class="row"><button class="primary" id="again">Play again</button></div>`;
    this.dialogEl.querySelector('#again')!.addEventListener('click', () => this.showMenu());
  }

  // ---------- input ----------

  private canvasCell(e: MouseEvent): Cell | null {
    const rect = this.renderer.canvas.getBoundingClientRect();
    return this.renderer.cellAtPixel(e.clientX - rect.left, e.clientY - rect.top);
  }

  private onHover(e: MouseEvent): void {
    this.view.hoverCell = this.canvasCell(e);
    const cell = this.view.hoverCell;
    const piece = cell ? pieceAt(this.state, cell) : undefined;
    this.refreshHud(piece);
  }

  private onClick(e: MouseEvent): void {
    if (this.phase !== 'human-turn') return;
    const cell = this.canvasCell(e);
    if (!cell) return;

    const clicked = pieceAt(this.state, cell);
    if (this.selected) {
      const move: Move = { pieceId: this.selected.id, to: cell };
      if (isLegalMove(this.state, move)) {
        this.deselect();
        void this.playMove(move);
        return;
      }
    }
    if (clicked && clicked.side === this.humanSide) {
      this.selected = clicked;
      this.view.selectedPieceId = clicked.id;
      this.view.legalTargets = legalMoves(this.state, clicked);
    } else {
      this.deselect();
    }
  }

  private deselect(): void {
    this.selected = null;
    this.view.selectedPieceId = null;
    this.view.legalTargets = [];
  }

  private aiMove(): void {
    const move = chooseMove(this.state, this.difficulty);
    if (!move) {
      this.nextTurn();
      return;
    }
    void this.playMove(move);
  }

  // ---------- move execution & animation ----------

  private async playMove(move: Move): Promise<void> {
    this.phase = 'animating';
    const piece = this.state.pieces.find((p) => p.id === move.pieceId)!;
    const path = movePath(this.state, piece, move.to);
    const defender = pieceAt(this.state, move.to);

    await this.animateMovement(piece, path);

    const result = applyMove(this.state, move);
    this.describeMove(piece, result, defender);

    if (result.combat && defender) {
      await this.animateCombat(piece, defender, move.to, result);
    }
    this.view.overrides.clear();
    this.refreshHud();
    this.nextTurn();
  }

  private describeMove(piece: Piece, result: TurnResult, defender?: Piece): void {
    const who = `${cap(piece.side)} ${STATS[piece.kind].name}`;
    if (!result.combat || !defender) {
      this.log(`${who} moves ${coord(result.from)} → ${coord(result.move.to)}.`);
      return;
    }
    const foe = `${cap(defender.side)} ${STATS[defender.kind].name}`;
    const at = coord(result.move.to);
    if (result.combat.winner === 'attacker') {
      this.log(`⚔️ Battle at ${at}: <b>${who}</b> destroys ${foe} (${result.combat.attackerHpAfter} HP left).`);
    } else if (result.combat.winner === 'defender') {
      this.log(`⚔️ Battle at ${at}: <b>${foe}</b> destroys ${who} (${result.combat.defenderHpAfter} HP left).`);
    } else {
      this.log(`⚔️ Battle at ${at}: ${who} and ${foe} destroy each other!`);
    }
  }

  private animateMovement(piece: Piece, path: Cell[]): Promise<void> {
    const moveType = STATS[piece.kind].moveType;
    if (moveType === 'teleport') return this.animateTeleport(piece, path[0], path[path.length - 1]);
    if (moveType === 'fly') return this.animateFlight(piece, path[0], path[path.length - 1]);
    return this.animateWalk(piece, path);
  }

  private async animateWalk(piece: Piece, path: Cell[]): Promise<void> {
    for (let i = 0; i < path.length - 1; i++) {
      const a = this.renderer.cellCenter(path[i]);
      const b = this.renderer.cellCenter(path[i + 1]);
      await this.tween(SEG_MS, (t) => {
        const e = easeInOut(t);
        // A small hop within each step.
        const hop = Math.sin(t * Math.PI) * this.renderer.cellSize * 0.08;
        this.view.overrides.set(piece.id, {
          px: a.x + (b.x - a.x) * e,
          py: a.y + (b.y - a.y) * e - hop,
          alpha: 1,
          scale: 1,
        });
      });
    }
  }

  private async animateFlight(piece: Piece, from: Cell, to: Cell): Promise<void> {
    const a = this.renderer.cellCenter(from);
    const b = this.renderer.cellCenter(to);
    const dist = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
    const dur = Math.max(380, dist * 110);
    const lift = this.renderer.cellSize * (0.5 + dist * 0.12);
    await this.tween(dur, (t) => {
      const e = easeInOut(t);
      const arc = Math.sin(t * Math.PI);
      this.view.overrides.set(piece.id, {
        px: a.x + (b.x - a.x) * e,
        py: a.y + (b.y - a.y) * e - arc * lift,
        alpha: 1,
        scale: 1 + arc * 0.35, // rises toward the camera
      });
    });
  }

  private async animateTeleport(piece: Piece, from: Cell, to: Cell): Promise<void> {
    const a = this.renderer.cellCenter(from);
    const b = this.renderer.cellCenter(to);
    const color = piece.side === 'light' ? '#9fd8ff' : '#c89bff';
    this.addEffect('ring', from, color, 420);
    await this.tween(260, (t) => {
      this.view.overrides.set(piece.id, { px: a.x, py: a.y, alpha: 1 - t, scale: 1 - t * 0.4 });
    });
    this.addEffect('ring', to, color, 420);
    await this.tween(260, (t) => {
      this.view.overrides.set(piece.id, { px: b.x, py: b.y, alpha: t, scale: 0.6 + t * 0.4 });
    });
  }

  private async animateCombat(attacker: Piece, defender: Piece, at: Cell, result: TurnResult): Promise<void> {
    const combat = result.combat!;
    const center = this.renderer.cellCenter(at);
    const shadeCol = shadeColor(combat.shade);

    // Clash: alternating flashes, slashes and shake on the contested square.
    const flashes = 5;
    for (let i = 0; i < flashes; i++) {
      this.addEffect('flash', at, i % 2 === 0 ? '#ffffff' : shadeCol, 130);
      this.addEffect('slash', at, i % 2 === 0 ? '#ffd66e' : '#ff6e6e', 160);
      await this.tween(130, (t) => {
        const amp = 5 * (1 - (i + t) / flashes);
        this.view.shakeX = (Math.random() - 0.5) * amp;
        this.view.shakeY = (Math.random() - 0.5) * amp;
      });
    }
    this.view.shakeX = 0;
    this.view.shakeY = 0;

    // Loser(s) dissolve.
    const losers: Piece[] =
      combat.winner === 'attacker' ? [defender]
      : combat.winner === 'defender' ? [attacker]
      : [attacker, defender];
    await this.tween(450, (t) => {
      for (const l of losers) {
        this.view.overrides.set(l.id, {
          px: center.x,
          py: center.y - t * this.renderer.cellSize * 0.3,
          alpha: 1 - t,
          scale: 1 + t * 0.5,
        });
      }
    });
    for (const l of losers) this.view.overrides.delete(l.id);
  }

  /** Drive a tween from the RAF clock; resolves when done. */
  private tween(ms: number, onUpdate: (t: number) => void): Promise<void> {
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / ms);
        onUpdate(t);
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  private addEffect(kind: 'flash' | 'ring' | 'slash', cell: Cell, color: string, ms: number): void {
    const effect = { kind, cell, t: 0, color };
    this.view.effects.push(effect);
    void this.tween(ms, (t) => (effect.t = t)).then(() => {
      this.view.effects = this.view.effects.filter((e) => e !== effect);
    });
  }

  // ---------- HUD ----------

  private paintCycleTrack(): void {
    const stops: string[] = [];
    for (let i = 0; i <= 6; i++) stops.push(shadeColor(i / 6));
    this.cycleTrackEl.style.background = `linear-gradient(to right, ${stops.join(',')})`;
  }

  private refreshHud(hoverPiece?: Piece): void {
    const s = this.state;
    this.cycleMarkerEl.style.left = `${(s.cyclePhase / 6) * 100}%`;
    this.cycleMarkerEl.textContent = s.cycleDir > 0 ? '▶' : '◀';

    if (this.phase === 'menu') {
      this.bannerEl.textContent = '';
    } else if (this.phase === 'game-over') {
      this.bannerEl.textContent = 'Game over';
    } else {
      const yours = s.turn === this.humanSide;
      this.bannerEl.textContent = `Turn ${s.turnNumber} — ${cap(s.turn)} ${yours ? '(you)' : '(AI)'}`;
      this.bannerEl.className = s.turn;
    }

    const roster = (side: Side) => {
      const alive = s.pieces.filter((p) => p.alive && p.side === side);
      const dead = s.pieces.filter((p) => !p.alive && p.side === side);
      return `<div class="roster ${side}">
        <h3>${cap(side)} — ${alive.length} left</h3>
        <div class="dead">${dead.length ? 'Fallen: ' + dead.map((p) => STATS[p.kind].name).join(', ') : ''}</div>
      </div>`;
    };
    const hover = hoverPiece
      ? `<div class="hover-info"><b>${cap(hoverPiece.side)} ${STATS[hoverPiece.kind].name}</b>
         — HP ${hoverPiece.hp}/${STATS[hoverPiece.kind].maxHp},
         ${STATS[hoverPiece.kind].moveType} ${STATS[hoverPiece.kind].moveRange}</div>`
      : '<div class="hover-info"></div>';
    this.statusEl.innerHTML = roster('light') + roster('dark') + hover;
  }

  private log(html: string): void {
    const div = document.createElement('div');
    div.className = 'entry';
    div.innerHTML = html;
    this.logEl.prepend(div);
    while (this.logEl.children.length > 60) this.logEl.lastChild!.remove();
  }
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function cap(s: string): string {
  return s[0].toUpperCase() + s.slice(1);
}

function coord(c: Cell): string {
  return `${'ABCDEFGHI'[c.x]}${c.y + 1}`;
}
