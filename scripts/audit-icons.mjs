// Icon size standard (docs/design-system.md §3 «Іконки»): 12 / 16 / 24 px, chosen by the text role beside the icon.
// Usage: node scripts/audit-icons.mjs [--report] [paths…] (default: src/renderer/src; stories excluded).
//
// Checks (all fail the run):
//   banned-size       14 px (`size-3.5`), `size-4.5`, arbitrary `size-[Npx]` / `size-[Nem]` anywhere.
//   small-in-control  a 12 px icon (`size-3`) inside a control that gives 16 px (Button of any size, Toggle, tab,
//                     menu / select / command item, input-group addon…) — unless it's a chevron, the control is
//                     `text-meta` itself or sits in a Badge (✕ of a tag chip).
//   chevron-in-xs     a chevron in a `size="xs"` text button without `size-3`: xs buttons give 16 px, the chevron
//                     beside 13 px text stays 12.
//   role-mismatch     no control around, the nearest text role decides: `size-3` beside caption / body / lead
//                     (not a chevron) → 16; `size-4` inside `text-meta` → 12.
//   unsized           an icon with no size, no control around and a text role above it: lucide draws it at 24 px.
// What sizes a control is read from components/ui itself (`[&_svg…]:size-N` in the component's classes), so a
// change there is picked up without editing this script. Common and domain components that render `{children}`
// are opened up (IconAction → Button icon-xs, RecordCard.Meta → text-meta), the caller's className merged into
// their root. An icon inside a component the script can't see into, or passed as a prop with nothing around it,
// is skipped: no guess, no false positive. Icons are lucide imports and icon values (`<Icon />`, `<meta.icon />`).
// --report also lists icons that are unsized at a component's root (sized by whoever renders the component).
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import ts from 'typescript'

const BANNED = /(?<![\w-])size-(?:3\.5|4\.5|\[\d*\.?\d+(?:px|r?em)\])(?![\w.-])/g
const ROLE =
  /(?:^|\s)text-(meta|caption|body|lead|heading|headline|stat-sm|stat|title|display)(?=\s|$)/
const SIZE = /(?:^|\s)size-(\d+(?:\.\d+)?)(?=\s|$)/g
const NOT = String.raw`(?::not\(\[[^\]]*\]\))?`
const UI_SVG = new RegExp(String.raw`svg${NOT}\]:(?:size|h|w)-(\d+(?:\.\d+)?)`, 'g')
const SVG_SIZE = new RegExp(
  String.raw`\[&(>|_)svg${NOT}\]:size-(\d+(?:\.\d+)?)|\*:\[svg${NOT}\]:size-(\d+(?:\.\d+)?)`
)
const PX = { 2: 8, 2.5: 10, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32 }
// Components that only pass their child through (triggers with asChild, links, tooltips).
const TRANSPARENT = new Set([
  'Fragment',
  'Link',
  'NavLink',
  'Tooltip',
  'TooltipTrigger',
  'DropdownMenu',
  'DropdownMenuTrigger',
  'ContextMenu',
  'ContextMenuTrigger',
  'Popover',
  'PopoverTrigger',
  'PopoverAnchor',
  'Collapsible',
  'CollapsibleTrigger',
  'DialogTrigger',
  'SheetTrigger',
  'AlertDialogTrigger',
  'DialogClose',
  'SheetClose',
  'Slot'
])

const args = process.argv.slice(2)
const report = args.includes('--report')
const roots = args.filter((a) => !a.startsWith('--'))
const UI = resolve('src/renderer/src/components/ui')
const MENU_STYLES = resolve('src/renderer/src/lib/ui/menu-styles.ts')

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

const parse = (file) =>
  ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  )

/** Every string literal under a node (class lists inside cn(), cva(), ternaries, templates). */
function strings(node, consts = new Map(), out = []) {
  const visit = (n) => {
    if (
      ts.isStringLiteralLike(n) ||
      ts.isTemplateHead(n) ||
      ts.isTemplateMiddle(n) ||
      ts.isTemplateTail(n)
    )
      out.push(n.text)
    else if (ts.isIdentifier(n) && consts.has(n.text)) out.push(...consts.get(n.text))
    ts.forEachChild(n, visit)
  }
  visit(node)
  return out
}

/** Top-level `const X = '…'` / cva(…) strings of a file, so a component's classes can be followed into them. */
function constStrings(sf, into = new Map()) {
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st)) continue
    for (const d of st.declarationList.declarations)
      if (ts.isIdentifier(d.name) && d.initializer)
        into.set(d.name.text, strings(d.initializer, into))
  }
  return into
}

