import { EditorSelection, type StateCommand } from '@codemirror/state'
import { deleteMarkupBackward, insertNewlineContinueMarkupCommand } from '@codemirror/lang-markdown'
import { inCode } from './syntax'

/**
 * Typing helpers of a Markdown field: lists continue themselves, Backspace takes an empty marker away. Tab nesting
 * is in list-indent.ts, Ctrl+B / Ctrl+I / Ctrl+K in inline-format.ts. Plain state commands — the keymap is in setup.ts.
 */

/**
 * Enter: a list, task list or quote continues on the new line (`1.` → `2.`, `- [x]` → `- [ ]`); Enter on an
 * empty nested item steps out a level. `nonTightLists: false` — without it CodeMirror turns the second Enter into
 * a blank line between items instead of leaving the list.
 */
export const continueMarkup: StateCommand = insertNewlineContinueMarkupCommand({
  nonTightLists: false
})

/** A list item or quote marker with nothing after it: `- `, `1. `, `- [ ] `, `> `. */
const MARKER_ONLY_RE = /^([ \t]*)(?:(?:[-+*]|\d{1,9}[.)])(?:[ \t]+\[[ xX]\])?|>)[ \t]+$/

/**
 * Backspace right after a list or quote marker (`- |`, `1. |текст`, `- [ ] |`, `> |`) removes the whole marker —
 * the item becomes plain text — instead of one character of it. Anywhere else it does nothing (returns false).
 */
export const deleteListMarker: StateCommand = ({ state, dispatch }) => {
  const { main } = state.selection
  if (!main.empty || state.selection.ranges.length > 1) return false
  const line = state.doc.lineAt(main.head)
  const m = MARKER_ONLY_RE.exec(line.text.slice(0, main.head - line.from))
  if (!m || inCode(state, line.from)) return false
  const from = line.from + m[1].length
  dispatch(
    state.update({
      changes: { from, to: main.head },
      selection: EditorSelection.cursor(from),
      scrollIntoView: true,
      userEvent: 'delete.backward'
    })
  )
  return true
}

/** Backspace after Markdown block markup: ours first, then CodeMirror's (nested quotes, extra spaces). */
export const deleteMarkup: StateCommand = (target) =>
  deleteListMarker(target) || deleteMarkupBackward(target)

/**
 * Enter on an empty top-level item (`- |`, `- [ ] |`, `> |`) ends the list with an empty line after it: text
 * right under a list item, with no empty line between, would still belong to that item («lazy continuation»), so
 * what is typed next would be glued to the last point. A nested item is CodeMirror's: it steps out a level.
 */
export const endList: StateCommand = ({ state, dispatch }) => {
  const { main } = state.selection
  if (!main.empty || state.selection.ranges.length > 1) return false
  const line = state.doc.lineAt(main.head)
  const m = MARKER_ONLY_RE.exec(line.text)
  if (!m || m[1] || main.head !== line.to || inCode(state, line.from)) return false
  const above = line.number > 1 && /\S/.test(state.doc.line(line.number - 1).text)
  const insert = above ? '\n' : ''
  dispatch(
    state.update({
      changes: { from: line.from, to: line.to, insert },
      selection: EditorSelection.cursor(line.from + insert.length),
      scrollIntoView: true,
      userEvent: 'input'
    })
  )
  return true
}

/** Enter in Markdown: an empty item ends its list, any other item or quote continues. */
export const enterMarkup: StateCommand = (target) => endList(target) || continueMarkup(target)
