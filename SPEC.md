# Archon — Game Specification

A faithful web-based clone of **Archon: The Light and the Dark** (Free Fall Associates, published by Electronic Arts, 1983), built with TypeScript and HTML5 Canvas.

## 1. Overview

Archon is a hybrid of board strategy and real-time action. Two sides — **Light** and **Dark** — maneuver mythological creatures on a 9×9 board, as in chess. But landing on an enemy-occupied square does not capture it: the game switches to a full-screen **combat arena** where the two pieces fight a real-time duel to the death. The winner takes the square.

### Goals

- Reproduce the original's rules, rosters, spells, and luminosity cycle faithfully, with modernized graphics, audio, and controls.
- **Platform:** modern browsers (desktop-first), TypeScript + HTML5 Canvas 2D, no game engine.
- **Game modes:**
  - **Single-player vs AI** (player picks side; selectable difficulty)
  - **Online multiplayer** (two players over the network)
  - Local hotseat exists as a development/debug scaffold only; it is not a shipped menu option.

### Non-goals

- Mobile/touch-first UI (keyboard and gamepad are primary; pointer support is best-effort).
- Archon II: Adept mechanics (different game).
- Spectating, ranked matchmaking, or persistent accounts in v1.

## 2. Game Rules

### 2.1 The Board

- **9×9 grid** of squares. Each square is one of:
  - **Permanently light** (white)
  - **Permanently dark** (black)
  - **Lumina (cycling)** — cycles through 7 shades from white to black and back
- The **luminosity cycle** advances one step after each player's turn, sweeping light → dark → light continuously. A side-bar indicator shows the current phase and direction.
- **Five power points:** the center square (E5) and the middle square of each board edge (A5, I5, E1, E9). The two edge-middle squares on the left and right are the Wizard's and Sorceress's starting squares.
  - A piece occupying a power point **heals faster** (see §2.5) and is **immune to all spells**.

#### Initial setup (Light on the left, Dark on the right; mirrored)

| Light column A (back row) | Light column B (front row) | Dark column H (front row) | Dark column I (back row) |
|---|---|---|---|
| Valkyrie | Knight ×7 (B2–B8... see note) | Goblin ×7 | Banshee |
| Archer | | | Manticore |
| Golem | | | Troll |
| Unicorn | | | Basilisk |
| **Wizard** (A5, power point) | | | **Sorceress** (I5, power point) |
| Unicorn | | | Basilisk |
| Golem | | | Troll |
| Archer | | | Manticore |
| Valkyrie | | | Banshee |

Note: the front row holds 7 Knights/Goblins on rows 2–8; the Djinni and Phoenix replace the Knights at B4/B6 positions in the original layout — final coordinates verified against the original during implementation, mirrored for Dark (Shapeshifter and Dragon at H4/H6).

### 2.2 Pieces

18 pieces per side. Rosters are mirrored: each Light piece has a Dark counterpart with the same role but a distinct look and attack flavor. Stats below approximate the original and are the **baseline tuning table** (HP = lifespan; damage per hit; reload = seconds between attacks; speed = arena movement, relative 1–5; proj = projectile travel speed, relative 1–5, "—" for melee/aura attacks).

#### Movement types

- **Ground (N):** moves up to N squares orthogonally/diagonally along a path; blocked by occupied squares.
- **Fly (N):** moves up to N squares in any path; passes freely over occupied squares; may land only on empty or enemy squares.
- **Teleport (N):** instantly moves to any square within N; never blocked.

#### Light roster

| Piece | Count | Move | Arena attack | HP | Dmg | Reload | Speed | Proj |
|---|---|---|---|---|---|---|---|---|
| Knight | 7 | Ground 3 | Sword (melee lunge) | 5 | 5 | fast | 4 | — |
| Archer | 2 | Ground 3 | Arrow (straight projectile) | 5 | 5 | medium | 3 | 4 |
| Valkyrie | 2 | Fly 3 | Magic spear (projectile) | 8 | 7 | medium | 3 | 3 |
| Golem | 2 | Ground 3 | Boulder (slow, heavy projectile) | 15 | 10 | very slow | 2 | 2 |
| Unicorn | 2 | Ground 4 | Energy bolt (fast projectile) | 9 | 7 | medium | 4 | 5 |
| Djinni | 1 | Fly 4 | Whirlwind (large projectile) | 15 | 6 | medium | 4 | 3 |
| Phoenix | 1 | Fly 5 | Fire burst (AoE around self; invulnerable during burst) | 12 | 8 | slow | 4 | — |
| Wizard | 1 | Teleport 3 | Fireball (fast projectile) — **spellcaster** | 10 | 10 | slow | 3 | 4 |

#### Dark roster

