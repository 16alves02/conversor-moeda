import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base './' - o build funciona servido a partir de qualquer subpasta
// (ex.: GitHub Pages em /<repo>/ ou um caminho relativo num servidor estático).
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
