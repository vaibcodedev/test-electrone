// Local ESLint plugin `vault-ui`: the machine-checkable rules of docs/design-system.md (shadcn only, text roles,
// state layers, named icon buttons). Part of `npm run lint` and `npm run lint:arch` (so of `npm run build`).
// components/ui is the reference the rules point to: it is not checked by them (only by component-folder).
import fs from 'node:fs'
import path from 'node:path'

/** Class strings: a className value and the arguments of cn() / cva(), wherever they nest (ternaries, arrays). */
const CLASS_CALLS = new Set(['cn', 'cva', 'clsx', 'twMerge'])
function inClassContext(node) {
  for (let n = node.parent; n; n = n.parent) {
    if (n.type === 'JSXAttribute') return /^(className|class)$/.test(n.name.name)
    if (
      n.type === 'CallExpression' &&
      n.callee.type === 'Identifier' &&
      CLASS_CALLS.has(n.callee.name)
    )
      return true
    if (/Function|^Program$|^JSXElement$/.test(n.type)) return false
  }
  return false
}

/** Calls `check(node, text)` for every class string of the file. */
function onClassStrings(check) {
  return {
    Literal(node) {
      if (typeof node.value === 'string' && inClassContext(node)) check(node, node.value)
    },
    TemplateElement(node) {
      if (inClassContext(node)) check(node, node.value.cooked ?? node.value.raw)
    }
  }
}

const tokens = (text) => text.split(/\s+/).filter(Boolean)
/** The utility without its variants: `hover:bg-card` → { variants: ['hover'], base: 'bg-card' }. */
function split(token) {
  const parts = token.replace(/^!|!$/g, '').split(/:(?![^[]*\])/)
  return { variants: parts.slice(0, -1), base: parts.at(-1) }
}

/** `<button>`, `<select>`, `<input type="checkbox|radio|range|date">` only as the child of an `asChild` component. */
const noBareControl = {
  meta: {
    type: 'problem',
    docs: { description: 'Controls come from shadcn (docs/design-system.md, CLAUDE.md rule 4)' },
    schema: [],
    messages: {
      bare: '«<{{tag}}>» напряму: візьміть shadcn ({{use}}) або покладіть його дочірнім у компонент з asChild.'
    }
  },
  create(context) {
    const USE = {
      button: 'Button',
      select: 'Select',
      checkbox: 'Checkbox',
      radio: 'RadioGroup',
      range: 'Slider',
      date: 'Calendar + Popover'
    }
    return {
      JSXOpeningElement(node) {
        if (node.name.type !== 'JSXIdentifier') return
        const tag = node.name.name
        let kind = tag === 'button' || tag === 'select' ? tag : null
        if (tag === 'input') {
          const type = node.attributes.find(
            (a) => a.type === 'JSXAttribute' && a.name.name === 'type'
          )
          const value = type?.value?.type === 'Literal' ? type.value.value : null
          if (['checkbox', 'radio', 'range', 'date'].includes(value)) kind = value
        }
        if (!kind) return
        // The element it sits in, also through `{cond ? <Link /> : <button />}`.
        let parent = node.parent.parent
        while (parent && /Expression|JSXExpressionContainer/.test(parent.type))
          parent = parent.parent
        const owner = parent?.type === 'JSXElement' ? parent.openingElement : null
        const asChild = owner?.attributes.some(
          (a) =>
            a.type === 'JSXAttribute' &&
            a.name.name === 'asChild' &&
            a.value?.expression?.value !== false
        )
        if (!asChild) context.report({ node, messageId: 'bare', data: { tag, use: USE[kind] } })
      }
    }
  }
}

/** Text sizes are the named roles only: no `text-[13px]`, no Tailwind's `text-sm`/`text-xl`. */
const textRole = {
  meta: {
    type: 'problem',
    docs: { description: 'Font sizes are roles (docs/design-system.md §3)' },
    schema: [],
    messages: {
      size: '«{{token}}»: розмір шрифту — лише ролі text-meta / caption / body / lead / heading / headline / stat-sm / stat / title / display (§3).'
    }
  },
  create(context) {
    return onClassStrings((node, text) => {
      for (const token of tokens(text)) {
        const { base } = split(token)
        if (/^text-(\[\d*\.?\d+(px|r?em)\]|xs|sm|base|lg|xl|[2-9]xl)$/.test(base))
          context.report({ node, messageId: 'size', data: { token } })
      }
    })
  }
}

