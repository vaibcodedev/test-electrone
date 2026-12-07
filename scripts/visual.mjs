// `base` records the visual baselines, `check` compares with them (tests/visual, playwright.visual.config.ts).
const base = process.argv[2] === 'base'
if (base) process.env.VISUAL_BASE = '1'
process.argv.splice(
  2,
  1,
  'test',
  '--config',
  'playwright.visual.config.ts',
  ...(base ? ['--update-snapshots'] : [])
)
await import('./playwright.mjs')
