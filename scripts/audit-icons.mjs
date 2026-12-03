// Icon size standard (docs/design-system.md → «Іконки»): 12 / 16 / 24 px only. Fails on 14 px (`size-3.5`),
// `size-4.5` and arbitrary pixel sizes (`size-[18px]`, `[&>svg]:size-[15px]`) anywhere in the renderer
// (stories excluded). Usage: node scripts/audit-icons.mjs [paths…] (default: src/renderer/src)
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const BANNED = /(?<![\w-])size-(?:3\.5|4\.5|\[\d+(?:\.\d+)?px\])(?![\w.-])/g
const roots = process.argv.slice(2)

function* files(path) {
  if (statSync(path).isFile()) {
    yield path
    return
  }
  for (const name of readdirSync(path)) {
    if (name === 'node_modules') continue
    yield* files(join(path, name))
  }
}

let found = 0
for (const root of roots.length ? roots : ['src/renderer/src']) {
  for (const file of files(resolve(root))) {
    if (!file.endsWith('.tsx') || file.endsWith('.stories.tsx')) continue
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        for (const m of line.matchAll(BANNED)) {
          found++
          console.error(
            `${relative('.', file)}:${i + 1}: ${m[0]} — use size-3 (12px), size-4 (16px) or size-6 (24px)`
          )
        }
      })
  }
}
if (found > 0) {
  console.error(`\n${found} non-standard icon size(s). See docs/design-system.md → «Іконки».`)
  process.exit(1)
}
