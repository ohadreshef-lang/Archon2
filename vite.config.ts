import { defineConfig } from 'vite';

// Use RELATIVE asset paths in the production build (`./assets/...`) so the
// site works no matter what sub-path it is served from — GitHub Pages project
// sites (e.g. /Archon2/), case variations of the repo name, or a root-domain
// host like Vercel/Netlify. This avoids hardcoding the repo name. Dev server
// keeps the root base. Override with BASE_PATH if you ever need an absolute one.
export default defineConfig(({ command }) => ({
  base: process.env.BASE_PATH ?? (command === 'build' ? './' : '/'),
}));
