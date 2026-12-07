import { defineConfig } from '@playwright/test'

/** Visual regressions (tests/visual): baselines are local, one machine, one run of Electron at a time. */
export default defineConfig({
  testDir: 'tests/visual',
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: '.visual/results',
  snapshotPathTemplate: '.visual/baseline/{arg}{ext}'
})
