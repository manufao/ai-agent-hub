import { defineConfig } from 'vitest/config'

const isCI = process.env.CI === 'true'

export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts', '.agents/hooks/**/*.spec.ts'],
    environment: 'node',
    env: { LOG_LEVEL: 'silent' },
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reportsDirectory: './coverage',
      reporter: isCI ? ['json'] : ['text', 'html'],
      include: ['src/**/*.ts', '.agents/hooks/**/*.ts'],
      exclude: ['src/**/*.spec.ts', '.agents/hooks/**/*.spec.ts', 'src/index.ts', 'src/**/index.ts'],
      thresholds: {
        perFile: true,
        branches: 100,
        functions: 100,
        lines: 100,
        statements: 100,
      },
    },
  },
})