// The window frame (title bar, collapsed sidebar) is the window's background, not a container: its controls show
// the next layer up, the paper card, under the pointer (docs/design-system.md §5).
const FRAME_CHROME = [
  'components/layouts/app-shell/',
  'components/layouts/sidebar/sidebar-identity',
  'components/common/record/timer/timer-pill/',
  'domains/ai-chat/components/ai-chat-toggle/'
]

/** Hover inside a container is a state layer (foreground 6–10%), never a layer colour (card, surface, muted…). */
const stateLayerHover = {
  meta: {
    type: 'problem',
    docs: { description: 'Hover = state layer, not a layer colour (docs/design-system.md §5)' },
    schema: [],
    messages: {
      layer:
        '«{{token}}»: під курсором — шар стану (bg-foreground/6…10, у ghost /7), а не колір шару: у темній темі він дає «дірку» на плитці (§5).'
    }
  },
  create(context) {
    const file = context.filename.split('\\').join('/')
    if (FRAME_CHROME.some((p) => file.includes(p))) return {}
    return onClassStrings((node, text) => {
      const list = tokens(text)
      // A solid plate over a picture (`bg-card hover:bg-card`, `bg-card/90 hover:bg-card`) is the documented
      // exception: a tint is lost on a photo.
      const plate = list.some(
        (t) => /^bg-card(\/\d+)?$/.test(split(t).base) && !split(t).variants.length
      )
      for (const token of list) {
        const { variants, base } = split(token)
        // Plain hover only: a selected item keeping its plate under the pointer (`aria-[current=page]:hover:…`)
        // is not a hover colour.
        if (variants.filter((v) => v !== 'dark').join() !== 'hover') continue
        const m = base.match(
          /^bg-(card|surface|muted|accent|secondary|background|popover)(\/\d+)?$/
        )
        if (!m || (m[1] === 'card' && plate)) continue
        context.report({ node, messageId: 'layer', data: { token } })
      }
    })
  }
}

/**
 * An icon-only Button / InputGroupButton (`size="icon…"`) has a spoken name and a Tooltip around it (or through
 * DisabledHint, IconAction, CopyButton, which add one). A Button with spread props is a wrapper's: skipped.
 */
const ICON_TIP = /^(TooltipTrigger|DisabledHint)$/
const PASS =
  /^(span|DropdownMenuTrigger|PopoverTrigger|ContextMenuTrigger|CollapsibleTrigger|DialogTrigger|SheetTrigger|AlertDialogTrigger|ButtonGroup)$/
const iconButtonName = {
  meta: {
    type: 'problem',
    docs: { description: 'Icon buttons: aria-label + Tooltip (docs/design-system.md §5)' },
    schema: [],
    messages: {
      label:
        'Іконкова кнопка без aria-label: скринрідер її не назве. IconAction label=… дає і назву, і тултіп.',
      tip: 'Іконкова кнопка без Tooltip: назву бачить лише скринрідер. IconAction label=… (variant/size — як треба) або Tooltip навколо.'
    }
  },
  create(context) {
    const attr = (node, name) =>
      node.attributes.find((a) => a.type === 'JSXAttribute' && a.name.name === name)
    return {
      JSXOpeningElement(node) {
        if (
          node.name.type !== 'JSXIdentifier' ||
          !/^(Button|InputGroupButton)$/.test(node.name.name)
        )
          return
        const size = attr(node, 'size')?.value
        if (size?.type !== 'Literal' || !String(size.value).startsWith('icon')) return
        if (node.attributes.some((a) => a.type === 'JSXSpreadAttribute')) return
        if (!attr(node, 'aria-label') && !attr(node, 'aria-labelledby')) {
          context.report({ node, messageId: 'label' })
          return
        }
        // Up through triggers that pass their child on; a JSX value kept in a variable is wrapped where it's used.
        for (let n = node.parent.parent; n; n = n.parent) {
          if (n.type === 'VariableDeclarator' || n.type === 'ReturnStatement') {
            if (n.type === 'VariableDeclarator') return
            break
          }
          if (n.type !== 'JSXElement') continue
          const name = n.openingElement.name.name
          // DisabledHint shows its tooltip only while the button is off: an enabled one needs `label` too.
          const named =
            name !== 'DisabledHint' ||
            attr(n.openingElement, 'label') ||
            attr(node, 'disabled')?.value === null
          if (ICON_TIP.test(name) && named) return
          if (!PASS.test(name)) break
        }
        context.report({ node, messageId: 'tip' })
      }
    }
  }
}

