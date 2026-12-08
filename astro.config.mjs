// @ts-check
import { defineConfig } from 'astro/config';

// The site is served from a sub-path. Override both at build time to deploy elsewhere, e.g.
//   SITE=https://example.com BASE_PATH=/courses npm run build
export default defineConfig({
  site: process.env.SITE ?? 'https://askraja.github.io',
  base: process.env.BASE_PATH ?? '/askraja-aicourses',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
});
