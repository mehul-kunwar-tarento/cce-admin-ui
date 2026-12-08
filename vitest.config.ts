import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    // A fake browser, so components can render without a real one
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // Times are shown in the browser's time zone; tests fix it, so they read the same everywhere
    env: { TZ: 'UTC' },
  },
});
