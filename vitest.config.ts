import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: ['server/**/*.ts', 'src/utils/**/*.ts', 'src/hooks/**/*.ts'],
      exclude: ['**/tests/**', '**/seed/**', 'server/engine/seedData.ts', 'src/main.tsx'],
      reporter: ['text-summary'],
    },
    projects: [
      {
        extends: './vite.config.ts',
        test: {
          name: 'client',
          environment: 'jsdom',
          globals: true,
          include: ['src/tests/**/*.test.tsx'],
          setupFiles: [path.resolve(rootDir, 'src/tests/setup.ts')],
        },
      },
      {
        test: {
          name: 'server',
          environment: 'node',
          include: ['server/tests/**/*.test.ts'],
        },
      },
    ],
  },
});
