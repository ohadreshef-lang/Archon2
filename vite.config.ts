import { defineConfig } from 'vite';

// GitHub Pages serves this project from https://<user>.github.io/Archon2/,
// so production assets must be referenced under that sub-path. Local dev
// (`npm run dev`) keeps the root base. Override with BASE_PATH if the repo
// is renamed or deployed elsewhere (e.g. a user/org root site or Vercel).
const base = process.env.BASE_PATH ?? (process.env.NODE_ENV === 'production' ? '/Archon2/' : '/');

export default defineConfig({
  base,
});
