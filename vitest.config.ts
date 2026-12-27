import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    // Simulations take well under a second here, but CI machines are sometimes ten times slower.
    testTimeout: 30_000,
  },
});