| Piece | Count | Move | Arena attack | HP | Dmg | Reload | Speed | Proj |
|---|---|---|---|---|---|---|---|---|
| Goblin | 7 | Ground 3 | Club (melee lunge) | 5 | 5 | fast | 4 | — |
| Manticore | 2 | Ground 3 | Tail spikes (3-shot spread) | 8 | 4 | medium | 3 | 3 |
| Banshee | 2 | Fly 3 | Scream (damage aura around self, drains while overlapping) | 8 | 1/tick | continuous | 3 | — |
| Troll | 2 | Ground 3 | Boulder (slow, heavy projectile) | 14 | 10 | very slow | 2 | 2 |
| Basilisk | 2 | Ground 3 | Eye beam (very fast projectile) | 6 | 9 | medium | 4 | 5 |
| Shapeshifter | 1 | Fly 5 | **Copies the opposing piece's form and stats** at combat start (always an even match on paper) | — | — | — | — | — |
| Dragon | 1 | Fly 4 | Fire breath (large, fast projectile) | 17 | 11 | slow | 3 | 4 |
| Sorceress | 1 | Teleport 3 | Lightning bolt (fast projectile) — **spellcaster** | 10 | 10 | slow | 3 | 4 |

#### Elementals (spell-summoned only, fight one battle then vanish)

| Elemental | Attack | HP | Dmg | Speed | Proj |
|---|---|---|---|---|---|
| Air | Tornado projectile | 12 | 5 | 5 | 4 |
| Earth | Boulder | 17 | 9 | 2 | 2 |
| Fire | Fireball | 10 | 7 | 4 | 4 |
| Water | Ice ball | 14 | 6 | 3 | 3 |

Elementals are unaffected by square luminance.

### 2.3 Turn structure

1. Light moves first. On each turn the player either **moves one piece** or (spellcaster only) **casts one spell**.
2. Moving onto an enemy-occupied square starts **arena combat** (§2.5).
3. After the turn resolves, the luminosity cycle advances one step and win conditions are checked (§2.6).
4. If a player has no legal move, the turn is forfeited (matching original behavior).

### 2.4 Spells

The Wizard (Light) and Sorceress (Dark) each know the same **seven spells**. Casting replaces the caster's move for that turn, and **each spell may be cast only once per game per side**. Pieces standing on power points cannot be targeted. A "cease conjuring" option cancels out of the spell menu without spending the turn.

| Spell | Effect |
|---|---|
| **Teleport** | Move any friendly piece to any empty square, or onto an enemy piece (starts combat), ignoring movement rules. |
| **Heal** | Fully restore one friendly piece's HP. |
| **Shift Time** | Reverse the direction of the luminosity cycle (or jump it to the opposite extreme — match original behavior). |
| **Exchange** | Swap the board positions of any two pieces (any allegiance). |
| **Summon Elemental** | Summon a random elemental (Air/Earth/Fire/Water) to attack any enemy piece. The elemental fights one arena battle, then vanishes win or lose. |
| **Revive** | Return one of your destroyed pieces to play on an empty square adjacent to the caster. Unavailable if no piece is dead or no adjacent square is free. |
| **Imprison** | Freeze one enemy piece on its square. It cannot move until the luminosity cycle reaches its side's full-strength extreme (full dark frees a Dark piece, full light a Light piece). |

Casting weakens neither caster nor target; the cost is the one-shot use and the tempo.

### 2.5 Arena combat

Triggered when a piece moves (or is teleported/summoned) onto an enemy square.

- **Arena:** a single full-screen field with the same shade as the contested board square. Both pieces spawn at opposite sides and fight in real time until one (or both) dies.
- **Luminance advantage:** the piece matching the square's current shade gets bonus max HP for the fight — up to roughly +50% of base HP at the extreme of the cycle, scaled by shade. On a neutral mid-shade square, no bonus. Elementals never get or suffer luminance modifiers.
- **Barriers:** several obstacle strips in the arena block movement and projectiles. Each barrier pulses through its own luminosity cycle; when its shade matches the background it becomes intangible for a few seconds.
- **Attacks:** each attack has a wind-up and a reload (a sword swings fast; a boulder takes ~2 seconds to launch). Melee pieces must close distance; AoE pieces (Phoenix, Banshee) trigger their effect centered on themselves.
- **Injuries persist:** the winner returns to the board with whatever HP it has left. Pieces heal a small amount each board turn — faster on power points (full heal rate ×~3).
- **Mutual destruction** is possible; both pieces die and the square is left empty.
- **Stalemate guard:** if no damage is dealt for a long interval, both pieces' HP slowly decays to force a conclusion (anti-camping, mirrors the original's pressure toward action).

### 2.6 Win conditions

Checked after every turn, in this order:

1. **Power points:** a side occupying **all five** power points simultaneously wins.
2. **Annihilation:** a side with no pieces remaining loses.
3. **Imprisonment:** if a side's only remaining piece is imprisoned, that side loses.
4. **Draw:** if both sides are simultaneously eliminated (final battle is mutual destruction), the game is a draw.

## 3. Architecture

