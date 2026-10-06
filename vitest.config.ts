import { defineConfig } from 'vitest/config';

// Unit tests live in tests/ and use *.test.ts. The Playwright e2e specs in
// e2e/ use *.spec.ts and run under the Playwright runner, not Vitest.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
