import { mdPreview } from './format'

/**
 * What a tile or a row shows of a markdown text: plain lines, not one flattened run. A first heading that repeats
 * the record's title is dropped (a note «Чекліст» starting with «# Чекліст» showed its name twice); list items stay
 * separate lines; a text with tasks (`- [ ]` / `- [x]`) opens with «Готово N з M» and lists the open tasks first.
 */
export interface TextPreview {
  /** Plain lines in reading order (markdown stripped). */
  lines: string[]
  /** The lines are code (the text is only a code block): a tile shows them in the mono font. */
  code?: boolean
  /** Tasks of the text, when it has any. */
  tasks?: { done: number; total: number }
}

const FENCE = /^\s*(```|~~~)/
const TASK = /^\s*(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s+(.*)$/
const ITEM = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/
const HEADING = /^\s*#{1,6}\s+(.*?)\s*#*\s*$/

const BULLET = '• '

/** Lines the preview needs at most: a tile shows 3–4, a row one. */
const MAX_LINES = 6

/** Compared without case and trailing punctuation: «Чекліст:» repeats «Чекліст». */
const norm = (s: string): string =>
  s
    .trim()
    .toLocaleLowerCase('uk')
    .replace(/[\s:.!?…]+$/, '')
const same = (a: string, b: string): boolean => norm(a) === norm(b)

export function textPreview(body: string, title = ''): TextPreview {
  const lines: string[] = []
  const open: string[] = []
  let done = 0
  let total = 0
  const code: string[] = []
  let inFence = false
  let first = true
  for (const raw of body.split('\n')) {
    if (FENCE.test(raw)) {
      inFence = !inFence
      continue
    }
    if (inFence && raw.trim() && code.length < MAX_LINES) code.push(raw.trim())
    if (inFence || !raw.trim()) continue
    const task = TASK.exec(raw)
    if (task) {
      total++
      if (task[1] !== ' ') done++
      else open.push(mdPreview(task[2]))
      first = false
      continue
    }
    const heading = HEADING.exec(raw)
    // The title written again as the first heading (or the first line) of the text.
    if (first && title && same(mdPreview(heading ? heading[1] : raw), title)) {
      first = false
      continue
    }
    first = false
    const item = ITEM.exec(raw)
    const text = mdPreview(item ? item[1] : heading ? heading[1] : raw)
    if (text && lines.length < MAX_LINES) lines.push(item ? BULLET + text : text)
  }
  // A text that is only a code block (a command is the whole answer): show the code, not an empty hole.
  if (!total) return lines.length || !code.length ? { lines } : { lines: code, code: true }
  const tasks = { done, total }
  const head = `Готово ${done} з ${total}`
  return { lines: [head, ...open.map((t) => BULLET + t), ...lines].slice(0, MAX_LINES), tasks }
}

/** The preview as lines for a tile (`whitespace-pre-line` + `line-clamp-*`). */
export const textPreviewLines = (body: string, title = ''): string =>
  textPreview(body, title).lines.join('\n')

/** The preview as one line (a list row): the lines joined with « · », without the bullets. */
export const textPreviewLine = (body: string, title = ''): string =>
  textPreview(body, title)
    .lines.map((l) => (l.startsWith(BULLET) ? l.slice(BULLET.length) : l))
    .join(' · ')

/** True when the preview is code, not text (see TextPreview.code). */
export const isCodePreview = (body: string, title = ''): boolean => !!textPreview(body, title).code