// What each components/ui component does to an svg inside it and which text role it sets.
const uiInfo = new Map()
const menuConsts = constStrings(parse(MENU_STYLES))
for (const file of files(UI)) {
  if (!file.endsWith('.tsx') || file.endsWith('.stories.tsx')) continue
  const sf = parse(file)
  const consts = constStrings(sf, new Map(menuConsts))
  for (const st of sf.statements) {
    if (!ts.isFunctionDeclaration(st) || !st.name || !/^[A-Z]/.test(st.name.text)) continue
    const classes = strings(st.body ?? st, consts).join(' ')
    const svg = classes.match(SVG_SIZE)
    const role = classes.match(ROLE)
    uiInfo.set(st.name.text, {
      size: svg ? PX[svg[2] ?? svg[3]] : undefined,
      direct: svg ? svg[1] === '>' : false,
      role: role?.[1]
    })
  }
}

const tagName = (el) => {
  const t = el.tagName
  if (ts.isIdentifier(t)) return t.text
  if (ts.isPropertyAccessExpression(t)) return t.getText()
  return t.getText()
}
const attr = (el, name) =>
  el.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === name)
// Top-level class constants of the file being checked (`className={INLINE_ICON}`).
let fileConsts = new Map()
const attrText = (el, name) => {
  const a = attr(el, name)
  if (!a) return undefined
  if (!a.initializer) return 'true'
  if (ts.isStringLiteral(a.initializer)) return a.initializer.text
  return strings(a.initializer, fileConsts).join(' ') || '{expr}'
}
const classOf = (el) => attrText(el, 'className') ?? ''

/** The JSX elements around an icon, nearest first; `prop` when the icon is passed as an attribute value. */
function ancestors(node) {
  const out = []
  let n = node.parent
  let child = node
  while (n && !ts.isSourceFile(n)) {
    if (ts.isJsxAttribute(n)) return { out, prop: true }
    if (ts.isJsxElement(n) && child !== n.openingElement) out.push(n.openingElement)
    child = n
    n = n.parent
  }
  return { out, prop: false }
}

/** The first `{children}` / `{props.children}` a component renders. */
function childrenSlot(body) {
  let found
  const visit = (n) => {
    if (found) return
    if (
      ts.isJsxExpression(n) &&
      n.expression &&
      /^(props\.)?children$/.test(n.expression.getText()) &&
      ts.isJsxElement(n.parent)
    )
      found = n
    else ts.forEachChild(n, visit)
  }
  visit(body)
  return found
}

// Common and domain components that render `{children}`: the elements around the slot, nearest first, so an icon
// passed as a child is checked against what really surrounds it (IconAction → Button icon-xs). A name defined twice
// is ambiguous and skipped (null).
const wrappers = new Map()
const components = new Set() // every component the renderer defines (SiteIcon is a component, not an icon)
const aliases = new Map() // `RecordCard.Meta = RecordCardMeta`: compound parts by their real name
for (const file of files(resolve('src/renderer/src'))) {
  if (!file.endsWith('.tsx') || file.endsWith('.stories.tsx') || file.startsWith(UI)) continue
  const visit = (n) => {
    let name
    if (ts.isFunctionDeclaration(n) && n.name) name = n.name.text
    else if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer)
      name = n.name.text
    if (
      ts.isBinaryExpression(n) &&
      n.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isPropertyAccessExpression(n.left) &&
      ts.isIdentifier(n.right)
    )
      aliases.set(n.left.getText(), n.right.text)
    if (name && /^[A-Z]/.test(name)) {
      components.add(name)
      const slot = childrenSlot(n)
      if (slot) {
        const { out, prop } = ancestors(slot)
        wrappers.set(name, wrappers.has(name) || prop ? null : out)
      }
    }
    ts.forEachChild(n, visit)
  }
  visit(parse(file))
}

/**
 * The elements around an icon as frames, nearest first, with known wrappers opened up: their inside, the outermost
 * element of it taking the className the caller gave the wrapper (merged after its own, as cn() does).
 */
function* frames(list, depth = 0, extra = '') {
  for (const [i, a] of list.entries()) {
    const tag = aliases.get(tagName(a)) ?? tagName(a)
    const cls = `${classOf(a)} ${i === list.length - 1 ? extra : ''}`
    const chain = /^[A-Z]/.test(tag) && !uiInfo.has(tag) ? wrappers.get(tag) : undefined
    if (chain && depth < 8) yield* frames(chain, depth + 1, cls)
    else yield { tag, el: a, cls }
  }
}
/** The text role an element ends up with: the last one in its classes wins, as in tailwind-merge. */
const roleOf = (cls) => [...cls.matchAll(new RegExp(ROLE, 'g'))].at(-1)?.[1]

const problems = []
const notes = []
const add = (list, file, node, rule, msg) => {
  const { line } = node.getSourceFile().getLineAndCharacterOfPosition(node.getStart())
  list.push(`${relative('.', file)}:${line + 1}: [${rule}] ${msg}`)
}