/**
 * Every component in its own folder (CLAUDE.md «Структура»): `<name>/<name>.tsx` with `<name>.stories.tsx` and
 * `index.ts` beside it; companion files in the folder start with `<name>-` (record-card/record-card-title.tsx).
 * Today's leftovers of the move are in eslint-suppressions.json, which may only shrink.
 */
const componentFolder = {
  meta: {
    type: 'suggestion',
    docs: { description: 'One component per folder, with its story and index.ts' },
    schema: [],
    messages: {
      folder:
        '«{{file}}» лежить не у своїй папці: компонент — у {{name}}/{{name}}.tsx з {{name}}.stories.tsx та index.ts (npm run move).',
      story: 'У папки «{{name}}» немає {{name}}.stories.tsx: історія лежить поруч із компонентом.',
      index: 'У папки «{{name}}» немає index.ts.'
    }
  },
  create(context) {
    const file = context.filename.split('\\').join('/')
    const dir = path.posix.dirname(file)
    const name = path.posix.basename(dir)
    const base = path.posix.basename(file, '.tsx')
    return {
      Program(program) {
        const exportsComponent = program.body.some((s) => {
          const d = s.type === 'ExportNamedDeclaration' ? s.declaration : null
          if (d?.type === 'FunctionDeclaration') return /^[A-Z]/.test(d.id?.name ?? '')
          if (d?.type === 'VariableDeclaration')
            return d.declarations.some(
              (v) =>
                /^[A-Z]/.test(v.id.name ?? '') && /Function|CallExpression/.test(v.init?.type ?? '')
            )
          return false
        })
        if (!exportsComponent) return
        const loc = { line: 1, column: 0 }
        // A part of the folder's component (month-grid/item-chip.tsx): not re-exported by index.ts, no story of
        // its own — it stays beside the main file (docs/architecture.md «Папка компонента»).
        const index = path.posix.join(dir, 'index.ts')
        const indexText = fs.existsSync(index) ? fs.readFileSync(index, 'utf8') : ''
        const ownStory = fs.existsSync(path.posix.join(dir, `${base}.stories.tsx`))
        const part = !ownStory && !indexText.includes(`'./${base}'`)
        if (base !== name && !base.startsWith(`${name}-`) && !part)
          context.report({ loc, messageId: 'folder', data: { file: base, name: base } })
        else if (base === name && !fs.existsSync(path.posix.join(dir, `${name}.stories.tsx`)))
          context.report({ loc, messageId: 'story', data: { name } })
        else if (base === name && !fs.existsSync(path.posix.join(dir, 'index.ts')))
          context.report({ loc, messageId: 'index', data: { name } })
      }
    }
  }
}

const plugin = {
  meta: { name: 'vault-ui' },
  rules: {
    'no-bare-control': noBareControl,
    'text-role': textRole,
    'state-layer-hover': stateLayerHover,
    'icon-button-name': iconButtonName,
    'component-folder': componentFolder
  }
}

export const uiRules = [
  {
    files: ['src/renderer/src/**/*.tsx', 'src/renderer/src/**/*.ts', 'src/mobile/**/*.{ts,tsx}'],
    ignores: ['src/renderer/src/components/ui/**', '**/*.stories.tsx'],
    plugins: { 'vault-ui': plugin },
    rules: {
      'vault-ui/no-bare-control': 'error',
      'vault-ui/text-role': 'error',
      'vault-ui/state-layer-hover': 'error',
      'vault-ui/icon-button-name': 'error'
    }
  },
  {
    files: [
      'src/renderer/src/components/**/*.tsx',
      'src/renderer/src/domains/*/components/**/*.tsx',
      'src/renderer/src/domains/*/*/components/**/*.tsx',
      'src/mobile/components/**/*.tsx'
    ],
    ignores: ['**/*.stories.tsx'],
    plugins: { 'vault-ui': plugin },
    rules: { 'vault-ui/component-folder': 'error' }
  }
]
