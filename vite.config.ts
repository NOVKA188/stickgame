import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the build works at <user>.github.io/<repo>/ whatever the repo is called.
  base: './',
  // Phaser on its own is over Vite's default 500 kB warning.
  build: { chunkSizeWarningLimit: 2000 },
});
