// Import rewriting for scripts/move.mjs: pure functions over repo-relative POSIX paths, so they are
// unit-tested without touching the disk (tests/unit/move-imports.test.ts).
import path from 'node:path'
import ts from 'typescript'

const posix = path.posix

/** Extensions tried for an import without one, in TypeScript's order. */
export const CODE_EXTS = ['.ts', '.tsx', '.d.ts', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs']
const RESOLVE_EXTS = [...CODE_EXTS, '.json']

/** Calls whose first string argument is a module specifier. */
const MODULE_CALLS = new Set([
  'require',
  'require.resolve',
  'vi.mock',
  'vi.doMock',
  'vi.unmock',
  'vi.doUnmock',
  'vi.importActual',
  'vi.importMock'
])

/** Repo-relative string literals that are paths ('src/main/db/migrations'). */
const REPO_PATH = /^(src|tests|scripts|eslint)\//

const isGlob = (s) => /[*?[\]{}]/.test(s)

/** Aliases from tsconfig `paths` ({ '@/*': ['./src/renderer/src/*'] }) as { '@/': 'src/renderer/src/' }. */
export function aliasesFromPaths(paths) {
  const out = {}
  for (const [key, targets] of Object.entries(paths ?? {})) {
    if (!key.endsWith('/*') || !targets?.[0]?.endsWith('/*')) continue
    out[key.slice(0, -1)] = posix.normalize(targets[0].slice(0, -1)).replace(/^\.\//, '')
  }
  return out
}

/** New location of a repo-relative path after the moves (unchanged when nothing moves it). */
export function mapPath(p, moves) {
  for (const { from, to } of moves) {
    if (p === from) return to
    if (p.startsWith(from + '/')) return to + p.slice(from.length)
  }
  return p
}

/**
 * Every path-like string of a source file: { start, end, value, kind } with start/end around the
 * text inside the quotes. kind: 'module' (import / export / import() / require / vi.mock…),
 * 'glob' (import.meta.glob), 'url' (new URL('./x', import.meta.url)), 'repo' ('src/…' literals).
 */
export function findSpecifiers(text, fileName) {
  const kind = /\.(m|c)?jsx?$/.test(fileName)
    ? ts.ScriptKind.JS
    : fileName.endsWith('.tsx')
      ? ts.ScriptKind.TSX
      : ts.ScriptKind.TS
  const sf = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, kind)
  const found = []
  const claimed = new Set()
  const add = (node, k) => {
    if (!node || !ts.isStringLiteralLike(node)) return
    claimed.add(node)
    found.push({ start: node.getStart(sf) + 1, end: node.end - 1, value: node.text, kind: k })
  }
  const visit = (node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
      add(node.moduleSpecifier, 'module')
    } else if (ts.isExternalModuleReference(node)) {
      add(node.expression, 'module')
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      add(node.argument.literal, 'module')
    } else if (ts.isCallExpression(node) && node.arguments.length > 0) {
      const callee =
        node.expression.kind === ts.SyntaxKind.ImportKeyword
          ? 'import'
          : node.expression.getText(sf)
      const first = node.arguments[0]
      if (callee === 'import' || MODULE_CALLS.has(callee)) add(first, 'module')
      else if (callee === 'import.meta.glob') {
        if (ts.isArrayLiteralExpression(first)) first.elements.forEach((e) => add(e, 'glob'))
        else add(first, 'glob')
      }
    } else if (
      ts.isNewExpression(node) &&
      node.expression.getText(sf) === 'URL' &&
      node.arguments?.length === 2 &&
      node.arguments[1].getText(sf) === 'import.meta.url'
    ) {
      add(node.arguments[0], 'url')
    } else if (ts.isStringLiteralLike(node) && !claimed.has(node) && REPO_PATH.test(node.text)) {
      add(node, 'repo')
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return found
}

/**
 * Resolves a specifier written in `importer` against the files that exist BEFORE the move.
 * Returns { target, form, aliasPrefix, query } or null (package, unknown file).
 * form: 'exact' (written with extension), 'noext', 'index' (folder import), 'dir' (folder path).
 */
export function resolveSpecifier(spec, importer, { exists, isDir, aliases }) {
  const [bare, ...q] = spec.split('?')
  const query = q.length ? '?' + q.join('?') : ''
  let base = null
  let aliasPrefix = null
  if (bare === '.' || bare === '..' || bare.startsWith('./') || bare.startsWith('../')) {
    base = posix.join(posix.dirname(importer), bare)
  } else {
    for (const [prefix, dir] of Object.entries(aliases)) {
      if (bare.startsWith(prefix)) {
        base = posix.join(dir, bare.slice(prefix.length))
        aliasPrefix = prefix
        break
      }
    }
  }
  if (base === null) return null
  base = posix.normalize(base).replace(/\/$/, '')
  if (exists(base) && !isDir(base)) return { target: base, form: 'exact', aliasPrefix, query }
  for (const ext of RESOLVE_EXTS) {
    if (exists(base + ext)) return { target: base + ext, form: 'noext', aliasPrefix, query }
  }
  for (const ext of RESOLVE_EXTS) {
    if (exists(`${base}/index${ext}`))
      return { target: `${base}/index${ext}`, form: 'index', aliasPrefix, query }
  }
  if (isDir(base)) return { target: base, form: 'dir', aliasPrefix, query }
  return null
}

const stripExt = (p) => {
  for (const ext of [...RESOLVE_EXTS].sort((a, b) => b.length - a.length)) {
    if (p.endsWith(ext)) return p.slice(0, -ext.length)
  }
  return p
}

/** Path as the specifier should point at it, keeping how the original was written. */
function specPath(target, form) {
  if (form === 'exact' || form === 'dir') return target
  if (form === 'index' && /^index\.[^/]+$/.test(posix.basename(target)))
    return posix.dirname(target)
  return stripExt(target)
}

/** Writes `target` from `importer`: through the same alias when it still covers it, else relative. */
function writeSpec(target, importer, aliasPrefix, aliases) {
  if (aliasPrefix && (target + '/').startsWith(aliases[aliasPrefix])) {
    return aliasPrefix + target.slice(aliases[aliasPrefix].length)
  }
  let rel = posix.relative(posix.dirname(importer), target)
  if (rel === '') rel = '.'
  return rel.startsWith('.') ? rel : './' + rel
}

/**
 * Marker comment for files whose 'src/…' strings are data, not references (fixtures of tests about
 * paths): their imports are still rewritten, the path strings are left alone.
 */
export const KEEP_PATHS = 'move.mjs: keep-paths'

/**
 * New text of one file after the moves, or null when nothing changes.
 * ctx: { moves, exists, isDir, aliases }. `oldPath` is where the file lives before the move.
 */
export function rewriteFile(text, oldPath, ctx) {
  const { moves, aliases } = ctx
  const newPath = mapPath(oldPath, moves)
  const keepPaths = text.includes(KEEP_PATHS)
  const changes = []
  for (const s of findSpecifiers(text, oldPath)) {
    let next = null
    if (s.kind === 'repo') {
      if (keepPaths) continue
      const mapped = mapPath(s.value.replace(/\/$/, ''), moves)
      if (mapped !== s.value.replace(/\/$/, '')) next = mapped + (s.value.endsWith('/') ? '/' : '')
    } else if (s.kind === 'glob') {
      const parts = s.value.split('/')
      const cut = parts.findIndex(isGlob)
      if (cut <= 0) continue
      const dirSpec = parts.slice(0, cut).join('/')
      const r = resolveSpecifier(dirSpec, oldPath, ctx)
      if (!r) continue
      const target = mapPath(r.target, moves)
      if (target === r.target && newPath === oldPath) continue
      next = [writeSpec(target, newPath, r.aliasPrefix, aliases), ...parts.slice(cut)].join('/')
    } else {
      const r = resolveSpecifier(s.value, oldPath, ctx)
      if (!r) continue
      const target = mapPath(r.target, moves)
      if (target === r.target && newPath === oldPath) continue
      next = writeSpec(specPath(target, r.form), newPath, r.aliasPrefix, aliases) + r.query
    }
    if (next !== null && next !== s.value) changes.push({ ...s, next })
  }
  if (changes.length === 0) return null
  let out = text
  for (const c of [...changes].sort((a, b) => b.start - a.start)) {
    out = out.slice(0, c.start) + c.next + out.slice(c.end)
  }
  return {
    text: out,
    changes: changes.map(({ value, next, kind }) => ({ from: value, to: next, kind }))
  }
}

/**
 * Plain-text path references (tsconfig, components.json, package.json…): repo-relative paths and
 * alias forms of a moved path, replaced only as whole path segments.
 */
export function rewriteText(text, moves, aliases) {
  let out = text
  const changes = []
  for (const { from, to } of moves) {
    const forms = [[from, to]]
    for (const [prefix, dir] of Object.entries(aliases)) {
      const fromStem = stripExt(from)
      if ((fromStem + '/').startsWith(dir) && fromStem.length > dir.length) {
        forms.push([prefix + fromStem.slice(dir.length), prefix + stripExt(to).slice(dir.length)])
      }
    }
    for (const [a, b] of forms) {
      const esc = a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const re = new RegExp(`(^|["'\\s(=]|\\./)${esc}(?=$|["'\\s/*),])`, 'gm')
      out = out.replace(re, (m, lead) => {
        changes.push({ from: a, to: b, kind: 'text' })
        return lead + b
      })
    }
  }
  return changes.length ? { text: out, changes } : null
}

/**
 * ESLint bulk-suppressions file: keys are repo-relative paths that move with their files.
 * Order is kept, so the diff shows only the renamed keys.
 */
export function rewriteSuppressions(json, moves) {
  const out = {}
  let changed = false
  for (const [file, rules] of Object.entries(JSON.parse(json))) {
    const next = mapPath(file, moves)
    if (next !== file) changed = true
    out[next] = rules
  }
  if (!changed) return null
  return JSON.stringify(out, null, 2) + (json.endsWith('\n') ? '\n' : '')
}
