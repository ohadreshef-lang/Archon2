# Archon

A web-based clone of **Archon: The Light and the Dark** (1983) — TypeScript + HTML5 Canvas.
Full design in [SPEC.md](SPEC.md).

## Status: board milestone

Playable single-player vs AI at the board level:

- 9×9 board with fixed light/dark squares and cycling **lumina** squares
- Full 18-piece rosters with ground / fly / teleport movement
- **Luminosity cycle** advancing every turn (indicator in the top bar)
- Five **power points** (faster healing; spell immunity reserved for the spell milestone)
- Animated movement: ground pieces walk square-by-square, fliers arc over the
  board, spellcasters teleport with a fade
- Battles, injuries that persist, and per-turn healing
- Win by occupying all five power points or annihilating the enemy
- AI opponent with three difficulty levels

**Not yet implemented** (see SPEC roadmap): the real-time combat **arena**
(battles are currently auto-resolved from the piece stat tables, luminance
bonus included), the seven **spells**, and **online multiplayer**.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
```

## Develop

```bash
npm test         # core rules unit tests (vitest)
npm run build    # type-check + production build
npx tsx scripts/render-check.ts   # headless render + AI self-play smoke test
```

## Deploy (GitHub Pages)

The board game is a fully static site, deployed via GitHub Actions
([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)).

**One-time setup:** in the repo, go to **Settings → Pages → Build and
deployment → Source** and select **GitHub Actions**.

After that:

- Pushes to `main` build, test, and publish automatically to
  `https://ohadreshef-lang.github.io/Archon2/`.
- To deploy a feature branch before merging, run the **Deploy to GitHub
  Pages** workflow manually from the **Actions** tab (it accepts any branch).

The production build uses **relative** asset paths (`base: './'` in
[`vite.config.ts`](vite.config.ts)), so it works from any sub-path — a GitHub
Pages project site (`/Archon2/`), any capitalization of the repo name, or a
root-domain host like Vercel/Netlify — with no per-host config. Override with
the `BASE_PATH` env var only if you need an absolute base.

> Note: online multiplayer (a later milestone) needs a persistent WebSocket
> server, which GitHub Pages cannot host — the static client will stay here
> and the server will run on a separate host (Render/Fly/Railway).

## Play

- Click one of your pieces → legal destinations show as green dots.
- Click a destination to move; landing on an enemy resolves a battle.
- Hover any piece to see its HP and movement in the sidebar.
- Standing on a gold-ringed power point heals 3 HP/turn instead of 1.
- Lumina squares shift with the cycle bar up top — fight on your color.