for (const root of roots.length ? roots : ['src/renderer/src']) {
  for (const file of files(resolve(root))) {
    if (!file.endsWith('.tsx') || file.endsWith('.stories.tsx')) continue
    const text = readFileSync(file, 'utf8')
    text.split('\n').forEach((line, i) => {
      for (const m of line.matchAll(BANNED))
        problems.push(
          `${relative('.', file)}:${i + 1}: [banned-size] ${m[0]} — use size-3 (12px), size-4 (16px) or size-6 (24px)`
        )
    })
    if (file.startsWith(UI)) {
      // The components that size icons are the reference for the rest, so their own sizes are checked here:
      // what a component gives an svg is 12 / 16 / 24 px too. Avatar is the one exception — its status badge is a
      // 8–12 px dot with a glyph scaled into it (shadcn), not an icon beside text.
      if (file.includes('avatar')) continue
      for (const [i, line] of text.split('\n').entries())
        for (const m of line.matchAll(UI_SVG))
          if (!['3', '4', '6'].includes(m[1]))
            problems.push(
              `${relative('.', file)}:${i + 1}: [ui-size] ${m[0]} — a component gives icons 12 / 16 / 24 px`
            )
      continue
    }
    const sf = parse(file)
    fileConsts = constStrings(sf)
    const icons = new Set()
    for (const st of sf.statements) {
      if (!ts.isImportDeclaration(st) || st.moduleSpecifier.text !== 'lucide-react') continue
      const named = st.importClause?.namedBindings
      if (named && ts.isNamedImports(named)) for (const s of named.elements) icons.add(s.name.text)
    }
    // An icon handed in as a value: `const Icon = meta.icon`, `icon: Icon` props, `<item.icon />`.
    const isIcon = (tag) =>
      icons.has(tag) || (/(^|\.)icon$|^[A-Z]\w*Icon$/.test(tag) && !components.has(tag))

    const visit = (n) => {
      const el = ts.isJsxSelfClosingElement(n)
        ? n
        : ts.isJsxElement(n)
          ? n.openingElement
          : undefined
      if (el && isIcon(tagName(el))) check(el)
      ts.forEachChild(n, visit)
    }
    const check = (el) => {
      const name = tagName(el)
      const own = classOf(el)
      const sizes = [...own.matchAll(SIZE)].map((m) => PX[m[1]])
      const explicit = sizes.length ? sizes : attr(el, 'size') ? ['prop'] : []
      const chevron = name.startsWith('Chevron')
      // Passed as a prop (`renderItem={…}`, `icon={<X />}`): only the elements up to the attribute are known.
      const { out } = ancestors(ts.isJsxOpeningElement(el) ? el.parent : el)
      let role
      let between = 0 // intrinsic elements between the icon and the current ancestor
      const all = [...frames(out)]
      for (const [i, { tag, el: a, cls }] of all.entries()) {
        const ownRole = roleOf(cls)
        if (/^[a-z]/.test(tag)) {
          if (/svg/.test(cls)) return // an ad-hoc `[&>svg]:…` wrapper sizes it
          role ??= ownRole
          between++
          continue
        }
        // `<X asChild><button>`: the button is X's own element, not one more box around the icon.
        if (attr(a, 'asChild') && between > 0) between--
        if (TRANSPARENT.has(tag) || tag.endsWith('.Provider')) continue
        const info = uiInfo.get(tag)
        if (!info) return // a component this script can't see into
        const r = ownRole ?? info.role
        if (info.size && (!info.direct || between === 0)) {
          // A button inside a badge or a tag chip (✕ «прибрати мітку») is part of the meta text: 12 px there.
          const inChip = all.slice(i + 1).some((f) => uiInfo.get(f.tag)?.size === 12)
          const meta = (role ?? r) === 'meta' || inChip
          const xs = attrText(a, 'size') === 'xs' && /Button$/.test(tag)
          if (chevron && xs && !explicit.includes(12))
            add(
              problems,
              file,
              el,
              'chevron-in-xs',
              `${name} in a size="xs" ${tag} — add className="size-3"`
            )
          else if (explicit.includes(12) && info.size === 16 && !chevron && !meta)
            add(
              problems,
              file,
              el,
              'small-in-control',
              `${name} size-3 inside ${tag} (16 px) — drop the class`
            )
          return
        }
        role ??= r
        between = 0
      }
      if (explicit.includes('prop')) return
      if (!explicit.length) {
        if (role && ['meta', 'caption', 'body', 'lead'].includes(role))
          add(
            problems,
            file,
            el,
            'unsized',
            `${name} beside text-${role} has no size — lucide draws 24 px`
          )
        else if (report)
          add(notes, file, el, 'unsized-root', `${name} sized by whoever renders this`)
        return
      }
      if (!role) return
      if (explicit.includes(12) && !chevron && ['caption', 'body', 'lead'].includes(role))
        add(problems, file, el, 'role-mismatch', `${name} size-3 beside text-${role} — use size-4`)
      if (explicit.includes(16) && role === 'meta')
        add(problems, file, el, 'role-mismatch', `${name} size-4 inside text-meta — use size-3`)
    }
    visit(sf)
  }
}

for (const p of problems) console.error(p)
if (report) for (const n of notes) console.log(n)
if (problems.length > 0) {
  console.error(`\n${problems.length} icon size problem(s). See docs/design-system.md §3 «Іконки».`)
  process.exit(1)
}
