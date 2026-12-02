// Moves files or folders with `git mv` and rewrites every reference to them.
//   node scripts/move.mjs [--dry-run] <from> <to> [<from> <to> …]     (npm run move -- …)
// Rewrites: relative and alias (@/, @shared/, @main/) imports, export-from, import(), import type,
// require, vi.mock / vi.importActual, import.meta.glob, new URL(…, import.meta.url), 'src/…' path
// strings in src/, tests/, scripts/, eslint/ and root configs; paths in tsconfig*.json,
// components.json, package.json, electron-builder.yml; keys of eslint-suppressions.json.
// Lists, without changing them, mentions in docs, CSS and HTML. Refuses to overwrite.
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  statSync,
  writeFileSync
} from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import {
  CODE_EXTS,
  aliasesFromPaths,
  mapPath,
  rewriteFile,
  rewriteSuppressions,
  rewriteText
} from './move-lib.mjs'

const ROOT = realpathSync.native(path.resolve(import.meta.dirname, '..'))
const abs = (p) => path.join(ROOT, p)
const rel = (p) => path.relative(ROOT, path.resolve(p)).split(path.sep).join('/')

const TEXT_CONFIGS = new Set(['components.json', 'package.json', 'electron-builder.yml'])
const SCAN_ONLY = /\.(md|css|html|ya?ml|json)$/
const SKIP =
  /^(node_modules|out|dist|\.agents|\.claude|extension)\/|^package-lock\.json$|\/migrations\/meta\//

function fail(message) {
  console.error(`move: ${message}`)
  process.exit(1)
}

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' })
}

/** Moves given as pairs; folders and files, repo-relative. */
function parseArgs(argv) {
  const dry = argv.includes('--dry-run') || argv.includes('-n')
  const rest = argv.filter((a) => a !== '--dry-run' && a !== '-n')
  if (rest.length === 0 || rest.length % 2 !== 0) {
    fail('usage: node scripts/move.mjs [--dry-run] <from> <to> [<from> <to> …]')
  }
  const moves = []
  for (let i = 0; i < rest.length; i += 2) moves.push({ from: rel(rest[i]), to: rel(rest[i + 1]) })
  return { dry, moves }
}

function validate(moves) {
  const inside = (a, b) => a === b || a.startsWith(b + '/')
  for (const { from, to } of moves) {
    if (from.startsWith('..') || to.startsWith('..'))
      fail(`outside the repository: ${from} → ${to}`)
    if (!existsSync(abs(from))) fail(`nothing to move: ${from}`)
    if (existsSync(abs(to))) fail(`refusing to overwrite: ${to} already exists`)
    if (inside(to, from)) fail(`cannot move ${from} into itself (${to})`)
  }
  for (const a of moves) {
    for (const b of moves) {
      if (a === b) continue
      if (inside(a.from, b.from)) fail(`overlapping sources: ${a.from} and ${b.from}`)
      if (inside(a.to, b.to)) fail(`overlapping destinations: ${a.to} and ${b.to}`)
    }
  }
}

function readAliases() {
  const aliases = {}
  for (const name of [
    'tsconfig.json',
    'tsconfig.web.json',
    'tsconfig.node.json',
    'tsconfig.test.json'
  ]) {
    if (!existsSync(abs(name))) continue
    const { config } = ts.parseConfigFileTextToJson(name, readFileSync(abs(name), 'utf8'))
    Object.assign(aliases, aliasesFromPaths(config?.compilerOptions?.paths))
  }
  return aliases
}

function main() {
  const { dry, moves } = parseArgs(process.argv.slice(2))
  validate(moves)
  const aliases = readAliases()
  const files = git(['ls-files', '-co', '--exclude-standard'])
    .split('\n')
    .filter((f) => f && !SKIP.test(f) && existsSync(abs(f)))
  const fileSet = new Set(files)
  const dirSet = new Set(
    files.flatMap((f) =>
      f
        .split('/')
        .slice(0, -1)
        .map((_, i, a) => a.slice(0, i + 1).join('/'))
    )
  )
  const ctx = {
    moves,
    aliases,
    exists: (p) => fileSet.has(p) || dirSet.has(p) || existsSync(abs(p)),
    isDir: (p) => dirSet.has(p) || (existsSync(abs(p)) && statSync(abs(p)).isDirectory())
  }

  // Old paths as written in prose and styles: repo-relative and through an alias.
  const needles = moves.flatMap(({ from }) => {
    const stem = from.replace(/\.[^./]+$/, '')
    const viaAlias = Object.entries(aliases)
      .filter(([, dir]) => stem.startsWith(dir))
      .map(([prefix, dir]) => prefix + stem.slice(dir.length))
    return [stem, ...viaAlias]
  })
  const writes = new Map()
  const report = []
  const mentions = []
  for (const file of files) {
    const text = readFileSync(abs(file), 'utf8')
    let result = null
    if (CODE_EXTS.some((e) => file.endsWith(e))) {
      result = rewriteFile(text, file, ctx)
    } else if (file === 'eslint-suppressions.json') {
      const next = rewriteSuppressions(text, moves)
      if (next)
        result = {
          text: next,
          changes: [{ from: 'keys', to: 'moved paths', kind: 'suppressions' }]
        }
    } else if (TEXT_CONFIGS.has(file) || /^tsconfig.*\.json$/.test(file)) {
      result = rewriteText(text, moves, aliases)
    } else if (SCAN_ONLY.test(file)) {
      text.split('\n').forEach((line, i) => {
        if (needles.some((n) => line.includes(n)))
          mentions.push(`${file}:${i + 1}: ${line.trim().slice(0, 120)}`)
      })
    }
    if (result) {
      writes.set(file, result.text)
      for (const c of result.changes) report.push(`${file}: ${c.from} → ${c.to}`)
    }
  }

  console.log(`${dry ? '[dry run] ' : ''}moves:`)
  for (const { from, to } of moves) console.log(`  ${from} → ${to}`)
  console.log(`references rewritten: ${report.length} in ${writes.size} files`)
  for (const line of report) console.log(`  ${line}`)
  if (mentions.length) {
    console.log(`not rewritten, check by hand (${mentions.length}):`)
    for (const line of mentions) console.log(`  ${line}`)
  }
  if (dry) return

  const tracked = new Set(git(['ls-files']).split('\n').filter(Boolean))
  for (const { from, to } of moves) {
    mkdirSync(path.dirname(abs(to)), { recursive: true })
    const hasTracked = tracked.has(from) || [...tracked].some((f) => f.startsWith(from + '/'))
    if (hasTracked) git(['mv', from, to])
    else renameSync(abs(from), abs(to))
  }
  for (const [file, text] of writes) writeFileSync(abs(mapPath(file, moves)), text)
  console.log(
    'done. Next: npm run typecheck && npm run lint:arch (and the unit tests that import the moved files)'
  )
}

main()
