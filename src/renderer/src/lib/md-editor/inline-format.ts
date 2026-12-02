import { EditorSelection, type EditorState, type StateCommand } from '@codemirror/state'

/** Ctrl+B / Ctrl+I / Ctrl+K of a Markdown field: wrapping the selection (the keymap is in setup.ts). */

/** How many `*` stand right before `pos` / right after it. */
function starsBefore(state: EditorState, pos: number): number {
  let n = 0
  while (pos - n > 0 && state.sliceDoc(pos - n - 1, pos - n) === '*') n++
  return n
}
function starsAfter(state: EditorState, pos: number): number {
  let n = 0
  while (pos + n < state.doc.length && state.sliceDoc(pos + n, pos + n + 1) === '*') n++
  return n
}

/** `**` (bold) or `*` (italic) around this many stars: 2–3 are bold, 1 and 3 italic (`***both***`). */
const wraps = (stars: number, mark: string): boolean =>
  mark === '**' ? stars >= 2 : stars === 1 || stars === 3

/**
 * Ctrl+B / Ctrl+I: wraps the selection in `**` / `*`, or unwraps it when it already is (also when the marks are
 * selected with it). An empty selection gets `****` with the caret in the middle.
 */
export function toggleWrap(mark: '**' | '*'): StateCommand {
  return ({ state, dispatch }) => {
    const n = mark.length
    const tr = state.changeByRange((range) => {
      const text = state.sliceDoc(range.from, range.to)
      // The marks are inside the selection: `**жирний**` selected whole.
      const inner = /^\*+/.exec(text)?.[0].length ?? 0
      if (
        !range.empty &&
        text.length > 2 * n &&
        wraps(inner, mark) &&
        wraps(/\*+$/.exec(text)?.[0].length ?? 0, mark)
      ) {
        return {
          changes: [
            { from: range.from, to: range.from + n },
            { from: range.to - n, to: range.to }
          ],
          range: EditorSelection.range(range.from, range.to - 2 * n)
        }
      }
      // The marks are just outside it: `**|жирний|**`.
      if (
        !range.empty &&
        wraps(starsBefore(state, range.from), mark) &&
        wraps(starsAfter(state, range.to), mark)
      ) {
        return {
          changes: [
            { from: range.from - n, to: range.from },
            { from: range.to, to: range.to + n }
          ],
          range: EditorSelection.range(range.from - n, range.to - n)
        }
      }
      return {
        changes: [
          { from: range.from, insert: mark },
          { from: range.to, insert: mark }
        ],
        range: EditorSelection.range(range.from + n, range.to + n)
      }
    })
    dispatch(state.update(tr, { scrollIntoView: true, userEvent: 'input.format' }))
    return true
  }
}

const URL_RE = /^(?:https?:\/\/|mailto:|www\.)\S+$/i

/**
 * Ctrl+K with text selected: `[текст](|)` with the caret where the address goes; a selected address becomes
 * `[|](адреса)`. Nothing selected: false — Ctrl+K stays the app-wide search.
 */
export const makeLink: StateCommand = ({ state, dispatch }) => {
  if (state.selection.ranges.every((r) => r.empty)) return false
  const tr = state.changeByRange((range) => {
    if (range.empty) return { range }
    const text = state.sliceDoc(range.from, range.to)
    if (URL_RE.test(text.trim())) {
      const insert = `[](${text.trim()})`
      return {
        changes: { from: range.from, to: range.to, insert },
        range: EditorSelection.cursor(range.from + 1)
      }
    }
    const insert = `[${text}]()`
    return {
      changes: { from: range.from, to: range.to, insert },
      range: EditorSelection.cursor(range.from + insert.length - 1)
    }
  })
  dispatch(state.update(tr, { scrollIntoView: true, userEvent: 'input.format' }))
  return true
}
