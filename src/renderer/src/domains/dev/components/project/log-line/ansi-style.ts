import type { CSSProperties } from 'react'
import type { AnsiStyle } from '../../../model/log-ansi'
import type { LinePiece } from '../../../model/log-search'

/** Background colours are a tint, so that the text on them keeps its contrast whatever the colour. */
const BG_SHARE = 32

const color = (n: number): string => `var(--ansi-${n})`
const tint = (n: number): string => `color-mix(in oklab, ${color(n)} ${BG_SHARE}%, transparent)`

/** Classes and colours for a piece of text in an ANSI style (the colours are palette variables, never raw input). */
export function ansiLook(style: AnsiStyle): { className: string; style: CSSProperties } {
  const css: CSSProperties = {}
  if (style.inverse) {
    css.color = style.bg === null ? 'var(--code-bg)' : color(style.bg)
    css.backgroundColor = style.fg === null ? 'var(--code-fg)' : color(style.fg)
  } else {
    if (style.fg !== null) css.color = color(style.fg)
    if (style.bg !== null) css.backgroundColor = tint(style.bg)
  }
  const classes: string[] = []
  if (style.bold) classes.push('font-semibold')
  if (style.dim) classes.push('opacity-70')
  if (style.italic) classes.push('italic')
  if (style.underline || style.strike)
    classes.push(
      style.underline && style.strike
        ? 'underline line-through'
        : style.underline
          ? 'underline'
          : 'line-through'
    )
  return { className: classes.join(' '), style: css }
}

/** A piece may be plain (no attributes at all): then it is just text, without an element of its own. */
export function isUnstyled(piece: LinePiece): boolean {
  const { fg, bg, bold, dim, italic, underline, strike, inverse } = piece.style
  return fg === null && bg === null && !(bold || dim || italic || underline || strike || inverse)
}