```
src/
  core/        # deterministic, render-free game logic
    board/     #   board state, moves, luminosity cycle, spells, win checks
    arena/     #   fixed-timestep combat sim: entities, projectiles, barriers, collisions
    data/      #   piece/elemental stat tables (the tuning tables from §2.2)
  ai/          # board AI (search + evaluation) and arena AI (behavior controllers)
  render/      # Canvas renderers for board, arena, menus, HUD
  input/       # keyboard / gamepad / pointer abstraction → logical intents
  net/         # client networking (WebSocket), protocol types shared with server
  app/         # scene management: title → mode select → board ⇄ arena → result
server/        # Node.js WebSocket relay/authority for online play
```

Principles:

- **`core/` is deterministic and pure** — given the same inputs and seed it always produces the same state. No rendering, no wall-clock time, no `Math.random()` (seeded PRNG only). This single property enables AI lookahead, replays, and networked play without parallel implementations.
- **Arena runs on a fixed timestep** (60 Hz simulation, rendering interpolated) so the simulation is frame-rate independent and network-synchronizable.
- **Renderer and input are thin**: input produces logical intents (`move up`, `fire`, `select square`); the renderer draws from state snapshots.

## 4. AI Opponent

### Board AI

- Heuristic search (minimax with alpha-beta, depth 2–3) over board moves and spells.
- Evaluation terms: material (piece values), power-point control, luminance forecast (favorable shades at likely battle squares over the next few turns), piece safety, spell economy.
- **Matchup table:** a precomputed win-probability matrix for every piece-vs-piece pairing at each shade bucket (seeded from arena AI self-play). Captures use the matchup probability rather than assuming a clean capture, which is the heart of Archon strategy.

### Arena AI

- Behavior controller per piece archetype: **melee** (close and swing, retreat while reloading), **projectile** (keep range, strafe, lead the target's velocity), **AoE** (force overlap), **heavy** (line up high-value slow shots, use barriers).
- Shared sub-behaviors: dodge incoming projectiles, exploit barrier phasing, corner avoidance.
- **Difficulty levels** scale reaction time, aim error, and dodge probability (board search depth scales too).

## 5. Online Multiplayer

- **Topology:** lightweight Node.js server, WebSockets. Server is authoritative for the board phase and the match lifecycle.
- **Board phase:** trivially turn-based — client sends a move/spell, server validates against `core/board`, broadcasts the new state.
- **Arena phase:** deterministic lockstep using the shared `core/arena` sim. Both clients exchange input frames via the server; each frame advances only when both inputs are present. Input delay of 2–3 frames hides typical latency; a latency indicator is shown. (Rollback is a possible v2 upgrade; lockstep is acceptable for a 1v1 duel at these speeds.)
- **Matchmaking:** v1 is invite-by-room-code only.
- **Disconnects:** a grace window for reconnection (server retains match state); failing that, the disconnected side forfeits.
- **Integrity:** server validates board moves; arena results are recomputed server-side from the recorded input streams (cheap, since the sim is deterministic).

## 6. Presentation

- Pixel-art-inspired but high-resolution sprites; distinct silhouettes per piece; light/dark palette theming.
- Board screen: 9×9 grid, luminosity indicator bar, captured-piece trays, spell menu, current-turn banner.
- Arena screen: full-screen field, HP bars styled as the original's shrinking color bars, barrier phase shimmer.
- Audio: move/select ticks, per-attack sounds, battle music sting, win/lose fanfares.
- Controls: keyboard (arrows/WASD + action key) and gamepad; pointer for board selection and menus.

## 7. Implementation Roadmap

1. **Board core** — grid, setup, movement rules, luminosity cycle, turn loop; debug Canvas renderer. Hotseat input.
2. **Arena core** — fixed-timestep sim with Knight, Archer, Golem vs Goblin, Manticore, Troll; barriers; luminance HP bonus; injuries persist.
3. **Full rules** — complete both rosters (incl. Phoenix burst, Banshee aura, Shapeshifter copy), all seven spells, elementals, power points, win conditions. Playable hotseat game.
4. **AI** — arena behavior controllers, self-play to build the matchup table, board search, difficulty levels. Ships single-player mode.
5. **Online** — server, lockstep arena netcode, room codes, reconnect/forfeit. Ships online mode.
6. **Polish** — final art, audio, menus, balance pass against the §2.2 tuning tables.

## 8. References

- [Archon: The Light and the Dark — Wikipedia](https://en.wikipedia.org/wiki/Archon:_The_Light_and_the_Dark)
- [Archon: The Light and the Dark (1983) — MobyGames](https://www.mobygames.com/game/73/archon-the-light-and-the-dark/)
- [Original EA manual (PDF) — Museum of Computer Adventure Game History](https://mocagh.org/ea/supapak-archon-manual.pdf)
- [The Secrets of Archon — Vintage Computing & Gaming](https://www.vintagecomputing.com/index.php/archives/44/the-secrets-of-archon)
- [Archon — TV Tropes](https://tvtropes.org/pmwiki/pmwiki.php/VideoGame/Archon)
- [Archon: The Light and the Dark — C64 docs, Lemon64](https://www.lemon64.com/doc/archon/1)
