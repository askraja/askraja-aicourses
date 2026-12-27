// @ts-check
import { defineConfig } from 'astro/config';

// Served from the root of its own domain, which public/CNAME sets on GitHub Pages: keep the two
// in step. Override both at build time to deploy elsewhere, e.g.
//   SITE=https://example.com BASE_PATH=/courses npm run build
export default defineConfig({
  site: process.env.SITE ?? 'https://courses.askraja.com',
  base: process.env.BASE_PATH ?? '/',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
});
