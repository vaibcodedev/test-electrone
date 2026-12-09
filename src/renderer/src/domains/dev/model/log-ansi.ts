/**
 * Terminal output → plain styled text. Only SGR («ESC [ … m»: 16 colours, bold, dim, italic, underline, strike,
 * inverse) is kept, as data: no HTML is ever built here, the log view renders segments as React elements. Every
 * other escape sequence (cursor moves, erasing, window titles, charset switches) and stray control characters are
 * dropped. Scanned by hand, not by a regular expression: it must stay linear on any input, however long.
 */

/** Colour index 0–15 of the 16-colour palette (`--ansi-N` in code.css); null — the default colour. */
export type AnsiColor = number | null

export interface AnsiStyle {
  fg: AnsiColor
  bg: AnsiColor
  bold: boolean
  dim: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  inverse: boolean
}

export const PLAIN_STYLE: AnsiStyle = {
  fg: null,
  bg: null,
  bold: false,
  dim: false,
  italic: false,
  underline: false,
  strike: false,
  inverse: false
}

export interface AnsiSegment {
  text: string
  style: AnsiStyle
}

export interface ParsedLine {
  segments: AnsiSegment[]
  /** The text without any escape sequence: what search and copy work on. */
  plain: string
  /** The style the next line starts with (a colour stays on until it is reset). */
  end: AnsiStyle
}

const ESC = 0x1b
const BEL = 0x07
const TAB = 0x09

export function sameStyle(a: AnsiStyle, b: AnsiStyle): boolean {
  return (
    a.fg === b.fg &&
    a.bg === b.bg &&
    a.bold === b.bold &&
    a.dim === b.dim &&
    a.italic === b.italic &&
    a.underline === b.underline &&
    a.strike === b.strike &&
    a.inverse === b.inverse
  )
}

/** An 8-bit palette colour; only the first 16 are the palette, the rest of the 256 are not drawn (no colour). */
function paletteColor(n: number | undefined): AnsiColor {
  return n !== undefined && Number.isInteger(n) && n >= 0 && n <= 15 ? n : null
}

/** Applies one SGR parameter list («1;31», «38;5;9», empty = reset) to a style. */
export function applySgr(style: AnsiStyle, params: string): AnsiStyle {
  const codes = params === '' ? [0] : params.split(/[;:]/).map((p) => (p === '' ? 0 : Number(p)))
  const next = { ...style }
  for (let i = 0; i < codes.length; i++) {
    const c = codes[i]
    if (!Number.isInteger(c)) continue
    if (c === 0) Object.assign(next, PLAIN_STYLE)
    else if (c === 1) next.bold = true
    else if (c === 2) next.dim = true
    else if (c === 3) next.italic = true
    else if (c === 4) next.underline = true
    else if (c === 7) next.inverse = true
    else if (c === 9) next.strike = true
    else if (c === 22) {
      next.bold = false
      next.dim = false
    } else if (c === 23) next.italic = false
    else if (c === 24) next.underline = false
    else if (c === 27) next.inverse = false
    else if (c === 29) next.strike = false
    else if (c >= 30 && c <= 37) next.fg = c - 30
    else if (c >= 40 && c <= 47) next.bg = c - 40
    else if (c >= 90 && c <= 97) next.fg = c - 90 + 8
    else if (c >= 100 && c <= 107) next.bg = c - 100 + 8
    else if (c === 39) next.fg = null
    else if (c === 49) next.bg = null
    else if (c === 38 || c === 48) {
      // 38;5;N (palette) or 38;2;R;G;B (true colour): only the first 16 palette colours are drawn.
      const mode = codes[i + 1]
      const color = mode === 5 ? paletteColor(codes[i + 2]) : null
      if (c === 38) next.fg = color
      else next.bg = color
      i += mode === 5 ? 2 : mode === 2 ? 4 : 1
    }
  }
  return sameStyle(next, style) ? style : next
}

function isParam(code: number): boolean {
  return code >= 0x30 && code <= 0x3f
}
function isIntermediate(code: number): boolean {
  return code >= 0x20 && code <= 0x2f
}
function isFinal(code: number): boolean {
  return code >= 0x40 && code <= 0x7e
}
/** A character that is shown: not a control one (tab stays). */
function isPrintable(code: number): boolean {
  return code === TAB || (code >= 0x20 && code !== 0x7f)
}

/** Where the escape sequence at `i` (a `ESC`) ends, and its SGR parameters when it is one. */
function readEscape(raw: string, i: number): { end: number; sgr: string | null } {
  const n = raw.length
  const kind = i + 1 < n ? raw[i + 1] : ''
  if (kind === '[') {
    let j = i + 2
    while (j < n && isParam(raw.charCodeAt(j))) j++
    const paramsEnd = j
    while (j < n && isIntermediate(raw.charCodeAt(j))) j++
    if (j < n && isFinal(raw.charCodeAt(j)))
      return { end: j + 1, sgr: raw[j] === 'm' ? raw.slice(i + 2, paramsEnd) : null }
    // Cut off or broken: what was read is dropped, the rest is text again.
    return { end: j, sgr: null }
  }
  if (kind === ']') {
    // Operating system command (window title…): up to BEL or ESC \, or to the end of the line.
    for (let j = i + 2; j < n; j++) {
      const code = raw.charCodeAt(j)
      if (code === BEL) return { end: j + 1, sgr: null }
      if (code === ESC) return { end: raw[j + 1] === '\\' ? j + 2 : j, sgr: null }
    }
    return { end: n, sgr: null }
  }
  // «ESC ( B» and the like take one more character; «ESC =», «ESC 7»… are two characters in all.
  if (kind === '(' || kind === ')' || kind === '*' || kind === '+') return { end: i + 3, sgr: null }
  return { end: i + 2, sgr: null }
}

/** Splits one line of raw output into styled segments, starting with the style the previous line ended with. */
export function parseAnsi(raw: string, start: AnsiStyle = PLAIN_STYLE): ParsedLine {
  const segments: AnsiSegment[] = []
  let style = start
  let plain = ''
  let i = 0
  const n = raw.length
  while (i < n) {
    const code = raw.charCodeAt(i)
    if (code === ESC) {
      const esc = readEscape(raw, i)
      if (esc.sgr !== null) style = applySgr(style, esc.sgr)
      i = Math.min(esc.end, n)
    } else if (isPrintable(code)) {
      let j = i + 1
      while (j < n && isPrintable(raw.charCodeAt(j))) j++
      const text = raw.slice(i, j)
      const last = segments.at(-1)
      if (last && sameStyle(last.style, style)) last.text += text
      else segments.push({ text, style })
      plain += text
      i = j
    } else i++
  }
  return { segments, plain, end: style }
}
