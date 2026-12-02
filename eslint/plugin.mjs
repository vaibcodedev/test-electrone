// Local ESLint plugin `vault`: the dependency and component rules of docs/architecture.md §3 and §6.
// Paths are classified by eslint/layout.mjs, so the rules survive folder renames unchanged.
import path from 'node:path'
import { CORE, LAYOUT } from './layout.mjs'

const EXT = /\.(d\.ts|tsx?|mts|cts|jsx?|mjs|cjs)$/

const toPosix = (p) => p.split(path.sep).join('/')

/** Repo-relative POSIX path of the linted file (path.relative ignores c:\ vs C:\ on Windows). */
export function fileOf(context) {
  return toPosix(path.relative(context.cwd, context.filename))
}

/** Repo-relative target of an import specifier, or null for packages. Query (`?worker`) and extension dropped. */
export function resolveSpecifier(spec, fromFile, aliases = LAYOUT.aliases) {
  const clean = spec.split('?')[0]
  let target = null
  if (clean.startsWith('./') || clean.startsWith('../') || clean === '.' || clean === '..') {
    target = path.posix.join(path.posix.dirname(fromFile), clean)
  } else {
    for (const [prefix, dir] of Object.entries(aliases)) {
      if (clean.startsWith(prefix)) {
        target = dir + clean.slice(prefix.length)
        break
      }
    }
  }
  if (target === null) return null
  return path.posix.normalize(target).replace(EXT, '').replace(/\/$/, '')
}

const under = (p, root) => p === root || p.startsWith(root + '/')

/**
 * Layer of a repo-relative path (extension optional):
 * { side, kind: 'domain' | 'core' | 'other', domain?, entry? } or { kind: 'shared' } or null (outside src layers).
 */
export function classify(file, layout = LAYOUT) {
  const p = file.replace(EXT, '')
  if (under(p, layout.shared.root)) return { kind: 'shared' }
  for (const side of ['renderer', 'main']) {
    const conf = layout[side]
    if (!under(p, conf.root)) continue
    const rel = p === conf.root ? '' : p.slice(conf.root.length + 1)
    for (const [key, owner] of Object.entries(conf.members ?? {})) {
      if (under(rel, key)) {
        return owner === CORE
          ? { side, kind: 'core' }
          : { side, kind: 'domain', domain: owner, entry: false }
      }
    }
    const seg = rel.split('/')
    if (conf.domainRoots.includes(seg[0]) && seg.length >= 2) {
      const rest = seg.slice(2)
      const entry = rest.length === 0 || (rest.length === 1 && rest[0] === 'index')
      return { side, kind: 'domain', domain: seg[1], entry }
    }
    if ((conf.core ?? []).includes(seg[0])) return { side, kind: 'core' }
    return { side, kind: 'other' }
  }
  return null
}

/** Calls `check(specifierNode, value)` for every static module specifier of the file. */
function onSpecifiers(check) {
  const literal = (node) => {
    if (node && node.type === 'Literal' && typeof node.value === 'string') check(node, node.value)
  }
  return {
    ImportDeclaration: (n) => literal(n.source),
    ExportNamedDeclaration: (n) => literal(n.source),
    ExportAllDeclaration: (n) => literal(n.source),
    ImportExpression: (n) => literal(n.source),
    TSImportType: (n) => literal(n.argument?.literal ?? n.argument),
    TSExternalModuleReference: (n) => literal(n.expression)
  }
}

const SIDE_NAME = { renderer: 'renderer', main: 'main' }

/** A domain imports another domain: only the documented entry exceptions pass. */
const noCrossDomain = {
  meta: {
    type: 'problem',
    docs: { description: 'A domain does not import another domain (docs/architecture.md §3)' },
    schema: [],
    messages: {
      deep: '{{side}}: домен «{{from}}» імпортує чужий домен «{{to}}» ({{spec}}). Через registry / shared / container, або спільне — у core (правило двох).',
      entry:
        '{{side}}: домен «{{from}}» імпортує вхід домену «{{to}}». Дозволено лише винятком у eslint/layout.mjs (entryExceptions) з причиною.'
    }
  },
  create(context) {
    const file = fileOf(context)
    const from = classify(file)
    if (!from || from.kind !== 'domain') return {}
    return onSpecifiers((node, spec) => {
      const target = resolveSpecifier(spec, file)
      if (target === null) return
      const to = classify(target)
      if (!to || to.kind !== 'domain' || to.side !== from.side || to.domain === from.domain) return
      const key = `${from.side}:${from.domain} -> ${to.domain}`
      if (to.entry && LAYOUT.entryExceptions.includes(key)) return
      context.report({
        node,
        messageId: to.entry ? 'entry' : 'deep',
        data: { side: SIDE_NAME[from.side], from: from.domain, to: to.domain, spec }
      })
    })
  }
}

/** components/*, hooks, lib, stores import no domain. */
const coreNoDomain = {
  meta: {
    type: 'problem',
    docs: { description: 'The shared core does not import domains (docs/architecture.md §3)' },
    schema: [],
    messages: {
      core: 'Ядро не імпортує домени: «{{spec}}» — домен «{{to}}». Передайте через props / слот / registry.'
    }
  },
  create(context) {
    const file = fileOf(context)
    const from = classify(file)
    if (!from || from.kind !== 'core') return {}
    return onSpecifiers((node, spec) => {
      const target = resolveSpecifier(spec, file)
      if (target === null) return
      const to = classify(target)
      if (to && to.kind === 'domain' && to.side === from.side) {
        context.report({ node, messageId: 'core', data: { spec, to: to.domain } })
      }
    })
  }
}

