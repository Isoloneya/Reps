import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@reps/shared': resolve(__dirname, 'packages/shared/src/index.ts'),
    },
  },
  test: {
    include: [
      'packages/shared/src/**/*.test.ts',
      'apps/mobile/**/*.test.ts',
    ],
    environment: 'node',
  },
});
