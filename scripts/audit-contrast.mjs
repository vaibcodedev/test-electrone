// Contrast of the theme tokens (docs/design-system.md → Доступність): text ≥ 4.5:1, focus and hover rings,
// borders of interactive elements ≥ 3:1. Reads the light (`:root`) and dark (`.dark`) token blocks of
// globals.css, mixes like the browser does (color-mix in oklab, alpha tints composited in sRGB) and prints a
// markdown table; exits 1 when a pair marked as required fails.
// Usage: node scripts/audit-contrast.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const css = readFileSync(
  fileURLToPath(new URL('../src/renderer/src/styles/globals.css', import.meta.url)),
  'utf8'
)

/** Custom properties of the first block opened by `selector {` that defines `--frame`. */
function block(selector) {
  const re = new RegExp(`(^|\\n)${selector.replace('.', '\\.')} \\{([^}]*)\\}`, 'g')
  for (const m of css.matchAll(re)) {
    if (!m[2].includes('--frame')) continue
    const vars = {}
    for (const d of m[2].matchAll(/--([\w-]+):\s*([^;]+);/g)) vars[d[1]] = d[2].trim()
    return vars
  }
  throw new Error(`no token block ${selector}`)
}

const hex = (h) => {
  const s = h.replace('#', '')
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255)
}
const parse = (v) => {
  if (v.startsWith('#')) return { rgb: hex(v), a: 1 }
  const m = v.match(/rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/)
  if (m) return { rgb: [m[1], m[2], m[3]].map((n) => n / 255), a: Number(m[4]) }
  throw new Error(`colour? ${v}`)
}
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)
const toOklab = (rgb) => {
  const [r, g, b] = rgb.map(lin)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ]
}
const fromOklab = ([L, A, B]) => {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  ].map((c) => Math.min(1, Math.max(0, gam(c))))
}
/** color-mix(in oklab, a, b p%). */
const mix = (a, b, p) => {
  const x = toOklab(a)
  const y = toOklab(b)
  return fromOklab(x.map((v, i) => v * (1 - p) + y[i] * p))
}
/** A colour with alpha over an opaque one (what `bg-x/12` and rgba borders paint). */
const over = (rgb, a, under) => rgb.map((c, i) => c * a + under[i] * (1 - a))
const lum = (rgb) => {
  const [r, g, b] = rgb.map(lin)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/** Share of foreground in a `color-mix(in oklab, var(--surface), var(--foreground) N%)` token. */
const share = (name) => Number(css.match(new RegExp(`--${name}:[^;]*?([\\d.]+)%\\)`))[1]) / 100
const TILE_HOVER = share('tile-hover')
const CARD_RING = share('card-ring')
const FOCUS_RING = share('focus-ring')

function theme(vars) {
  const c = (name) => {
    const p = parse(vars[name])
    return p.a === 1 ? p.rgb : over(p.rgb, p.a, parse(vars.card).rgb)
  }
  const t = Object.fromEntries(
    Object.keys(vars)
      .filter((k) => /^#|^rgb/.test(vars[k]))
      .map((k) => [k, c(k)])
  )
  t['tile-hover'] = mix(t.surface, t.foreground, TILE_HOVER)
  t['card-ring'] = mix(t.surface, t.foreground, CARD_RING)
  t['focus-ring'] = mix(t.card, t.foreground, FOCUS_RING)
  return t
}

const light = theme(block(':root'))
const dark = theme(block('.dark'))
const sand = { light: hex('#e6dbc0'), dark: hex('#120e06') }

/** [label, fg(t), bg(t), min] — min 4.5 for text, 3 for rings and borders of controls; 0 = for information. */
const tint =
  (name, a, under = 'surface') =>
  (t) =>
    over(t[name], a, t[under])
const rows = [
  ['Текст `foreground` на `card`', (t) => t.foreground, (t) => t.card, 4.5],
  ['Текст `foreground` на `surface`', (t) => t.foreground, (t) => t.surface, 4.5],
  ['Текст `foreground` на `--tile-hover`', (t) => t.foreground, (t) => t['tile-hover'], 4.5],
  ['`muted-foreground` на `card`', (t) => t['muted-foreground'], (t) => t.card, 4.5],
  ['`muted-foreground` на `surface`', (t) => t['muted-foreground'], (t) => t.surface, 4.5],
  [
    '`muted-foreground` на `--tile-hover`',
    (t) => t['muted-foreground'],
    (t) => t['tile-hover'],
    4.5
  ],
  ['`muted-foreground` на `frame`', (t) => t['muted-foreground'], (t) => t.frame, 4.5],
  ['`muted-foreground` на `popover`', (t) => t['muted-foreground'], (t) => t.popover, 4.5],
  ['`ink-foreground` на `ink`', (t) => t['ink-foreground'], (t) => t.ink, 4.5],
  ['`ink-muted` на `ink`', (t) => t['ink-muted'], (t) => t.ink, 4.5],
  ['`lime-foreground` на `lime`', (t) => t['lime-foreground'], (t) => t.lime, 4.5],
  ['`primary-foreground` на `primary`', (t) => t['primary-foreground'], (t) => t.primary, 4.5],
  [
    '`destructive-foreground` на `destructive`',
    (t) => t['destructive-foreground'],
    (t) => t.destructive,
    4.5
  ],
  ['`success` на `surface`', (t) => t.success, (t) => t.surface, 4.5],
  ['`warn` на `surface`', (t) => t.warn, (t) => t.surface, 4.5],
  ['`info` на `surface`', (t) => t.info, (t) => t.surface, 4.5],
  ['`destructive` на `surface`', (t) => t.destructive, (t) => t.surface, 4.5],
  ['Бейдж `success` (`/12` на `surface`)', (t) => t.success, tint('success', 0.12), 4.5],
  ['Бейдж `warn` (`/12` на `surface`)', (t) => t.warn, tint('warn', 0.12), 4.5],
  ['Бейдж `info` (`/12` на `surface`)', (t) => t.info, tint('info', 0.12), 4.5],
  ['Бейдж `destructive` (`/8` на `surface`)', (t) => t.destructive, tint('destructive', 0.08), 4.5],
  // A status badge on a record card under the pointer (the card paints --tile-hover).
  [
    'Бейдж `success` (`/12` на `--tile-hover`)',
    (t) => t.success,
    tint('success', 0.12, 'tile-hover'),
    4.5
  ],
  ['Бейдж `warn` (`/12` на `--tile-hover`)', (t) => t.warn, tint('warn', 0.12, 'tile-hover'), 4.5],
  ['Бейдж `info` (`/12` на `--tile-hover`)', (t) => t.info, tint('info', 0.12, 'tile-hover'), 4.5],
  [
    'Бейдж `destructive` (`/8` на `--tile-hover`)',
    (t) => t.destructive,
    tint('destructive', 0.08, 'tile-hover'),
    4.5
  ],
  ['Кільце фокуса `ring` до `card`', (t) => t.ring, (t) => t.card, 3],
  ['Кільце фокуса `ring` до `surface`', (t) => t.ring, (t) => t.surface, 3],
  // A field's focus (field-ring): inside the box on the focused fill (card), next to whatever is around it.
  ['Фокус поля `--focus-ring` до `card`', (t) => t['focus-ring'], (t) => t.card, 3],
  ['Фокус поля `--focus-ring` до `surface`', (t) => t['focus-ring'], (t) => t.surface, 3],
  ['Фокус поля `--focus-ring` до `popover`', (t) => t['focus-ring'], (t) => t.popover, 3],
  ['Фокус поля `--focus-ring` до `frame`', (t) => t['focus-ring'], (t) => t.frame, 3],
  ['`ink-accent` (фокус на ink) до `ink`', (t) => t['ink-accent'], (t) => t.ink, 3],
  [
    'Кільце картки `--card-ring` до `--tile-hover`',
    (t) => t['card-ring'],
    (t) => t['tile-hover'],
    3
  ],
  ['Кільце картки `--card-ring` до `card`', (t) => t['card-ring'], (t) => t.card, 3],
  ['Кільце картки `--card-ring` до `lime`', (t) => t['card-ring'], (t) => t.lime, 3],
  [
    'Вторинний текст лаймової картки (`lime-foreground` 80%) на `lime`',
    (t) => mix(t.lime, t['lime-foreground'], 0.8),
    (t) => t.lime,
    4.5
  ],
  [
    'Кільце ink-картки (`ink-foreground` 50%) до `ink`',
    (t) => mix(t.ink, t['ink-foreground'], 0.5),
    (t) => t.ink,
    3
  ],
  // Chart marks (docs/design-system.md → Графіки): the series hues and the grey of the other slots ≥ 3:1 to the
  // card's surface they stand on. chart-3 / chart-4 are for information: they paint dots and stars with a word beside
  // them (warn-fill, success-fill), not chart series.
  ...[1, 2, 5].map((n) => [
    `Стовпчик \`chart-${n}\` до \`surface\``,
    (t) => t[`chart-${n}`],
    (t) => t.surface,
    3
  ]),
  ...[3, 4].map((n) => [
    `\`chart-${n}\` до \`surface\``,
    (t) => t[`chart-${n}`],
    (t) => t.surface,
    0
  ]),
  ['Межа картки в спокої (`surface` до `card`)', (t) => t.surface, (t) => t.card, 0],
  ['Рамка поля `input` до `card`', (t) => t.input, (t) => t.card, 0]
]

const f = (n) => n.toFixed(2).replace('.', ',')
let failed = 0
console.log('| Пара | Світла | Темна | Поріг |\n|---|---|---|---|')
for (const [label, fg, bg, min] of rows) {
  const [l, d] = [light, dark].map((t) => ratio(fg(t), bg(t)))
  const bad = min > 0 && (l < min || d < min)
  if (bad) failed++
  const mark = (v) => (min > 0 && v < min ? `**${f(v)}** ✗` : f(v))
  console.log(`| ${label} | ${mark(l)} | ${mark(d)} | ${min ? `${f(min)}:1` : '—'} |`)
}
const sandMuted = [
  ratio(light['muted-foreground'], sand.light),
  ratio(dark['muted-foreground'], sand.dark)
]
console.log(
  `| \`muted-foreground\` на пісочній рамці | ${f(sandMuted[0])} | ${f(sandMuted[1])} | 4,50:1 |`
)
if (sandMuted.some((v) => v < 4.5)) failed++
if (failed) {
  console.error(`\n${failed} pair(s) below the threshold`)
  process.exit(1)
}