/** shared is the contract: no imports from main, renderer or preload. */
const sharedIsolated = {
  meta: {
    type: 'problem',
    docs: { description: 'shared does not import main / renderer (docs/architecture.md §3)' },
    schema: [],
    messages: { shared: 'shared не залежить від main / renderer / preload: «{{spec}}».' }
  },
  create(context) {
    const file = fileOf(context)
    if (classify(file)?.kind !== 'shared') return {}
    return onSpecifiers((node, spec) => {
      const target = resolveSpecifier(spec, file)
      if (target !== null && LAYOUT.shared.forbidden.some((root) => under(target, root))) {
        context.report({ node, messageId: 'shared', data: { spec } })
      }
    })
  }
}

// ---- one exported component per file ----

const HOCS = new Set(['memo', 'forwardRef', 'lazy', 'freshOnOpen'])
const isPascal = (name) => /^[A-Z]/.test(name) && /[a-z]/.test(name)

/** First PascalCase word: Dialog·Content → Dialog, AlertDialog·Title → Alert, AIChat·Panel → AI. */
export function familyOf(name) {
  return (name.match(/^[A-Z][a-z0-9]+|^[A-Z]+(?=[A-Z][a-z]|$)|^[A-Z]+/) ?? [name])[0]
}

function isComponentInit(node) {
  if (!node) return false
  if (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression') return true
  if (node.type === 'CallExpression') {
    const callee = node.callee
    const name = callee.type === 'MemberExpression' ? callee.property?.name : callee.name
    return HOCS.has(name)
  }
  if (node.type === 'TSAsExpression' || node.type === 'TSSatisfiesExpression')
    return isComponentInit(node.expression)
  return false
}

function isComponentClass(node) {
  const sup = node.superClass
  if (!sup) return false
  const name = sup.type === 'MemberExpression' ? sup.property?.name : sup.name
  return name === 'Component' || name === 'PureComponent'
}

/**
 * Components exported by a file body: [{ name, node, isDefault }]. Re-exports from other files
 * (barrels) are not components of this file.
 */
export function exportedComponents(body) {
  const local = new Map()
  const consider = (decl, register) => {
    if (decl.type === 'FunctionDeclaration' && decl.id && isPascal(decl.id.name))
      register(decl.id.name, decl)
    if (
      decl.type === 'ClassDeclaration' &&
      decl.id &&
      isPascal(decl.id.name) &&
      isComponentClass(decl)
    )
      register(decl.id.name, decl)
    if (decl.type === 'VariableDeclaration') {
      for (const d of decl.declarations) {
        if (d.id.type === 'Identifier' && isPascal(d.id.name) && isComponentInit(d.init))
          register(d.id.name, d)
      }
    }
  }
  for (const stmt of body) {
    const decl =
      stmt.type === 'ExportNamedDeclaration' || stmt.type === 'ExportDefaultDeclaration'
        ? stmt.declaration
        : stmt
    if (decl) consider(decl, (name, node) => local.set(name, node))
  }
  const out = []
  for (const stmt of body) {
    if (stmt.type === 'ExportNamedDeclaration') {
      if (stmt.declaration)
        consider(stmt.declaration, (name, node) => out.push({ name, node, isDefault: false }))
      if (!stmt.source) {
        for (const s of stmt.specifiers) {
          const name = s.local.name
          if (local.has(name)) {
            const exported = s.exported.name ?? s.exported.value
            out.push({
              name: exported === 'default' ? name : exported,
              node: s,
              isDefault: exported === 'default'
            })
          }
        }
      }
    }
    if (stmt.type === 'ExportDefaultDeclaration') {
      const d = stmt.declaration
      if (d.type === 'Identifier' && local.has(d.name))
        out.push({ name: d.name, node: d, isDefault: true })
      else if (
        (d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') &&
        d.id &&
        local.has(d.id.name)
      )
        out.push({ name: d.id.name, node: d, isDefault: true })
      else if (d.type === 'FunctionDeclaration' && !d.id)
        out.push({ name: 'default', node: d, isDefault: true })
    }
  }
  return out
}

/** Components outside the main family: the default export's family, else the largest, else the first. */
export function extraComponents(components) {
  if (components.length < 2) return []
  const families = new Map()
  for (const c of components) {
    const f = c.name === 'default' ? 'default' : familyOf(c.name)
    families.set(f, [...(families.get(f) ?? []), c])
  }
  if (families.size < 2) return []
  const def = components.find((c) => c.isDefault)
  let main = def ? (def.name === 'default' ? 'default' : familyOf(def.name)) : null
  if (!main) {
    for (const [f, list] of families) if (!main || list.length > families.get(main).length) main = f
  }
  return components.filter((c) => (c.name === 'default' ? 'default' : familyOf(c.name)) !== main)
}

const oneComponentPerFile = {
  meta: {
    type: 'suggestion',
    docs: { description: 'One exported component (or one compound family, like Dialog*) per file' },
    schema: [],
    messages: {
      extra:
        'Другий експортований компонент «{{name}}» поруч із «{{first}}»: один компонент на файл (сімейство на кшталт Dialog* — дозволено).'
    }
  },
  create(context) {
    return {
      'Program:exit'(program) {
        const components = exportedComponents(program.body)
        const extra = extraComponents(components)
        const first = components.find((c) => !extra.includes(c))
        for (const c of extra) {
          context.report({
            node: c.node,
            messageId: 'extra',
            data: { name: c.name, first: first?.name ?? '' }
          })
        }
      }
    }
  }
}

export default {
  meta: { name: 'vault' },
  rules: {
    'no-cross-domain': noCrossDomain,
    'core-no-domain': coreNoDomain,
    'shared-isolated': sharedIsolated,
    'one-component-per-file': oneComponentPerFile
  }
}
